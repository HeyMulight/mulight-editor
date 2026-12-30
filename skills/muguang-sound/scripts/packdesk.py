"""Local Remotion workbench for an existing MuLight project."""
import argparse,json,sys,base64,shutil,os,subprocess,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
lib=here if (here/'pack.html').exists() else here.parent/'assets'/'packaging'
def data(fn):return json.loads(Path(fn).read_text('utf-8-sig'))
def put(file,content):
    from tempfile import NamedTemporaryFile
    with NamedTemporaryFile(dir=file.parent,delete=False) as tmp:
        tmp.write(content if type(content)==bytes else content.encode('utf8'))
    os.replace(tmp.name,file)
from rhythmdesk import adjust,library
def hooks(html):
    if 'id="ml-pack-style"' in html:return adjust(html)
    from visual import inject
    html=inject(html,lib)
    return adjust(html.replace('</body>',(lib/'hooks.html').read_text('utf8')+'\n</body>'))
def setup(p,master,params=None,replace=False,*,assets_only=False):
    state=data(p/'工程.json')
    vid=state['video']
    if not 1<=master<=state['rev']:raise ValueError('母片版本不存在')
    source=p/'revisions'/('v%03d'%master)/'预览.mp4'
    check=data(source.with_name('工程.json'))
    if not source.is_file() or check['id']!=state['id'] or any(vid[k]!=check['video'][k] for k in ['width','height','frames','fps']):raise ValueError('母片与工程不匹配')
    folder=p/'包装'
    initial=folder/'timing.json'
    if params and initial.exists() and not replace and data(params)!=data(initial):raise ValueError('已有包装时间线，请先合并改动')
    job=data(params or initial) if params or initial.exists() else dict(format='mulight.remotion/1',name=state['title'],width=vid['width'],height=vid['height'],frames=vid['frames'],fps=vid['fps'],titles=[],lines=[])
    if job.get('format')!='mulight.remotion/1' or any(job[k]!=vid[k] for k in ['width','height','frames','fps']) or job.get('project',state['id'])!=state['id'] or job.get('revision',state['rev'])!=state['rev']:raise ValueError('工程、版本、尺寸或时长不符')
    job.pop('project',None);job.pop('revision',None)
    folder.mkdir(exist_ok=True)
    packet=dict(job=job,project=state['id'],rev=state['rev'],desk='../沐光剪辑台.html#desk',master='../'+source.relative_to(p).as_posix())
    if (folder/'底片.mp4').is_file():packet['master']='./底片.mp4'
    page=(lib/'pack.html').read_text('utf8').replace('__SEED__',json.dumps(packet,ensure_ascii=False).replace('<',r'\u003c')).replace('<script src="panel.js">','<script src="font.js"></script><script src="panel.js">')
    for file in ['panel.js','public/OFL.txt']:
        put(folder/Path(file).name,(lib/file).read_bytes())
    put(folder/'font.js',b"window.odfont='data:font/otf;base64,"+base64.b64encode((lib/'public/Black.otf').read_bytes())+b"';")
    if params or not initial.exists():put(initial,json.dumps(job,ensure_ascii=False,indent=2))
    put(folder/'编辑.html',page)
    put(folder/'关联.json',json.dumps(dict(master=master,project=state['id'],rev=state['rev'])))
    refs=data(folder/'参考片.json') if (folder/'参考片.json').is_file() else []
    library(p,lib,state,refs)
    from visual import init
    init(p,lib,packet)
    if assets_only:return
    desk=p/'沐光剪辑台.html'
    page=desk.read_text('utf8')
    if 'id="ml-track-tools"' not in page:
        new=hooks(page)
        assert 'id="ml-pack-style"' in new
        put(desk,new)
    print('已接入',state['title'],'R'+str(state['rev']),len(job['titles']),len(job['lines']))

def web_asset(p,key):
    """Serve code only from installed assets, never from a project's scripts."""
    if key in ('panel.js','overlay.js','editor.js','editor.css'):
        path=(lib/'rhythm' if key.startswith('editor.') else lib)/key
        return ('text/css' if key.endswith('css') else 'text/javascript'),path.read_bytes()
    if key=='font.js':
        return 'text/javascript',b"window.odfont='data:font/otf;base64,"+base64.b64encode((lib/'public/Black.otf').read_bytes())+b"';"
    if key not in ('seed.js','编辑.html','参考片库.html'):return None
    state=data(p/'工程.json');v=state['video'];rev=int(state['rev'])
    f=p/'包装'
    def meta(name,default):
        path=f/name
        if not path.is_file():return default
        if path.resolve()!=path or path.stat().st_size>16*1024**2:raise ValueError('包装文件无效')
        return data(path)
    def encode(d):return json.dumps(d,ensure_ascii=False,allow_nan=False).replace('<',r'\u003c')
    if key=='参考片库.html':
        src=lib/'rhythm'
        obj=dict(base=data(src/'library.json'),assets=meta('参考片.json',[]),title=state['title'],fps=v['fps'],frames=v['frames'],bounds=[0,*v.get('shots',[])],src='../revisions/v%03d/预览.mp4'%rev)
        obj['bounds'].append(v['frames'])
        page=(src/'library.html').read_text('utf8').replace('__LIBRARY__',encode(obj)).replace('/*ANALYZER*/',(lib.parent/'studio'/'analyze.js').read_text('utf8')).replace('/*CONTROLLER*/',(src/'library.js').read_text('utf8'))
        return 'text/html; charset=utf-8',page.encode()
    job=meta('timing.json',dict(format='mulight.remotion/1',name=state['title'],width=v['width'],height=v['height'],frames=v['frames'],fps=v['fps'],titles=[],lines=[]))
    binding=meta('关联.json',{})
    if binding.get('project',state['id'])!=state['id'] or any(job[k]!=v[k] for k in ('fps','width','height','frames')):raise ValueError('包装工程不匹配')
    base=int(binding.get('master',rev))
    if not 1<=base<=rev:raise ValueError('底片无效')
    src='包装/底片.mp4' if (f/'底片.mp4').is_file() else 'revisions/v%03d/预览.mp4'%base
    if key=='seed.js':
        obj=dict(names=meta('镜头.json',[]),job=job,master=src,thumbs=meta('预览帧.json',[]))
        return 'text/javascript',('window.ML_PACK='+encode(obj)+';').encode()
    packet=dict(job=job,project=state['id'],rev=rev,desk='../沐光剪辑台.html#desk',master='../'+src)
    page=(lib/'pack.html').read_text('utf8').replace('__SEED__',encode(packet)).replace('<script src="panel.js">','<script src="font.js"></script><script src="panel.js">')
    return 'text/html; charset=utf-8',page.encode()
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('project',type=Path);ap.add_argument('--base',type=int)
    ap.add_argument('--params',type=Path);ap.add_argument('--replace',action='store_true')
    args=ap.parse_args()
    p=args.project.resolve(strict=True)
    bind=p/'包装/关联.json'
    master=args.base or (data(bind)['master'] if bind.is_file() else data(p/'工程.json')['rev'])
    setup(p,master,args.params,args.replace)
