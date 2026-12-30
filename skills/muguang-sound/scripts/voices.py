"""Private, local Sound role bindings. Keep this registry outside repos and projects."""
from pathlib import Path
import argparse,json,os,re,sys,tempfile

def registry():
    root = os.environ.get("MULIGHT_VOICE_DIR")
    if root:return Path(root)/'voices.json'
    return Path(os.environ.get('LOCALAPPDATA') or Path.home()/'.local/share')/'HeyMulight'/'private'/'voices.json'

def load():
    p=registry()
    if not p.exists():return {}
    data=json.loads(p.read_text('utf-8-sig'))
    if not isinstance(data,dict) or not all(isinstance(k,str) and isinstance(v,str) for k,v in data.items()):
        raise ValueError('本机声线表损坏，未覆盖')
    return data

def write(data):
    p=registry()
    p.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    with tempfile.NamedTemporaryFile('w',encoding='utf8',dir=p.parent,delete=False) as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
    os.replace(f.name,p)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('action',choices=['list','bind','lookup','unbind'])
    ap.add_argument('role',nargs='?')
    ap.add_argument('--replace',action='store_true')
    args=ap.parse_args()
    d=load()
    role=args.role
    if args.action=='list':
        print('\n'.join(sorted(d)) or '暂无本机绑定')
        return
    if not role or not re.fullmatch(r'[a-z0-9-]{2,40}',role):ap.error('请指定有效角色代码')
    if args.action=='bind':
        val=sys.stdin.readline().strip()
        if not re.fullmatch(r'[A-Za-z0-9_.:-]{6,180}',val):ap.error('需输入有效的 Sound 声线 ID')
        if role in d and val!=d[role] and not args.replace:ap.error('已有绑定，保留原配置')
        d[role]=val
        write(d)
        print(role,'已绑定')
    elif args.action=='lookup':
        if role not in d:ap.exit(1,'本机尚未绑定\n')
        print(d[role])
    elif role in d:
        del d[role]
        write(d)
        print(role,'已解除本机绑定，Sound 工作区不变')
if __name__=='__main__':main()
