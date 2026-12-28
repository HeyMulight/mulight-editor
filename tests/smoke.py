"""Run from the checkout after bank.py. Uses an isolated draft root and generated test video."""
import os,sys,tempfile,json
from pathlib import Path
os.environ.pop('MULIGHT_DRAFT_DIR',None)
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import muguang as m, produce, argparse
from draft import read_json,write_json

def check(root):
    p=root/'review'
    home=root/'test-drafts'
    home.mkdir()
    os.environ['MULIGHT_DRAFT_DIR']=str(home)
    src=root/'source.mp4'
    m.run('-f','lavfi','-i','color=c=black:s=320x180:r=25:d=3','-an','-c:v','libx264',src)
    cues=root/'cues.json'
    write_json(cues,[dict(sfx=sfx,at=pos) for sfx,pos in [(51,.45),(59,1.4),(62,2.5)]])
    sys.argv=['produce.py',str(p),'--video',str(src),'--no-voice','--link','--prepare','--cues',str(cues)]
    produce.main()
    d=read_json(p/'制作状态.json')
    assert d['phase']=='review' and not list(home.iterdir())
    opts=dict(id=d['project'],signature=d['signature'],keep=[0,1])
    report=m.apply(p,opts,'review')
    assert report['effects']==2 and report['rebuildMaxPCM']<=1.1
    try:m.apply(p,opts,'review')
    except ValueError:pass
    else:raise AssertionError('duplicate review accepted')
    assert read_json(p/'制作状态.json')['phase']=='done'
    f=home/report['draft']/'draft_content.json'
    before=f.read_bytes()
    c=m.read(p)['data']['clips'][0]
    m.bridge.app_running=lambda:True
    m.apply(p,dict(rev=1,set=[dict(id=c['id'],start=c['s']/48000+.2,db=-3)]))
    assert read_json(p/m.bridge.STATUS)['code']=='queue' and f.read_bytes()==before
    m.bridge.app_running=lambda:False
    with m.locked(p):m.bridge.reconcile(p,home,m.commit)
    assert f.read_bytes()!=before and len(list(home.iterdir()))==1
    print('PASS · 复核、分轨、重复提交防护、排队和同一草稿写回')

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='mulight-test-') as folder:check(Path(folder).resolve())

