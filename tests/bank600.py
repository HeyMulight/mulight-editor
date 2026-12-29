"""Exercise both the 62- and 600-file modes without opening an editor or changing a real project."""
import json,os,sys,tempfile,shutil
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import bank,soundlib,picture
def check():
    root=bank.target
    assert bank.verify(root)==600
    b=picture.sounds
    assert b[11]['name']=='贴耳掠风' and b[11]['anchor']==0.455 and b[11]['duration']==1.6
    assert 11 in soundlib.search(b,'贴耳甩镜')
    assert 1382 in soundlib.search(b,'金属 产品落台',1.2)
    assert 1168 in soundlib.text_ids(b,'数字递增')
    assert set(range(101,1000)).isdisjoint(b)
    assert len({soundlib.pick(b,[11,12,18],'切镜','normal',i,2,4) for i in range(4)})==4
    assert abs(3.10-b[1047]['anchor']-1.106)<.00001
    assert picture.sound_role(1075)=='冲击重音'
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)
        bank.install(p,bank.base,lambda n:(root/n).read_bytes())
        basic=soundlib.load(p)
        assert bank.verify(p)==62 and soundlib.pick(basic,[11,12],'切镜','normal',0,2,4)==11
        files=bank.manifest((root/'pro/index.json').read_bytes())
        bank.install(p,files,lambda n:(root/n).read_bytes())
        assert bank.verify(p)==600
        sample=p/b[1075]['file']
        sample.write_bytes(b'local override')
        try:bank.install(p,files,lambda n:(root/n).read_bytes())
        except ValueError:pass
        else:raise AssertionError('unexpected overwrite')
        assert sample.read_bytes()==b'local override'
        try:bank.manifest(b'[]')
        except ValueError:pass
        else:raise AssertionError('unknown manifest accepted')
    print('PASS: search, automatic choices, timing, offline upgrade and local override protection')
if __name__=='__main__':check()
