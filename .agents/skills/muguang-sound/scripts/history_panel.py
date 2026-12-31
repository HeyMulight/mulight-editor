"""Read-only project index and media transport for the Codex loopback panel."""
import hashlib, json, os, re, tempfile, time
from pathlib import Path
from urllib.parse import unquote, urlsplit

ASSETS=Path(__file__).resolve().parents[1]/'assets'
JSON='application/json; charset=utf-8'
HTML='text/html; charset=utf-8'
MEDIA=re.compile(r'(?:media/(?:[0-9a-f]{24}\.wav|(?:picture|mu5-[0-9a-f]{24})\.mp4|(?:mu5-[0-9a-f]{24}-)?(?:cover|strip)\.jpg)|revisions/v[0-9]{3,8}/预览\.mp4|监看帧/[a-zA-Z0-9_-]{1,80}\.jpg)')
def encoded(x):
    return json.dumps(x,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<',r'\u003c').encode()
def identifier(p):
    return hashlib.sha256(os.path.normcase(p.name).encode()).hexdigest()[:24]
def plain(f):
    return f.resolve()==f and not f.is_symlink()
def read(f):
    if not f.is_file() or not plain(f) or f.stat().st_size>16*1024**2:return {}
    doc=json.loads(f.read_bytes(),parse_constant=lambda x:None)
    return doc if isinstance(doc,dict) else {}

def signal_file(workspace):
    return workspace/'work/mulight-codex/follow.json'

def announce(project):
    """Notify an open panel. Do not create a project or launch a browser."""
    p=Path(project).absolute()
    if p.parent.name!='outputs' or not plain(p):return
    card=signal_file(p.parent.parent)
    if not card.parent.is_dir() or not plain(card.parent):return
    import monitor
    monitor.atom(card,encoded(dict(id=identifier(p),event=str(time.time_ns()),name=p.name)))

def waiting_target(workspace):
    """Pick a virtual monitor path without modifying any previous project."""
    import secrets
    return workspace/'outputs'/('等待素材 · '+secrets.token_hex(5))

def target(workspace,where):
    p=Path(os.path.abspath(where))
    if p.parent!=workspace/'outputs' or not plain(p) or (p.exists() and not p.is_dir()):
        raise ValueError('监看工程应在工作区 outputs 下一级，不接受链接或外部路径')
    announce(p)
    return identifier(p)

def projects(workspace):
    base=workspace/'outputs'
    if not base.is_dir() or not plain(base):return
    for p in base.iterdir():
        try:
            if p.is_dir() and not p.name.startswith('.') and plain(p) and any((p/k).is_file() for k in ('制作状态.json','工程.json')):
                yield p
        except (OSError,RuntimeError):continue

def snapshot(p):
    state=read(p/'制作状态.json')
    st=read(p/'工程.json')
    if st.get('format')!='MU2':st={}
    if not st and not (state.get('seq') and isinstance(state.get('history'),list)):raise ValueError('工程数据不可用')
    rev=int(st.get('rev',state.get('rev',0)))
    v=st.get('video') or {}
    picture=v.get('picture','picture.mp4')
    if not re.fullmatch(r'(?:picture|mu5-[a-f0-9]{24})\.mp4',picture):raise ValueError('未知画面')
    stem=picture[:-4]+'-' if picture!='picture.mp4' else ''
    dur=round(float(v.get('frames',0))/(v.get('fps') or 1),3) or state.get('duration',0)
    preview=p/f'revisions/v{rev:03d}/预览.mp4'
    ready=preview.is_file() and plain(preview)
    cover=p/'media'/(stem+'cover.jpg')
    history=state.get('history',[])
    phase=state.get('phase','done' if ready else 'archive')
    if not state:
        import monitor
        state=dict(phase=phase,seq=1,history=[],stage=5 if ready else 1,rev=rev,linked=bool(st.get('linked')),
                   message='旧工程 · 未保存制作日志',duration=dur,picture=ready or (p/'media'/picture).is_file(),
                   cues=monitor.items(st),shots=[0]+[i/v['fps'] for i in v.get('shots',[])],strip=stem+'strip.jpg')
        if v.get('fps') and v.get('width'):state.update(fps=v['fps'],size=[v['width'],v['height']])
    state['pictureFile']=picture
    stamp=max((p/name).stat().st_mtime for name in ('制作状态.json','工程.json') if (p/name).is_file() and plain(p/name))
    title=str(st.get('title') or p.name)[:120]
    card=dict(id=identifier(p),title=title,folder=p.name,updated=int(stamp*1000),phase=phase,rev=rev,
              seconds=dur,count=len(history),message=str(state.get('message',''))[:160],
              cover=cover.name if cover.is_file() and plain(cover) else '',ready=ready,
              edit=ready and (p/'沐光剪辑台.html').is_file(),review=ready and (p/'审片台.html').is_file())
    return card,state,st

def library(workspace):
    rows=[]
    for p in projects(workspace):
        try:rows.append(snapshot(p)[0])
        except (OSError,ValueError,TypeError,KeyError,IndexError,AttributeError,RuntimeError,OverflowError):continue
    return sorted(rows,key=lambda row:row['updated'],reverse=True)

def render_page(p,st,key):
    # Never execute a saved project's HTML or JavaScript on the panel origin.
    from render import desk,validate
    if not st or st['format']!='MU2':raise ValueError('缺少工程')
    rev=int(st['rev'])
    report=read(p/f'revisions/v{rev:03d}/校验.json')
    for name in ['media','包装','联动.json','联动状态.json','核对记录.json','包装/关联.json','代码视频.mu6.json',
                 f'revisions/v{rev-1:03d}/工程.json',f'revisions/v{rev:03d}/预览.mp4']:
        if not plain(p/name):raise ValueError('不能读取外部文件')
    for name in st['sources']:
        if not re.fullmatch('[a-f0-9]{24}[.]wav',name) or not plain(p/'media'/name):raise ValueError('素材路径无效')
    if key=='审片台.html':
        import screening
        # Use cached review thumbnails as data only.
        doc=(p/key)
        data=None
        if doc.is_file() and plain(doc) and doc.stat().st_size<32000000:
            s=doc.read_text('utf8')
            marker="V=$('v'),data="
            if marker in s:
                data=json.JSONDecoder().raw_decode(s.split(marker,1)[1])[0]
        if not data or data.get('project')!=st['id'] or data['versions'][0]['id']!=f'v{rev:03d}':
            data={'project':st['id'],'versions':[screening.edition(p,st)]}
        for version in data['versions']:
            if not re.fullmatch(r'v\d{3,8}',version['id']):raise ValueError('无效版本')
            version['file']='revisions/'+version['id']+'/预览.mp4'
        data['desk']='沐光剪辑台.html'
        return screening.shell(data).encode()
    validate(st,p)
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)/'desk.html'
        desk(p,st,report,out)
        return out.read_bytes()

