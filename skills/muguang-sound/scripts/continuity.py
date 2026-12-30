"""Loopback-only workspace supervisor and revision-scoped recovery copies."""
import os,sys,json,secrets,time,threading,re,hashlib,subprocess,http.client
from urllib.parse import urlsplit
from pathlib import Path
import history_panel as hp

def atom(file,data):
    if file.resolve()!=file:raise ValueError('恢复目录不能是链接')
    file.parent.mkdir(exist_ok=True,parents=True)
    tmp=file.with_suffix('.'+secrets.token_hex(9))
    try:
        with tmp.open('xb') as f:
            f.write(hp.encoded(data));f.flush();os.fsync(f.fileno())
        os.replace(tmp,file)
    finally:
        tmp.unlink(missing_ok=True)

def endpoint(directory):
    endpoint=directory/'endpoint.json'
    state=hp.read(endpoint)
    scope=hashlib.sha256(os.path.normcase(str(directory)).encode()).hexdigest()
    if state.get('scope')==scope:
        url=state.get('url','')
        if not re.fullmatch(r'http://127\.0\.0\.1:[0-9]{4,5}/[0-9a-f]{40}/',url) or not 1024<=urlsplit(url).port<=65535:
            raise ValueError('工作区地址配置无效')
        return urlsplit(url).port,urlsplit(url).path,scope
    return 0,'/'+secrets.token_hex(20)+'/',scope

def link(workspace,script):
    # Created only in the workspace. No OS startup registration or global service.
    if os.name!='nt':return
    out=workspace/'outputs'
    if not hp.plain(out):return
    out.mkdir(exist_ok=True)
    dest=out/'打开沐光剪辑台.cmd'
    old=b'@rem Mulight local resume v1'
    if not hp.plain(dest) or (dest.exists() and (dest.stat().st_size>4096 or not dest.read_bytes().startswith(old))):return
    def arg(x):return '"'+str(x).replace('%','%%')+'"'
    data=old+b'\r\n'+('@echo off\r\nsetlocal DisableDelayedExpansion\r\nchcp 65001 >nul\r\n'+arg(sys.executable)+' -B -X utf8 '+arg(script)+' --workspace "%~dp0.." --start --open-last\r\nif errorlevel 1 pause\r\n').encode('utf8')
    if not dest.exists() or dest.read_bytes()!=data:
        tmp=out/('.entry-'+secrets.token_hex(8))
        with tmp.open('xb') as f:f.write(data)
        tmp.replace(dest)

def watch_parent():
    # If the console supervisor is stopped, its pipe closes. Do not orphan a listener.
    def eof():
        try:
            if os.name=='nt':
                # Blocking CRT reads can deadlock DLL initialisation on Windows.
                import ctypes,msvcrt
                handle=ctypes.c_void_p(msvcrt.get_osfhandle(sys.stdin.fileno()))
                while ctypes.windll.kernel32.PeekNamedPipe(handle,None,0,None,None,None):
                    time.sleep(.35)
            else:os.read(sys.stdin.fileno(),1)
        finally:os._exit(0)
    threading.Thread(target=eof,daemon=True).start()

