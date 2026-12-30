"""Regression for Codex-generated desks and native layers. Uses a temporary JY directory."""
import json, sys, tempfile, os, shutil
from pathlib import Path

def exercise(skill, workspace):
    sys.path.insert(0,str(skill/'scripts'))
    dest=workspace/'isolated'
    dest.mkdir()
    os.environ['MULIGHT_DRAFT_DIR']=str(dest)
    import muguang as m, produce, packdesk, history_panel
    p=workspace/'outputs'/'layers'
    src=workspace/'source.mp4'
    m.run('-f','lavfi','-i','testsrc2=size=640x360:rate=30:duration=6','-c:v','libx264','-an',src)
    shots=workspace/'cuts.json'
    m.write_json(shots,[1,2,3,4,5])
    argv=sys.argv
    try:
        sys.argv=['produce.py',str(p),'--video',str(src),'--shots',str(shots),'--no-voice','--prepare']
        produce.main()
    finally:
        sys.argv=argv
    st=m.read(p)
    folder=p/'包装'
    folder.mkdir(exist_ok=True)
    shutil.copyfile(p/'media/picture.mp4',folder/'clean.mp4')
    from PIL import Image
    Image.new('RGBA',(640,360),(222,141,100,64)).save(folder/'fx.png')
    job=dict(format='mulight.remotion/1',name='Demo',titles=[
        dict(id='T1',text='独立文字',style='serif',a=12,b=50,x=50,y=42,size=85,enter=5,color='#FFFFFF'),
        dict(id='T2',text='α 7 III',style='model',a=95,b=160,x=50,y=60,size=95,enter=3,color='#FFDDDD')],
        lines=[dict(id='S1',a=23,b=96,text='独立字幕',script='旁白稿')],
        **{k:st['video'][k] for k in ('width','height','fps','frames')})
    m.write_json(folder/'timing.json',job)
    m.write_json(folder/'分轨.json',dict(clean='clean.mp4',graphics=[dict(a=55,b=75,file='fx.png',name='图形')]))
    result=m.apply(p,[dict(at=1.2,sfx=11),dict(at=3.4,sfx=58)],'plan')
    assert result['texts']==3 and result['graphics']==1 and result['effects']==2
    draft=dest/result['draft']
    m.check_media(draft,draft)
    d=m.read_json(draft/'draft_content.json')
    assert [len(q['segments']) for q in d['tracks'] if q['type']=='video']==[6,1]
    assert all(q['attribute']==0 for q in d['tracks'])
    text={t['id']:json.loads(t['content'])['text'] for t in d['materials']['texts']}
    pieces=[c for q in d['tracks'] if q['type']=='text' for c in q['segments']]
    assert [(text[c['material_id']],c['target_timerange']['start']) for c in pieces]==[
        (t['text'],round(t['a']*1e6/30)) for t in job['titles']+job['lines']]
    assert len([q for q in d['tracks'] if q['type']=='text'])==2
    assert len(d['materials']['audios'])==2
    assert (draft/'Media/V1.mp4').read_bytes()==(folder/'clean.mp4').read_bytes()
    for page in [(p/'沐光剪辑台.html').read_text('utf8'),history_panel.render_page(p,m.read(p),'沐光剪辑台.html').decode()]:
        for phrase in ('文字包装','字幕与旁白','参考片库','ml-split','ml-type-lanes','ml-track-tools','包装/editor.js'):
            assert phrase in page,phrase
    for name in ('编辑.html','参考片库.html','seed.js','panel.js','font.js','overlay.js','editor.css','editor.js'):
        assert packdesk.web_asset(p,name)[1],name
    assert b'ml-lock-' in packdesk.web_asset(p,'editor.js')[1]
    print('PASS 6 shots, 1 graphic, 2 titles, 1 subtitle, 2 sound effects, automatic delivery and desk controls')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        exercise(Path(__file__).resolve().parents[1]/'skills/muguang-sound',Path(tmp).resolve())

