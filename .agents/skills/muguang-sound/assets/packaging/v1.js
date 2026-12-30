// Picture track. Store source-frame intervals, keeping the current audio sample timebase.
const mlF=seed.video.fps,mlBaseFrames=seed.video.frames,mlF2S=f=>Math.round(f*hz/mlF),mlS2F=s=>Math.round(s*mlF/hz)
const mlSeed=window.ML_PACK,mlKey='ml_pack_v1_'+seed.project+'_'+seed.rev,mlStorage='ml_cut_v1_'+seed.project+'_'+seed.rev
let mlLayer=null,mlPending=null,mlLoaded='',mlSeq=0,mlLastCut=null,mlItems=[],mlThumbs=[],mlDrag=null,mlCards=mlSeed.job
const mlAssets=new Map(),mlFrame=()=>cap(mlS2F(cur),0,mlS2F(N)-1)
function mlRead(){
 try{const j=JSON.parse(localStorage.getItem(mlKey));if(j?.frames===mlBaseFrames&&Array.isArray(j.titles)&&Array.isArray(j.lines))return j}catch{}
 return mlSeed.job
}
function mlBuild(){
 const src=[0,...seed.video.shots||[],mlBaseFrames],shots=[]
 for(let k=1;k<src.length;k++)if(src[k]>src[k-1])shots.push({key:++mlSeq,from:src[k-1],to:src[k],idx:k-1,label:mlSeed.names[k-1]||'镜头 '+String(k).padStart(2,'0'),off:0})
 return shots
}
const mlCut=()=>model.v1||seed.data.v1,mlSel=()=>sel<0?mlItems.find(o=>o.c.key===-sel):null
function mlReset(){
 let sum=0
 mlItems=mlCut().map((c,i)=>{const start=sum;sum+=c.to-c.from;mlSeq=Math.max(mlSeq,c.key);return {c,start,end:sum,i}})
 N=mlF2S(sum);duration=N/hz;cur=cap(cur,0,N);offset=cap(offset,0,N-N/zoom)
 $('tend').textContent=clockStr(duration);for(let b of ['seek','start','len','fi','fo'])$(b).max=duration
}
function mlCurrent(x=cur){let n=cap(Math.floor(x/frame+.00001),0,mlItems.at(-1).end-1);let shot=mlItems.find(s=>s.start<=n&&s.end>n)||mlItems[0];return {shot,n,at:shot.c.from+n-shot.start}}
function mlVideoTime(){
 if(!mlItems.length)return cur/hz
 let {shot:o,at}=mlCurrent(),file=o.c.asset,asset=mlAssets.get(file),src=asset?.url||mlSeed.master
 let n=cap(cur/frame-o.start,0,o.end-o.start-.02)
 let t=(n+(asset?o.c.off:o.c.from))/mlF
 if(mlLoaded!==src){
   mlLoaded=src;v.src=src;v.muted=true
   if(going)v.play().catch(()=>{})
 }
 if(mlLastCut!==o.c.key){
   mlLastCut=o.c.key
   if(going){v.currentTime=t;if(v.paused)v.play().catch(()=>{})}
 }
 return t
}
let mlBar=null,mlBarSig=''
function mlTextLane(){
 if(!mlBar||!mlItems.length)return
 const job=mlExportJob(),seg=job.titles.concat(job.lines.filter(c=>c.text))
 const sig=JSON.stringify([w,N,zoom,offset,seg])
 if(sig!==mlBarSig){
  mlBarSig=sig;mlBar.replaceChildren()
  const keys=[['titles','T1','文字包装',1],['lines','S1','字幕',2]]
  for(const [key,code,title,idx] of keys){
   const list=job[key].filter(c=>c.text)
   if(!list.length&&key==='lines')continue
   const row=document.createElement('div'),label=document.createElement('button'),track=document.createElement('div')
   row.className='ml-type-row';label.textContent=code+'  '+title;label.title='打开'+title
   label.style.width=one('.labels').getBoundingClientRect().width+'px'
   const open=()=>document.querySelectorAll('#ml-pack-tabs button')[idx]?.click()
   label.onclick=open;track.className='ml-type-track';row.append(label,track);mlBar.append(row)
   if(!list.length){const btn=document.createElement('button');btn.className='ml-create-text';btn.textContent='＋ 添加标题';btn.onclick=open;track.append(btn)}
   for(const c of list){
    const left=toX(mlF2S(c.a)),right=toX(mlF2S(c.b))
    if(left>=w||right<=0)continue
    const btn=document.createElement('button')
    btn.textContent=c.text;btn.title=c.text+' · 点击编辑';btn.style.left=left+'px';btn.style.width=Math.max(3,right-left-2)+'px'
    btn.onclick=()=>{jump(mlF2S(Math.floor((c.a+c.b)/2)));open()}
    track.append(btn)
   }
   const pin=document.createElement('i');track.append(pin)
  }
 }
 for(const pin of mlBar.querySelectorAll('i'))pin.style.left=toX(cur)+'px'
}
function mlMark(){
 if(!ready||!mlItems.length)return
 const o=mlSel()
 if(o){const f=mlS2F(cur);$('split').disabled=f<=o.start||f>=o.end;$('del').disabled=mlItems.length<2
 $('ml-split').disabled=$('split').disabled;$('ml-remove').disabled=$('del').disabled}
 mlLayer?.at(mlCurrent().at)
 if(mlBar)for(const pin of mlBar.querySelectorAll('i'))pin.style.left=toX(cur)+'px'
}
function mlDraw(ht){
 if(!mlItems.length)return
 mlTextLane()
 ctx.save();ctx.beginPath();ctx.rect(0,39,w,ht+3);ctx.clip();ctx.fillStyle='#11161b';ctx.fillRect(0,39,w,ht+3)
 for(let {c,start,end,i} of mlItems){
  let x=toX(mlF2S(start)),r=toX(mlF2S(end)),width=r-x
  if(x>w||r<0)continue
  ctx.save();let on=sel===-c.key;box(x+1,40,Math.max(1,width-2),ht,3,'#163434');ctx.clip()
  const img=c.asset?mlAssets.get(c.asset)?.thumb:mlThumbs[c.idx]
  if(img&&img.naturalWidth){
   const sw=img.width,sh=img.height,span=Math.max(ht*sw/sh,5)
   for(let at=x+width/2-span/2-Math.ceil(width/span/2)*span;at<r;at+=span)ctx.drawImage(img,at,40,span,ht)
  }else if(thumb.complete&&thumb.naturalWidth){
   const fi=cap(Math.floor(seed.video.thumbs*(c.from+c.to)/2/mlBaseFrames),0,seed.video.thumbs-1)
   ctx.drawImage(thumb,seed.video.tw*fi,0,seed.video.tw,seed.video.th,x,40,width,ht)
  }
  ctx.fillStyle=on?'#13241a10':'#0b0e152e';ctx.fillRect(x,40,width,ht)
  ctx.fillStyle=on?'#c2f48a':'#061319c0';ctx.fillRect(x,40,Math.min(25,width),16)
  txt(String(i+1).padStart(2,'0'),x+6,48,on?'#0d190e':'#f7ffff',10,'Consolas',700)
  if(width>81)txt(c.label,x+6,40+ht-9,'#fff',11,'Microsoft YaHei',600)
  ctx.restore();ctx.lineWidth=on?2.3:1;box(x+1,40,Math.max(1,width-2),ht,3,null,on?'#cbff90':'#42666a');ctx.lineWidth=1
 }
 ctx.restore()
}
function mlChoose(key,at){
 pause();sel=-key;drawStrip();inspect();paint();jump(at)
}
function mlInspect(){
 const box=$('ml-visual'),o=mlSel();if(!box)return
 box.hidden=!o;if(!o){$('tracks').firstElementChild.classList.remove('hot');return}
 $('tracks').firstElementChild.classList.add('hot');$('clipnote').textContent=''
 $('blank').hidden=true;$('selected').hidden=true;$('ml-title').textContent=String(o.i+1).padStart(2,'0')+'　'+o.c.label
 $('ml-start').textContent=(o.start/mlF).toFixed(2)+' – '+(o.end/mlF).toFixed(2)+' 秒　·　'+(o.end-o.start)+' 帧'
 $('ml-prev').disabled=!o.i;$('ml-next').disabled=o.i===mlItems.length-1
 $('ml-cut-in').max=$('ml-cut-out').max=o.end-o.start-1
 $('ml-cut-in').value=$('ml-cut-out').value=0
 $('ml-state').textContent='V1　'+mlItems.length+' 镜　·　剪短会联动字幕与声音，配乐保持原速'
 mlMark()
}
function mlFinish(frameNumber,selected){
 mlReset();cur=cap(mlF2S(frameNumber),0,N-1);sel=-(selected||mlCurrent().shot.c.key);mlLastCut=null;finish();mag(zoom);jump(cur)
}
function mlSplit(){
 const o=mlSel(),f=mlS2F(cur)
 if(!o||f<=o.start||f>=o.end){toast('把播放头放进选中的画面再分割');return}
 pause();stash()
 const delta=f-o.start,cut=o.c.from+delta
 const right={...o.c,key:++mlSeq,from:cut,off:o.c.off+delta};o.c.to=cut;model.v1.splice(o.i+1,0,right)
 mlFinish(f,right.key)
}
function mlRemoveAudio(a,b){
 const start=mlF2S(a),end=mlF2S(b),gap=end-start,sz=N-gap,after=[]
 for(const c of model.clips){
  if(c.tr===1){if(c.s>=sz)continue;if(c.e>sz){c.e=sz;c.fo=Math.min(c.e-c.s,Math.round(.35*hz))}after.push(c);continue}
  const t=c.s+Math.max(0,c.mark)
  if(c.tr===2&&t>=start&&t<end)continue
  if(c.e<=start){after.push(c);continue}
  if(c.s>=end){c.s-=gap;c.e-=gap;after.push(c);continue}
  if(c.s<start&&(c.tr===0||t<start)){
   let left={...c,e:start,fo:Math.min(720,start-c.s)};left.fi=Math.min(left.fi,left.e-left.s);after.push(left)
  }
  if(c.e>end&&(c.tr===0||t>=end)){
   const d=end-c.s,r={...c,id:c.s<start&&c.tr===0?++serial:c.id,s:start,e:c.e-gap,of:c.of+d,fi:Math.min(720,c.e-end),mark:c.mark-d}
   r.fo=Math.min(r.fo,r.e-r.s);after.push(r)
  }
 }
 model.clips=after
}
function mlDelete(){
 const o=mlSel();if(!o||mlItems.length===1)return toast('至少保留一个镜头')
 pause();stash();mlRemoveAudio(o.start,o.end);model.v1.splice(o.i,1)
 mlFinish(Math.min(mlS2F(N)-(o.end-o.start)-1,o.start))
}
function mlTrim(left,right){
 const o=mlSel()
 if(!o||![left,right].every(n=>Number.isInteger(n)&&n>=0)||left+right>=o.end-o.start||!left&&!right)return toast('填写要剪掉的帧数，至少保留 1 帧')
 pause();stash()
 if(right){mlRemoveAudio(o.end-right,o.end);o.c.to-=right;N-=mlF2S(right)}
 if(left){mlRemoveAudio(o.start,o.start+left);o.c.from+=left;o.c.off+=left}
 mlFinish(o.start,o.c.key)
}
function mlMove(to){
 const o=mlSel(),r=mlItems[to];if(!o||!r||r===o)return
 pause();stash()
 const owners=model.clips.filter(c=>c.tr!==1).map(c=>[c,mlCurrent(c.s+Math.max(0,c.mark)).shot])
 model.v1.splice(o.i,1);model.v1.splice(to,0,o.c);mlReset()
 for(let [c,old] of owners){
  const dest=mlItems.find(n=>n.c===old.c),shift=mlF2S(dest.start-old.start)
  if(!shift)continue
  const l=Math.max(0,-(c.s+shift));c.s+=shift+l;c.of+=l;c.mark-=l;c.e=Math.min(c.e+shift,N)
  c.fi=Math.min(c.fi,c.e-c.s);c.fo=Math.min(c.fo,c.e-c.s)
 }
 model.clips=model.clips.filter(c=>c.s<c.e)
 mlFinish(mlItems[to].start,o.c.key)
}
function mlReplacement(file){
 return new Promise((ok,fail)=>{
  const u=URL.createObjectURL(file),video=document.createElement('video');video.src=u;video.muted=true;video.playsInline=true
  video.onerror=()=>{URL.revokeObjectURL(u);fail(Error('不支持的媒体格式'))}
  video.onloadeddata=()=>{
   const cn=document.createElement('canvas');cn.width=256;cn.height=144
   cn.getContext('2d').drawImage(video,0,0,256,144)
   let im=new Image();im.src=cn.toDataURL();ok({url:u,thumb:im,frames:Math.floor(video.duration*mlF+.001)})
  }
 })
}
async function mlSwap(file){
 const o=mlSel();if(!o||!file)return
 pause()
 try{
  const asset=await mlReplacement(file)
  if(asset.frames<o.end-o.start){URL.revokeObjectURL(asset.url);return toast('素材过短，需要至少 '+((o.end-o.start)/mlF).toFixed(2)+' 秒')}
  if(o.c!==mlSel()?.c){URL.revokeObjectURL(asset.url);return}
  const id=file.name+'-'+file.size+'-'+file.lastModified
  asset.file=file
  if(window.mlKeepAsset)await window.mlKeepAsset(id,file)
  if(o.c!==mlSel()?.c){URL.revokeObjectURL(asset.url);return}
  mlAssets.set(id,asset);stash()
  Object.assign(o.c,{asset:id,file:file.name,bytes:file.size,off:0,label:file.name})
  mlFinish(o.start,o.c.key);toast('已替换画面，保留原声音。交付时请附替换文件。')
 }catch(e){toast(e.message)}
}
function mlExportJob(){
 const data=mlRead()
 const adjust=arr=>mlItems.flatMap(({c,start})=>arr.filter(z=>z.a<c.to&&z.b>c.from).map(z=>({...z,a:start+Math.max(0,z.a-c.from),b:start+Math.min(c.to-c.from,z.b-c.from),origin:z.id,offset:Math.max(0,c.from-z.a),id:z.id+'-'+c.key})))
 return {...data,frames:mlItems.at(-1).end,titles:adjust(data.titles),lines:adjust(data.lines)}
}
function mlValid(list){
 const seen=new Set()
 if(!Array.isArray(list)||!list.length||list.length>mlBaseFrames)throw Error('镜头参数不正确')
 let total=0
 for(let c of list){
  if(![c.key,c.from,c.to,c.off,c.idx].every(Number.isSafeInteger)||c.key<1||seen.has(c.key)||c.from<0||c.from>=c.to||c.to>mlBaseFrames||c.off<0||typeof c.label!=='string'||c.label.length>310)throw Error('镜头参数不正确')
  if(c.asset&&!mlAssets.has(c.asset))throw Error('需要重连替换素材')
  seen.add(c.key);total+=c.to-c.from
 }
 if(total>mlBaseFrames)throw Error('超出底片长度')
 return mlF2S(total)
}
async function mlMount(){
 if(!ready)return setTimeout(mlMount,100)
 const node=$('ml-layer')
 v.removeAttribute('poster')
 mlBar=document.createElement('div');mlBar.id='ml-type-lanes'
 one('.timeline .lanes').after(mlBar)
 mlCards=mlRead()
 if(window.mountMulight){mlLayer=window.mountMulight(node,mlCards);setTimeout(mlMark,550)}
 mlThumbs=mlSeed.thumbs.map(x=>{const img=new Image();img.onload=paint;img.src=x;return img})
 const row=$('tracks').firstElementChild
 row.querySelector('.small').textContent='可编辑';row.style.cursor='pointer';row.title='点上方画面轨的镜头，分割、替换或删减'
 row.onclick=()=>mlChoose(mlCurrent().shot.c.key,cur)
 $('ml-split').onclick=mlSplit;$('ml-remove').onclick=mlDelete
 $('ml-prev').onclick=()=>mlMove(mlSel().i-1);$('ml-next').onclick=()=>mlMove(mlSel().i+1)
 $('ml-replace').onclick=()=>$('ml-file').click()
 $('ml-file').onchange=e=>{mlSwap(e.target.files[0]);e.target.value=''}
 $('ml-trim').onclick=()=>mlTrim(+$('ml-cut-in').value,+$('ml-cut-out').value)
 cnv.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.offsetY<39||e.offsetY>34+(h-34)*.17-4)return
  e.preventDefault();e.stopImmediatePropagation()
  const pos=fromX(e.offsetX),o=mlCurrent(pos).shot
  mlChoose(o.c.key,mlF2S(cap(mlS2F(pos),o.start,o.end-1)))
  mlDrag={x:e.offsetX,shot:o};cnv.setPointerCapture(e.pointerId)
 },true)
 cnv.addEventListener('pointermove',e=>{
  if(!mlDrag)return
  e.stopImmediatePropagation()
  if(Math.abs(e.offsetX-mlDrag.x)>5){const dest=mlCurrent(fromX(e.offsetX)).shot;cnv.style.cursor='grabbing';$('ml-state').textContent='松开移动到第 '+(dest.i+1)+' 镜'}
 },true)
 cnv.addEventListener('pointerup',e=>{
  const d=mlDrag;mlDrag=null
  if(!d)return;e.stopImmediatePropagation()
  if(Math.abs(e.offsetX-d.x)>5)mlMove(mlCurrent(fromX(e.offsetX)).shot.i)
  cnv.style.cursor='auto';mlInspect()
 },true)
 cnv.addEventListener('pointercancel',()=>{mlDrag=null})
 cnv.addEventListener('lostpointercapture',()=>{mlDrag=null})
 window.addEventListener('message',e=>{if(e.data?.action!=='ML_close_pack'||e.source!==document.querySelector('#ml-pack-overlay')?.contentWindow)return
  mlCards=mlRead();mlLayer?.update(mlCards);requestAnimationFrame(()=>{mlMark();mlTextLane()})
 })
 window.addEventListener('storage',e=>{if(e.key===mlKey){mlCards=mlRead();mlLayer?.update(mlCards);requestAnimationFrame(()=>{mlMark();mlTextLane()})}})
 if(window.mlRecover)await window.mlRecover()
 try{let autosave=JSON.parse(localStorage.getItem(mlStorage))
  const end=autosave?.v1&&mlValid(autosave.v1)
  if(end&&autosave.clips?.every(c=>Number.isInteger(c.buf)&&sources[c.buf]&&c.s>=0&&c.e<=end&&c.e>c.s)) {
   model=autosave;serial=Math.max(serial,...model.clips.map(c=>c.id));invalidate();mlReset();updated()
  }
 }catch{}
 $('sync').addEventListener('click',e=>{
  if(JSON.stringify(model.v1)!==JSON.stringify(seed.data.v1)||JSON.stringify(mlRead())!==JSON.stringify(mlSeed.job)){
   e.stopImmediatePropagation();$('save').click();toast('已导出画面与声音参数，交给 Codex 渲染后同步。')
  }
 },true)
 mlChoose(mlItems[0].c.key,0)
 window.mlMounted=true;window.dispatchEvent(new Event("ml-mounted"))
}
function mlAuto(){
 if(!ready)return
 if(window.mlSaveNow){window.mlSaveNow();return}
 try{if(!model.v1.some(c=>c.asset))localStorage.setItem(mlStorage,JSON.stringify(model))}catch{}
}
seed.data.v1=mlBuild()
model.v1=structuredClone(seed.data.v1)
mlReset()
mlMount()
