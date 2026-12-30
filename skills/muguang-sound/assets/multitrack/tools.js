const films=__RHYTHMS__;
let syncState=null;
function validateExtras(o){
 const check=x=>{if(!x)throw Error('工程的字幕、批注或标识无效')};
 check(o&&/^[a-f0-9]{20}$/.test(o.pid)&&typeof o.pid==='string');
 o.words??=[];o.notes??=[];o.quality??=1080;
 check([720,1080,2160].includes(o.quality));
 if(o.reference!=null)check(Array.isArray(o.reference)&&o.reference.length<70000&&o.reference.every(c=>c&&typeof c.id==='string'&&typeof c.name==='string'&&Number.isFinite(c.at)&&Number.isFinite(c.d)&&(!c.file||Number.isFinite(c.off))));
 for(const list of [o.words,o.notes]){
  check(Array.isArray(list)&&list.length<=15000);
  for(const x of list){
   check(x&&typeof x.text==='string'&&x.text.length<=4000&&Number.isFinite(x.at)&&x.at>=0&&x.at<=limit);
   if(list===o.words)check(['pack','captions'].includes(x.kind)&&typeof x.color==='string'&&/^#[a-f0-9]{6}$/i.test(x.color)&&Number.isFinite(x.d)&&x.d>0&&x.d<=limit&&Number.isFinite(x.size)&&x.size>=2&&x.size<=16&&[20,50,85].includes(x.y))
  }
 }
}
function outputSize(){
 const a=assets.get(doc.clips.find(c=>!c.l)?.file),r=doc.ratio==='auto'?(a?a.w/a.h:16/9):doc.ratio.split(':').reduce((x,y)=>x/y);
 const long=Math.round(doc.quality*16/9/2)*2;
 return {w:Math.max(2,Math.round(long*Math.min(1,r)/2)*2),h:Math.max(2,Math.round(long*Math.min(1,1/r)/2)*2)}
}
function refreshTools(){
 $('quality').value=doc.quality;
 const {w,h}=outputSize();$('export').title=w+' × '+h+' · '+fps+' fps';
 const bound=syncState?.pid===doc.pid;
 $('binding').textContent=bound?(syncState.assisted?'剪映界面已复核':'已绑定 · 第 '+syncState.rev+' 版'):'工程 '+doc.pid.slice(-6);
 $('sync').textContent=bound?'更新剪映草稿':'同步到剪映'
}
function overlay(g,t){
 const w=g.canvas.width,h=g.canvas.height;
 for(const x of doc.words){
  if(t+1e-6<x.at||t>=x.at+x.d)continue;
  const size=Math.min(w,h)*x.size/100,lines=x.text.split('\n');
  g.save();g.font=(x.kind==='pack'?750:550)+' '+size+'px "Microsoft Yahei",sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=x.color;g.strokeStyle='#000a';g.lineWidth=size*.065;g.lineJoin='round';g.shadowColor='#000c';g.shadowBlur=size*.15;
  lines.forEach((s,i)=>{const y=h*x.y/100+(i-(lines.length-1)/2)*size*1.26;g.strokeText(s,w/2,y,w*.92);g.fillText(s,w/2,y,w*.92)});g.restore()
 }
}
function guides(width){
 function mark(t,cls='',d=0){if(t*scale>width)return;const b=document.createElement('i');b.className=cls;b.style.left=t*scale+'px';b.style.width=Math.min(width-t*scale,d*scale)+'px';$('ticks').append(b)}
 let t=0;for(const d of films.find(f=>f.id===doc.ref)?.lens||[])mark(t+=d);
 for(const x of doc.words)mark(x.at,x.kind==='pack'?'packmark':'titlemark',x.d)
}
function panel(name,html){
 stop();$('topic').textContent=name;$('toolbody').innerHTML=html;
 if(!$('toolbox').open)$('toolbox').showModal()
}
const closeTool=()=>$('toolbox').close(),writeFile=(name,text,type='text/plain')=>saveAs(new Blob([text],{type}),title()+'-'+name);
function issue(name,msg){panel(name,'<p>'+esc(msg)+'</p>')}
function references(){
 panel('参考片库 · 选择剪辑节奏','<p>选取 16 个连续镜头，在时间标尺上显示橙色切点。保留现有镜头。</p>'+films.map((f,i)=>'<div class="entry"><div>'+esc(f.name)+'　'+esc(f.tag)+'<small>'+f.lens.slice(0,7).join(' / ')+' … 秒 · '+esc(f.source)+'</small></div><button data-film="'+i+'">'+(doc.ref===f.id?'移除标记':'标到时间线')+'</button></div>').join(''));
 for(const btn of all('[data-film]'))btn.onclick=()=>{saveHistory();const id=films[btn.dataset.film].id;doc.ref=doc.ref===id?null:id;closeTool();render()}
}
function srtTime(t){let n=Math.round(t*1000);return [Math.floor(n/3600000),Math.floor(n/60000)%60,Math.floor(n/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(n%1000).padStart(3,'0')}
function timed(kind,index=-1){
 const pack=kind==='pack',x=doc.words[index]||{at:Math.min(pos,Math.max(0,len-1)),d:3,size:pack?9:5,y:pack?50:85,color:'#ffffff',text:''};
 const entries=doc.words.map((r,i)=>({...r,i})).filter(r=>r.kind===kind).sort((a,b)=>a.at-b.at);
 panel(pack?'包装 · 画面标题':'字幕与旁白', '<label>文字<textarea id="copyText" rows="2" maxlength="4000" placeholder="'+(pack?'输入片头或章节标题':'输入字幕，按回车换行')+'">'+esc(x.text)+'</textarea></label>'+
 '<div class="choices"><label>起点 / 秒<input type="number" step=".01" id="from" value="'+(+x.at.toFixed(3))+'"></label><label>时长 / 秒<input type="number" step=".01" id="secs" value="'+(+x.d.toFixed(3))+'"></label><label>字号 / %<input type="number" id="pt" value="'+x.size+'"></label><label>位置<select id="align"><option value="20">上方</option><option value="50">居中</option><option value="85">底部</option></select></label><label>颜色<input type="color" id="ink" value="'+x.color+'"></label></div>'+
 '<div class="choices"><button class="hot" id="putText">'+(index<0?'添加到画面':'更新文字')+'</button>'+(index<0?'':'<button id="eraseText">删除</button>')+(pack?'':'<button id="subIn">导入 SRT</button><button id="subOut">导出 SRT</button><button id="vjump">配音库</button><button id="narrate">导入旁白到 A1</button>')+'</div><small id="wordError">画面范围外的文字不会导出。双击时间标尺上的文字色条可编辑。</small>'+
 entries.map(r=>'<div class="entry"><button data-go="'+r.at+'">'+tc(r.at)+'</button><div>'+esc(r.text)+'</div><button data-word="'+r.i+'">编辑</button></div>').join(''));
 $('align').value=x.y;
 for(const b of all('[data-word]'))b.onclick=()=>timed(kind,+b.dataset.word);
 jumps();
 $('putText').onclick=()=>{
  const word={kind,text:$('copyText').value.trim(),at:round(+$('from').value),d:round(+$('secs').value),color:$('ink').value,y:+$('align').value,size:+$('pt').value};
  if(!word.text||!(word.at>=0&&word.at<limit&&word.d>0&&word.d<=limit&&word.size>=2&&word.size<=16))return $('wordError').textContent='请输入文字、有效时间和 2–16 之间的字号。';
  saveHistory();doc.words[index<0?doc.words.length:index]=word;closeTool();render();seek(word.at);follow(true)
 };
 if(index>=0)$('eraseText').onclick=()=>{saveHistory();doc.words.splice(index,1);closeTool();render()};
 if(pack)return;
 $('vjump').onclick=()=>voiceRoom($('copyText').value.trim());
 $('narrate').onclick=()=>{closeTool();choose(1)};
 $('subOut').onclick=()=>writeFile('字幕.srt',entries.map((r,i)=>(i+1)+'\n'+srtTime(r.at)+' --> '+srtTime(r.at+r.d)+'\n'+r.text+'\n').join('\n'));
 $('subIn').onclick=()=>pickLocal('.srt',async f=>{
  const parse=s=>s.replace(',','.').split(':').reduce((a,v)=>60*a+Number(v),0),rows=[];
  for(const part of (await f.text()).replace(/\r/g,'').trim().split(/\n\s*\n/)){
   const m=part.match(/(\d+:\d+:\d+[.,]\d+)\s+-->\s+(\d+:\d+:\d+[.,]\d+)[^\n]*\n([\s\S]+)/);
   if(!m)throw Error('无法读取字幕时间码');
   rows.push({at:parse(m[1]),d:parse(m[2])-parse(m[1]),text:m[3],kind,color:'#ffffff',size:5,y:85})
  }
  const next=doc.words.concat(rows);validateExtras({...doc,words:next});saveHistory();doc.words=next;closeTool();render();tell('已导入 '+rows.length+' 条字幕')
 })
}
function pickLocal(accept,fn){const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=()=>{if(i.files[0])fn(i.files[0]).catch(e=>issue('读取失败',e.message))};i.click()}
function jumps(){for(const b of all('[data-go]'))b.onclick=()=>{closeTool();seek(+b.dataset.go);follow(true)}}
function shotState(){return [...doc.clips.map(c=>({...c,name:assets.get(c.file).name})),...doc.words.map((x,i)=>({...x,id:'w'+i,name:x.text,l:x.kind==='pack'?4:5}))]}
function report(){
 const base=doc.reference||[],current=shotState(),old=new Map(base.map(c=>[c.id,c])),items=[];
 for(const c of current){
  const before=old.get(c.id);old.delete(c.id);
  if(JSON.stringify(before)===JSON.stringify(c))continue;
  const detail=x=>tc(x.at)+' · '+(+x.d.toFixed(3))+'s'+(x.file?' / 源 '+tc(x.off)+' / '+(+rateOf(x).toFixed(5))+'× / '+x.db+'dB / 淡入 '+x.fi+'s 淡出 '+x.fo+'s':' / '+x.size+'% / '+x.color+' / 位置 '+x.y+'%')+' '+x.name;
  items.push((before?'修改':'新增')+' '+(ids[c.l]||'文字')+' '+(before?detail(before)+' → ':'')+detail(c))
 }
 for(const c of old.values())items.push('删除 '+tc(c.at)+' '+c.name);
 return [doc.title+' · 工程 '+doc.pid,base.length?'与上次留档对照':'当前分轨清单',...items,...doc.notes.map(n=>(n.ok?'[已验收] ':'[待处理] ')+tc(n.at)+' '+n.text)].join('\n')
}
function revisions(){
 panel('返修对照', '<div class="choices"><button id="snapShot">以当前时间线留档</button><button id="diff">查看修改单</button></div><label>在 '+tc(pos)+' 添加意见<input maxlength="1200" id="noteText" placeholder="输入修改要求，回车添加"></label><div class="choices"><button id="addNote">添加批注</button></div>'+doc.notes.map((n,i)=>'<div class="entry"><button data-go="'+n.at+'">'+tc(n.at)+'</button><div>'+esc(n.text)+'</div><button data-mark="'+i+'">'+(n.ok?'已验收 ✓':'待处理')+'</button></div>').join(''));
 $('snapShot').onclick=()=>{saveHistory();doc.reference=shotState();closeTool();tell('已记录当前音画与文字，可对照后续修改')};
 $('diff').onclick=order;$('addNote').onclick=()=>{const text=$('noteText').value.trim();if(text){saveHistory();doc.notes.push({text,at:pos,ok:false});revisions()}};
 $('noteText').onkeydown=e=>{if(e.key==='Enter')$('addNote').click()};
 for(const b of all('[data-mark]'))b.onclick=()=>{saveHistory();const n=doc.notes[b.dataset.mark];n.ok=!n.ok;revisions()};jumps()
}
function order(){panel('剪映修改单','<pre>'+esc(report())+'</pre><button class="hot" id="saveOrder">下载修改单</button>');$('saveOrder').onclick=()=>writeFile('剪映修改单.txt',report())}
function designer(){
 const dialog=$('muLayers'),frame=dialog.querySelector('iframe');stop();
 if(!frame.srcdoc){
  const seed={format:'MU6',width:1920,height:1080,fps,name:doc.title,scenes:[{name:'新镜头',duration:4,bg:'#101115',transition:'cut',layers:[]}]};
  frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob('__LAYERS64__'),c=>c.charCodeAt(0))).replace('/*PROJECT6*/',()=>JSON.stringify(seed).replace(/</g,'\\u003c'))
 }
 dialog.showModal()
}
window.mulight6Close=()=>$('muLayers').close();
window.mulight6Timing=()=>({format:'MU6-TEMPLATE',width:dim.width,height:dim.height,fps,hits:doc.clips.filter(c=>c.l===3).map(c=>c.at),shots:doc.clips.filter(c=>!c.l).sort((a,b)=>a.at-b.at).map(c=>({duration:c.d,direction:'none',transition:'cut',bg:'#15202a',zone:'bottom',accent:'#ff9966'}))});
window.mulight6Preview=async blob=>{if(doc.tracks[0].lock)throw Error('请先解锁 V1');await addFiles([new File([blob],'分层片段.mp4',{type:'video/mp4'})])};
function initTools(){
 $('wait').oncancel=e=>{e.preventDefault();if(!$('abort').hidden)$('abort').click()};
 $('muLayers').oncancel=e=>{e.preventDefault();$('muLayers').querySelector('iframe').contentDocument.getElementById('back')?.click()};
 $('dismiss').onclick=closeTool;
 $('quality').onchange=()=>{saveHistory();doc.quality=+$('quality').value;refreshTools()};
 $('reference').onclick=references;$('pack').onclick=()=>timed('pack');$('captions').onclick=()=>timed('captions');$('designer').onclick=designer;
 $('revision').onclick=revisions;$('order').onclick=order;
 $('openFolder').onclick=()=>parent.document.getElementById('pick')?parent.postMessage({kind:'open-folder'},'*'):$('open').click();
 $('parameters').onclick=()=>{
  panel('保存参数','<p>参数文件只记录时间线，需在同一工程中载入。保留原始素材请使用「保存工程」。</p><div class="choices"><button id="downParam" class="hot">下载参数</button><button id="upParam">载入参数</button></div>');
  $('downParam').onclick=()=>writeFile('参数.json',JSON.stringify(doc,null,2),'application/json');
  $('upParam').onclick=()=>pickLocal('.json',async f=>{const n=JSON.parse(await f.text());verify(n,assets);if(n.pid!==doc.pid||doc.tracks.some(t=>t.lock))throw Error('请打开同一工程并解除轨道锁定');saveHistory();doc=n;closeTool();render()})
 };
 $('watch').onclick=()=>{
  const {w,h}=outputSize();panel('制作监看','<img class="thumb" src="'+dim.toDataURL('image/jpeg')+'"><p>'+tc(pos)+' / '+tc(len)+'　'+w+' × '+h+' · '+fps+' fps</p><p>'+layers.map((l,i)=>l+' '+doc.clips.filter(c=>c.l===i).length).join('　')+'　文字 '+doc.words.length+'</p><small>'+esc(syncState?.path||'本次尚未同步')+'</small><div class="choices"><button id="big">全屏播放</button></div>');$('big').onclick=()=>{closeTool();dim.requestFullscreen?.().catch(()=>{});play()}
 };
 grid.addEventListener('dblclick',e=>{if(e.target.closest('#ticks')){const t=toTime(e.clientX),i=doc.words.findIndex(x=>x.at<=t&&x.at+x.d>t);if(i>=0)timed(doc.words[i].kind,i)}});
 $('sync').onclick=syncDraft
}
