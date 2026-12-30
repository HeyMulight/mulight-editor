
// Browser-native manual projects retain user-selected media in IndexedDB, never on a remote server.
;(()=>{
 let db,restoring=false,written='',saving=false,paused=false,cache=new Set(),timer,version=0
 const origin=(()=>{try{return parent.location.hostname==='127.0.0.1'&&parent.location.pathname.match(/^\/[a-f0-9]{40}\//)?.[0]}catch{return null}})()
 const mirror=origin&&origin+'recover/'
 const codes=new Map(),revisions=new Map()
 let pending=null,pushing=false,delay=0
 async function push(){
   if(!pending||pushing||!mirror||Date.now()<delay)return
   pushing=true
   const task=pending
   try{
     const job=JSON.parse(task.raw)
     for(const row of job.rows){
       const mk=job.doc.pid+':'+JSON.stringify(row)
       if(!codes.has(mk)){
         const code=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
         const f=task.files.get(row.id).file
         const res=await fetch(mirror+'blob/'+code,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Mulight':'recovery'},body:f})
         if(!res.ok)throw Error(res.status)
         codes.set(mk,code)
       }
       row.code=codes.get(mk)
     }
     if(pending!==task)return
     const k='ml-remote-manual-'+job.doc.pid
     if(!revisions.has(k))revisions.set(k,localStorage.getItem(k)||'')
     const msg={base:revisions.get(k),request:task.request,payload:job,active:true}
     const res=await fetch(mirror+'manual',{method:'POST',headers:{'Content-Type':'application/json','X-Mulight':'recovery'},body:JSON.stringify(msg)})
     if(!res.ok)throw Error(res.status)
     const v=(await res.json()).version
     revisions.set(k,v);localStorage.setItem(k,v)
     if(pending===task){
       pending=null
       if(localStorage.getItem('ml-manual-pending')===task.request)localStorage.removeItem('ml-manual-pending')
       if(doc.pid===job.doc.pid&&dirty)$('dirty').textContent='已自动保存'
       $('dirty').title='本机恢复副本已保存 · 可从桌面继续'
     }
   }catch(e){
     const failed=['409','413','507','400'].includes(e.message)
     delay=failed?Infinity:Date.now()+4500
     $('dirty').textContent=failed?'仅存浏览器 · 请另存工程':'本机待同步'
     $('dirty').title=e.message==='409'?'另一处有修改，请另存工程':'请保留当前浏览器数据，空间不足时请另存工程'
   }finally{pushing=false}
 }
 function mirrorSave(raw,request=crypto.randomUUID()){
   if(!mirror)return
   localStorage.setItem('ml-manual-pending',request)
   pending={raw,files:new Map(assets),request}
   push()
 }
 if(mirror)setInterval(push,1500)
 function open(){
  return db||(db=new Promise((resolve,reject)=>{
   const q=indexedDB.open('mulight-workbench-v8',1)
   q.onupgradeneeded=()=>{q.result.createObjectStore('jobs');q.result.createObjectStore('media')}
   q.onsuccess=()=>resolve(q.result)
   q.onerror=()=>reject(q.error)
  }))
 }
 function read(db,store,k){
  return new Promise((yes,no)=>{const q=db.transaction(store).objectStore(store).get(k);q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error)})
 }
 function current(){
  const rows=[...assets.values()].map(a=>({id:a.id,name:a.file.name,size:a.file.size,type:a.file.type,modified:a.file.lastModified}))
  return {doc,rows,pos,zoom,binding:deltaReceipt(syncState)}
 }
 function problem(t){
  $('dirty').textContent=t;$('dirty').title='请使用保存工程导出 .mulight 备份';tell(t+'，请保存工程')
 }
 function mark(pid){
  localStorage.setItem('ml-manual-latest',pid)
  localStorage.setItem('ml-last-v8','manual')
 }
 async function checkpoint(){
  if(paused||restoring||saving||busy||playing||drag||!doc.pid||(!assets.size&&!doc.words.length&&!doc.clips.length&&doc.title==='未命名工程'))return
  saving=true
  try{
   const state=current(),text=JSON.stringify(state)
   if(text===written)return
   const key=doc.pid,files=new Map(assets)
   const database=await open()
   if(doc.pid!==key||restoring)return
   const first=written===''||JSON.parse(written).doc.pid!==key
   const saved=first?await read(database,'jobs',key):null
   if(first&&saved&&saved.raw!==text&&version===0){
    // Keep a local recovery branch when a user reopens an older .mulight file.
    await new Promise((ok,no)=>{const tx=database.transaction('jobs','readwrite');tx.objectStore('jobs').put(saved,key+'-backup');tx.oncomplete=ok;tx.onabort=no})
   }
   const expected=first?(saved?.version||0):version
   const ticket=expected+1
   const jobs=[]
   await new Promise((ok,no)=>{
    const tx=database.transaction(['jobs','media'],'readwrite')
    const meta=tx.objectStore('jobs'),media=tx.objectStore('media'),q=meta.get(key)
    q.onsuccess=()=>{
     if((q.result?.version||0)!==expected){paused=true;tx.abort();return}
     for(const row of state.rows){
       const mk=key+':'+JSON.stringify(row)
       if(!cache.has(mk)){media.put(files.get(row.id).file,mk);jobs.push(mk)}
     }
     if(q.result)meta.put(q.result,key+'-previous')
     meta.put({raw:text,version:ticket},key)
    }
    tx.oncomplete=ok;tx.onabort=()=>no(tx.error)
   })
   jobs.forEach(k=>cache.add(k))
   version=ticket;written=text
   if(doc.pid!==key)return
   mark(key)
   if(dirty)$('dirty').textContent=mirror?'本机暂存':'已自动保存'
   $('dirty').title='浏览器本机恢复副本 · 换设备前请保存工程'
   mirrorSave(text)
  }catch{paused=true;problem('自动保存暂停')}finally{saving=false}
 }
 function schedule(){
  clearTimeout(timer);timer=setTimeout(checkpoint,180)
 }
 const previous=changed
 changed=function(...args){previous(...args);if(!restoring)schedule()}
 window.addEventListener('pagehide',checkpoint)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()})
 setInterval(()=>{if(!document.hidden)checkpoint()},1100)
 window.addEventListener('message',async e=>{
   if(e.source!==parent||e.data?.kind!=='ml-recover-manual'||busy||dirty||restoring||assets.size)return
   let map=new Map()
   restoring=true;wait('正在恢复手剪工程','载入上次编辑的素材')
   try{
    let k=localStorage.getItem('ml-manual-latest'),remote=null
    const unsent=localStorage.getItem('ml-manual-pending')
    if(mirror&&!unsent&&parent.location.hash==='#recover-manual'){
      try{
        const res=await fetch(mirror+'manual',{cache:'no-store'})
        if(res.ok)remote=await res.json()
        if(remote?.payload)k=remote.payload.doc.pid
      }catch{}
    }
    if(!k)throw Error('无恢复副本')
    const database=await open(),saved=await read(database,'jobs',k)
    const state=remote?.payload||JSON.parse(saved.raw)
    if(state.doc.pid!==k||state.rows.length>4000)throw Error('工程记录不完整')
    for(const row of state.rows){
     const code=row.code
     delete row.code
     const mk=k+':'+JSON.stringify(row)
     let file=await read(database,'media',mk)
     if(code&&/^[a-f0-9]{64}$/.test(code)){
       codes.set(mk,code)
       if(!file||file.size!==row.size){
         const source=await fetch(mirror+'blob/'+code,{headers:{'X-Mulight':'recovery'}})
         if(!source.ok)throw Error('无法取回素材')
         file=new File([await source.blob()],row.name,{type:row.type,lastModified:row.modified})
       }
     }
     if(!file||file.size!==row.size)throw Error('缺少本地素材')
     map.set(row.id,await readAsset(file,row.id));cache.add(mk)
    }
    verify(state.doc,map)
    replaceAll(state.doc,map,cap(state.pos,0,end(state.doc.clips)),cap(state.zoom,.2,6))
    map=null;syncState=deltaReceipt(state.binding)||null;refreshTools()
    written=JSON.stringify(state);version=saved?.version||0
    if(remote?.payload){
      const key='ml-remote-manual-'+k
      localStorage.setItem(key,remote.version);revisions.set(key,remote.version)
      await new Promise((ok,no)=>{
        const tx=database.transaction(['jobs','media'],'readwrite')
        if(saved)tx.objectStore('jobs').put(saved,k+'-previous')
        for(const row of state.rows)tx.objectStore('media').put(assets.get(row.id).file,k+':'+JSON.stringify(row))
        tx.objectStore('jobs').put({raw:written,version:++version},k)
        tx.oncomplete=ok;tx.onabort=no
      })
    }
    mark(k);$('dirty').textContent='已恢复'
    if(unsent&&mirror)mirrorSave(written,unsent)
    tell('已恢复 '+doc.clips.length+' 个片段')
   }catch{if(map)for(const a of map.values())release(a);problem('恢复失败，请打开工程备份')}
   finally{restoring=false;done()}
 })
})()

