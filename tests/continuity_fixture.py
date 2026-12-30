"""Only ever stop the test worker that this process created in a disposable workspace."""
import runpy,sys,os,subprocess,threading,time,json
from pathlib import Path
ws=Path(sys.argv[1]).resolve()
assert ws.name.startswith('ml-reconnect-')
scripts=Path(__file__).resolve().parents[1]/'skills/muguang-sound'
if len(sys.argv)>2:scripts=Path(sys.argv[2]).resolve()
if not (ws/'outputs/layers').is_dir():
    runpy.run_path(str(Path(__file__).with_name('layers.py')))['exercise'](scripts,ws)
sys.path.insert(0,str(scripts/'scripts'))
import continuity,codex_studio
if '--child' in sys.argv:
    mark=ws/'unhealthy'
    mark.unlink(missing_ok=True)
    healthy=continuity.Resume.get
    def simulated(self,h,key):
        if key=='health' and mark.exists():return h.send_error(503)
        return healthy(self,h,key)
    continuity.Resume.get=simulated
    sys.argv=['codex_studio.py','--workspace',str(ws),'--child']
    codex_studio.main()
    sys.exit()
popen=subprocess.Popen
class Capture:
    def __getattr__(self,key):return getattr(subprocess,key)
    def Popen(self,cmd,**options):
        if '--child' in cmd:
            cmd=[sys.executable,'-B','-X','utf8',str(Path(__file__).resolve()),str(ws),str(scripts),'--child']
        p=popen(cmd,**options)
        if '--child' in cmd:
            def simulate():
                while p.poll() is None:
                    if (ws/'cut').exists():
                        (ws/'cut').unlink()
                        if p.poll() is None:p.terminate()
                        return
                    time.sleep(.1)
            threading.Thread(target=simulate,daemon=True).start()
        return p
continuity.subprocess=Capture()
sys.argv=['codex_studio.py','--workspace',str(ws),'--serve']
codex_studio.main()

