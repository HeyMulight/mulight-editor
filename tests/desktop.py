"""Test the .lnk in an isolated Windows profile without starting a GUI or changing the real desktop."""
import json,os,subprocess,sys,tempfile
from pathlib import Path
from unittest.mock import patch

def check():
    if os.name!='nt':return print('Windows only')
    root=Path(__file__).resolve().parents[1]/'skills/muguang-sound'
    if len(sys.argv)>1:root=Path(sys.argv[1]).resolve()
    sys.path.insert(0,str(root/'scripts'))
    import desktop_entry as entry
    with tempfile.TemporaryDirectory(prefix='mulight-test-') as temp:
        folder=Path(temp).resolve()
        ws=folder/'沙盒 工作区 & 1';ws.mkdir()
        other=folder/'切换 工程';other.mkdir()
        desktop=folder/'桌面';desktop.mkdir()
        with patch.dict(os.environ,LOCALAPPDATA=str(folder/'appdata'),MULIGHT_DESKTOP_DIR=str(desktop)):
            entry.install(ws)
            link=desktop/'沐光剪辑台.lnk'
            assert link.is_file()
            entry.remember(other)
            entry.install(ws)
            assert len(list(desktop.glob('*.lnk')))==1 and entry.current()['workspace']==str(other)
            ps=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
            raw=subprocess.check_output([str(ps),'-NoProfile','-NonInteractive','-Command',
                """[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
                $s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:TEST_LINK)
                @($s.TargetPath,$s.Arguments,$s.WorkingDirectory,$s.IconLocation,$s.Description)|ConvertTo-Json -Compress"""],
                env=dict(os.environ,TEST_LINK=str(link)),creationflags=subprocess.CREATE_NO_WINDOW)
            target,args,cwd,icon,description=json.loads(raw.decode('utf-8-sig'))
            assert Path(target).is_file() and Path(cwd)==entry.SELF.parent
            assert args=='-I -B -X utf8 "'+str(entry.SELF)+'" --resume'
            assert Path(icon.rsplit(',',1)[0])==root/'assets/branding/mulight.ico'
            assert description==entry.MARK
            with patch('subprocess.run') as run,patch('webbrowser.open') as open_tab:
                testurl='http://127.0.0.1:'+str(61000)+'/'+'a'*40+'/'
                run.return_value=subprocess.CompletedProcess([],0,stdout=('CODEX_PANEL '+testurl+'\n').encode())
                entry.resume()
                assert run.call_args.args[0][-1]==str(other)
                open_tab.assert_called_once_with(testurl+'resume')
            with patch.dict(os.environ,LOCALAPPDATA=str(folder/'new')):
                before=link.read_bytes()
                entry.install(ws)
                assert link.read_bytes()==before and len(list(desktop.glob('*.lnk')))==2
        print('PASS icon, short path, user desktop, workspace switching, upgrade and collision protection')
if __name__=='__main__':check()
