"""Synthetic regression checks for local-only automatic review."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import numpy as np
import studio_review as sr

def check():
    seen=set()
    def flag(name,*args,**kwargs):seen.add(name)
    rng=np.random.default_rng(124)
    a,b=rng.integers(35,220,(2,sr.W*sr.H),dtype='uint8')
    part=rng.integers(25,190,(60,sr.W*sr.H),dtype='uint8')
    blend=np.linspace(a.astype(float),b.astype(float),6).astype('uint8')
    footage=np.vstack(([a]*41,blend,[b]*15,[a,np.full_like(a,255),a],
                       np.zeros((12,len(a)),dtype='uint8'),part,part))
    sr.scan_video(footage,30,flag,{})
    assert {'blend','flash','freeze','black','repeat'}<=seen,seen
    seen.clear()
    sr.scan_video(np.array([a,.97*a+.03*b,b]).astype('uint8'),30,flag,{})
    assert 'blend' not in seen
    audio=np.full(sr.RATE*7,.23,dtype='float32')
    audio[2*sr.RATE:]=.011
    sr.scan_sound(audio,'配乐干轨',flag,{})
    assert 'drop' in seen
    seen.clear()
    speech=np.full(sr.RATE*7,.23,dtype='float32')
    speech[sr.RATE:sr.RATE+4000]=0
    sr.scan_sound(speech,'总混音',flag,{},True)
    assert 'drop' not in seen
    sound=np.zeros(sr.RATE*3,dtype='float32')
    sound[int(1.2*sr.RATE):int(1.22*sr.RATE)]=.5
    sr.check_cues([dict(at=1.2)],sound,3,flag)
    assert 'offset' not in seen
    sr.check_cues([dict(at=1.0)],sound,3,flag)
    assert 'offset' in seen
    sr.text_checks([dict(at=0,d=1,text='开场'),dict(at=.5,d=4,text='重叠')],3,flag)
    assert {'range','overlap'}<=seen
    for card in ['sfx','editor','lab']:
        seen.clear()
        path=sr.HOME/(card+'.mp4')
        sr.match_end(card,[0]*96,24,flag,{},path)
        assert not seen
        sr.match_end('editor' if card!='editor' else 'sfx',[0]*96,24,flag,{},path)
        assert 'brand' in seen
    print('PASS flashes, blends, freezes, black, duplicates, music vs speech, cues, subtitle ranges, brand identity')
if __name__=='__main__':check()
