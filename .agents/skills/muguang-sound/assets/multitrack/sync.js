// WebView2 sends only an editor-owned relative file name. Chrome uses a user-picked handle.
const packets=new Map(),bytes=s=>new TextEncoder().encode(s);
window.addEventListener('message',e=>{
 if(e.source!==parent||e.data?.kind!=='jy-reply'||typeof e.data.data!=='string')return;
 const [,token,status,payload]=e.data.data.split('|'),cb=packets.get(token);if(!cb)return;
 packets.delete(token);cb(status,payload)
});
const isShell=()=>!!(parent.chrome?.webview&&parent.document.getElementById('pick'));
function bridge(op,path='',payload=''){
 return new Promise((ok,fail)=>{
  const token=uid(),timer=setTimeout(()=>{packets.delete(token);fail(Error('桌面连接超时，请检查版本'))},45000);
  packets.set(token,(s,data)=>{clearTimeout(timer);const result=Uint8Array.from(atob(data||''),x=>x.charCodeAt(0));if(s==='err')fail(Error(new TextDecoder().decode(result)));else ok(s==='none'?null:result)});
  parent.postMessage({kind:'jy-call',data:['MLJ',token,doc.pid,op,path,payload].join('|')},'*')
 })
}
function base64blob(blob){return new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(blob)})}
async function shellStore(){
 const call=async(...args)=>new TextDecoder().decode(await bridge(...args));
 const folder=await call('root');
 return {folder,read:async p=>{const b=await bridge('read',p);return b&&new Blob([b])},size:async p=>Number(await call('size',p)),
 check:()=>call('root'),write:async(p,blob)=>{
  await call('start',p);
  for(let i=0;i<blob.size;i+=1024*1024)await call('chunk',p,await base64blob(blob.slice(i,i+1024*1024)));
  await call('finish',p)
 }}
}
function directoryDB(value){
 return new Promise((ok,fail)=>{
  const q=indexedDB.open('ml-sync-v1',1);q.onerror=()=>fail(q.error);
  q.onupgradeneeded=()=>q.result.createObjectStore('folders');
  q.onsuccess=()=>{const db=q.result,tx=db.transaction('folders',value?'readwrite':'readonly'),s=tx.objectStore('folders'),k='jy-'+doc.pid;
   const r=value?s.put(value,k):s.get(k);tx.oncomplete=()=>{ok(r.result);db.close()};tx.onabort=()=>fail(tx.error)}
 })
}
const folderKey=()=>'Mulight-'+doc.pid;
async function webStore(handle,folder){
 if(handle.name!=='com.lveditor.draft'||!/^([a-z]:\/|\/).+\/com\.lveditor\.draft$/i.test(folder)||folder.includes('/../'))throw Error('请核对剪映本地草稿目录，末级必须为 com.lveditor.draft');
 let dir;
 try{dir=await handle.getDirectoryHandle(folderKey())}catch(e){if(e.name!=='NotFoundError')throw e}
 if(dir){
  try{await dir.getFileHandle(markDraft)}catch{throw Error('同名文件夹未绑定，已停止写入')}
 }
 const find=async(p,create=false)=>{
  if(!dir&&!create)return null;
  dir??=await handle.getDirectoryHandle(folderKey(),{create:true});
  let h=dir;const parts=p.split('/'),file=parts.pop();
  try{for(const key of parts)h=await h.getDirectoryHandle(key,{create});return await h.getFileHandle(file,{create})}
  catch(e){if(e.name==='NotFoundError'&&!create)return null;throw e}
 };
 const read=async p=>{const h=await find(p);return h?await h.getFile():null};
 return {folder,read,check:async()=>{},size:async p=>(await read(p))?.size??-1,
 write:async(p,blob)=>{const h=await find(p,true),w=await h.createWritable();try{await w.write(blob);await w.close()}catch(e){await w.abort().catch(()=>{});throw e}}}
}
async function connectBrowser(){
 if(typeof window.showDirectoryPicker!=='function')throw Error('此浏览器不提供文件夹写入权限，请使用 Windows 桌面版或桌面 Chrome / Edge。');
 const stored=await directoryDB().catch(()=>null);
 panel('连接本地剪映','<p>退出剪映后再写入。浏览器无法检查剪映是否运行，请确认已退出。</p><small>选择剪映本地草稿根目录 com.lveditor.draft。浏览器不提供绝对路径，首次需粘贴同一目录的完整路径供剪映关联素材。</small><div class="choices"><button id="pickRoot">选择草稿目录</button><span id="rootLabel"></span></div><input id="jyPath" placeholder="粘贴文件夹完整路径"><div class="choices"><button id="applySync" class="hot">已退出剪映，开始同步</button></div><small id="pathError"></small>');
 let handle=stored?.handle;
 $('rootLabel').textContent=handle?.name||'尚未选择';$('jyPath').value=stored?.folder||'';
 $('pickRoot').onclick=async()=>{try{handle=await window.showDirectoryPicker({mode:'readwrite'});$('rootLabel').textContent=handle.name;$('jyPath').value=''}catch(e){$('pathError').textContent=e.message}};
 $('applySync').onclick=async()=>{
  try{
   if(!handle||await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('请先选择草稿目录并允许写入');
   const folder=$('jyPath').value.trim().replace(/\\/g,'/').replace(/\/+$/,'');
   const io=await webStore(handle,folder);
   await directoryDB({handle,folder}).catch(()=>{});closeTool();await commitDraft(io)
  }catch(e){$('pathError').textContent=e.message}
 }
}
const asBlob=v=>new Blob([JSON.stringify(v)],{type:'application/json'});
async function jsonOf(b){try{return b&&JSON.parse((await b.text()).replace(/^\uFEFF/,''))}catch{throw Error('草稿已加密或记录无法解析，未覆盖。请保留剪映内的精剪。')}}
const hashBlob=async b=>b?sha(new Uint8Array(await b.arrayBuffer())):'';
async function mediaKey(blob){
 const data=new Blob([String(blob.size),blob.slice(0,65536),blob.slice(-65536)]);return hashBlob(data)
}
async function inspectDraft(io){
 const files=new Map(),get=async p=>{const b=await io.read(p);files.set(p,b?new Blob([await b.arrayBuffer()]):null);return jsonOf(files.get(p))};
 const old=await get(markDraft),root=await get(rootDraft),meta=await get(metaDraft),proj=await get('Timelines/project.json');
 if(syncState?.assisted)throw Error('界面精剪已保护，请继续在剪映核对，避免覆盖。');
 const conflict=()=>{throw Error('剪映端内容或绑定已变，已停止写入。请先核对原草稿，未覆盖剪映的改动。')};
 if(!old){if(root||meta||proj||syncState?.id)conflict();return {old:null,files}}
 if(old.initializing&&old.pid===doc.pid&&isUUID(old.id)&&!proj&&(!root||await hashBlob(files.get(rootDraft))===old.hash)&&(!meta||meta.draft_id===old.app))return {old:null,files};
 if(old.pid!==doc.pid||!Number.isSafeInteger(old.rev)||!root||!meta||root.id!==old.id||!isUUID(old.id))conflict();
 const rootHash=await hashBlob(files.get(rootDraft));
 let protectedEdit=old.protected||rootHash!==old.hash;
 if(protectedEdit&&!old.base)conflict();
 if(syncState?.id&&(syncState.id!==old.id||syncState.rev!==old.rev))conflict();
 if(old.base&&!syncState?.id)throw Error('缺少上次同步记录，请打开同步后保存的 .mulight 文件。未覆盖原草稿。');
 const expected=io.folder+'/'+folderKey();
 if(old.path!==expected||meta.draft_fold_path?.replace(/\\/g,'/')!==expected)conflict();
 // Jianying may register its own app ID and the folder name on first discovery.
 // Accept only this transition, while the exact original timeline is still intact.
 if(old.app!==meta.draft_id||meta.draft_name!==(old.registeredName||old.title)){
  if(rootHash!==old.hash||old.app!==old.id||old.registeredName||!isUUID(meta.draft_id)||meta.tm_draft_create!==old.created||
     meta.tm_duration!==root.duration||![folderKey(),old.title].includes(meta.draft_name))conflict();
  old.app=meta.draft_id;old.registeredName=meta.draft_name
 }else if(old.metaHash&&old.metaHash!==await hashBlob(files.get(metaDraft)))protectedEdit=true;
 let nested='';
 if(proj){
  if(proj.main_timeline_id!==old.id||proj.timelines?.length!==1)conflict();
  nested='Timelines/'+old.id+'/'+rootDraft;const timeline=await get(nested);
  if(timeline?.id!==old.id||await hashBlob(files.get(nested))!==rootHash)conflict()
 }
 files.set('draft_cover.jpg',new Blob([await (await io.read('draft_cover.jpg')||new Blob()).arrayBuffer()]));
 if(old.coverHash&&old.coverHash!==await hashBlob(files.get('draft_cover.jpg')))protectedEdit=true;
 if(protectedEdit)return {merged:await mergeEffects(io,old,root,meta,files,nested)};
 return {old,files,nested}
}
const isUUID=id=>typeof id==='string'&&/^[A-F0-9]{8}-(?:[A-F0-9]{4}-){3}[A-F0-9]{12}$/.test(id);
async function applyDraft(io){
 verify(doc,assets);
 const path=io.folder+'/'+folderKey(),{old,files:previous,nested,merged}=await inspectDraft(io);
 if(merged)return merged;
 const {data,meta,files,id,created,mapping}=prepareDraft(io.folder,path,old);
 if(old?.registeredName)meta.draft_name=old.registeredName;
 const media={},version=(old?.rev||0)+1,content=asBlob(data),hash=await hashBlob(content);
 if(!old){
  const init=asBlob({initializing:true,id,pid:doc.pid,app:meta.draft_id,hash});
  await io.write(markDraft,init);previous.set(markDraft,init)
 }
 let i=0,total=0;
 for(const [name,create] of files){
  wait('同步分轨 · 准备素材',name,++i/(files.size+3));
  const blob=create(),key=await mediaKey(blob);media[name]=key;total+=blob.size;
  const present=await io.size(name);
  if(present===-1){await io.write(name,blob);if(await io.size(name)!==blob.size)throw Error('素材未写完整')}
  else if(present!==blob.size||old?.media?.[name]&&old.media[name]!==key)throw Error('素材标识冲突，停止覆盖原文件')
 }
 meta.draft_timeline_materials_size=total;
 const state={pid:doc.pid,id,app:meta.draft_id,created,title:title(),registeredName:old?.registeredName,path,rev:version,hash,media,base:await fxBase(mapping)};
 const cover=await new Promise(resolve=>dim.toBlob(resolve,'image/jpeg',.86));if(!cover)throw Error('封面读取失败');
 state.coverHash=await hashBlob(cover);state.metaHash=await hashBlob(asBlob(meta));
 const writes=new Map([['draft_cover.jpg',cover],[rootDraft,content],[metaDraft,asBlob(meta)]]);if(nested)writes.set(nested,content);writes.set(markDraft,asBlob(state));
 wait('同步分轨 · 校验草稿','核对剪映工程 ID、片段与素材',.92);
 await writeChecked(io,previous,writes,!!old);
 return {...state,count:data.tracks.length,segments:data.tracks.reduce((n,t)=>n+t.segments.length,0)}
}
async function commitDraft(io){
 try{
  stop();wait('正在同步到剪映','核对原草稿');
  const execute=()=>applyDraft(io);
  syncState=navigator.locks?await navigator.locks.request('mulight-'+doc.pid,execute):await execute();
  refreshTools();const r=syncState;done();
  panel(r.patched?'已在原草稿更新 '+r.patched+' 条音效':r.rev===1?'已写入剪映草稿':'已更新原剪映草稿','<p>'+esc(r.title)+' · 第 '+r.rev+' 版　'+r.count+' 轨 / '+r.segments+' 个片段</p><small>'+esc(r.path)+'</small><p>重新打开剪映，在本地草稿中查看。请保存 .mulight 工程，继续修改后再点同步。</p><button class="hot" id="saveBound">保存沐光工程</button>');
  $('saveBound').onclick=()=>{closeTool();save()}
 }catch(e){done();await syncIssue(e)}
}
async function syncDraft(){
 if(busy)return;stop();
 if(!crypto.subtle||!crypto.randomUUID)return issue('当前页面不支持草稿校验','请使用桌面版或 HTTPS 在线版。');
 if(!doc.clips.some(c=>!c.l))return issue('请先导入画面','时间线上至少需要一个画面片段。');
 try{
  if(isShell())await commitDraft(await shellStore());else await connectBrowser()
 }catch(e){await syncIssue(e)}
}
