"""Start a workspace-specific Codex panel. This program never opens a system browser."""
import argparse, base64, hashlib, http.client, json, os, re, secrets, subprocess, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import bank, multi, soundlib, welcome

HERE=Path(__file__).resolve().parent
ASSETS=HERE.parent/'assets'
def state_at(workspace):
    folder=workspace/'work'/'mulight-codex'
    if not folder.resolve().is_relative_to(workspace):raise ValueError('工作目录指向外部，已停止')
    return folder/'panel.json'

def report(state):
    print('CODEX_PANEL',state['url'])
    print('GUIDE',state['guide'],flush=True)

def live(path):
    try:
        state=json.loads(path.read_text('utf8'))
        if not re.fullmatch(r'http://127\.0\.0\.1:\d{1,5}/[a-f0-9]{40}/',state['url']):return
        url=urlsplit(state['url'])
        c=http.client.HTTPConnection('127.0.0.1',url.port,timeout=1)
        c.request('GET',url.path+'state')
        r=c.getresponse()
        if r.status!=200:return
        data=json.loads(r.read(256))
        c.close()
        if data.get('studio')!='mulight':return
        return state,data
    except (ValueError,KeyError,TypeError,OSError,http.client.HTTPException):return

def identity():
    h=hashlib.sha256()
    for f in [Path(__file__),HERE/'welcome.py',ASSETS/'codex.html',ASSETS/'multitrack/launcher.js']:
        h.update(f.read_bytes())
    h.update(str(bank.target.resolve()).encode())
    return h.hexdigest()

def serve(workspace):
    path=state_at(workspace)
    path.parent.mkdir(exist_ok=True,parents=True)
    root=bank.target
    bank.verify(root)
    rows=welcome.make_rows(root)
    checks=welcome.check_environment(rows)
    guide=welcome.generate(root,workspace/'outputs',reuse=True,checked=checks)
    data=dict(options=welcome.OPTIONS,actions=welcome.ACTIONS,checks=checks,rows=rows,files=welcome.NAMES)
    logo=base64.b64encode((ASSETS/'branding/logo.png').read_bytes()).decode()
    template=(ASSETS/'codex.html').read_text('utf8')
    body=multi.mount(template.replace('__LOGO__',logo).replace('__PAYLOAD__',json.dumps(data,ensure_ascii=False).replace('<',r'\u003c'))).encode()
    files={'':('text/html; charset=utf-8',body),'icon':('image/x-icon',(ASSETS/'branding/mulight.ico').read_bytes())}
    for i,n in enumerate(welcome.NAMES):
        files['list/'+str(i)]=('text/csv; charset=utf-8' if i==3 else 'text/plain; charset=utf-8',(guide/n).read_bytes())
    sounds={'audio/'+str(i):soundlib.path_of(root,r) for i,r in soundlib.load(root).items()}
    token='/'+secrets.token_hex(20)+'/'
    status={'studio':'mulight','option':0,'at':0}
    last=[time.monotonic()]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def reply(self,kind,payload,code=200):
            self.send_response(code)
            self.send_header('Content-Type',kind)
            self.send_header('Content-Length',str(len(payload)))
            self.send_header('Cache-Control','no-store')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Cross-Origin-Resource-Policy','same-origin')
            self.send_header('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; connect-src 'self' blob:")
            self.end_headers()
            try:self.wfile.write(payload)
            except (ConnectionError,BrokenPipeError):pass
        def valid(self):
            return self.headers.get('Host')==address and self.path.startswith(token) and self.headers.get('Sec-Fetch-Site') not in ('cross-site','same-site')
        def do_GET(self):
            if not self.valid():return self.send_error(404)
            key=self.path[len(token):]
            last[0]=time.monotonic()
            if key in files:return self.reply(*files[key])
            if key=='state':return self.reply('application/json',json.dumps(status).encode())
            if key in sounds:
                f=sounds[key]
                if f.is_file() and f.resolve()==f and f.stat().st_size<64*1024**2:return self.reply('audio/wav',f.read_bytes())
            self.send_error(404)
        def do_POST(self):
            if not self.valid() or self.headers.get('Origin')!='http://'+address or self.path!=token+'select' or self.headers.get('Content-Length')!='1' or self.headers.get('X-Mulight')!='option':return self.send_error(403)
            val=self.rfile.read(1)
            if val not in [str(i).encode() for i in range(8)]:return self.send_error(400)
            last[0]=time.monotonic()
            status.update(option=int(val),at=int(time.time()))
            self.reply('application/json',json.dumps(status).encode())
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        address='127.0.0.1:'+str(server.server_port)
        state=dict(url='http://'+address+token,guide=guide.as_posix(),version=identity())
        tmp=path.with_suffix('.'+secrets.token_hex(6))
        tmp.write_text(json.dumps(state),encoding='utf8')
        tmp.replace(path)
        report(state)
        server.timeout=4
        while time.monotonic()-last[0]<7200:server.handle_request()

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--workspace',type=Path,default=Path.cwd())
    action=ap.add_mutually_exclusive_group()
    action.add_argument('--serve',action='store_true',help='Run in the current process for Codex to keep open')
    action.add_argument('--selection',action='store_true',help='Read a recent click, without running a job')
    action.add_argument('--start',action='store_true',help='Start a local panel in the background')
    args=ap.parse_args()
    workspace=args.workspace.resolve(strict=True)
    path=state_at(workspace)
    session=live(path)
    if args.selection:
        if not session or time.time()-session[1]['at']>1800 or not session[1]['option']:
            print('当前工作区没有最近 30 分钟的选择。')
            return
        i=session[1]['option']
        print(str(i),welcome.OPTIONS[i-1])
        return
    if session and session[0].get('version')==identity() and all((Path(session[0]['guide'])/n).is_file() for n in welcome.NAMES):
        report(session[0]);return
    if not args.start:return serve(workspace)
    path.parent.mkdir(parents=True,exist_ok=True)
    log=path.parent/('startup-'+secrets.token_hex(5)+'.log')
    kwargs={'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {'start_new_session':True}
    with log.open('xb') as f:
        proc=subprocess.Popen([sys.executable,'-B','-X','utf8',str(Path(__file__).resolve()),'--serve','--workspace',str(workspace)],stdin=subprocess.DEVNULL,stdout=f,stderr=f,cwd=workspace,**kwargs)
    for _ in range(300):
        if proc.poll() is not None:break
        if path.exists():
            active=live(path)
            if active and active[0].get('version')==identity():report(active[0]);return
        time.sleep(.15)
    raise SystemExit('启动尚未确认，请查看 '+str(log)+'，必要时在当前会话运行 --serve。')
if __name__=='__main__':main()
