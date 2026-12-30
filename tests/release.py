"""Check release inventory without editing an installation, accessing a network or opening the GUI."""
from pathlib import Path
import hashlib, sys, json, zipfile
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from install import check_layers
skill=root/'skills/muguang-sound'
check_layers(skill)
edition=json.loads((skill/'release.json').read_text('utf8'))['version']
for name in ['studio.html','index.html','README.md']:
    s=(root/name).read_text('utf8')
    assert '/'+edition+'/setup.txt' in s and '/'+edition+'/Mulight-6.1-600.zip' in s,name
sums=(root/'downloads/SHA256SUMS.txt').read_text('utf8')
for filename in ['Mulight-6.1-Web.zip','Mulight-6.1-Windows-x64.zip']:
    f=root/'downloads'/filename
    assert hashlib.sha256(f.read_bytes()).hexdigest()+'  '+filename in sums
    with zipfile.ZipFile(f) as z:
        assert z.read('studio.html').replace(b'\r\n',b'\n')==(root/'studio.html').read_bytes().replace(b'\r\n',b'\n')
if len(sys.argv)>1:
    import tempfile
    with tempfile.TemporaryDirectory() as temp:
        with zipfile.ZipFile(sys.argv[1]) as z:
            assert sum(s.endswith('.wav') for s in z.namelist())==600
            z.extractall(temp)
        dist,=[p for p in Path(temp).rglob('install.py') if (p.parent/'.agents/skills/muguang-sound').is_dir()]
        check_layers(dist.parent/'.agents/skills/muguang-sound')
        assert (dist.parent/'install.py').read_text('utf8')==(root/'install.py').read_text('utf8')
print('PASS',edition,'install links, Skill and standalone packages')

