"""Offline functional test of extraction, reuse, property edits and export. No existing draft."""
from pathlib import Path
import tempfile,sys,copy
import numpy as np
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import studio
from picture import run,savepcm,SR
from acceptance import samples

def test(root):
    audio=np.zeros((3*SR,2),dtype='<i2')
    for i in range(6):
        k=round((.15+.5*i)*SR)
        audio[k:k+105]=7000
    savepcm(root/'click.wav',audio)
    args=[]
    for color in ['red','blue','yellow']:
        args.extend(['-f','lavfi','-i',f'color=c={color}:s=480x270:r=30:d=1'])
    src=root/'reference.mp4'
    run(*args,'-i',root/'click.wav','-filter_complex','[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]','-map','[v]','-map','3:a','-c:v','libx264','-c:a','aac',src)
    t=studio.scan(src)
    assert [x['start'] for x in t['shots']]==[0,1,2]
    assert t['bpm']==120 and len(t['hits'])==6
    assert not any(s in str(t) for s in ['reference.mp4','base64','file:'])
    files=[]
    for i in range(3):
        filename=root/('photo%d.png'%i)
        Image.new('RGB',(420,240),color=['#123447','#4b2732','#385522'][i]).save(filename)
        files.append(filename)
    first=studio.pack(t,files,['A','B','C'],'one')
    second=studio.pack(t,files[::-1],['甲','乙','丙'],'two')
    assert first['data']['clip001']==second['data']['clip003']
    before=studio.batch(dict(op='validate',project=second))
    assert before['shots']==[0,1,2] and before['layers']==[5]*3
    assert studio.render(second,root/'a.mp4')==90
    after=copy.deepcopy(second)
    title=after['film']['scenes'][1]['layers'][3]
    title.update(text='NEW',keys=[dict(t=0,x=6,ease='linear'),dict(t=.8,x=45,ease='out')])
    assert studio.render(after,root/'b.mp4')==90
    diff=np.abs(samples(root/'a.mp4').astype('i2')-samples(root/'b.mp4')).mean(axis=1)
    assert diff[30:60].max()>.25 and diff[:30].max()<.8 and diff[60:].max()<.8
    title['text']='</script><script>throw 1</script>'
    assert title['text'] not in studio.page(after)
    title['keys'][1]['t']=-1
    try:studio.batch(dict(op='validate',project=after))
    except ValueError:pass
    else:raise AssertionError('bad keyframe accepted')
    print('PASS · 3 shots / 6 hits / two projects / text + keyframes / independent re-render / validation')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:test(Path(folder))
