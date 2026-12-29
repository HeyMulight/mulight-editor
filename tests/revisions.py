"""5.0 regression with a disposable Jianying-format project, no GUI or private files."""
import copy,sys,os,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import feedback as fb, produce, muguang as m
from bridge import read_json,put,revpath
from contextlib import contextmanager

def setup(root,linked=True):
    root=root.resolve()
    home=root/'isolated';home.mkdir(parents=True)
    os.environ['MULIGHT_DRAFT_DIR']=str(home)
    src=root/'source.mp4';p=root/'desk'
    m.run('-f','lavfi','-i','testsrc2=size=640x360:rate=30:duration=7','-c:v','libx264','-an',src)
    cues=root/'cues.json'
    put(cues,[dict(sfx=sfx,at=pos) for sfx,pos in [(11,1.2),(51,2.8),(59,4.6),(62,5.8)]])
    sys.argv=['produce.py',str(p),'--video',str(src),'--no-voice','--link' if linked else '--local','--cues',str(cues)]
    produce.main()
    (p/'返修素材').mkdir()
    m.run('-f','lavfi','-i','smptebars=size=640x360:rate=30:duration=3','-c:v','libx264','-an',p/'返修素材'/'B.mp4')
    return p

def fixture(p):
    st=m.read(p)
    a,b,c,d=[c['id'] for c in st['data']['clips']]
    return dict(project=st['id'],rev=1,items=[
        dict(id='01',text='第一处转场往后挪 0.2 秒，轻 3 dB。',ops=[dict(op='move',id=a,seconds=.2),dict(op='gain',id=a,db=-3)]),
        dict(id='02',text='第 2 到 3.5 秒换成 B 的开头，声音保留。',ops=[{'op':'picture','file':'B.mp4','start':2,'end':3.5,'in':0}]),
        dict(id='03',text='4.6 秒的提示音换成 51 号。',ops=[dict(op='replace',id=c,sfx=51)]),
        dict(id='04',text='最后一个提示音静音。',ops=[dict(op='set',id=d,mute=True)]),
        dict(id='05',text='最后那行数据再改一下。',hold='缺新版数字及确认来源，保留原画面。')])

@contextmanager
def reject():
    try:yield
    except ValueError:return
    raise AssertionError('invalid edits were accepted')

def check(root):
    p=setup(root);home=m.home()
    job=fixture(p);state=m.read(p)
    binding=read_json(p/m.bridge.BIND)
    f=home/binding['title']/'draft_content.json'
    d=read_json(f);d['foreign']={'keep':True};put(f,d)
    raw=f.read_bytes();clips=state['data']['clips']
    aid=clips[0]['id'];pending=copy.deepcopy(job);pending['items']=pending['items'][-1:]
    m.bridge.app_running=lambda:True
    assert fb.execute(p,pending)['items'][0]['status']=='待确认' and m.read(p)['rev']==1
    for edits in [[dict(op='gain',id=aid,db=-99)],[dict(op='gain',id=aid,db=-5)],
                  [dict(op='move',id=444,seconds=.2)],[dict(job['items'][1]['ops'][0],file='../B.mp4')],
                  [dict(job['items'][1]['ops'][0],end=4)],[dict(op='shell')]]:
        bad=copy.deepcopy(job)
        bad['items'].append(dict(id='06',text='test',ops=edits))
        with reject():fb.execute(p,bad,True)
    assert fb.execute(p,job,True)['items'][0]['status']=='计划' and m.read(p)['rev']==1
    result=fb.execute(p,job)
    assert result['sync']['code']=='queue' and f.read_bytes()==raw
    assert len(result['receipt']['warnings']) and result['receipt']['items'][-1]['status']=='待确认'
    with reject():fb.execute(p,job)
    assert m.read(p)['rev']==2
    m.bridge.app_running=lambda:False
    assert fb.execute(p)['code']=='ok'
    after=read_json(f);assert after['foreign']==d['foreign'] and after['id']==d['id'] and len(list(home.iterdir()))==1
    assert (revpath(p,2)/'写回前'/'draft_content.json').read_bytes()==raw
    b=read_json(p/m.bridge.BIND)
    assert binding['timeline']==b['timeline'] and binding['app_id']==b['app_id']
    assert b['picture'].startswith('mu5-')
    rows=m.bridge.snapshot(after,m.read(p))
    key=list(binding['ids'])[list(binding['ids'].values()).index(str(aid))]
    assert abs((rows[key]['start']-binding['rows'][key]['start'])-200000)<2
    assert abs(rows[key]['volume']/binding['rows'][key]['volume']-10**(-3/20))<.001
    assert fb.execute(p)['code']=='ok' and m.read(p)['rev']==2
    m.apply(p,1,'restore')
    assert read_json(p/m.bridge.BIND)['picture']=='V1.mp4' and len(list(home.iterdir()))==1
    # A conflicting manual edit in the same slot may never be silently overwritten.
    m.bridge.app_running=lambda:True
    fb.execute(p,dict(job,rev=3,items=job['items'][:1]))
    manual=read_json(f)
    seg=next(s for _,s in m.bridge.segments(manual) if s['id']==key)
    seg['volume']=.25
    put(f,manual);saved=f.read_bytes()
    m.bridge.app_running=lambda:False
    with reject():fb.execute(p)
    assert saved==f.read_bytes() and read_json(p/m.bridge.STATUS)['code']=='blocked'
    print('PASS conflicting manual edit retained')
    f.write_bytes(b'opaque-format-test-data')
    before=f.read_bytes()
    result=fb.execute(p,dict(job,rev=4,items=[dict(id='1',text='轻 1 dB',ops=[dict(op='gain',id=aid,db=-1)])]))
    assert result['sync']['code']=='blocked' and f.read_bytes()==before and len(list(home.iterdir()))==1
    assert (revpath(p,5)/'剪映修改单-未写回.txt').is_file() and (revpath(p,5)/'预览.mp4').is_file()
    print('PASS local-only receipt and no write on unreadable project')
    print('PASS feedback / hold / queue / exact timeline / backup / gain / move / new V1 / restore')

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='mu5-test-') as tmp:check(Path(tmp))
