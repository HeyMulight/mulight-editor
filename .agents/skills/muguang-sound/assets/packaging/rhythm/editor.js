(()=>{
'use strict'
const index=()=>mlSel()?0:get()?get().tr+1:-1, names=['V1','A1','A2','A3'],sk=mlStorage+'_controls',row=i=>i?$('track'+(i-1)):$('tracks').firstElementChild
const make=(tag,props={},parent)=>{let n=document.createElement(tag);Object.assign(n,props);parent?.append(n);return n}
const btn=(parent,textContent,title,onclick)=>make('button',{type:'button',textContent,title,onclick},parent)
const svg=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'
const lockIcon=locked=>svg('M6 10H18Q20 10 20 12V19Q20 21 18 21H6Q4 21 4 19V12Q4 10 6 10Z M12 14V17 '+(locked?'M7 10V7a5 5 0 0 1 10 0V10':'M7 10V6a5 4.5 0 0 1 10 0'))
let state={locks:[false,false,false,false],markers:[],guide:[],hidden:false},clipboard=null,mounted=false
const held=i=>state.locks[i]===true,any=()=>state.locks.some(Boolean),warn=i=>toast(names[i]+' 已锁定，点闭锁图标解除后再编辑')
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}
const sig=(m,i)=>JSON.stringify(i===0?m.v1:[m.tracks[i-1],m.clips.filter(c=>c.tr===i-1)])
const conflict=m=>state.locks.findIndex((v,i)=>v&&sig(m,i)!==sig(model,i))
const persist=()=>{try{localStorage.setItem(sk,JSON.stringify(state))}catch{toast('浏览器未能记住本次设置，请保存工程')}}
function load(d){
 if(!d||!Array.isArray(d.locks)||d.locks.length!==4)return
 state={locks:d.locks.map(n=>n===true),markers:Array.isArray(d.markers)?d.markers.filter(m=>m&&Number.isInteger(m.f)&&m.f>=0&&m.f<=mlBaseFrames&&typeof m.name==='string').slice(0,2000):[],guide:Array.isArray(d.guide)?d.guide.filter(n=>Number.isSafeInteger(n)&&n>=0&&n<=mlBaseFrames):[],hidden:d.hidden===true}
}
try{load(JSON.parse(localStorage.getItem(sk)))}catch{}
window.mlRestoreControls=d=>{if(d)load(d);persist();if(mounted)refresh()}
window.mlCanLoad=d=>{const i=conflict(d);if(i>=0)throw Error('载入会改变已锁定的 '+names[i]+'，请先解锁')}
const origEnvelope=envelope
envelope=()=>({...origEnvelope(),editorState:structuredClone(state)})
function toggleLock(i,force){
 if(i<0||i>3)return
 if(drag||mlDrag||edge)return toast('请先松开正在拖动的片段')
 state.locks[i]=force??!held(i)
 persist();refresh();toast(names[i]+(held(i)?' 已锁定，再点一次解锁':' 已解锁，可以编辑'))
}
function controls(){
 const current=index(),locked=held(current)
 for(const el of document.querySelectorAll('#ml-visual input,#ml-replace,#ml-trim'))el.disabled=held(0)
 if(mlSel()&&held(0))for(const id of ['ml-split','ml-remove','ml-prev','ml-next'])$(id).disabled=true
 for(const el of document.querySelectorAll('#selected input,#cmute'))el.disabled=current>0&&locked
 if(locked){$('split').disabled=true;$('del').disabled=true}
}
function refresh(){
 names.forEach((name,i)=>{
  const b=$('ml-lock-'+name),lk=held(i)
  b.title=name+(lk?' 已锁定 · 点击解锁':' 可编辑 · 点击锁定');b.setAttribute('aria-label',b.title)
  b.setAttribute('aria-pressed',String(lk));b.innerHTML=lockIcon(lk)
  row(i).classList.toggle('ml-freeze',lk)
  row(i).querySelectorAll('.mute,.solo,input').forEach(el=>el.disabled=lk)
 })
 const eye=$('ml-eye')
 eye.title=state.hidden?'恢复画面预览':'隐藏画面预览，仅听声音'
 eye.setAttribute('aria-label',eye.title);eye.setAttribute('aria-pressed',String(state.hidden))
 eye.innerHTML=svg('M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0'+(state.hidden?' M3 3L21 21':''))
 $('preview').classList.toggle('ml-dark',state.hidden)
 $('ml-guide-off').hidden=!state.guide.length
 drawStrip();inspect();mark(false);controls();paint()
}
const oldInspect=inspect,oldMark=mark,oldPaint=paint,oldHistory=historyStep,oldFinish=mlFinish,oldStash=stash
inspect=function(){oldInspect();if(mounted)controls()}
mark=function(...args){oldMark(...args);if(mounted&&held(index())){$('split').disabled=$('del').disabled=true;if(!index())$('ml-split').disabled=$('ml-remove').disabled=true}}
historyStep=function(u){
 const dest=(u?stack:future).at(-1)
 if(dest){const i=conflict(dest[0]);if(i>=0)return warn(i)}
 return oldHistory(u)
}
let before=null
stash=function(){
 before=any()?{future:future.slice(),stack:stack.slice(),cur,sel}:null
 oldStash()
}
function revert(){
 if(!any()||!before||!stack.length)return -1
 const prev=stack.at(-1)[0],i=conflict(prev)
 if(i<0)return -1
 model=prev;stack=before.stack;future=before.future;cur=before.cur;sel=before.sel;before=null
 mlReset();invalidate();updated();refresh();jump(cur)
 return i
}
mlFinish=function(...a){
 let i=revert()
 if(i>=0){warn(i);return false}
 oldFinish(...a);return true
}
paint=function(){
 oldPaint()
 if(!mounted||!ready)return
 ctx.save()
 const y0=cnv.getBoundingClientRect().top
 names.forEach((_,i)=>{
  if(!held(i))return
  const r=row(i).getBoundingClientRect(),y=r.top-y0
  ctx.save();ctx.beginPath();ctx.rect(0,y,w,r.height);ctx.clip()
  ctx.fillStyle='#0b0b1040';ctx.fillRect(0,y,w,r.height)
  ctx.beginPath();for(let x=-r.height;x<w;x+=12){ctx.moveTo(x,y+r.height);ctx.lineTo(x+r.height,y)}
  ctx.strokeStyle='#fff4e422';ctx.lineWidth=1.25;ctx.stroke();ctx.restore()
 })
 for(const f of state.guide){
  const x=toX(mlF2S(f));if(x<0||x>w)continue
  ctx.beginPath();ctx.moveTo(x,32);ctx.lineTo(x,34+(h-34)*.17);ctx.strokeStyle='#ffb46a';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([])
  ctx.fillStyle='#ffb46a';ctx.fillRect(x-3,29,6,5)
 }
 for(const m of state.markers){
  if(mlF2S(m.f)>N)continue
  const x=toX(mlF2S(m.f));if(x<0||x>w)continue
  ctx.fillStyle='#70dcff';ctx.beginPath();ctx.moveTo(x-5,18);ctx.lineTo(x+5,18);ctx.lineTo(x+5,25);ctx.lineTo(x,30);ctx.lineTo(x-5,25);ctx.fill()
 }
 if(edge){
  const x=toX(mlF2S(edge.f)),y=34+(h-34)*.17
  ctx.fillStyle='#fb90625e';ctx.fillRect(toX(mlF2S(edge.at)),38,x-toX(mlF2S(edge.at)),y-38)
  ctx.fillStyle='#ffb67e';ctx.fillRect(x-1,35,2,y-35)
  box(cap(x-47,0,w-94),y-28,94,24,4,'#191717ed')
  txt((edge.left?'剪头 ':'剪尾 ')+Math.abs(edge.at-edge.f)+' 帧',cap(x-38,9,w-85),y-16,'#ffbf84',12,'Microsoft YaHei')
 }
 ctx.restore()
}
const cue=()=>mlS2F(cur)
function addMark(){
 const f=cue(),i=state.markers.findIndex(m=>m.f===f)
 if(i<0){state.markers.push({f,name:'标记 '+(state.markers.length+1)});state.markers.sort((a,b)=>a.f-b.f)}
 else state.markers.splice(i,1)
 persist();paint();toast((i<0?'已添加标记 · ':'已移除标记 · ')+clockStr(f/mlF))
}
function markList(){
 const d=$('ml-mark-list');d.replaceChildren()
 const top=make('div',{},d);make('b',{textContent:'时间线标记  '+state.markers.length,style:'flex:1'},top)
 btn(top,'完成','关闭',()=>d.close())
 if(!state.markers.length)make('p',{textContent:'按 M 添加标记，再按一次取消。'},d)
 for(const m of state.markers){
  const tr=make('div',{},d)
  btn(tr,clockStr(m.f/mlF),'跳到标记',()=>{jump(mlF2S(m.f));d.close()}).disabled=mlF2S(m.f)>N
  make('input',{value:m.name,maxLength:65,oninput:e=>{m.name=e.target.value;persist()}},tr)
  btn(tr,'移除','删除标记',()=>{state.markers=state.markers.filter(x=>x!==m);persist();paint();markList()})
 }
 if(!d.open)d.showModal()
}
function copy(){
 const c=mlSel()?.c||get();if(!c)return toast('先选中一个片段')
 clipboard={i:index(),c:{...c}};toast(mlSel()?'镜头已复制，选中目标镜头后按 Ctrl+V 等长替换':'已复制，移动播放头后按 Ctrl+V')
}
function paste(duplicate=false){
 const obj=duplicate&&get()?{i:index(),c:get()}:clipboard
 if(!obj)return toast('先复制一个片段')
 const {i,c}=obj
 if(held(i))return warn(i)
 if(i===0){
  const o=mlSel();if(!o)return toast('在画面轨选择要替换的镜头')
  if(c.to-c.from<o.end-o.start)return toast('复制的镜头较短，请先分割目标镜头')
  pause();stash();model.v1[o.i]={...c,key:o.c.key,to:c.from+o.end-o.start};mlFinish(o.start,o.c.key);return
 }
 const at=duplicate?c.e:cur,len=c.e-c.s
 if(at+len>N)return toast('后方空间不足，请把播放头移到更早的位置')
 pause();stash();const item={...c,s:at,e:at+len,id:++serial};model.clips.push(item);sel=item.id;finish(c.tr);jump(at)
}
function nudge(delta){
 if(held(index()))return warn(index())
 const c=get();if(!c)return toast('选中声音片段后可逐帧移动')
 const d=mlF2S(delta)
 if(c.s+d<0||c.e+d>N)return toast('已到时间线边缘')
 pause();stash();c.s+=d;c.e+=d;finish(c.tr);jump(c.s)
}
function boundary(next,markers=false){
 const a=(markers?state.markers.map(m=>m.f):[...mlItems.map(o=>o.start),mlS2F(N)]).filter(f=>mlF2S(f)<=N)
 const x=next?a.find(f=>mlF2S(f)>cur):a.reverse().find(f=>mlF2S(f)<cur)
 if(x!=null)jump(mlF2S(x))
}
function popup(x,y){
 const p=$('ml-pop'),i=index(),blocked=held(i)
 p.replaceChildren()
 const item=(t,k,fn,disabled=false)=>{let b=btn(p,t,t,()=>{p.hidden=true;fn()});b.disabled=disabled;make('kbd',{textContent:k},b);return b}
 if(i>=0){
  item((blocked?'解锁 ':'锁定 ')+names[i],'Alt + L',()=>toggleLock(i))
  item('分割片段','S',splitAt,blocked||$('split').disabled)
  item('复制片段','Ctrl + C',copy)
  if(i>0)item('向后复制一份','Ctrl + D',()=>paste(true),blocked)
  item(clipboard?.i===0?'粘贴并替换画面':'在播放头粘贴','Ctrl + V',()=>paste(),!clipboard||held(clipboard?.i))
  if(i===0){
   item('替换素材','',()=>$('ml-file').click(),blocked)
   item('裁掉播放头前段','Q',()=>trimSide(1),blocked)
   item('裁掉播放头后段','W',()=>trimSide(0),blocked)
  }else{
   item('前移一帧','Alt + ←',()=>nudge(-1),blocked)
   item('后移一帧','Alt + →',()=>nudge(1),blocked)
   item('单独试听','',()=>$('listen').click())
  }
  item('删除片段','Del',drop,blocked).classList.add('red');make('hr',{},p)
 }
 item('添加 / 取消标记','M',addMark)
 item('管理标记','Shift + M',markList)
 item('上一镜','↑',()=>boundary(false))
 item('下一镜','↓',()=>boundary(true))
 item('锁定全部轨道','',()=>setAll(true))
 item('解锁全部轨道','',()=>setAll(false))
 item('参考片库','',()=>$('ml-pack-tabs').children[0].click())
 p.hidden=false;p.style.left=cap(x,2,innerWidth-p.offsetWidth-6)+'px';p.style.top=cap(y,2,innerHeight-p.offsetHeight-6)+'px'
}
function setAll(locked){if(drag||mlDrag||edge)return;state.locks.fill(locked);persist();refresh();toast(locked?'已锁定全部轨道':'已解锁全部轨道')}
function trimSide(left){
 const o=mlSel(),f=mlS2F(cur)
 if(!o||f<=o.start||f>=o.end)return toast('请把播放头移到选中镜头内')
 if(held(0))return warn(0)
 mlTrim(left?f-o.start:0,left?0:o.end-f)
}
function onKey(e){
 if(!mounted||document.querySelector('dialog[open]')||$('ml-pack-overlay')||e.target.matches('textarea,select,input:not([type=range]),[contenteditable=true]'))return
 const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey
 if(edge||drag||mlDrag){if(k==='escape'&&edge){edge=null;paint();mlInspect()}stop(e);return}
 if(k==='escape'){$('ml-pop').hidden=true;return}
 if(cmd&&k==='c'){stop(e);copy()}
 else if(cmd&&k==='v'){stop(e);paste()}
 else if(cmd&&k==='d'&&get()){stop(e);paste(true)}
 else if(e.altKey&&k==='l'){stop(e);toggleLock(index())}
 else if(e.altKey&&['arrowleft','arrowright'].includes(k)){stop(e);nudge(k==='arrowleft'?-1:1)}
 else if(!cmd&&['arrowup','arrowdown'].includes(k)&&e.target.type!=='range'){stop(e);boundary(k==='arrowdown',e.shiftKey)}
 else if(!cmd&&k==='m'){stop(e);e.shiftKey?markList():addMark()}
 else if(!cmd&&mlSel()&&['q','w'].includes(k)){stop(e);trimSide(k==='q')}
 else if(!cmd&&['s','delete','backspace'].includes(k)&&held(index())){stop(e);warn(index())}
}
function target(e){
 const f=fromX(e.offsetX),video=e.offsetY>=37&&e.offsetY<=34+(h-34)*.17
 const a=!video&&hitAt(e.offsetX,e.offsetY).c,i=video?0:a?a.tr+1:-1
 return {i,choose:()=>{if(video)mlChoose(mlCurrent(f).shot.c.key,f);else{pause();selectClip(a?.id||0);jump(f)}}}
}
let edge=null
function nearEdge(e){
 if(held(0)||e.offsetY<39||e.offsetY>34+(h-34)*.17-4)return
 const o=mlCurrent(fromX(e.offsetX)).shot,l=toX(mlF2S(o.start)),r=toX(mlF2S(o.end)),x=e.offsetX
 if(r-l<14||o.end<=o.start+1||Math.min(x-l,r-x)>5)return
 const left=x-l<r-x,at=left?o.start:o.end
 return {left,o,at,f:at,x}
}
function connect(){
 window.addEventListener('pointermove',e=>{
  if(!edge)return
  stop(e)
  const {o,at,left,x}=edge,delta=mlS2F((e.clientX-cnv.getBoundingClientRect().left-x)*N/zoom/w)
  edge.f=cap(at+delta,o.start+(left?0:1),o.end-(left?1:0))
  jump(mlF2S(left?edge.f:edge.f-1),false);paint()
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>{
  if(!edge||e.target!==cnv)return
  const {left,at,f}=edge;edge=null;stop(e)
  if(event==='pointerup'&&at!==f)mlTrim(left?f-at:0,left?0:at-f)
  paint();cnv.style.cursor='auto'
 },true)
 window.addEventListener('keydown',onKey,true)
 window.addEventListener('pointerdown',e=>{
  if(!$('ml-pop').contains(e.target))$('ml-pop').hidden=true
  if(e.target!==cnv||e.button!==0)return
  if(e.offsetY<=34){
   const p=[...state.markers.map(x=>x.f),...state.guide].find(f=>Math.abs(toX(mlF2S(f))-e.offsetX)<5)
   if(p!=null){stop(e);jump(mlF2S(p));return}
  }
  const t=target(e)
  if(held(t.i)){stop(e);t.choose();cnv.style.cursor='not-allowed';return}
  const hit=nearEdge(e)
  if(hit){stop(e);edge=hit;mlChoose(hit.o.c.key,mlF2S(hit.left?hit.at:hit.at-1));cnv.setPointerCapture(e.pointerId);paint()}
 },true)
 cnv.addEventListener('pointermove',e=>{
  const t=target(e)
  if(!drag&&!mlDrag&&held(t.i)){cnv.style.cursor='not-allowed';cnv.title=names[t.i]+' 已锁定 · 点击轨道旁的锁解锁'}
  else if(nearEdge(e)){cnv.style.cursor='ew-resize';cnv.title='向内拖动裁剪镜头 · Esc 取消'}
 })
 cnv.oncontextmenu=e=>{stop(e);target(e).choose();popup(e.clientX,e.clientY)}
 window.addEventListener('click',e=>{
  if(e.target.closest('#reset')&&any()){stop(e);return warn(state.locks.indexOf(true))}
  if(e.target.closest('#split,#del,#ml-visual button,#cmute')&&held(index())){stop(e);warn(index())}
 },true)
}
function sendLib(e){
 const child=$('ml-pack-overlay')?.contentWindow
 if(!child||e.source!==child)return
 const d=e.data||{},items=mlItems.map(o=>({a:o.c.from,b:o.c.to,asset:!!o.c.asset,key:o.c.key}))
 const answer=(action,extra={})=>child.postMessage({action,...extra},'*')
 if(d.action==='ml_lib_ready')return answer('ml_timeline',{items,locks:state.locks})
 if(!['ml_guide','ml_trial'].includes(d.action))return
 const fail=msg=>answer('ml_error',{msg})
 if(JSON.stringify(items)!==JSON.stringify(d.items))return fail('本片时间线已变化，请关闭片库重新打开')
 if(d.action==='ml_guide'){
  if(!Array.isArray(d.guide)||d.guide.length>mlBaseFrames||!d.guide.every(f=>Number.isSafeInteger(f)&&f>=0&&f<=mlS2F(N)))return
  state.guide=d.guide;persist();refresh();answer('ml_done');return toast('橙色虚线是参考切点，点击标尺可定位')
 }
 if(held(0))return fail('V1 已锁定，请先点击画面轨的锁解锁')
 const a=d.lengths
 if(!Array.isArray(a)||a.length!==items.length||!a.every((n,i)=>Number.isSafeInteger(n)&&n>=1&&n<=items[i].b-items[i].a))return fail('镜长不符合当前时间线')
 if(a.every((n,i)=>n===items[i].b-items[i].a))return fail('没有需要裁短的镜头')
 pause();stash()
 for(let o of mlItems.slice().reverse()){
  const n=o.end-o.start-a[o.i]
  if(n){mlRemoveAudio(o.end-n,o.end);o.c.to-=n;N-=mlF2S(n)}
 }
 const i=revert()
 if(i>=0)return fail('试剪会改动已锁定的 '+names[i]+'，已取消。可以先显示切点，或返回解锁。')
 state.guide=[];persist();$('ml-guide-off').hidden=true
 mlFinish(mlItems[cap(d.first|0,0,mlItems.length-1)].start,mlItems[cap(d.first|0,0,mlItems.length-1)].c.key)
 answer('ml_done');toast('已应用试剪 · Ctrl+Z 可一次撤销')
}
window.addEventListener('message',sendLib)
function init(){
 if(!ready||!$('ml-remove').onclick)return setTimeout(init,65)
 names.forEach((n,i)=>{
  const group=row(i).querySelector(i?'.tog':'.small')
  if(!i){
   group.replaceChildren();group.className='tog small'
   const eye=btn(group,'','隐藏画面预览',e=>{e.stopPropagation();state.hidden=!state.hidden;persist();refresh()});eye.id='ml-eye';eye.className='ml-eye'
  }
  const b=btn(group,'','锁定 '+n,e=>{e.stopPropagation();toggleLock(i)})
  b.id='ml-lock-'+n;b.className='ml-lock'
 })
 make('div',{id:'ml-pop',hidden:true},document.body)
 make('dialog',{id:'ml-mark-list'},document.body)
 const markButton=btn(null,'','添加 / 取消标记 M · 右击管理标记',addMark)
 markButton.className='ic';markButton.id='ml-addmark';markButton.innerHTML=svg('M6 3H18V21L12 17L6 21Z M9 9H15M12 6V12')
 markButton.oncontextmenu=e=>{stop(e);markList()}
 const more=btn(null,'','更多剪辑操作 · 也可以右击片段',()=>{const r=more.getBoundingClientRect();popup(r.left,r.bottom)})
 more.id='ml-more';more.className='ic';more.innerHTML=svg('M4 12h1m6 0h1m6 0h1')
 const off=btn(null,'切点 ×','隐藏参考切点',()=>{state.guide=[];refresh();persist()})
 off.id='ml-guide-off';$('reset').after(markButton,more,off)
 mounted=true;connect();refresh()
 if(location.hash==='#library'){$('ml-pack-tabs').children[0].click();history.replaceState(null,'','#desk')}
}
init()
})()
