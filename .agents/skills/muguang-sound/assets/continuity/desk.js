// Per revision, store an immediate browser checkpoint and a compare-and-swap recovery copy.
;(()=>{
 const path=location.pathname.match(/^\/([0-9a-f]{40})\/projects\/([0-9a-f]{24})\//)
 const url=path&&'/'+path[1]+'/recover/'+path[2]
 const key='ml-v8-'+seed.project+'-'+seed.rev
 const active=()=>!document.hidden&&!document.querySelector('#mtApp[open]')
 let running=false,blocked=false,loaded=false,live=false,base='',pending=null,last='',spot=null,timer,prevPost=0
 const badge=document.createElement('span')
 badge.id='ml-recovery';badge.style.cssText='font:11px system-ui;white-space:nowrap;color:#9bddbd;max-width:48vw;overflow:hidden;text-overflow:ellipsis'
 document.querySelector('footer .row')?.prepend(badge)
 function say(t,bad=false){
   badge.style.color=bad?'#ffb07e':'#9bddbd';badge.textContent=t;badge.title=t
 }
 function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
 function persist(){
  try{localStorage.setItem(key,JSON.stringify({base,pending,spot}));return true}
  catch{say('空间不足 · 请导出参数',true);return false}
 }
 let files
 function open(){
   return files||(files=new Promise((ok,no)=>{
    const db=indexedDB.open('mulight-source-v8',1)
    db.onupgradeneeded=()=>db.result.createObjectStore('media')
    db.onsuccess=()=>ok(db.result);db.onerror=()=>no(db.error)
   }))
 }
 async function asset(id,file){
   const store=await open()
   return new Promise((ok,no)=>{
     const tx=store.transaction('media',file?'readwrite':'readonly'),o=tx.objectStore('media')
     let k=key+':'+id,q=file?o.put(file,k):o.get(k)
     tx.oncomplete=()=>ok(q.result);tx.onabort=()=>no(Error('素材无法暂存，请检查剩余空间'))
   })
 }
 window.mlKeepAsset=asset
 const copies=new Map()
 async function attach(msg){
   for(const c of msg.payload.model.v1)if(c.asset){
     const id=c.asset
     if(!copies.has(id)){
       const f=mlAssets.get(id)?.file||await asset(id)
       if(!f)throw Error()
       const code=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
       const r=await fetch('/'+path[1]+'/recover/blob/'+code,{method:'POST',headers:{'X-Mulight':'recovery','Content-Type':'application/octet-stream'},body:f})
       if(!r.ok)throw Error()
       copies.set(id,{code,name:f.name,type:f.type,ts:f.lastModified,size:f.size})
     }
   }
   msg.files=Object.fromEntries(copies)
 }
 function locationMark(){
  if(!active()||!path)return
  try{localStorage.setItem('ml-last-v8',path[2])}catch{}
 }
 async function remote(){
  if(!url)return {}
  const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(5000)})
  if(!r.ok)throw Error()
  return r.json()
 }
 function conflict(){
  blocked=true
  if(pending)try{localStorage.setItem(key+'-conflict-'+pending.request,JSON.stringify(pending))}catch{}
  say('有其他版本 · 请导出参数',true)
  toast('检测到其他页面修改，已停止写回，请先保存本页参数')
 }
 function describe(){
  return {model,job:mlRead(),controls:read(mlStorage+'_controls')}
 }
 function pick(){
   return {cur:Math.floor(cur),sel,zoom,offset}
 }
 async function sync(){
   if(!url||!loaded||running||blocked)return
   running=true
   try{
    const curPending=pending
    if(!curPending&&!active())return
    let msg={project:seed.project,rev:seed.rev,active:active()}
    if(curPending){Object.assign(msg,curPending);await attach(msg)}
    const data=JSON.stringify(msg)
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-Mulight':'recovery'},body:data,keepalive:data.length<17000,signal:AbortSignal.timeout(6500)})
    if(r.status===409)return conflict()
    if(!r.ok)throw Error()
    const next=await r.json()
    prevPost=Date.now()
    if(curPending){
       base=next.version
       if(pending===curPending)pending=null
       else if(pending)pending.base=base
       if(persist()&&!pending)say('已自动保存')
    }
   }catch{say('待写入 · 请保留页面',true)}
   finally{running=false}
 }
 function capture(flush=false){
  if(!live||!loaded||blocked)return
  const data=describe(),text=JSON.stringify(data),p=pick()
  if(text!==last||JSON.stringify(spot)!==JSON.stringify(p)){
   last=text;spot=p
   if(path)pending={payload:{...JSON.parse(text),spot},base,request:crypto.randomUUID()}
   let safe=persist()
   try{localStorage.setItem(mlStorage,JSON.stringify(model))}catch{safe=false}
   if(safe)say(path?'本机暂存':'已存浏览器')
   else say('空间不足 · 请保存参数',true)
   locationMark()
   if(!flush){clearTimeout(timer);timer=setTimeout(sync,480)}
  }
  if(flush&&pending)sync()
 }
 window.mlSaveNow=()=>{if(live)queueMicrotask(()=>capture())}
 window.mlRecover=async()=>{
  let cache=read(key)||{}
  pending=cache.pending||null;spot=cache.spot||null;base=cache.base||''
  const has=!!(read(mlStorage)||read(mlKey))
  let server={}
  if(url){
   try{server=await remote()}
   catch{say('读取恢复记录失败 · 正在重试',true)}
  }
  let payload=pending?.payload
  for(const [k,entry] of Object.entries(server.files||{}))copies.set(k,entry)
  if(server.version){
   if(pending&&pending.request===server.request){pending=null;base=server.version;persist()}
   if(pending&&server.version!==base){conflict()}
   if(!pending){
     if(!has||server.version!==base)payload=server.payload
     base=server.version
   }
  }
  try{
   const data=payload?.model||read(mlStorage)
   if(data?.v1){
    for(const clip of data.v1){
      if(clip.asset&&!mlAssets.has(clip.asset)){
        let file=await asset(clip.asset)
        const copy=copies.get(clip.asset)
        if(!file&&copy&&/^[a-f0-9]{64}$/.test(copy.code)){
          const res=await fetch('/'+path[1]+'/recover/blob/'+copy.code,{headers:{'X-Mulight':'recovery'}})
          if(res.ok){
            const blob=await res.blob()
            if(blob.size===copy.size){
              file=new File([blob],copy.name,{type:copy.type,lastModified:copy.ts})
              await asset(clip.asset,file)
            }
          }
        }
        if(!file)throw Error('请重连替换素材')
        mlAssets.set(clip.asset,{...await mlReplacement(file),file})
      }
    }
    mlValid(data.v1)
   }
   if(payload){
    if(payload.job.frames!==mlBaseFrames||payload.model.tracks.length!==3||!Array.isArray(payload.model.clips))throw Error()
    localStorage.setItem(mlStorage,JSON.stringify(payload.model))
    if(!pending||!read(mlKey))localStorage.setItem(mlKey,JSON.stringify(payload.job))
    if(payload.controls)window.mlRestoreControls?.(payload.controls)
    spot=payload.spot
    mlCards=mlRead();mlLayer?.update(mlCards)
   }
  }catch{blocked=true;say('恢复未完成 · 原记录已保留',true);toast('未能完整载入本机恢复副本，已暂停自动保存')}
  loaded=true
 }
 window.addEventListener('ml-mounted',()=>{
   if(spot&&Number.isFinite(spot.cur)){
     const item=mlItems.find(o=>o.c.key===-spot.sel)
     if(item)mlChoose(item.c.key,Math.max(0,Math.min(N,spot.cur)))
     else if(model.clips.some(o=>o.id===spot.sel))sel=spot.sel
     if(spot.zoom>=1&&spot.zoom<=100)mag(spot.zoom)
     jump(Math.max(0,Math.min(N,spot.cur)))
     inspect();paint()
   }
   if(!blocked){
     live=true
     last=base&&!pending?JSON.stringify(describe()):''
     const recent=pick()
     spot=recent
     locationMark()
     if(!last)capture()
     else if(persist())say(pending?'本机暂存':'已恢复')
     sync()
   }
 })
 window.addEventListener('focus',()=>{if(live){locationMark();sync()}})
 window.addEventListener('storage',e=>{if(e.key===mlKey&&live&&!blocked)capture()})
 window.addEventListener('pagehide',()=>capture(true))
 window.addEventListener('ml-reconnected',()=>{
   if(live)sync()
   if(v.error){const at=v.currentTime;v.load();v.currentTime=at}
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)capture(true);else if(live){locationMark();sync()}})
 window.addEventListener('message',e=>{if(e.data?.action==='ML_close_pack')setTimeout(()=>capture(true),15)})
 setInterval(()=>{
    if(!live||document.hidden||blocked)return
    if(!going&&!drag)capture()
    if(pending&&Date.now()-prevPost>2200)sync()
 },650)
})()

