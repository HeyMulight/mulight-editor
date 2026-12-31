"""Local production log and review. The viewer uses relative hashed filenames for audio."""
import contextlib, hashlib, json, os, time, uuid
from draft import TEMPLATES, read_json
from pathlib import Path

def atom(path,data):
    temp=path.with_name('.stage-'+uuid.uuid4().hex)
    try:
        temp.write_bytes(data)
        for attempt in range(4):
            try:os.replace(temp,path);break
            except PermissionError:
                if attempt==3:raise
                time.sleep(.05)
    finally:temp.unlink(missing_ok=True)

def template(p):
    atom(p/'制作监看.html',(TEMPLATES/'desk'/'monitor.html').read_bytes())

def launcher(project):
    """Bind new shortcuts to the actual skill, including a project-local installation."""
    import sys
    raw=(TEMPLATES/'launch.cmd').read_text('utf8')
    here=TEMPLATES.parent/'scripts'/'muguang.py'
    def batch(path):
        return str(path).replace('%','%%')
    entry=batch(here)
    for base in here.parents:
        if base.name=='.agents' and Path(project).resolve().is_relative_to(base.parent):
            entry='%~dp0'+batch(os.path.relpath(here,Path(project).resolve()))
            break
    lines=['if exist "'+entry+'" set "ENTRY='+entry+'"',
           'if exist "'+batch(sys.executable)+'" set "PYEXE='+batch(sys.executable)+'"']
    raw=raw.replace('setlocal\n','setlocal DisableDelayedExpansion\n',1)
    raw=raw.replace('if not exist "%PYEXE%"', '\n'.join(lines)+'\nif not exist "%PYEXE%"',1)
    return raw.replace('\n','\r\n').encode('utf8')


def begin(p,launch=False):
    template(p)
    if os.name=='nt':
        atom(p/'启动沐光联动.cmd',launcher(p))
    emit(p,1,'已创建制作任务',reset=True)
    if launch:
        import webbrowser
        webbrowser.open((p/'制作监看.html').as_uri())

