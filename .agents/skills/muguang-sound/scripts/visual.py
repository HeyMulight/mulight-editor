from pathlib import Path
import json,shutil,base64
def inject(html,lib):
    if 'id="ml-v1-style"' in html:return html
    def change(a,b):
        nonlocal html
        if not a in html:raise ValueError('剪辑台界面结构变化 '+a[:38])
        html=html.replace(a,b)
    change('const seed=','let seed=')
    import re
    html=re.sub(r"v\.src='media/(?:picture|mu5-[0-9a-f]{24})\.mp4';v\.muted=true;", "v.src=mlSeed.master;v.muted=true;mlLoaded=mlSeed.master;",html)
    change('v.currentTime=cur/hz','v.currentTime=mlVideoTime()')
    change('let d=v.currentTime-cur/hz;', 'let d=v.currentTime-mlVideoTime();')
    change("let c=get();$('split').disabled", "mlMark();if(mlSel())return;let c=get();$('split').disabled")
    change('ctx.restore();\n let last;', 'ctx.restore();mlDraw(ht);\n let last;')
    change('function updated(){','function updated(){if(window.mlSaveNow)window.mlSaveNow();')
    change('function inspect(){','function inspect(){mlInspect();if(mlSel())return;')
    change('function splitAt(){','function splitAt(){if(mlSel())return mlSplit();')
    change('function drop(){','function drop(){if(mlSel())return mlDelete();')
    change('function finish(i=-1){invalidate(i);','function finish(i=-1){mlReset();mlAuto();invalidate(i);')
    change('src.pop();finish()', 'src.pop();finish();jump(cur)')
    change('function envelope(){return {type:', 'function envelope(){return {sourcePackaging:mlRead(),packaging:mlExportJob(),type:')
    change('for(let m of d.tracks)if','d.v1=d.v1||structuredClone(seed.data.v1);const fileEnd=mlValid(d.v1);for(let m of d.tracks)if')
    change('check(c.s,0,N)||!check(c.e,c.s+1,N)', 'check(c.s,0,fileEnd)||!check(c.e,c.s+1,fileEnd)')
    change('check(c.fi,0,N)||!check(c.fo,0,N)','check(c.fi,0,fileEnd)||!check(c.fo,0,fileEnd)')
    change('pause();stash();model=d;serial=',"""pause();stash();if(p.sourcePackaging?.frames===mlBaseFrames&&Array.isArray(p.sourcePackaging.titles)&&Array.isArray(p.sourcePackaging.lines)){localStorage.setItem(mlKey,JSON.stringify(p.sourcePackaging));mlLayer?.update(mlRead())}model=d;serial=""")
    change('boot();setInterval(checkLatest', (lib.parent/'continuity/desk.js').read_text('utf8')+'\n'+(lib/'v1.js').read_text('utf8')+'\nboot();setInterval(checkLatest')
    change('<div id="preview" class="monitor">','<div id="preview" class="monitor"><div id="ml-layer"></div>')
    change('<div id="selected">','''<div id="ml-visual" hidden>
    <div class="between"><div class="row clipname"><span>V1</span><b id="ml-title"></b></div><small id="ml-start"></small></div>
    <div class="row ml-options"><button id="ml-split">分割</button><button id="ml-remove">删除</button><button id="ml-prev">前移</button><button id="ml-next">后移</button><button id="ml-replace">替换素材</button><input type="file" id="ml-file" accept="video/*" hidden>
    <div class="row ml-short"><label>剪头 <input id="ml-cut-in" type="number" value="0" min="0"></label><label>剪尾 <input id="ml-cut-out" type="number" value="0" min="0"></label><button id="ml-trim">裁短 / 帧</button></div></div>
    <div id="ml-state"></div></div><div id="selected">''')
    change('</head>','''<style id="ml-v1-style">
    #ml-layer{position:absolute;inset:0;z-index:1;pointer-events:none}#ml-title{max-width:33vw;display:block}#ml-visual{--accent:#c2f489}
    #ml-start,#ml-state{font-size:12px;color:#aeb8bf}#ml-state{margin-top:10px;color:#b3c6cb}
    .ml-options{margin-top:16px;gap:6px;flex-wrap:wrap}.ml-options input{width:52px;height:30px;margin-left:3px}.ml-options button{padding:7px 11px}
    .ml-short{gap:7px;margin-left:auto;color:#afbbc5;font-size:12px}#ml-replace{color:#c3f588;background:#263123;border-color:#4d633c}#ml-remove{color:#ffb495}#ml-visual[hidden]{display:none!important}#tracks .small{font:12px 'Microsoft YaHei';color:#bfec85}
    @media(max-width:1230px){.ml-options{margin-top:7px}.ml-short{margin-left:0}.ml-options button{font-size:12px;padding:5px 9px}#ml-state{margin-top:5px}}
    #ml-layer svg{width:100%;height:100%;stroke:none;fill:initial}#ml-layer svg text{letter-spacing:0}#ml-layer{z-index:4}
    header .identity{gap:12px}header .identity .tag{white-space:nowrap}header .brand{white-space:nowrap}header .pname{max-width:160px}header .topright{gap:6px}
    @media(max-width:1630px){header .identity .tag,header .identity>.sep{display:none}header{padding:0 13px;gap:6px}}
    @media(max-width:1460px){header .identity .pname,header #help{display:none}}
    @media(max-width:1270px){header .topright button{padding:5px 7px;font-size:12px}header .identity .brand small{display:none}header #ml-pack-tabs{margin:0}}
    @media(max-width:1140px){header{overflow-x:auto}header>*{flex-shrink:0}}
    </style><script src="包装/seed.js"></script><script src="包装/font.js"></script><script src="包装/overlay.js"></script></head>''')
    return html
def init(p,lib,packet):
    f=p/'包装'
    names=json.loads((f/'镜头.json').read_text('utf8')) if (f/'镜头.json').is_file() else []
    obj=dict(names=names,job=packet['job'],master=packet['master'][3:] if packet['master'].startswith('../') else '包装/底片.mp4',thumbs=[])
    if (f/'预览帧.json').is_file():obj['thumbs']=json.loads((f/'预览帧.json').read_text('utf8'))
    (f/'seed.js').write_text('window.ML_PACK='+json.dumps(obj,ensure_ascii=False).replace('<',r'\u003c')+';',encoding='utf8')
    shutil.copyfile(lib/'overlay.js',f/'overlay.js')

