"""Codex production helpers. Briefs are inert. Only an approved local edit list opens media."""
import argparse, json, math, os, subprocess, sys, tempfile
from pathlib import Path
import source_timeline as timeline

ROOT=Path(__file__).resolve().parents[1]
LIB=ROOT/'assets'/'creative'
def read(p):
    return json.loads(p.read_text('utf-8-sig'))
def write(p,obj):
    with p.open('x',encoding='utf8') as f:json.dump(obj,f,ensure_ascii=False,indent=2,allow_nan=False)
def plan(brief,out):
    from codex_studio import creative_brief
    if brief.stat().st_size>131072:raise ValueError('制作单过大')
    b=creative_brief(brief.read_text('utf-8-sig'))
    mode=b['mode'];spec=read(LIB/'modes.json')[mode]
    case=next((c for c in read(LIB/'cases.json') if c['id']==b['caseId']),None)
    if b.get('caseMethod'):
        case=dict(b['caseMethod'],story='以真实素材和本次产品为准。',avoid='仅作风格参考，不复用原片内容。')
        if case.get('rhythm'):case['story']+=' 候选镜头时长（秒）　'+' / '.join(map(str,case['rhythm']))
    beats=(case or spec)['beats']
    title=b['title'] or spec['name']
    needs={'promo':'确定产品最有辨识度的动作，准备两个开场试剪，确认原速配乐与节拍。',
           'talk':'朗读台词。先取得实际录音和分句时间，再拍对应画面，预留试听和回答时间。',
           'demo':'留存输入、连续操作和可验证的结果。保存原始版本与修改副本，标注对照时间。'}[mode]
    stages=['核实产品与授权','开头与分镜','录制或制作画面','人声、配乐和动作声','时间线与初剪','自动审片和人工复核','交付与可编辑性']
    lines=[title,spec['name'],b['goal'],needs,spec['direction']]
    if case:
        lines.extend(['参考方法　'+case['title'],case['story'],case['visual'],case['sound'],case['check'],case['avoid']])
        if case.get('film'):
            lines.append('原案例复看　'+'　'.join(f'{t//60}:{t%60:02d} {topic}' for t,topic in case['film']['chapters']))
            lines.append('按新素材重新安排镜头，不套用原片时间码。')
    lines+=['','镜头任务']+[f'{i+1}　{s}' for i,s in enumerate(beats)]+['','原始文字']+b['script']
    lines+=['','需要核对的素材']+[n for n in [*b['video'],b['music'],b['voice'],b['endingFile'],*b['extras']] if n]
    lines+=['','制作步骤']+['□　'+x for x in stages]+['','精确剪辑前请先核对真实画面和声音，示例时码不用于新片。']
    out.mkdir(parents=True,exist_ok=False)
    (out/'导演单.txt').write_text('\n'.join(lines),'utf-8-sig')
    write(out/'分镜.json',dict(format='MULIGHT-STORY-1',brief=b,case=case,stages=stages,
        shots=[dict(intent=s,source='',evidence='',sound='',start=None,frames=None) for s in beats]))
    print(out/'导演单.txt')

def build(planfile,target):
    import soundlib
    from studio_review import probe
    p=planfile.resolve(strict=True)
    data=read(p)
    if data.get('format')=='MULIGHT-CREATIVE-1':raise ValueError('请先设计分镜与选段，再提交剪辑清单')
    cfg=data['creative'];mode=cfg['mode'];sel=cfg.get('caseId','')
    if sel and not any(c['mode']==mode and c['id']==sel for c in read(LIB/'cases.json')):
        raise ValueError('案例与模式不匹配')
    if target.suffix!='.mulight' or target.exists():raise ValueError('目标需为新的 .mulight 文件')
    clips=data['clips'];events=data.get('effects',[])
    cache={};cap=0
    def inspect(name):
        path=(p.parent/name).resolve(strict=True)
        if not path.is_file() or path.suffix.lower() not in ('.mp4','.mov','.webm','.m4v','.wav','.mp3','.m4a','.ogg','.flac','.aac'):
            raise ValueError('清单中需要本地音视频文件')
        if path not in cache:cache[path]=probe(path)
        return cache[path]
    for c in clips:
        video,audio,rate,d=inspect(c['file'])
        if (c['track']=='V1' and not video) or ((c['track']!='V1' or c.get('original_audio')) and not audio):
            raise ValueError('轨道没有对应的音画流')
        if c.get('in_seconds',0)+c['frames']*c.get('rate',1)/30>d+.035:raise ValueError('选段超出源文件')
        cap=max(cap,c['start']+c['frames'])
    if cfg.get('ending')=='custom':
        v,a,r,d=inspect(cfg['card']['file'])
        if not v or bool(a)!=cfg['card']['audio'] or cfg['card']['frames']/30>d+.01:
            raise ValueError('自有片尾实际时长或音轨与设置不一致')
    if events:
        bank=Path(os.environ.get('MULIGHT_SOUND_BANK',ROOT/'assets'/'sounds'))
        catalog=soundlib.load(bank)
        for cue in events:
            item=catalog[cue['id']]
            frame=timeline.number(cue['frame'],0,cap-1,True)
            # Align the audible anchor, not the start of the file, to the chosen action.
            start=max(0,math.ceil(frame-30*item['anchor']))
            offset=item['anchor']-(frame-start)/30
            length=min(math.floor((item['duration']-offset)*30),cap-start,cue.get('frames',cap))
            if length<=frame-start:raise ValueError('音效片段太短，无法覆盖动作')
            clips.append(dict(track='A3',file=str(soundlib.path_of(bank,item)),start=start,frames=length,
                              in_seconds=max(0,offset),db=cue.get('db',-8),fade_out=min(.06,length/60)))
    print(timeline.build(p,target,data))
    print(target)
def render(project,out,action='render'):
    import multi,studio_review
    if not project.is_file():raise ValueError('工程不存在')
    if not studio_review.project_data(project)['clips']:raise ValueError('没有可渲染片段')
    out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory() as folder:
        page=Path(folder)/'bench.html'
        page.write_text(multi.workbench(),'utf8')
        subprocess.run(['node',str(ROOT/'scripts/render_timeline.cjs'),str(page),str(project.resolve()),str(out.resolve()),action],
                       check=True,timeout=1250)
    if action=='capture':
        print(out/'操作记录.json');return 0
    film=next(out.glob('master.*'))
    return subprocess.call([sys.executable,'-B','-X','utf8',str(ROOT/'scripts/studio_review.py'),
                            str(film),'--project',str(project),'--out',str(out/'自动审片')])
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['plan','build','render','capture'])
    parser.add_argument('input',type=Path);parser.add_argument('out',type=Path)
    q=parser.parse_args()
    try:
        if q.action=='capture':return render(q.input,q.out,'capture')
        return dict(plan=plan,build=build,render=render)[q.action](q.input,q.out)
    except (ValueError,KeyError,IndexError,TypeError,subprocess.SubprocessError,OSError,ImportError) as e:
        print('任务未完成',str(e)[:400] or '请检查输入参数或制作单',file=sys.stderr)
        return 1
if __name__=='__main__':raise SystemExit(main())