def emit(p,stage,msg,reset=False,**fields):
    f=p/'制作状态.json'
    doc=read_json(f) if f.is_file() and not reset else {'history':[]}
    was_idle=doc.get('phase') in ('error','review','done')
    doc.update(fields,stage=stage,message=msg,phase=fields.get('phase','running'))
    now=time.strftime('%Y-%m-%d %H:%M:%S')
    if not doc['history'] or doc['history'][-1][1]!=msg:
        doc['history']=(doc['history']+[[now,msg,stage]])[-4096:]
    doc['seq']=int(doc.get('seq',0))+1
    buf=json.dumps(doc,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<',r'\u003c').encode()
    atom(f,buf)
    if fields.get('phase','running')=='running' and (reset or doc['seq']==1 or was_idle):
        with contextlib.suppress(OSError,ValueError,RuntimeError):
            from history_panel import announce
            announce(p)
    atom(p/'制作进度.js',b'window.mlUpdate('+buf+b');')

@contextlib.contextmanager
def watch(p):
    try:yield
    except Exception as e:
        if (p/'制作状态.json').exists():
            with contextlib.suppress(Exception):
                d=read_json(p/'制作状态.json')
                if d['phase']=='running':emit(p,d['stage'],'步骤暂停，检查控制台报错后再继续',phase='error')
        raise

def signature(st,plan):
    return hashlib.sha256(json.dumps([st,plan],ensure_ascii=False,sort_keys=True,allow_nan=False).encode()).hexdigest()

def describe(st):
    from picture import artwork
    v=st['video']
    return dict(project=st['id'],fps=v['fps'],duration=v['n']/48000,shots=[0]+[k/v['fps'] for k in v.get('shots',[])],
                linked=st['linked'],size=[v['width'],v['height']],rev=st['rev'],picture=True,strip=artwork(st,'strip.jpg'))

def items(st):
    return [dict(at=round((c['s']+c['mark'])/48000,6),name=c['name'],lab=c['lab'],start=c['s']/48000,role=c.get('role','音效'),
                 why=str(c.get('why',''))[:120],wav=st['sources'][c['buf']],mute=c['mute'],id=c['id'])
            for c in st['data']['clips'] if c['tr']==2 and c.get('lab')!='NAT']

def review(p,st,plan):
    from picture import design
    import copy
    shadow=copy.deepcopy(st)
    emit(p,3,'准备逐条试听',**describe(st),cues=[],total=len(plan))
    design(p,shadow,plan,notify=True)
    atom(p/'拟音方案.json',json.dumps(plan,ensure_ascii=False,allow_nan=False).encode())
    emit(p,3,f'待复核 · {len(plan)} 个声音落点',phase='review',signature=signature(st,plan),
         cues=items(shadow),plan=plan,**describe(st))

def decisions(p,body):
    st=read_json(p/'工程.json')
    plan=read_json(p/'拟音方案.json')
    if st['rev']!=0 or body.get('id')!=st['id'] or body.get('signature')!=signature(st,plan):
        raise ValueError('方案已变化，刷新页面重新核对')
    keep=body.get('keep')
    if not isinstance(keep,list) or not all(type(i) is int and 0<=i<len(plan) for i in keep) or keep!=sorted(set(keep)):
        raise ValueError('仅可勾选本次建议的落点')
    return [plan[i] for i in keep]

def finished(p,st,report):
    if not (p/'制作监看.html').exists():template(p)
    info=describe(st)
    rows=items(st)
    title=report.get('draft','')
    msg='已生成独立分轨草稿，尚未导入剪映'
    hint=st.get('delivery_hint','')
    if hint:hint+=' 确认目录后，告诉 Codex「把这个工程同步到剪映」。'
    if st['linked']:
        binding=read_json(p/'联动.json') if (p/'联动.json').is_file() else {}
        status=read_json(p/'联动状态.json') if (p/'联动状态.json').is_file() else {}
        verified=(binding.get('ml')==st['id'] and binding.get('base')==st['rev'] and binding.get('title')==title and status.get('code')=='ok')
        if verified:
            msg='分轨草稿已写入剪映本地目录'
            hint='在剪映首页的本地草稿中搜索「'+title+'」。若列表未刷新，请在保存当前工作后返回首页。'
        else:
            msg='沐光已保存，剪映写回待确认'
            hint=status.get('message','请核对草稿绑定和版本') if status.get('code')!='ok' else '请核对剪映写回状态'
    print(msg, title, hint,flush=True)
    emit(p,5,msg,draftTitle=title,draftHint=hint,
        phase='done',cues=rows,total=len(rows),plan=[],signature=None,
        stats={k:report.get(k) for k in ('effects','tracks','peakDB','rebuildMaxPCM')},**info)


def visible(ws,ident,timeout=4):
    """Read an actual viewer heartbeat. Never select or create a project."""
    import http.client, re
    from urllib.parse import urlsplit
    import history_panel as hp
    if not re.fullmatch('[0-9a-f]{24}',ident):return False
    config=ws/'work/mulight-codex/panel.json'
    url=hp.read(config).get('url','')
    if isinstance(url,str) and re.fullmatch(r'http://127\.0\.0\.1:[1-9][0-9]{0,4}/[a-f0-9]{40}/',url):
        link=url+'projects/'+ident+'/'
        loc=urlsplit(link)
        deadline=time.monotonic()+timeout
        while True:
            conn=None
            try:
                conn=http.client.HTTPConnection('127.0.0.1',loc.port,timeout=1)
                conn.request('GET',loc.path+'visibility')
                response=conn.getresponse()
                if response.status!=200:break
                if json.loads(response.read(256)).get('visible') is True:
                    return True
            except (OSError,ValueError,AttributeError,http.client.HTTPException):break
            finally:
                if conn:conn.close()
            if time.monotonic()>=deadline:break
            time.sleep(.25)
    return False

def require_visible(project, *, timeout=4):
    """Check that the correct viewer has painted a snapshot before editing."""
    import sys
    import history_panel as hp
    p=Path(project).resolve()
    if p.parent.name!='outputs':raise SystemExit('请指定所属工作区 outputs 下的工程。')
    ws=p.parent.parent
    if visible(ws,hp.identifier(p),timeout):
        print('MONITOR_VISIBLE',p.name,flush=True)
        return
    print('MONITOR_REQUIRED 请先在持续会话运行以下命令，并在可见内置浏览器打开 CODEX_MONITOR 后再试。',flush=True)
    print('"'+sys.executable+'" -B -X utf8 "'+str(Path(__file__).with_name('codex_studio.py'))+'" --serve --workspace "'+str(ws)+'" --monitor "'+str(p)+'"',flush=True)
    raise SystemExit('未检测到本工程可见的制作监看，尚未开始剪辑。')

def visibility_options(parser):
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--require-monitor',action='store_true',help='确认本次制作监看可见后再开剪')
    group.add_argument('--no-monitor',action='store_true',help='用户选择不显示监看或用于无界面批处理')

def before_edit(p,args):
    if args.require_monitor or (not args.no_monitor and p.parent.name=='outputs' and
            (os.getenv('CODEX_THREAD_ID') or os.getenv('CODEX_SESSION_ID'))):
        require_visible(p)


if __name__=='__main__':
    import argparse
    ap=argparse.ArgumentParser(description='检查 Codex 制作监看当前是否可见')
    ap.add_argument('--workspace',type=Path,required=True)
    ap.add_argument('--check-visible',required=True)
    args=ap.parse_args()
    if not visible(args.workspace.resolve(strict=True),args.check_visible):
        raise SystemExit('MONITOR_REQUIRED 请切回本对话并显示对应的制作监看')
    print('MONITOR_VISIBLE',args.check_visible,flush=True)
