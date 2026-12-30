
// Browser-native manual projects retain user-selected media in IndexedDB, never on a remote server.
;(()=>{
 let db,restoring=false,written='',saving=false,paused=false,cache=new Set(),timer,version=0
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
   if(dirty)$('dirty').textContent='已自动保存'
   $('dirty').title='浏览器本机恢复副本 · 换设备前请保存工程'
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
    const k=localStorage.getItem('ml-manual-latest')
    if(!k)throw Error('无恢复副本')
    const database=await open(),saved=await read(database,'jobs',k)
    const state=JSON.parse(saved.raw)
    if(state.doc.pid!==k||state.rows.length>4000)throw Error('工程记录不完整')
    for(const row of state.rows){
     const mk=k+':'+JSON.stringify(row)
     const file=await read(database,'media',mk)
     if(!file||file.size!==row.size)throw Error('缺少本地素材')
     map.set(row.id,await readAsset(file,row.id));cache.add(mk)
    }
    verify(state.doc,map)
    replaceAll(state.doc,map,cap(state.pos,0,end(state.doc.clips)),cap(state.zoom,.2,6))
    map=null;syncState=deltaReceipt(state.binding)||null;refreshTools()
    written=saved.raw;version=saved.version;mark(k);$('dirty').textContent='已恢复'
    tell('已恢复 '+doc.clips.length+' 个片段')
   }catch{if(map)for(const a of map.values())release(a);problem('恢复失败，请打开工程备份')}
   finally{restoring=false;done()}
 })
})()

