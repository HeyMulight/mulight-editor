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
    code='\n'.join(read(f+'.js') for f in ('project','mp4audio','retime','timeline','tools','voices','render4k','draft','delta','sync','player'))
    import json
    st=assets/'studio'
    layer=(st/'studio.html').read_text('utf8').replace('/*ENGINE6*/','\n'.join((st/(n+'.js')).read_text('utf8') for n in ('film','analyze','export','editor')))
    code=code.replace('__LAYERS64__',b64encode(layer.encode()).decode('ascii'))
    for key,path in [('RHYTHMS','packaging/rhythm/library.json'),('TEMPLATE','draft_content_template.json'),('META','draft_meta_info.json')]:
        value=json.loads((assets/path).read_text('utf-8-sig'))
        code=code.replace('__'+key+'__',json.dumps(value,separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c'))
    body=body.replace('__LOGO__',brand).replace('/*MULTITRACK_JS*/',code)
    js=read('launcher.js').replace('__APP64__',b64encode(body.encode()).decode('ascii'))
    page,sep,tail=page.rpartition('</body>')
    if not sep:
        raise ValueError('页面缺少结束标记')
    return page+'<script id="ml-new-project">'+js+'</script>'+sep+tail
