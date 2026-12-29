"""MU6 local template scanner and shared Canvas/WebCodecs renderer.
Only browser the script starts is a private headless instance for its own local HTML.
"""
import argparse,base64,json,os,secrets,shutil,subprocess,sys,tempfile,threading,time
from pathlib import Path
from http.server import HTTPServer,BaseHTTPRequestHandler
from picture import info,ff,run,TEMPLATES
from draft import read_json
from bridge import require,atomic,filehash
ROOT=TEMPLATES/'studio'
def dump(x):
    return json.dumps(x,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<',r'\u003c')
def default():
    def obj(kind,name,x,y,w,h,color,**kwargs):
        return dict(type=kind,name=name,x=x,y=y,w=w,h=h,size=kwargs.pop('size',9),color=color,
                    start=0,end=3.2,opacity=1,scale=1,rotation=0,motion=kwargs.pop('motion','rise'),keys=kwargs.pop('keys',[]),**kwargs)
    mint='#bdf77a';paper='#f5f7fa';muted='#a4b5c4'
    scenes=[]
    for i,(title,sub) in enumerate([('每一帧，','都能修改。'),('换个数字。','图表也能动。'),('同一套节奏，','换一部片。')]):
        layers=[
         obj('text','主标题',7,37,52,18,paper,text=title,align='left',size=12),
         obj('text','副标题',7,55,49,18,mint,text=sub,align='left',size=12),
         obj('text','顶部标识',7,11,52,6,muted,text='M U L I G H T     /     M O T I O N    0'+str(i+1),align='left',size=2.4),
         obj('shape','进度',50,85,86,.32,mint,motion='wipe'),
         obj('text','下标',7,91,73,6,muted,text='可编辑场景    /    0'+str(i+1)+'      ·      选择图层，在画面上拖动',align='left',size=2.6)]
        if i==0:
            for j in range(12):
                layers.append(obj('shape','节奏柱 '+str(j+1),62+j*2.65,48,1.6,13+j*3,mint if j%3 else paper,motion='none',
                    keys=[dict(t=0,scale=.12,ease='smooth'),dict(t=round(.75+j*.11,3),scale=1,ease='out'),dict(t=3.2,scale=.7 if j%2 else .4,ease='smooth')]))
        else:
            layers.extend([obj('chart' if i==1 else 'line','数据图表',76,62,30,22,mint,motion='none',values=[15,25,12,45,36,65,55,94]),
             obj('number','计数',76,32,30,23,paper,size=18,**{'from':0,'value':86 if i==1 else 120,'decimals':0,'suffix':'%' if i==1 else '','align':'center'})])
        scenes.append(dict(name=title+sub,duration=3.2,bg=['#101e24','#17212e','#182327'][i],transition='cut' if i!=2 else 'mix',layers=layers))
    return dict(format='MU6',width=1920,height=1080,fps=30,name='动态排版练习',scenes=scenes)

def page(project=None,batch=False):
    text=(ROOT/'studio.html').read_text('utf8')
    scripts=['film','analyze','export','batch' if batch else 'editor']
    js='\n'.join((ROOT/(name+'.js')).read_text('utf8') for name in scripts)
    return text.replace('/*ENGINE6*/',js).replace('/*PROJECT6*/',dump(project if project is not None else default()))

def plugin(p,st):
    file=p/'代码视频.mu6.json'
    pack=None
    history=p/'代码历史'
    candidates=[file]
    if history.is_dir() and history.resolve()==p.resolve()/'代码历史':
        candidates+=sorted(history.glob('*.json'),key=lambda x:x.stat().st_mtime_ns,reverse=True)
    for file in candidates:
        if not file.is_file() or file.is_symlink():continue
        require(file.stat().st_size<320*1024**2,'代码工程超过内嵌上限，使用独立工作台')
        stored=read_json(file)
        if stored.get('bound')==st['id'] and stored.get('visual')==st['video'].get('picture','picture.mp4'):
            pack=stored['project']
            break
    payload=base64.b64encode(page(pack).encode()).decode('ascii')
    return (ROOT/'launch.js').read_text('utf8').replace('/*STUDIO64*/',payload)

def browser():
    for path in [os.getenv('MULIGHT_BROWSER',''),shutil.which('google-chrome'),shutil.which('chromium'),shutil.which('msedge'),
                 'C:/Program Files/Google/Chrome/Application/chrome.exe',
                 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe']:
        if path and Path(path).is_file():return path
    raise ValueError('请设置 MULIGHT_BROWSER 指向支持 H.264 的 Chrome 或 Edge')

def batch(task,extra=None,timeout=600):
    """One-use capability URL. Serve only supplied bytes, never disk paths or external pages."""
    token='/'+secrets.token_hex(24)+'/'
    resources={token:page(task,True).encode(),**{token+k:v for k,v in (extra or {}).items()}}
    done=threading.Event();result={}
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path not in resources:return self.send_error(404)
            data=resources[self.path]
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8' if self.path==token else 'application/octet-stream')
            self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src blob:; media-src blob:; frame-ancestors 'none'")
            self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        def do_POST(self):
            if self.path not in (token+'result',token+'error'):return self.send_error(404)
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=1_700_000_000:return self.send_error(413)
            data=self.rfile.read(size)
            if len(data)!=size:return self.send_error(400)
            result[self.path[len(token):]]=data
            self.send_response(204);self.end_headers();done.set()
    with tempfile.TemporaryDirectory(prefix='mu6-render-',ignore_cleanup_errors=True) as profile,HTTPServer(('127.0.0.1',0),Handler) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        args=[browser(),'--headless','--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions',
              '--disable-background-networking','--disable-component-update','--disable-background-timer-throttling',
              '--user-data-dir='+profile,f'http://127.0.0.1:{server.server_port}'+token]
        proc=subprocess.Popen(args,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        try:
            start=time.monotonic()
            while not done.wait(.25):
                require(proc.poll() is None,'本地渲染进程已退出，请核对浏览器')
                require(time.monotonic()-start<timeout,'本地渲染超时，请缩短片段或检查浏览器编码支持')
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:proc.wait(5)
                except subprocess.TimeoutExpired:proc.kill();proc.wait()
            server.shutdown();thread.join(3)
        if 'error' in result:raise ValueError(result['error'].decode('utf8','replace'))
        data=result['result']
        if task['op']=='render':
            require(data[4:8]==b'ftyp','视频封装未完成');return data
        return json.loads(data)

def scan(file,threshold=1.):
    m=info(file);fps=m['fps']
    require(10<=fps<=60 and not m['rotate'],'请先转为方向正确的 10–60 fps 恒帧率参考片')
    raw=run('-i',file,'-an','-vf','scale=64:36:flags=area','-vsync',0,'-frames:v',36001,'-pix_fmt','rgb24','-f','rawvideo','pipe:1')
    n=len(raw)//(64*36*3)
    require(2<=n<=36000 and n/fps<=1200,'一次最多分析 36000 帧、20 分钟')
    f=min(1,1920/max(m['width'],m['height']),1080/min(m['width'],m['height']))
    spec=dict(width=max(160,round(m['width']*f/2)*2),height=max(160,round(m['height']*f/2)*2),fps=fps,duration=n/fps)
    extra={'frames':raw}
    if m['audio']:extra['sound']=run('-i',file,'-vn','-t',n/fps,'-ac',1,'-ar',16000,'-f','f32le','pipe:1')
    return batch(dict(op='analyze',info=spec,audio=m['audio'],threshold=threshold),extra)

def pack(t,files,titles,name):
    media={};ids=[];total=0
    for i,file in enumerate(files):
        kind={'.mp4':'video/mp4','.webm':'video/webm','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png'}.get(file.suffix.lower())
        require(kind and file.is_file(),'不支持的素材')
        total+=file.stat().st_size
        require(total<=200*1024**2,'嵌入素材上限 200 MiB，请先按分镜裁出实际用到的片段')
        key='clip%03d'%(i+1)
        ids.append(key);media[key]='data:'+kind+';base64,'+base64.b64encode(file.read_bytes()).decode('ascii')
    film=batch(dict(op='make',template=t,ids=ids,titles=titles,name=name))
    return dict(format='MU6-PACK',film=film,data=media)

def film(project):return project.get('film',project)
def render(project,out,audio=None):
    from tempfile import TemporaryDirectory
    d=film(project);n=round(sum(s['duration'] for s in d['scenes'])*d['fps'])
    require(not out.exists(),'目标文件已存在，请使用新的输出名')
    require(not any(out.with_suffix(s).exists() for s in ('.shots.json','.mu6-manifest.json')),'同名分镜或校验表已存在，请使用新的输出名')
    out.parent.mkdir(parents=True,exist_ok=True)
    payload=batch(dict(op='render',project=project),timeout=1800)
    with TemporaryDirectory() as temp:
        root=Path(temp);v=root/'picture.mp4';v.write_bytes(payload)
        measured=info(v)
        require(measured['width']==d['width'] and measured['height']==d['height'] and abs(measured['fps']-d['fps'])<.05,'输出规格错误')
        check=run('-i',v,'-vf','scale=2:2','-vsync',0,'-pix_fmt','gray','-f','rawvideo','pipe:1')
        require(len(check)==n*4,'输出帧数不符')
        dst=root/'final.mp4'
        if audio:
            run('-i',v,'-i',audio,'-map','0:v:0','-map','1:a:0','-af','apad','-t',n/d['fps'],'-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',dst)
        else:run('-i',v,'-c','copy','-movflags','+faststart',dst)
        atomic(out,dst.read_bytes())
    times=[];t=0
    for s in d['scenes'][:-1]:
        t+=s['duration'];times.append(round(t,6))
    atomic(out.with_suffix('.shots.json'),dump(times).encode())
    atomic(out.with_suffix('.mu6-manifest.json'),dump(dict(frames=n,width=d['width'],height=d['height'],fps=d['fps'],sha256=filehash(out))).encode())
    return n

def attach(p,project,expected=None):
    import muguang as m
    with m.locked(p):
        st=m.read(p);v=st['video'];d=film(project)
        require(expected is None or st['rev']==expected,'出现新的修订，请先核对时间线')
        spec=batch(dict(op='validate',project=project))
        require(v['width']==d['width'] and v['height']==d['height'] and abs(v['fps']-d['fps'])<.005 and abs(spec['duration']-v['n']/48000)<=1/v['fps'],'工程时长、帧率或画幅不匹配')
        name=p/'代码视频.mu6.json'
        if name.exists():
            folder=p/'代码历史';folder.mkdir(exist_ok=True)
            backup=folder/(filehash(name)[:24]+'.json')
            if not backup.exists():shutil.copyfile(name,backup)
        snapshot=dict(bound=st['id'],visual=v.get('picture','picture.mp4'),project=project)
        data=dump(snapshot).encode()
        require(len(data)<320*1024**2,'内嵌工程过大，请使用独立工作台')
        with m.staging(p) as tmp:
            old=name.read_bytes() if name.exists() else None
            try:
                atomic(name,data)
                report=read_json(m.bridge.revpath(p,st['rev'])/'校验.json')
                m.desk(p,st,report,tmp/'page')
                os.replace(tmp/'page',p/'沐光剪辑台.html')
            except Exception:
                if old is not None:atomic(name,old)
                else:name.unlink(missing_ok=True)
                raise

def revise(p,project,rev,identity):
    """Render code edits, then send only changed frame ranges through V5 acceptance."""
    import muguang as m,feedback,uuid
    st=m.read(p);v=st['video'];old=read_json(p/'代码视频.mu6.json')
    if old.get('visual')!=m.visual(st):
        for file in sorted((p/'代码历史').glob('*.json'),key=lambda x:x.stat().st_mtime_ns,reverse=True):
            if file.is_symlink() or not file.resolve().is_relative_to(p.resolve()):continue
            previous=read_json(file)
            if previous.get('visual')==m.visual(st) and previous.get('bound')==st['id']:
                old=previous;break
    require(identity==old['bound']==st['id'] and rev==st['rev'] and old['visual']==m.visual(st),'来源或版本已变，停止修订')
    prev=old['project'];a=film(prev);d=film(project)
    require(len(d['scenes'])==len(a['scenes']) and all(a[k]==d[k] for k in ('fps','width','height')),'画幅或分镜数变化，请重新编排')
    require(all(x['duration']==y['duration'] for x,y in zip(a['scenes'],d['scenes'])),'镜头时长改变，请先对齐音画')
    fps=v['fps'];elapsed=0;ranges=[]
    for i,(x,y) in enumerate(zip(a['scenes'],d['scenes'])):
        start=round(elapsed*fps);elapsed+=y['duration'];stop=round(elapsed*fps)
        changed=x!=y or any(prev.get('data',{}).get(l['asset'])!=project.get('data',{}).get(l['asset']) for l in y['layers'] if l['type']=='media')
        if changed:
            if i+1<len(d['scenes']) and d['scenes'][i+1]['transition'] in ('slide','mix'):
                stop+=round(min(.38,d['scenes'][i+1]['duration']*.32)*fps)+1
            if ranges and start<=ranges[-1][1]:
                ranges[-1][1]=max(stop,ranges[-1][1]);ranges[-1][2].append(i+1)
            else:ranges.append([start,stop,[i+1]])
    require(ranges and len(ranges)<=24,'未检测到画面变更，或超过 24 个非连续区间')
    folder=p/'返修素材';folder.mkdir(exist_ok=True)
    require(folder.resolve()==p.resolve()/'返修素材','素材目录异常')
    src=folder/('mu6-'+uuid.uuid4().hex[:16]+'.mp4')
    require(render(project,src)==v['frames'],'输出帧数变化，已停止')
    items=[]
    for index,(lo,hi,ids) in enumerate(ranges):
        items.append(dict(id='V6-'+str(index+1),text='更新代码视频第 '+', '.join(map(str,ids))+' 镜',
            ops=[{'op':'picture','start':lo/fps,'end':min(hi,v['frames'])/fps,'file':src.name,'in':lo/fps}]))
    receipt=feedback.execute(p,dict(project=identity,rev=rev,items=items))
    attach(p,project,rev+1)
    return receipt

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('op',choices=['analyze','make','desk','render','validate','attach','revise'])
    parser.add_argument('--rev',type=int);parser.add_argument('--id')
    parser.add_argument('input',type=Path,nargs='?')
    parser.add_argument('-o','--out',type=Path);parser.add_argument('--audio',type=Path)
    parser.add_argument('--media',nargs='+',type=Path,default=[]);parser.add_argument('--titles',type=Path)
    parser.add_argument('--name',default='沐光场景');parser.add_argument('--threshold',default=1.,type=float)
    a=parser.parse_args()
    if a.op!='desk' and not a.input:parser.error('需要输入文件')
    if a.op!='validate' and not a.out:parser.error('需要 -o 输出路径')
    if a.op not in ('attach','revise','validate'):
        require(not a.out.exists(),'输出目标已存在，请使用新的文件名')
        a.out.parent.mkdir(parents=True,exist_ok=True)
    if a.op=='analyze':
        require(.5<=a.threshold<=2,'阈值范围 0.5–2')
        data=scan(a.input,a.threshold);print(len(data['shots']),'个镜头',len(data['hits']),'个声音重音')
    else:
        data=read_json(a.input) if a.input else default()
        if a.op=='validate':
            print(batch(dict(op='validate',project=data)));return
        if a.op=='attach':attach(a.out.resolve(),data);return
        if a.op=='revise':
            print(dump(revise(a.out.resolve(),data,a.rev,a.id)));return
        if a.op=='render':
            print(render(data,a.out,a.audio),'帧');return
        if a.op=='desk':
            atomic(a.out,page(data).encode());return
        if a.op=='make':
            titles=a.titles.read_text('utf-8-sig').splitlines() if a.titles else []
            data=pack(data,a.media,titles,a.name)
    atomic(a.out,json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False).encode())

if __name__=='__main__':main()
