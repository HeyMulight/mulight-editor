"""Current-user desktop entry for the installed Windows Skill. No OS startup hooks."""
from pathlib import Path
import json, os, re, secrets, subprocess, sys, webbrowser

SELF=Path(__file__).resolve()
ROOT=SELF.parents[1]
TITLE='沐光剪辑台'
MARK='沐光剪辑台 · 继续上次剪辑'
def config():
    return Path(os.environ['LOCALAPPDATA']).resolve()/'HeyMulight'/'Resume'/'desktop.json'

def read():
    try:
        f=config()
        if f.resolve()!=f or not f.is_file() or f.stat().st_size>65536:return {}
        d=json.loads(f.read_bytes())
        if isinstance(d,dict) and d.get('owner')=='mulight-desktop-v1':return d
    except (OSError,ValueError,KeyError,RuntimeError):pass
    return {}

def write(d):
    f=config()
    if f.resolve()!=f or (f.exists() and not read()):raise OSError('请保留已有配置')
    f.parent.mkdir(parents=True,exist_ok=True)
    part=f.with_suffix('.'+secrets.token_hex(8))
    try:
        with part.open('xb') as s:s.write(json.dumps(d,ensure_ascii=False).encode('utf8'))
        os.replace(part,f)
    finally:part.unlink(missing_ok=True)

def current():
    if os.name!='nt':return {}
    d=read()
    return d if d.get('script')==str(SELF) else {}

def note():
    d=current()
    if d and Path(d['link']).is_file():
        return '桌面已添加「'+Path(d['link']).stem+'」。双击可启动本机服务，在默认浏览器继续上次剪辑。'
    return ''

def remember(ws):
    d=current()
    if d and d.get('workspace')!=str(ws):
        d['workspace']=str(ws)
        try:write(d)
        except OSError:pass

# No paths or filenames are interpolated into shell source.
LINK=r"""
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$dest=[Environment]::GetFolderPath('DesktopDirectory')
if($env:MULIGHT_DESKTOP_DIR){$dest=$env:MULIGHT_DESKTOP_DIR}
if(-not $dest -or -not [IO.Directory]::Exists($dest)){throw 'Desktop unavailable'}
$w=New-Object -ComObject WScript.Shell
$p=$null
foreach($suffix in @('',' · 继续剪辑',' · Codex')){
    $file=Join-Path $dest ($env:ML_TITLE+$suffix+'.lnk')
    if(-not (Test-Path -LiteralPath $file)){$p=$file;break}
    if((Get-Item -LiteralPath $file -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){continue}
    $prior=$w.CreateShortcut($file)
    if($prior.Description -eq $env:ML_MARK -and $prior.Arguments.EndsWith('desktop_entry.py" --resume') -and $file -eq $env:ML_OLD){$p=$file;break}
}
if(-not $p){throw 'Name conflict'}
$tmp=Join-Path ([IO.Path]::GetTempPath()) ('mulight-'+[Guid]::NewGuid().ToString('N')+'.lnk')
try{
    $l=$w.CreateShortcut($tmp)
    $l.TargetPath=$env:ML_PY
    $l.Arguments=$env:ML_ARGS
    $l.WorkingDirectory=$env:ML_CWD
    $l.IconLocation=$env:ML_ICON+',0'
    $l.Description=$env:ML_MARK
    if($env:ML_PY.EndsWith('\python.exe')){$l.WindowStyle=7}
    $l.Save()
    $check=$w.CreateShortcut($tmp)
    if($check.TargetPath -ne $env:ML_PY -or $check.Arguments -ne $env:ML_ARGS -or -not $check.IconLocation.StartsWith($env:ML_ICON,[StringComparison]::OrdinalIgnoreCase)){throw 'Invalid shortcut'}
    [IO.File]::Copy($tmp,$p,($p -eq $env:ML_OLD))
    [Console]::WriteLine($p)
}finally{[IO.File]::Delete($tmp)}
"""
def install(ws):
    if os.name!='nt':return
    exe=Path(sys.executable).resolve()
    hidden=exe.with_name('pythonw.exe')
    ico=ROOT/'assets/branding/mulight.ico'
    if not ico.is_file():raise OSError('缺少沐光图标')
    old=read()
    args='-I -B -X utf8 "'+str(SELF)+'" --resume'
    env=dict(os.environ,ML_TITLE=TITLE,ML_MARK=MARK,ML_PY=str(hidden if hidden.is_file() else exe),ML_ARGS=args,
             ML_CWD=str(SELF.parent),ML_ICON=str(ico),ML_OLD=old.get('link',''))
    powershell=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
    res=subprocess.run([str(powershell),'-NoLogo','-NonInteractive','-NoProfile','-Command',LINK],
                       stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env,creationflags=subprocess.CREATE_NO_WINDOW,timeout=25)
    if res.returncode:raise OSError('桌面不可写或系统不允许创建快捷方式')
    target=Path(res.stdout.decode('utf-8-sig').strip())
    if not target.is_file() or target.suffix.lower()!='.lnk':raise OSError('创建后未找到快捷方式')
    last=old.get('workspace','')
    if not last or not Path(last).is_dir() or old.get('script')!=str(SELF):last=str(ws)
    write(dict(owner='mulight-desktop-v1',workspace=last,initial=str(ws),script=str(SELF),link=str(target)))
    print(note(),flush=True)
    print('DESKTOP_SHORTCUT',str(target),flush=True)

def resume():
    d=current()
    if not d:raise RuntimeError('未找到安装记录。请在原工作区修复桌面快捷方式。')
    ws=Path(d['workspace'])
    if not ws.is_absolute() or not ws.is_dir():raise RuntimeError('找不到上次编辑的工作区。请检查磁盘或工程目录。')
    exe=Path(sys.executable).with_name('python.exe')
    if not exe.exists():exe=Path(sys.executable)
    cmd=[str(exe),'-B','-X','utf8',str(SELF.with_name('codex_studio.py')),'--start','--workspace',str(ws)]
    env=dict(os.environ,PYTHONUTF8='1')
    for k in ['PYTHONHOME','PYTHONPATH','MULIGHT_SOUND_BANK','PYTHONSAFEPATH']:env.pop(k,None)
    result=subprocess.run(cmd,capture_output=True,cwd=SELF.parent,env=env,creationflags=subprocess.CREATE_NO_WINDOW,timeout=100)
    ready=re.search(rb'(?m)^CODEX_PANEL (http://127\.0\.0\.1:\d{4,5}/[0-9a-f]{40}/)\s*$',result.stdout)
    if result.returncode or not ready:
        raise RuntimeError('启动失败。若原服务正在重连，请稍后重试。也可在工作区 outputs 里运行「打开沐光剪辑台.cmd」查看详情。')
    if not webbrowser.open(ready[1].decode('ascii')+'resume'):raise RuntimeError('请先设置默认浏览器。')

if __name__=='__main__':
    if sys.argv[1:]==['--resume']:
        try:resume()
        except Exception as exc:
            import ctypes
            ctypes.windll.user32.MessageBoxW(None,str(exc),TITLE,48)
            raise SystemExit(1)
    elif len(sys.argv)==3 and sys.argv[1]=='--install':
        install(Path(sys.argv[2]).resolve(strict=True))
    else:raise SystemExit('Use --install WORKSPACE or --resume')

