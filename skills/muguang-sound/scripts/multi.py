"""Embed the standalone, all-local project editor in review and multitrack pages."""
from base64 import b64encode
from pathlib import Path
def mount(page,base=None):
    if 'id="ml-new-project"' in page:
        return page
    assets=base or Path(__file__).resolve().parents[1]/'assets'
    folder=assets/'multitrack'
    read=lambda name:(folder/name).read_text(encoding='utf-8')
    body=read('workbench.html')
    brand='data:image/png;base64,'+b64encode((assets/'branding/logo.png').read_bytes()).decode('ascii')
    code='\n'.join(read(f+'.js') for f in ('project','timeline','player'))
    body=body.replace('__LOGO__',brand).replace('/*MULTITRACK_JS*/',code)
    js=read('launcher.js').replace('__APP64__',b64encode(body.encode()).decode('ascii'))
    page,sep,tail=page.rpartition('</body>')
    if not sep:
        raise ValueError('页面缺少结束标记')
    return page+'<script id="ml-new-project">'+js+'</script>'+sep+tail
