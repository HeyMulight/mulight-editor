from pathlib import Path
import json
def adjust(page):
    if 'id="ml-track-tools"' in page:return page
    if 'id="ml-pack-style"' not in page:return page
    mark='pause();stash();if(p.sourcePackaging'
    if mark not in page:raise ValueError('请重新生成画面时间线')
    page=page.replace(mark,'window.mlCanLoad?.(d);pause();stash();if(p.sourcePackaging').replace("toast('已载入保存的剪辑')","window.mlRestoreControls?.(p.editorState);toast('已载入保存的剪辑')")
    page=page.replace("add('找参考片','refs')","add('参考片库','refs')").replace("'./包装/参考片.html'","'./包装/参考片库.html'").replace("f.title='沐光 · 包装与台词'","f.title=title")
    return page.replace('</body>','<link rel="stylesheet" href="包装/editor.css"><script id="ml-track-tools" src="包装/editor.js"></script></body>')
def library(p,lib,st,refs,src=None):
    from packdesk import put
    out=p/'包装'
    src=src or lib/'rhythm'
    for fn in ['editor.css','editor.js']:put(out/fn,(src/fn).read_bytes())
    v=st['video']
    j=dict(base=json.loads((src/'library.json').read_text('utf8')),assets=refs,title=st['title'],fps=v['fps'],frames=v['frames'],bounds=[0,*v.get('shots',[]),v['frames']],src='../revisions/v%03d/预览.mp4'%st['rev'])
    html=(src/'library.html').read_text('utf8').replace('__LIBRARY__',json.dumps(j,ensure_ascii=False).replace('<',r'\u003c'))
    html=html.replace('/*ANALYZER*/',(lib.parent/'studio'/'analyze.js').read_text('utf8')).replace('/*CONTROLLER*/',(src/'library.js').read_text('utf8'))
    put(out/'参考片库.html',html)
    put(out/'参考片.html','<!doctype html><meta charset="utf-8"><script>location.replace("参考片库.html"+location.search)</script><a href="参考片库.html">参考片库</a>')
    put(out/'MovieShots-LICENSE.txt',(src/'LICENSE.md').read_bytes())

