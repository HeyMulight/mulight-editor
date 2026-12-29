"""Exercise the desk generator using a disposable test video and a local-only project."""
import sys,tempfile,json
from pathlib import Path
from revisions import setup
import packdesk

def check(root):
    p=setup(root,linked=False)
    before=(p/'工程.json').read_bytes()
    state=json.loads(before)
    packdesk.setup(p,state['rev'])
    page=p/'沐光剪辑台.html'
    first=page.read_bytes()
    packdesk.setup(p,state['rev'])
    assert page.read_bytes()==first
    assert (p/'工程.json').read_bytes()==before
    html=first.decode('utf8')
    assert html.count('id="ml-track-tools"')==1
    assert 'ml-brand-2026' in html and 'id="ml-pack-style"' in html
    lib=p/'包装'
    for name in ('参考片库.html','编辑.html'):
        entry=(lib/name).read_text('utf8')
        assert 'ml-brand-2026' in entry and '__LIBRARY__' not in entry and '__SEED__' not in entry
    for name in ('editor.js','editor.css','panel.js','font.js','seed.js','overlay.js','OFL.txt'):
        assert (lib/name).stat().st_size>0
    assert 'id="ml-new-project"' in html
    assert 'id="ml-new-project"' in (p/'审片台.html').read_text('utf8')
    print('PASS: branded multitrack, reference library, packaging and new timeline entry')
    return p

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='mulight-pack-') as work:
        check(Path(work).resolve())