def media(h,f):
    if not f.is_file() or not plain(f):return h.send_error(404)
    with f.open('rb') as source:
        size=os.fstat(source.fileno()).st_size
        first,last=0,size-1
        part=h.headers.get('Range')
        if part:
            m=re.fullmatch(r'bytes=([0-9]{0,15})-([0-9]{0,15})',part)
            if not m or not any(m.groups()):return h.send_error(416)
            if not m[1]:first=max(0,size-int(m[2]))
            else:first,last=int(m[1]),min(last,int(m[2] or last))
            if first>last:return h.send_error(416)
        h.send_response(206 if part else 200)
        h.send_header('Content-Type',{'.jpg':'image/jpeg','.mp4':'video/mp4','.wav':'audio/wav'}[f.suffix])
        h.send_header('Content-Length',str(last-first+1))
        if part:h.send_header('Content-Range',f'bytes {first}-{last}/{size}')
        h.send_header('Accept-Ranges','bytes')
        h.send_header('Cache-Control','private, no-store')
        h.send_header('X-Content-Type-Options','nosniff')
        h.send_header('Cross-Origin-Resource-Policy','same-origin')
        h.end_headers()
        source.seek(first)
        try:
            while first<=last:
                buf=source.read(min(512*1024,last-first+1))
                if not buf:break
                h.wfile.write(buf)
                first+=len(buf)
        except ConnectionError:pass

def handle(h,key,workspace):
    try:
        if key=='projects':return h.reply(JSON,encoded(library(workspace)))
        if key=='follow':return h.reply(JSON,encoded(read(signal_file(workspace))))
        match=re.fullmatch(r'projects/([0-9a-f]{24})/(.*)',key)
        if not match:return h.send_error(404)
        ident,path=match.groups()
        path=unquote(path.split('?',1)[0])
        if path in ('','制作监看.html'):
            return h.reply(HTML,(ASSETS/'desk/monitor.html').read_bytes())
        p=next((f for f in projects(workspace) if identifier(f)==ident),None)
        if path=='snapshot' and p is None:
            info=read(signal_file(workspace))
            if info.get('id')==ident:
                return h.reply(JSON,encoded(dict(waiting=True,title=info['name'])))
        if p is None:return h.send_error(404)
        if path.startswith('包装/'):
            if path=='包装/底片.mp4':return media(h,p/path)
            import packdesk
            asset=packdesk.web_asset(p,path[3:])
            if not asset:return h.send_error(404)
            h.package_frame=path in ('包装/编辑.html','包装/参考片库.html')
            return h.reply(*asset)
        if MEDIA.fullmatch(path):return media(h,p/path)
        card,state,st=snapshot(p)
        if path=='snapshot':return h.reply(JSON,encoded(dict(info=card,state=state)))
        if path=='latest.js':
            return h.reply('text/javascript',b'window.MULIGHT_REV='+encoded(dict(id=st['id'],rev=st['rev']))+b';')
        if path in ('审片台.html','沐光剪辑台.html') and card['ready']:
            return h.reply(HTML,render_page(p,st,path))
        h.send_error(404)
    except (ConnectionError,BrokenPipeError):return
    except (OSError,ValueError,TypeError,KeyError,IndexError,AttributeError,RuntimeError,OverflowError,AssertionError) as exc:
        print('Project page unavailable:',type(exc).__name__,str(exc)[:140],flush=True)
        h.send_error(409)

