const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),round=n=>Math.round(n*1000)/1000,check=(v,s)=>{if(!v)throw Error(s)}
const $=id=>document.getElementById(id),make=(tag,parent,props={})=>{const e=document.createElement(tag);Object.assign(e,props);parent.append(e);return e}
const packet=JSON.parse($('packet').textContent),fps=packet.fps,embedded=parent!==window,storeKey='mulight_rhythm_library_v2',movie=$('movie')
const sum=a=>a.reduce((v,x)=>v+x,0),fmt=n=>n.toFixed(2)+'s',clock=t=>new Date(Math.round(t*1000)).toISOString().slice(11,22),uid=()=>crypto.randomUUID()
const urlOk=s=>{try{return typeof s==='string'&&['https:','http:'].includes(new URL(s).protocol)}catch{return false}}
const send=(action,arg={})=>parent.postMessage({action,...arg},'*'),say=text=>{$('message').textContent=text}
const write=(file,data)=>{const a=document.createElement('a');a.download=file+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
const links=packet.assets.map((r,i)=>({...r,id:'ref'+i,tag:r.action,category:r.category||'项目参考',source:r.by})),base=[...packet.base,...links],local=new Map()
let custom=[],fav=new Set(),items=packet.bounds.slice(1).map((b,i)=>({a:packet.bounds[i],b,key:i+1,asset:false})),locks=[],active=base[0],group='measured',page=0,trial=null,cancel=false,attach=null,run=0
const all=()=>[...custom,...base],sec=n=>round(n/fps),txt=(id,v)=>$(id).textContent=v
function clean(r){
 check(typeof r?.name==='string'&&r.name.trim(),'缺少片名')
 const o={id:uid()}
 for(const k of ['name','tag','category','note','source','method','use','evidence','action'])if(typeof r[k]==='string')o[k]=r[k].slice(0,500)
 if(urlOk(r.url))o.url=r.url
 o.at=Number.isFinite(r.at)&&r.at>=0&&r.at<86400?r.at:0
 o.index=Number.isSafeInteger(r.index)&&r.index>0?r.index:1
 if(r.lens){
  check(Array.isArray(r.lens)&&r.lens.length>0&&r.lens.length<=5000&&r.lens.every(v=>Number.isFinite(v)&&v>0&&v<=7200)&&sum(r.lens)<86400,'请检查镜头时长')
  o.lens=r.lens
 }else check(o.url,'链接应以 http 或 https 开头')
 return o
}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify({custom,fav:[...fav]}))}
 catch{say('本地空间不足，请导出片库备份')}
}
try{
 const o=JSON.parse(localStorage.getItem(storeKey))
 if(o){custom=o.custom.map(r=>({...clean(r),id:String(r.id)}));fav=new Set(o.fav)}
}catch{say('未能读取之前的片库，可以重新导入备份')}
const excerpt=()=>active.lens.slice(page,page+16)
const uidAt=()=>active.at+sum(active.lens.slice(0,page))
function list(pick=false){
 const q=$('q').value.trim().toLowerCase()
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.group===group))
 const a=all().filter(o=>(group==='fav'?fav.has(o.id):!!o.lens===(group==='measured'))&&[o.name,o.tag,o.category,o.note,o.source].join(' ').toLowerCase().includes(q))
 txt('total',all().filter(o=>o.lens).length+' 段节奏  /  '+all().filter(o=>!o.lens).length+' 条资料')
 if(pick&&a.length&&!a.includes(active)){active=a[0];page=0}
 const cards=$('cards');cards.replaceChildren()
 if(!a.length)make('p',cards,{textContent:group==='fav'?'点击片名旁的星标收藏。':'没有匹配条目，可以导入视频或收藏链接。'})
 for(const o of a){
  const c=make('div',cards,{className:'card'+(active===o?' on':''),tabIndex:0}),line=make('div',c,{className:'row'})
  make('b',line,{textContent:o.name})
  const star=make('button',line,{className:'star'+(fav.has(o.id)?' gold':''),textContent:fav.has(o.id)?'★':'☆',title:fav.has(o.id)?'取消收藏':'加入收藏'})
  star.onclick=e=>{e.stopPropagation();if(fav.has(o.id))fav.delete(o.id);else fav.add(o.id);save();list(true)}
  make('small',c,{textContent:[o.tag,o.lens?o.lens.length+' 镜   ·   '+sum(o.lens).toFixed(1)+' 秒':o.evidence||'仅链接'].join('   ·   ')})
  if(o.lens){
   const bar=make('div',c,{className:'ribbon'})
   for(const n of o.lens.slice(0,32))make('i',bar).style.flex=n+' 1 0'
  }
  c.onclick=()=>{active=o;page=0;list();render()};c.onkeydown=e=>{if(e.key==='Enter'&&e.target===c)c.click()}
 }
 if(pick)render()
}
function setActive(o){
 active=o;group=o.lens?'measured':'links';page=0;$('q').value='';list();render();$('cards').scrollTop=0
}
function show(v,src){if(v.getAttribute('src')!==src){v.src=src;v.load()}}
function stop(){
 ++run;movie.pause();txt('play','▶ 试看片段')
 document.querySelectorAll('.live').forEach(n=>n.classList.remove('live'))
}
function resetMovie(){
 stop();show(movie,packet.src);movie.muted=true;txt('project','本片预览 · '+packet.title)
}
movie.addEventListener('loadeddata',()=>{
 if(movie.paused&&movie.currentTime===0&&movie.getAttribute('src')===packet.src&&$('play').textContent.includes('试看')&&movie.duration>1){
   movie.currentTime=Math.min(movie.duration*.15,4.44)
 }
})
function render(){
 resetMovie()
 const a=active,l=!!a.lens
 $('measured').hidden=!l;$('details').hidden=l;$('discard').hidden=!custom.includes(a)
 txt('name',a.name);txt('tag',[a.category,a.tag].filter(Boolean).join('   /   '));$('metrics').replaceChildren()
 $('source').hidden=!urlOk(a.url);if(urlOk(a.url))$('source').href=a.url;txt('source',(a.source||'查看原链接')+' ↗')
 const push=(v,label)=>{const e=make('div',$('metrics'));make('b',e,{textContent:v});make('small',e,{textContent:label})}
 if(!l){
  txt('stamp',a.evidence||'仅收藏链接');txt('notes',a.note||'未导入视频，暂无镜头节奏。')
  txt('detail',a.use||'导入你可以使用的本地视频，拆解完成后即可对照剪辑。')
  $('example').hidden=!a.end;return
 }
 const b=excerpt(),t=sum(b),max=Math.max(...b),first=uidAt()
 txt('stamp',[a.method||'导入片段',clock(first)+' – '+clock(first+t),'第 '+(a.index+page)+' 镜起'].join('   ·   '))
 push(b.length,'参考镜头');push(fmt(t),'片段时长');push(fmt(t/b.length),'平均镜长');push(fmt(Math.min(...b)),'最短镜头')
 const chunks=[0,1,2,3].map(i=>b.slice(Math.floor(i*b.length/4),Math.floor((i+1)*b.length/4))).filter(x=>x.length)
 txt('notes',a.note||'')
 txt('stat',b.length>=4?'分成四组看平均镜长　'+chunks.map(x=>fmt(sum(x)/x.length)).join('  →  '):'导入更多镜头可以比较节奏变化')
 txt('excerpt',(page+1)+' – '+(page+b.length)+' / '+a.lens.length)
 for(const id of ['prev','next'])$(id).hidden=a.lens.length<=16
 $('prev').disabled=!page;$('next').disabled=page+16>=a.lens.length
 $('bars').replaceChildren()
 b.forEach((n,i)=>{
  const button=make('button',$('bars'),{title:'第 '+(a.index+i+page)+' 镜   '+fmt(n)+'   '+clock(first+sum(b.slice(0,i)))})
  button.style.height=Math.max(4,n/max*76)+'%'
  make('span',button,{textContent:n.toFixed(2)})
  button.onclick=()=>{if(local.has(a.id)){playParts([{a:first+sum(b.slice(0,i))-a.at,b:first+sum(b.slice(0,i+1))-a.at}],local.get(a.id),'导入片 · '+a.name)}else say(button.title+' · 只保存了计时数据')}
 })
 if(!a.note&&chunks.length>1){
  const t=chunks.map(x=>sum(x)/x.length)
  txt('notes',a.id==='max'?'前八镜平均约 3.34 秒，接下来四镜平均只有 1.05 秒。把这段加速放在动作高潮前，收尾再留出呼吸。':'最密的一组在第 '+(t.indexOf(Math.min(...t))+1)+' 段。选择本片的镜头范围，观察这段加速会落在哪个动作上。')
 }
 compare()
}
function range(){
 for(const id of ['start','end']){
  const el=$(id);el.replaceChildren()
  items.forEach((o,i)=>el.add(new Option(String(i+1).padStart(2,'0'),i)))
  el.value=id==='start'?0:items.length-1
 }
}
function compare(){
 if(!active.lens)return
 stop()
 const first=+$('start').value,last=+$('end').value,level=+$('blend').value/100,unit=items.map(o=>o.b-o.a)
 const now=unit.slice(first,last+1),a=excerpt(),k=now.length,total=sum(now)
 if(!k)return
 const pos=i=>{const p=i*a.length/k;return (sum(a.slice(0,Math.floor(p)))+(a[Math.floor(p)]||0)*(p%1))/sum(a)*total}
 const ref=now.map((n,i)=>pos(i+1)-pos(i))
 const proposed=now.map((n,i)=>i===k-1&&$('preserve').checked?n:Math.min(n,Math.max(Math.round(.44*fps),Math.ceil(n*.58),Math.round(n+(ref[i]-n)*level))))
 const lengths=unit.slice();lengths.splice(first,k,...proposed)
 const offset=sum(unit.slice(0,first)),guide=now.slice(1).map((_,i)=>Math.round(pos(i+1))+offset)
 trial={lengths,items,first,last,guide}
 txt('amount',Math.round(level*100)+'%')
 const cut=total-sum(proposed),count=now.filter((n,i)=>n!==proposed[i]).length
 txt('delta','裁短 '+count+' 镜，共减 '+fmt(cut/fps)+'，全片 '+fmt(sum(unit)/fps)+' → '+fmt(sum(lengths)/fps)+'。只剪镜尾，配乐原速，音效跟画面移动。')
 for(const [id,arr] of Object.entries({ref,now,trial:proposed})){
  const wrap=$(id);wrap.replaceChildren()
  arr.forEach((n,i)=>{
   const el=make('button',wrap,{textContent:n/total>.04?String(first+i+1).padStart(2,'0'):'',title:'本片第 '+(first+i+1)+' 镜 · '+fmt(n/fps)})
   el.style.flex=n+' 1 0';el.onclick=()=>preview(i,id==='trial')
  })
  if(id==='trial'&&cut)make('i',wrap).style.flex=cut+' 1 0'
  txt(id+'time',fmt(sum(arr)/fps))
 }
 $('guide').disabled=!guide.length;$('use').disabled=!count
 if(!embedded){txt('use','打开剪辑台试剪');txt('guide','去剪辑台对照')}
 say(locks[0]?'V1 已锁定，仍可预览和显示切点。':locks.some(Boolean)?'试剪会检查锁定的轨道，有冲突时整次取消。':'参考比例按所选范围缩放。点击条块看本片对应镜头，预览默认静音。')
}
function waitMedia(v,ev){
 return new Promise((ok,no)=>{
  const finish=bad=>{clearTimeout(timer);v.removeEventListener(ev,done);v.removeEventListener('error',err);bad?no(Error('视频读取失败，建议导入 H.264 MP4。')):ok()}
  const done=()=>finish(false),err=()=>finish(true),timer=setTimeout(err,15000)
  v.addEventListener(ev,done);v.addEventListener('error',err)
 })
}
async function seek(v,t){
 if(v.readyState>=2&&Math.abs(v.currentTime-t)<.0003&&!v.seeking)return
 const wait=waitMedia(v,'seeked');v.currentTime=t;await wait
}
function dispose(item){item.el.pause();item.el.removeAttribute('src');item.el.load();URL.revokeObjectURL(item.url)}
async function decode(file){
 const el=document.createElement('video'),url=URL.createObjectURL(file),item={el,url,video:true};el.muted=true;el.preload='auto';el.playsInline=true
 try{const wait=waitMedia(el,'loadeddata');el.src=url;await wait;return item}catch(e){dispose(item);throw e}
}
async function playParts(parts,src,title,audible=false){
 stop();const token=run
 show(movie,src);movie.muted=!audible;movie.playbackRate=1;txt('project',title);txt('play','■ 停止预览')
 try{
  if(movie.readyState<1)await waitMedia(movie,'loadedmetadata')
  for(const p of parts){
   if(token!==run)return
   await seek(movie,p.a)
   if(token!==run)return
   for(const e of document.querySelectorAll('.timeline button.live'))e.classList.remove('live')
   if(p.i!=null)$(p.track).children[p.i]?.classList.add('live')
   await movie.play()
   while(token===run&&!movie.ended&&movie.currentTime<p.b-.013){
    if(movie.paused){stop();return}
    await new Promise(requestAnimationFrame)
   }
   if(token!==run)return
   movie.pause()
  }
 }catch(e){if(token===run)say('预览中断。'+e.message)}
 finally{if(token===run)stop()}
}
function preview(i=null,edited=true){
 const {first,last,lengths}=trial
 const parts=[]
 for(let j=first;j<=last;j++){
  if(i!==null&&j!==i+first)continue
  const o=items[j]
  if(o.asset)return say('选区有替换素材，请在多轨剪辑台预览。')
  parts.push({a:o.a/fps,b:(edited?o.a+lengths[j]:o.b)/fps,i:j-first,track:edited?'trial':'now'})
 }
 playParts(parts,packet.src,(edited?'试剪画面':'当前剪辑')+' · 静音')
}
function restore(){
 let p
 try{p=JSON.parse(sessionStorage.getItem('ml-ref-return'));sessionStorage.removeItem('ml-ref-return')}catch{}
 if(!p||Date.now()-p.time>120000||!all().find(x=>x.id===p.id))return
 setActive(all().find(x=>x.id===p.id));page=p.page;render()
 $('blend').value=p.level;$('preserve').checked=p.keep
 if(p.last<items.length){$('start').value=p.first;$('end').value=p.last}
 compare()
}
function dispatch(action){
 if(embedded)send(action,trial)
 else{
  try{sessionStorage.setItem('ml-ref-return',JSON.stringify({time:Date.now(),first:trial.first,last:trial.last,level:$('blend').value,keep:$('preserve').checked,id:active.id,page}))}catch{}
  location.href='../沐光剪辑台.html#library'
 }
}
function closePanel(){stop();if(embedded)send('ML_close_pack');else location.href='../沐光剪辑台.html#desk'}
window.addEventListener('message',e=>{
 if(e.source!==parent||!embedded)return
 const d=e.data||{}
 if(d.action==='ml_timeline'){items=d.items;locks=d.locks;range();compare();restore()}
 if(d.action==='ml_done')closePanel()
 if(d.action==='ml_error')say(d.msg)
})
function remember(o){
 if(!o.lens&&custom.find(a=>a.url===o.url&&!a.lens))return custom.find(a=>a.url===o.url&&!a.lens)
 const seen=all().find(a=>a.name===o.name&&JSON.stringify(a.lens)===JSON.stringify(o.lens)&&a.at===o.at)
 if(seen)return seen
 custom.unshift(o);return o
}
async function loadFiles(files){
 if(!files.length)return
 const ui=$('progress');cancel=false;ui.hidden=false
 for(let b of ['import','bind'])$(b).disabled=true
 let latest=null,imported=0,errors=[]
 for(const file of files){
  if(cancel)break
  const progress=f=>{ui.querySelector('i').style.width=f*100+'%';ui.querySelector('small').textContent='本地拆镜   '+Math.round(f*100)+'%'}
  progress(0)
  const name=file.name.replace(/\.\w+$/,'')
  try{
   if(/\.json$/i.test(file.name)){
    check(file.size<12e6,'片库文件过大')
    const j=JSON.parse(await file.text())
    const data=j.format==='MU6-TEMPLATE'?[{name,lens:j.shots.map(s=>s.duration),method:'沐光拆镜',tag:'本地模板'}]:j.format==='mulight.library/1'?j.entries:[j]
    check(Array.isArray(data)&&data.length<=1500,'不支持该片库格式')
    const cleanData=data.map(clean)
    cleanData.forEach((o,i)=>{latest=remember(o);if(data[i].favorite)fav.add(latest.id);imported++})
   }else{
    const {info,frames,audio}=await analyzeLocal(file,progress,()=>cancel)
    check(!cancel,'已取消拆解')
    const template=analyzeRows(info,frames,audio)
    const o=clean({name:attach?.name||name,source:attach?.source,url:attach?.url,tag:attach?.tag||'本地导入',category:'我的参考',method:'自动估算 · '+template.scanRate+' Hz',note:'本机估算切点，闪光、运动和叠化可能影响判断。点击镜长柱回看对应镜头。关闭片库后只保留计时数据。',lens:template.shots.map(s=>s.duration)})
    latest=remember(o);imported++
    if(local.has(latest.id))URL.revokeObjectURL(local.get(latest.id))
    local.set(latest.id,URL.createObjectURL(file));attach=null
   }
  }catch(e){errors.push(file.name+' · '+e.message)}
 }
 save();attach=null;ui.hidden=true;for(const b of ['import','bind'])$(b).disabled=false
 if(latest)setActive(latest)
 say((imported?'已读取 '+imported+' 条。 ':'')+errors.join('   '))
}
$('cancel').onclick=()=>{cancel=true}
$('discard').onclick=()=>{
 if(!custom.includes(active)||!confirm('从本地片库移除「'+active.name+'」？'))return
 custom=custom.filter(x=>x!==active);fav.delete(active.id)
 if(local.has(active.id)){URL.revokeObjectURL(local.get(active.id));local.delete(active.id)}
 save();setActive(base[0])
}
$('form').querySelector('form').onsubmit=e=>{
 e.preventDefault()
 try{const o=remember(clean({name:$('title').value.trim(),tag:'收藏链接',category:'我的参考',note:$('memo').value,url:$('url').value.trim()}));fav.add(o.id);save();setActive(o);$('form').close();e.target.reset();say('已收藏。导入视频可以提取镜头节奏。')}
 catch(err){$('url').setCustomValidity(err.message);$('url').reportValidity()}
}
$('url').oninput=()=>$('url').setCustomValidity('')
$('new').onclick=()=>$('form').showModal()
$('helpbtn').onclick=()=>$('manual').showModal()
$('dump').onclick=()=>write('沐光参考片库',{format:'mulight.library/1',entries:all().map(o=>({...o,favorite:fav.has(o.id)}))})
$('one').onclick=()=>write(active.name+'-镜头节奏',{...active,at:uidAt(),index:active.index+page,lens:excerpt()})
$('learn').onclick=()=>{const o=remember(clean({name:packet.title,tag:'从本片保存',method:'工程时间线',category:'我的剪辑',lens:items.map(i=>sec(i.b-i.a))}));save();setActive(o);say('已保存当前时间线的镜长，可导出复用。')}
$('file').onchange=e=>{const files=[...e.target.files];e.target.value='';loadFiles(files)}
$('import').onclick=()=>{attach=null;$('file').click()}
$('bind').onclick=()=>{attach=active;$('file').click()}
$('q').oninput=()=>list(true)
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{group=b.dataset.group;$('q').value='';list(true)})
$('prev').onclick=()=>{page=Math.max(0,page-16);render()}
$('next').onclick=()=>{page+=16;render()}
$('play').onclick=()=>$('play').textContent.includes('停止')?stop():preview()
$('guide').onclick=()=>dispatch('ml_guide')
$('use').onclick=()=>dispatch('ml_trial')
$('back').onclick=closePanel
$('example').onclick=()=>playParts([{a:active.at,b:active.end}],packet.src,'本片 · '+active.action,true)
$('origin').onclick=()=>{if(active.lens)preview(null,false);else playParts([{a:0,b:packet.frames/fps}],packet.src,'本片 · '+packet.title,true)}
for(const id of ['start','end','blend','preserve'])$(id).oninput=()=>{
 if(+$('start').value>+$('end').value)$(id==='start'?'end':'start').value=$(id).value
 compare()
}
window.onkeydown=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))closePanel()}
range();list();render()
if(embedded)send('ml_lib_ready')

