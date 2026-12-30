"""Embed the standalone, all-local project editor in review and multitrack pages."""
from base64 import b64encode
from pathlib import Path
def workbench(base=None):
    assets=base or Path(__file__).resolve().parents[1]/'assets'
    folder=assets/'multitrack'
    read=lambda name:(folder/name).read_text(encoding='utf-8')
    studio=assets/'creative'
    body=(read('workbench.html')
          .replace('/*CREATIVE_CSS*/','\n'.join((studio/n).read_text('utf8') for n in ('panel.css','vault.css')))
          .replace('<!--CREATIVE_PANEL-->',(studio/'panel.html').read_text('utf8').replace('<!--CASE_VAULT-->',(studio/'vault.html').read_text('utf8'))))
    brand='data:image/png;base64,'+b64encode((assets/'branding/logo.png').read_bytes()).decode('ascii')
    code='\n'.join(read(f+'.js') for f in ('project','mp4audio','retime','timeline','tools','voices','render4k','draft','delta','sync','player'))
    code+='\n'+(assets/'continuity/manual.js').read_text('utf8')
    import json
    cards={n:b64encode((studio/(n+'.mp4')).read_bytes()).decode('ascii')
           for n in ('editor','sfx','lab')}
    block='\n'.join((studio/n).read_text('utf8') for n in ('panel.js','desk.js','ingest.js','vault.js'))
    # Keep the examples usable offline. Only load the published movie on explicit playback.
    covers={f.stem:'data:image/webp;base64,'+b64encode(f.read_bytes()).decode('ascii')
            for f in sorted((studio/'posters').glob('*.webp'))}
    block=block.replace('__CASE_POSTERS__',json.dumps(covers))
    block=block.replace('__STUDIO_CASES__',(studio/'cases.json').read_text('utf8').replace('<',r'\u003c'))
    code+='\n'+block.replace('__CREATIVE_MODES__',(studio/'modes.json').read_text('utf8')).replace('__CREATIVE_ENDINGS__',json.dumps(cards))
    st=assets/'studio'
    layer=(st/'studio.html').read_text('utf8').replace('/*ENGINE6*/','\n'.join((st/(n+'.js')).read_text('utf8') for n in ('film','analyze','export','editor')))
    code=code.replace('__LAYERS64__',b64encode(layer.encode()).decode('ascii'))
    for key,path in [('RHYTHMS','packaging/rhythm/library.json'),('TEMPLATE','draft_content_template.json'),('META','draft_meta_info.json')]:
        value=json.loads((assets/path).read_text('utf-8-sig'))
        code=code.replace('__'+key+'__',json.dumps(value,separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c'))
    body=body.replace('__LOGO__',brand).replace('/*MULTITRACK_JS*/',code)
    return body

def mount(page,base=None):
    if 'id="ml-new-project"' in page:
        return page
    assets=base or Path(__file__).resolve().parents[1]/'assets'
    body=workbench(assets)
    js=(assets/'multitrack/launcher.js').read_text('utf8').replace('__APP64__',b64encode(body.encode()).decode('ascii'))
    page,sep,tail=page.rpartition('</body>')
    if not sep:
        raise ValueError('页面缺少结束标记')
    return page+'<script id="ml-new-project">'+js+'</script>'+sep+tail