def supervise(workspace,script,extra):
    directory=workspace/'work'/'mulight-codex'
    if not hp.plain(directory):raise ValueError('工作目录不应为链接')
    directory.mkdir(exist_ok=True,parents=True)
    lock=directory/'supervisor.lock'
    if not hp.plain(lock):raise ValueError('锁文件路径无效')
    handle=lock.open('a+b')
    try:
        handle.seek(0)
        if os.name=='nt':
            import msvcrt
            msvcrt.locking(handle.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except OSError:raise SystemExit('工作区正在恢复，请稍后从固定入口重试。')
    failures=0
    try:
        while True:
            p=subprocess.Popen([sys.executable,'-B','-X','utf8',str(script),'--workspace',str(workspace),'--child',*extra],
                stdin=subprocess.PIPE,cwd=workspace,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            start=time.monotonic();seen=False;miss=0
            try:
                while p.poll() is None:
                    try:p.wait(timeout=2);break
                    except subprocess.TimeoutExpired:pass
                    try:
                        local=hp.read(directory/'endpoint.json')
                        parts=urlsplit(local['url'])
                        if not re.fullmatch(r'/[0-9a-f]{40}/',parts.path):raise ValueError()
                        conn=http.client.HTTPConnection('127.0.0.1',parts.port,timeout=1.25)
                        try:
                            conn.request('GET',parts.path+'health')
                            r=conn.getresponse()
                            ok=r.status==200 and json.loads(r.read(512))['pid']==p.pid
                        finally:conn.close()
                    except (ValueError,KeyError,OSError,http.client.HTTPException,TypeError):ok=False
                    if ok:seen=True;miss=0
                    else:miss+=1
                    if (seen and miss>=4) or (not seen and time.monotonic()-start>100):
                        print('本机服务未响应，正在恢复',flush=True);break
            finally:
                if p.poll() is None:
                    p.stdin.close()
                    try:p.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        p.terminate();p.wait(timeout=5)
            failures=0 if seen else failures+1
            if failures>=5:raise SystemExit('启动未成功，请检查端口、技能文件和目录权限。未更改工程。')
            print('正在恢复本机剪辑台',flush=True)
            time.sleep(min(2**failures,8))
    except KeyboardInterrupt:pass
    finally:handle.close()

class Resume:
    def __init__(self,workspace):
        self.ws=workspace
        self.dir=workspace/'work/mulight-codex/recovery'
        self.lock=threading.Lock()
        self.nonce=secrets.token_hex(10)
    def project(self,key):
        match=re.fullmatch('recover/([a-f0-9]{24})',key)
        if not match:raise ValueError()
        ident=match[1]
        p=next((p for p in hp.projects(self.ws) if hp.identifier(p)==ident),None)
        if p is None:raise ValueError()
        st=hp.read(p/'工程.json')
        name=hashlib.sha256(hp.encoded([ident,st['id'],st['rev']])).hexdigest()
        return ident,st,self.dir/(name+'.json')
    def get(self,h,key):
        if key=='health':return h.reply(hp.JSON,hp.encoded(dict(pid=os.getpid(),instance=self.nonce)))
        if key=='resume':
            last=hp.read(self.dir/'last.json')
            ident=last.get('id','')
            try:self.project('recover/'+ident)
            except (ValueError,KeyError,TypeError):ident=''
            text=(hp.ASSETS/'continuity'/'resume.html').read_text('utf8')
            return h.reply(hp.HTML,text.replace('__LAST__',ident).encode())
        if key=='reconnect.js':
            return h.reply('text/javascript',(hp.ASSETS/'continuity'/'reconnect.js').read_bytes())
        if key=='offline.js':
            return h.reply('text/javascript',(hp.ASSETS/'continuity'/'offline.js').read_bytes())
        try:
            _,_,file=self.project(key)
            with self.lock:
                doc=hp.read(file)
                if file.exists() and not doc:raise ValueError()
            return h.reply(hp.JSON,hp.encoded(doc))
        except (TypeError,ValueError,OSError,KeyError):return h.send_error(409)
    def save(self,h,key):
        try:
            length=int(h.headers.get('Content-Length','0'))
            if not 0<length<=4*1024*1024:return h.send_error(413)
            h.connection.settimeout(6)
            data=json.loads(h.rfile.read(length))
            ident,st,file=self.project(key)
            if data.get('project')!=st['id'] or data.get('rev')!=st['rev']:return h.send_error(409)
            with self.lock:
                if 'payload' in data:
                    d=data['payload']
                    if (not isinstance(d['model']['clips'],list) or not isinstance(d['model']['v1'],list)
                        or not isinstance(d['job']['titles'],list) or not isinstance(d['job']['lines'],list)):
                        raise ValueError()
                    prev=hp.read(file)
                    if file.exists() and not prev:raise ValueError()
                    if prev.get('version','')!=data.get('base',''):
                        if prev.get('request')==data.get('request') and prev.get('payload')==d:
                            return h.reply(hp.JSON,hp.encoded({'version':prev['version']}))
                        return h.reply(hp.JSON,b'{"conflict":true}',409)
                    data['version']=secrets.token_hex(12)
                    if prev:atom(file.with_suffix('.previous.json'),prev)
                    atom(file,data)
                if data.get('active'):atom(self.dir/'last.json',dict(id=ident))
            return h.reply(hp.JSON,hp.encoded({'version':data.get('version','')}))
        except (KeyError,ValueError,TypeError,AttributeError,OSError,OverflowError,RecursionError):return h.send_error(400)

