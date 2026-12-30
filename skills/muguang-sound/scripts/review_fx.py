"""One-shot local handoff for a running Codex session. No timeline or UI writes."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import time

def require(value, reason):
    if not value:
        raise ValueError(reason)

def ident(value):
    return isinstance(value, str) and re.fullmatch('[a-f0-9]{20}', value)

def load(path, limit):
    require(path.is_file() and not path.is_symlink() and path.stat().st_size <= limit, '缺少或无法核对记录')
    return json.loads(path.read_text('utf-8-sig'))

def describe(job, marker):
    require(job['version'] == 1 and ident(job['request']) and ident(job['pid']), '无效请求')
    require(job['pid'] == marker['pid'] and marker['id'] == job['timeline'] and
            marker['rev'] == job['rev'] and not marker.get('initializing'), '版本或时间线已变')
    base = marker.get('base')
    if base:
        require(base['layout'] == job['layout'], '工程结构不一致')
    require(1 <= len(job['changes']) <= 50, '请分批复核')
    seen = set()
    rows = []
    for pair in job['changes']:
        a, b = pair['a'], pair['b']
        require(ident(a['id']) and ident(a['file']) and a['id'] not in seen, '片段不唯一')
        seen.add(a['id'])
        for field in ('id', 'file', 'name', 'off', 'segment'):
            require(a.get(field) == b.get(field), '目标已变')
        require(isinstance(a['name'], str) and 0 < len(a['name']) <= 255 and
                not re.search(r'[\x00-\x1f/\\]', a['name']), '素材名无效')
        require(any(s.startswith('Media/'+a['file']+'.') for s in marker['media']), '素材不属于此草稿')
        if base:
            matches = [x for x in base['fx'] if x['id'] == a['id']]
            require(len(matches) == 1 and all(a[k] == matches[0][k] for k in ('segment','file','name','off')), '片段不匹配')
        for x in (a, b):
            require(all(type(x[k]) is int and 0 <= x[k] < 10**12 for k in ('at','off','d')) and x['d'] > 0 and
                    type(x['db']) in (int,float) and math.isfinite(x['db']) and -60 <= x['db'] <= 12, '参数无效')
        require(abs(a['d']-b['d']) <= 1 and (a['db'],a['at']) != (b['db'],b['at']), '差异无效')
        rows.append(dict(name=a['name'], start=a['at']/1e6, length=a['d']/1e6, offset=a['off']/1e6,
                         old_db=a['db'], new_db=b['db'], new_start=b['at']/1e6))
    return rows

def run(args):
    from jy_mcp import Peer
    local = Path(os.environ['LOCALAPPDATA'])
    queue = local/'MulightEditor/Review'
    require(ident(args.pid), '请输入完整沐光工程 ID')
    if args.request:
        require(ident(args.request), '请输入完整请求 ID')
        p = queue/(args.pid+'-'+args.request+'.json')
    else:
        require(not args.result and 1 <= args.wait <= 300, '请指定请求 ID 或等待秒数')
        start = time.time()
        while True:
            found = [x for x in queue.glob(args.pid+'-*.json') if x.stat().st_mtime >= start]
            require(len(found) < 2, '同时收到多条，请明确核对其中一条')
            if found:
                p = found[0]
                time.sleep(.15)
                break
            if time.time()-start >= args.wait:
                raise ValueError('本次等待结束，未收到请求')
            time.sleep(.45)
    result = p.with_suffix('.json.result')
    require(not result.exists() and 0 <= time.time()-p.stat().st_mtime <= 300, '已处理或请求过期，先检查原草稿')
    job = load(p, 75000)
    require(job['pid']==args.pid and p.name == args.pid+'-'+job['request']+'.json', '记录与文件名不符')
    name = 'Mulight-'+args.pid
    folder = local/'JianyingPro/User Data/Projects/com.lveditor.draft'/name
    marker = load(folder/'mulight-binding.json', 32000000)
    require(Path(marker['path']).resolve() == folder.resolve(), '工程路径已改变')
    rows = describe(job, marker)
    with Peer() as peer:
        state = peer.call('get_jianying_state',kind='editor')
        require(state.get('ready') and state.get('timelineId')==job['timeline'], '剪映当前时间线不匹配')
        items = peer.call('list_projects',kind='editor',query=name,pageSize=10)
        matches = [i for i in items['projects'] if i.get('draft_name')==name]
        require(len(matches)==1 and matches[0]['project_id']==state['projectId'] and
                marker['app'] in (state['projectId'],job['timeline']), '剪映工程身份不符')
    digest = hashlib.sha256(p.read_bytes()).hexdigest()
    if args.observed:
        require(args.digest == digest and len(args.observed) == len(rows) and not args.result, '请逐条核对原值')
        actions = []
        for row, gain in zip(rows, args.observed):
            require(row['start']==row['new_start'], '位置修改须单独审核')
            actions.append('skip' if gain==row['new_db'] else 'edit' if gain==row['old_db'] else 'conflict')
        if 'conflict' in actions:
            with result.open('x',encoding='ascii') as f:
                f.write('blocked')
            print('BLOCKED conflicting gain, keep existing Jianying edit')
        else:
            print(json.dumps(dict(status='compare_only', actions=actions)))
        return
    if args.result:
        require(args.digest == digest, '请求变更，禁止确认')
        with result.open('x',encoding='ascii') as f:
            f.write(args.result)
        print('Codex review recorded:', args.result)
    else:
        print(json.dumps(dict(status='inspection_required', request=job['request'],project=state['projectId'],
                              timeline=job['timeline'], digest=digest,legacy=not bool(marker.get('base')),
                              changes=rows),ensure_ascii=False))
if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pid')
    parser.add_argument('--wait',type=int,default=0)
    parser.add_argument('--request')
    parser.add_argument('--digest')
    parser.add_argument('--observed',nargs='+',type=float,help='按差异单顺序填入剪映界面逐条回读的音量，发现冲突则保护并返回 blocked')
    parser.add_argument('--result',choices=('verified','blocked'))
    try:
        run(parser.parse_args())
    except (KeyError, TypeError, OSError, ValueError, RuntimeError) as error:
        parser.exit(1,'STOP '+str(error)+'\n')

