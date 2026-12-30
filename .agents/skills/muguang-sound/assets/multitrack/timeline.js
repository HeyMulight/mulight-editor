const grid=$('grid'),tracks=$('tracks'),bin=$('bin');
const startX=()=>parseFloat(getComputedStyle(document.body).getPropertyValue('--lab')),toTime=x=>(x-tracks.getBoundingClientRect().left+tracks.scrollLeft-startX())/scale;
function follow(force=false){
 const x=pos*scale,visible=tracks.clientWidth-startX();
 if(x-tracks.scrollLeft>visible-8||x<tracks.scrollLeft||force)tracks.scrollLeft=Math.max(0,x-visible*.28);
}
function listBin(){
 $('amount').textContent=assets.size||'';bin.replaceChildren();
 if(!assets.size){bin.innerHTML='<div id="emptyBin">'+icon('plus')+'<b>导入素材</b><small>视频、原声、配乐、音效</small></div>';$('emptyBin').onclick=()=>choose();return}
 for(const a of assets.values()){
  const row=document.createElement('div');row.className='source';row.draggable=true;row.title='拖到时间线，或点加号追加';
  row.innerHTML=(a.video?'<img alt="" class="pic" src="'+a.thumb+'">':'<div class="pic">'+icon('audio')+'</div>')+'<div class="grow"><b class="ell">'+esc(a.name)+'</b><small class="mono">'+tc(a.d)+'　'+(a.video?'V':'A')+'</small></div><button class="flat" title="追加至时间线">'+icon('plus')+'</button>';
  row.ondragstart=e=>{e.dataTransfer.setData('application/x-mulight',a.id);e.dataTransfer.effectAllowed='copy'};
  row.querySelector('button').onclick=()=>addOne(a.id);bin.append(row)
 }
}
function wave(canvas,a,c,w){
 canvas.width=cap(Math.ceil(w),4,5000);canvas.height=66;let p=canvas.getContext('2d');p.fillStyle=colors[c.l];const arr=a.wave;if(!arr)return;
 const st=c.off/a.audio.duration*arr.length,step=c.d*rateOf(c)/a.audio.duration*arr.length/canvas.width;
 for(let x=0;x<canvas.width;x+=2){let k=Math.floor(st+x*step),r=0;for(let j=k;j<k+Math.max(1,step*2);j++)r=Math.max(r,arr[j]||0);
 const t=x/canvas.width*c.d,en=Math.min(1,c.fi?t/c.fi:1,c.fo?(c.d-t)/c.fo:1),height=Math.max(1,Math.min(65,Math.pow(r,.65)*74*en*Math.pow(10,c.db/20)));p.fillRect(x,33-height/2,1.6,height)}
}
function linked(c){return c.link?doc.clips.filter(x=>x.link===c.link):[c]}
const blocked=c=>linked(c).some(x=>doc.tracks[x.l].lock);
function barrier(c){if(!c)return true;if(!blocked(c))return false;tell('请先解锁片段所在轨或关联轨');return true}
function overlaps(group){return group.some(x=>x.at<-.00001||x.at+x.d>limit||(!x.l&&doc.clips.some(k=>k.l===0&&k.id!==x.id&&x.at<k.at+k.d-.001&&k.at<x.at+x.d-.001)))}
const normalize=c=>{c.fi=Math.min(c.fi,c.d);c.fo=Math.min(c.fo,c.d)};
function drawClips(){
 for(let i=0;i<4;i++){
  const lane=$('lane'+i);lane.replaceChildren();
  const sorted=doc.clips.filter(c=>c.l===i).sort((a,b)=>a.at-b.at),slots=[],rows=[];
  for(const c of sorted){let r=slots.findIndex(t=>t<=c.at+.001);if(r<0)r=slots.length;slots[r]=c.at+c.d;rows.push(r)}
  lane.parentElement.style.minHeight=Math.max(i===0?65:56,slots.length*43)+'px';
  if(!sorted.length)lane.innerHTML='<span class="placeholder">'+['拖入视频，或点左侧 ＋','视频原声或旁白','拖入配乐','拖入音效'][i]+'</span>';
  sorted.forEach((c,j)=>{
   const a=assets.get(c.file),el=document.createElement('div'),w=scale*c.d;
   el.className='block'+(c.id===selection?' on':'')+(w<24?' tiny':'');el.dataset.id=c.id;
   el.style.cssText='left:'+c.at*scale+'px;width:'+w+'px;top:calc('+rows[j]*100/slots.length+'% + 4px);height:calc('+100/slots.length+'% - 8px)';
   el.title=a.name+'　'+tc(c.at)+' – '+tc(c.at+c.d);
   el.innerHTML='<span class="ell">'+(rateOf(c)!==1?+rateOf(c).toFixed(3)+'× · ':'')+esc(a.name)+'</span>'+(i===0?'<div class="thumb"></div>':'<canvas></canvas>')+'<em class="left" data-edge="in"></em><em class="right" data-edge="out"></em>';
   if(!i)el.querySelector('.thumb').style.backgroundImage='url("'+a.thumb+'")';else wave(el.querySelector('canvas'),a,c,w);
   el.onpointerdown=e=>begin(e,c);lane.append(el)
  })
 }
}
function build(){
 const available=Math.max(100,tracks.clientWidth-startX()-22),span=Math.max(end(),pos,1);
 scale=cap((len?available/Math.max(span*1.04,4):available/20)*zoom,.001,400);
 const width=Math.max(available+22,Math.min(600000,(len?span*1.03:20)*scale+10));
 grid.style.width=(width+startX())+'px';grid.innerHTML='<div id="rule"><div class="label muted">轨道</div><div id="ticks"></div></div>';
 const tick=[1/30,.1,.25,.5,1,2,5,10,15,30,60,120,300,600,1800,3600,7200,14400,28800,43200,86400].find(t=>t*scale>=68)||86400;
 for(let n=0;n<width/scale;n+=tick){const s=document.createElement('span');s.style.left=n*scale+'px';s.textContent=tc(n,tick>=1);$('ticks').append(s)}
 guides(width);$('ticks').style.background='repeating-linear-gradient(90deg,#333841 0 1px,transparent 1px '+(tick*scale/5)+'px) left bottom/100% 4px no-repeat';
 for(let i=0;i<4;i++){
  const t=doc.tracks[i],row=document.createElement('div');row.className='track'+(!i?' v':'');
  row.style.cssText='--t:'+colors[i]+';--bg:'+bases[i];
  const option=(k,s,title)=>'<button data-key="'+k+'" title="'+title+'" aria-label="'+ids[i]+' '+title+'" aria-pressed="'+!!t[k]+'" class="'+(t[k]?'active':'flat')+'">'+s+'</button>';
  row.innerHTML='<div class="label"><b>'+ids[i]+'</b><strong>'+layers[i]+'</strong>'+(i?option('mute','M','静音')+option('solo','S','独听'):'')+option('lock',icon(t.lock?'lock':'free'),t.lock?'解锁':'锁定')+'<button title="导入'+layers[i]+'" class="add" '+(t.lock?'disabled':'')+'>+</button></div><div class="lane '+(t.lock?'held':'')+'" id="lane'+i+'" data-l="'+i+'"></div>';
  grid.append(row);row.querySelector('.add').onclick=()=>choose(i);
  for(const x of row.querySelectorAll('[data-key]'))x.onclick=()=>{stop();saveHistory();t[x.dataset.key]=!t[x.dataset.key];render()}
 }
 const head=document.createElement('div');head.id='needle';grid.append(head);drawClips();clock();
}
function actions(){
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;
 const c=picked();for(let id of ['split','remove','copy'])$(id).disabled=!c||blocked(c);
 $('split').disabled=$('split').disabled||pos<c?.at+.02||pos>c?.at+c?.d-.02;
 $('count').textContent=doc.clips.length+' 个片段';$('play').disabled=!len;$('export').disabled=!doc.clips.some(c=>c.l===0);
}
function inspect(){
 const c=picked(),a=$('attrs');actions();
 $('type').textContent=c?layers[c.l]+'片段':'工程信息';
 if(!c){
  a.innerHTML='<div class="line"><span>画布尺寸</span><b>'+dim.width+' × '+dim.height+'</b></div><div class="line"><span>时长</span><b class="mono">'+tc(len)+'</b></div><div class="line"><span>音频采样</span><b>48 kHz</b></div><p>'+(len?'选中片段可调整起点、时长和音量。拖动片段边缘可以裁剪。':'点轨道左侧的 ＋ 直接导入到这一轨。视频带有可读取的原声时，会自动分到 A1。')+'</p><small>保存工程会把素材和剪辑参数一起打包。</small>';return
 }
 const number=(k,label,min,max,step=.01)=>'<label>'+label+'<input type="number" id="m-'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+Number(c[k].toFixed(3))+'"></label>';
 a.innerHTML='<strong class="ell">'+esc(assets.get(c.file).name)+'</strong><div class="row">'+number('at','起点 / 秒',0,limit)+number('d','时长 / 秒',.033,limit)+'</div>'+
 (c.l?'<label>片段音量　<b id="dbVal">'+c.db+' dB</b><input id="m-db" type="range" min="-60" max="12" step="1" value="'+c.db+'"></label><div class="row">'+number('fi','淡入 / 秒',0,c.d)+number('fo','淡出 / 秒',0,c.d)+'</div>':'')+
 (!c.l?speedFields(c):'')+(c.link?'<button id="detach">解除音画关联</button>':'')+(blocked(c)?'<p>轨道已锁定</p>':'');
 for(const el of a.querySelectorAll('input,button'))el.disabled=blocked(c);
 for(const key of ['at','d','fi','fo','db']){const el=$('m-'+key);if(!el)continue;
 if(key==='db')el.oninput=()=>$('dbVal').textContent=el.value+' dB';
 el.onchange=()=>{
  if(barrier(c))return;stop();let val=el.valueAsNumber;if(!Number.isFinite(val))return inspect();
  const last=structuredClone(doc);
  if(key==='at'||key==='d'){
   for(const x of linked(c)){x[key]=round(val);normalize(x)}
   if(c.at<0||c.at+c.d>limit||srcAt(c,c.d)>assets.get(c.file).d+.0001||c.d<.03||overlaps(linked(c))){doc=last;tell('请检查片段边界，画面不能重叠');return render()}
  }else c[key]=cap(val,key==='db'?-60:0,key==='db'?12:c.d);
  saveHistory(last);pos=c.at;render()
 }}
 if(!c.l)bindSpeed(c);
 if(c.link)$('detach').onclick=()=>{if(barrier(c))return;stop();saveHistory();linked(c).forEach(k=>k.link='');render()}
}
function render(){
 len=end();pos=cap(pos,0,Math.max(len,0));$('name').value=doc.title;$('format').value=doc.ratio;$('zoom').value=zoom;
 const a=assets.get(doc.clips.find(c=>c.l===0)?.file);
 const ratio=doc.ratio==='auto'?(a?a.w/a.h:16/9):doc.ratio.split(':').reduce((w,h)=>w/h);
 const long=Math.min(1920,Math.max(2,a?Math.max(a.w,a.h):1280));
 dim.width=Math.max(2,Math.round(long*Math.min(ratio,1)/2)*2);dim.height=Math.max(2,Math.round(long*Math.min(1/ratio,1)/2)*2);
 refreshTools();$('startHint').hidden=!!doc.clips.length;listBin();build();inspect();paint()
}
function select(id){selection=id;all('.block').forEach(x=>x.classList.toggle('on',x.dataset.id===id));inspect()}
function begin(e,c){
 if(e.button||busy)return;e.preventDefault();e.stopPropagation();stop();select(c.id);
 if(blocked(c))return tell('请先解锁轨道');
 drag={x:e.clientX,scroll:tracks.scrollLeft,c,group:linked(c),edge:e.target.dataset.edge,orig:structuredClone(doc),delta:0}
}
function motion(e){
 if(!drag)return;
 if(drag.seek){seek(toTime(e.clientX));return}
 const {x,scroll,c,orig,group,edge}=drag,base=orig.clips.find(y=>y.id===c.id);
 const dx=e.clientX-x+tracks.scrollLeft-scroll;
 if(!drag.moved&&Math.abs(dx)<3)return;
 drag.moved=true;let shift=round(dx/scale),target=Number(document.elementFromPoint(e.clientX,e.clientY)?.closest('.lane')?.dataset.l);
 if(magnetic&&!e.altKey){
  let dist=7/scale;
  const points=[0,pos,...orig.clips.filter(y=>!group.some(k=>k.id===y.id)).flatMap(y=>[y.at,y.at+y.d])];
  for(const p of points)for(const edgePos of edge==='out'?[base.d]:edge==='in'?[0]:[0,base.d]){
   const need=p-base.at-edgePos;if(Math.abs(shift-need)<dist){dist=Math.abs(shift-need);shift=round(need)}
  }
 }
 if(edge==='in')shift=cap(shift,-Math.min(base.off/rateOf(base),base.at),base.d-1/fps);
 else if(edge==='out')shift=cap(shift,1/fps-base.d,Math.max(0,Math.floor(((assets.get(c.file).d-base.off)/rateOf(base)-base.d+.00001)*fps)/fps));
 else shift=Math.max(-base.at,shift);
 for(const k of group){const init=orig.clips.find(z=>z.id===k.id);Object.assign(k,init);
 if(edge==='in'){k.at+=shift;k.off+=shift*rateOf(k);k.d-=shift}
 else if(edge==='out')k.d+=shift;
 else{k.at+=shift;if(!k.link&&k.l&&target>0&&!doc.tracks[target].lock)k.l=target}
 normalize(k)}
 drag.bad=overlaps(group);drawClips();const on=grid.querySelector('.block.on');if(on)on.style.boxShadow=drag.bad?'0 0 0 2px #ff6247':'0 0 0 2px white'
}
function finishDrag(cancel=false){
 if(!drag)return;const x=drag;drag=null;
 if(x.seek)return;
 if(!x.moved){if(pos<x.c.at||pos>=x.c.at+x.c.d)seek(x.c.at);return}
 if(cancel||x.bad){doc=x.orig;if(x.bad)tell('画面不能重叠，请放在空白处')}else {saveHistory(x.orig);pos=x.c.at}
 render()
}
grid.addEventListener('pointerdown',e=>{if(busy||e.button||!e.target.closest('.lane,#ticks')||e.target.closest('.block'))return;stop();const t=toTime(e.clientX);if(e.target.closest('.lane'))select('');drag={seek:true};seek(t)});
window.addEventListener('pointermove',motion);window.addEventListener('pointerup',()=>finishDrag());window.addEventListener('pointercancel',()=>finishDrag(true));
function command(type){
 const c=picked();if(!c||busy||barrier(c))return;stop();const copy=structuredClone(doc),group=linked(c);
 if(type==='remove'){doc.clips=doc.clips.filter(k=>!group.includes(k));selection=''}
 else{
  const id=c.link?uid():'',d=round(pos-c.at);
  if(type==='split'&&(d<.03||d>c.d-.03))return tell('把播放头放在片段中间');
  const delta=group.some(k=>!k.l)?end(doc.clips.filter(k=>!k.l))-c.at:c.d;
  for(const k of group){
    let n={...k,id:uid(),link:id};
    if(type==='split'){n.at+=d;n.off+=d*rateOf(k);n.d-=d;k.d=d;k.fo=0;n.fi=0;normalize(n);normalize(k)}else n.at+=delta;
    doc.clips.push(n);if(k===c)selection=n.id
  }
 }
 saveHistory(copy);render()
}
for(const k of ['split','remove','copy'])$(k).onclick=()=>command(k);
$('undo').onclick=()=>historyStep(past,future);$('redo').onclick=()=>historyStep(future,past);
$('snap').onclick=()=>{$('snap').classList.toggle('active',magnetic=!magnetic)};
function setZoom(z){zoom=cap(z,.2,6);$('zoom').value=zoom;build();follow(true)}
$('zoom').oninput=e=>setZoom(+e.target.value);$('fit').onclick=()=>setZoom(1);$('more').onclick=()=>setZoom(zoom*1.25);$('less').onclick=()=>setZoom(zoom/1.25);
document.ondragover=e=>{e.preventDefault();let h=e.target.closest('.lane')||bin;all('.over').forEach(el=>el.classList.remove('over'));h.classList.add('over')};
document.ondragleave=()=>all('.over').forEach(el=>el.classList.remove('over'));
document.ondrop=e=>{
 e.preventDefault();document.ondragleave();if(busy)return;
 const lane=e.target.closest('.lane'),id=e.dataTransfer.getData('application/x-mulight'),i=lane?+lane.dataset.l:null,at=lane?Math.max(0,toTime(e.clientX)):null;
 if(id&&assets.has(id))addOne(id,i,at);else addFiles([...e.dataTransfer.files],i,at)
};
window.addEventListener('resize',()=>{if(!drag)build()});

