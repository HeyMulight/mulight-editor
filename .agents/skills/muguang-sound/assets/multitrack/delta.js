// Only an unchanged composition plus A3 start/gain edits may use the merge path.
// Never infer segment identity from a filename or a lane number.
async function fxBase(mapping={}){
 const fx=[],clips=doc.clips.map(c=>{
  if(c.l!==3)return c;
  const {at,db,...fixed}=c;
  fx.push({id:c.id,file:c.file,name:assets.get(c.file).name,at:us(at),d:us(at+c.d)-us(at),off:us(c.off),db,segment:mapping[c.id]});
  return fixed
 });
 const layout=await hashBlob(asBlob([doc.pid,doc.title,doc.ratio,doc.quality,doc.words,doc.tracks.map(t=>[t.mute,t.solo]),clips,us(len)]));
 return {layout,fx}
}
function fxDelta(base,next){
 if(!base||base.layout!==next.layout||!Array.isArray(base.fx)||base.fx.length!==next.fx.length)return null;
 const changes=[];
 for(let i=0;i<next.fx.length;i++){
  const a=base.fx[i],b=next.fx[i];
  if(!a||a.id!==b.id||a.name!==b.name||a.file!==b.file||Math.abs(a.d-b.d)>1||a.off!==b.off||
     !Number.isSafeInteger(a.at)||!Number.isFinite(a.db)||a.db< -60||a.db>12)return null;
  b.segment=a.segment;
  if(a.at!==b.at||a.db!==b.db)changes.push({a,b})
 }
 return changes
}
function deltaReceipt(s){
 if(!s||s.pid!==doc.pid||!isUUID(s.id)||!Number.isSafeInteger(s.rev)||!s.base)return;
 return {pid:s.pid,id:s.id,rev:s.rev,base:s.base,assisted:!!s.assisted}
}
async function syncIssue(error){
 const message=error.message||String(error),r=deltaReceipt(syncState);
 if(!r||!/退出剪映|加密|无法解析|界面精剪已保护/.test(message))return issue('未完成同步',message);
 const next=await fxBase(),changes=fxDelta(r.base,next);
 if(!changes?.length||doc.tracks[3].lock||!audible({l:3}))return issue('未完成同步',message);
 const rows=changes.map(({a,b})=>[
  'A3  '+a.name+'　'+(a.at/1e6).toFixed(3)+' s　时长 '+(a.d/1e6).toFixed(3)+' s',
  a.db!==b.db?'音量 '+a.db+' → '+b.db+' dB':'音量不改',
  a.at!==b.at?'起点 '+a.at/1e6+' → '+b.at/1e6+' s':'起点不改'
 ].join('\n'));
 const text=['工程 '+folderKey(),'时间线 '+r.id,'上次写入版本 '+r.rev,...rows].join('\n\n');
 panel('待在原草稿核对 · '+changes.length+' 条音效','<pre id="jyDelta">'+esc(text)+'</pre><p>未改写草稿文件。请保持对应的剪映工程打开，由 Codex 核对原工程、片段及旧值，再通过剪映界面逐条操作。若手调过同一项，保留剪映值。</p><button id="saveDelta">下载差异单</button>');
 $('saveDelta').onclick=()=>writeFile('剪映音效差异.txt',text)
 if(!isShell()||changes.length>50)return;
 const request=uid(),body={version:1,request,pid:r.pid,timeline:r.id,rev:r.rev,layout:r.base.layout,changes};
 const status=document.createElement('p');
 status.id='reviewStatus';$('toolbody').prepend(status);
 try{
  await bridge('review',request,await base64blob(asBlob(body)));
  status.textContent='本机请求 '+request+' · 等待 Codex 核对。需保持当前会话执行，未启动后台同步。';
  const until=Date.now()+300000;
  const read=async()=>{
   if(!status.isConnected||!$('toolbox').open)return;
   if(Date.now()>until){status.textContent='核对超时。请先检查剪映，勿重复提交。';return}
   try{
    const data=await bridge('receipt',request);
    if(!data){setTimeout(read,1600);return}
    if(!status.isConnected||!$('toolbox').open||doc.pid!==r.pid)return;
    if(new TextDecoder().decode(data)!=='verified'){$('topic').textContent='已停止同步';status.textContent='核对未通过，请保留剪映现有改动。';return}
    syncState={...r,base:next,assisted:true};changed();
    $('topic').textContent='剪映界面已复核';
    refreshTools();
    status.textContent='已收到 Codex 回执。保存沐光工程以保留本次核对结果。';
    $('toolbody').querySelectorAll('p:not(#reviewStatus)').forEach(p=>p.remove());
   }catch{status.textContent='回执未核实，请检查原草稿。'}
  };
  setTimeout(read,1600)
 }catch{status.textContent='此环境不支持本机请求，可下载差异单。'}
}
function checkMerge(ok,reason='片段或绑定已改变'){
 if(!ok)throw Error('已停止写入，'+reason+'。请核对剪映原草稿。')
}
async function mergeEffects(io,old,root,meta,files,nested){
 const next=await fxBase(),changes=fxDelta(old.base,next);
 checkMerge(changes?.length&&audible({l:3})&&!doc.tracks[3].lock,'仅支持未锁定且可听的音效起点和音量改动');
 checkMerge(old.rev===deltaReceipt(syncState)?.rev&&syncState.id===old.id&&JSON.stringify(syncState.base)===JSON.stringify(old.base),'缺少同步基线或沐光版本已过期，请打开上次同步后保存的工程');
 // Require a lossless round trip. Unknown precision, duplicate keys or alternative
 // serialization: refuse to rewrite a document we cannot preserve byte-for-byte.
 const raw=await files.get(rootDraft).text();
 checkMerge(JSON.stringify(root)===raw&&root.fps===fps&&root.duration===us(len)&&meta.tm_duration===root.duration,'无法无损保留现有草稿');
 const entries=new Map(),mats=new Map(),lanes=new Set();
 for(const t of root.tracks)for(const s of t.segments){checkMerge(!entries.has(s.id));entries.set(s.id,{s,t})}
 for(const a of root.materials.audios){checkMerge(!mats.has(a.id));mats.set(a.id,a)}
 for(const {a,b} of changes){
  const {s,t}=entries.get(a.segment)||{},m=mats.get(s?.material_id);
  checkMerge(s&&t.type==='audio'&&!t.attribute&&!t.flag&&!s.track_attribute&&s.visible&&s.speed===1&&!s.reverse&&!s.common_keyframes?.length&&!s.keyframe_refs?.length,'目标音效已移动到受保护轨道、已删除或带关键帧');
  const expected=old.path+'/Media/'+a.file+'.'+suffix(assets.get(a.file));
  checkMerge(m?.path===expected&&m.name===a.name&&s.source_timerange?.start===a.off&&Math.abs(s.source_timerange.duration-a.d)<=1&&Math.abs(s.target_timerange.duration-a.d)<=1,'音效素材或裁剪范围已改变');
  if(a.db!==b.db){
   const gain=x=>Math.pow(10,x/20),same=(x,y)=>Math.abs(x-y)<1e-10;
   checkMerge((same(s.volume,gain(a.db))||same(s.volume,gain(b.db)))&&same(s.last_nonzero_volume,s.volume),'双方都改了同一条音效的音量');
   s.volume=s.last_nonzero_volume=gain(b.db)
  }
  if(a.at!==b.at){
   checkMerge([a.at,b.at].includes(s.target_timerange.start),'双方都改了同一条音效的位置');
   checkMerge(b.at>=0&&b.at+s.target_timerange.duration<=root.duration,'音效超出草稿范围');
   s.target_timerange.start=b.at;lanes.add(t)
  }
 }
 for(const t of lanes){
  let end=0;
  for(const s of t.segments){checkMerge(s.target_timerange.start>=end,'移动会覆盖同轨片段或改变片段顺序');end=s.target_timerange.start+s.target_timerange.duration}
 }
 const content=asBlob(root);
 const state={...old,rev:old.rev+1,base:next,protected:true,hash:await hashBlob(content)};
 const writes=new Map([[rootDraft,content]]);
 if(nested)writes.set(nested,content);
 writes.set(markDraft,asBlob(state));
 await writeChecked(io,files,writes,true);
 return {...state,count:root.tracks.length,segments:entries.size,patched:changes.length}
}
async function writeChecked(io,previous,writes,backup){
 if(backup){
  const dir='Mulight-backups/'+Date.now()+'/';
  for(const [p,b] of previous)if(b)await io.write(dir+p,b)
 }
 const same=async(p,b)=>await hashBlob(await io.read(p))===await hashBlob(b);
 await io.check();
 for(const [p,b] of previous)if(!await same(p,b))throw Error('写入前检测到草稿变化，已取消');
 const touched=[];
 try{
  for(const [p,b] of writes){
   await io.check();
   if(!await same(p,previous.get(p)))throw Error('检测到外部修改，已停止写入');
   await io.write(p,b);touched.push(p)
  }
  for(const [p,b] of writes)if(!await same(p,b))throw Error('文件回读不一致')
 }catch(e){
  let failed=false;
  for(const p of touched.reverse())if(previous.get(p))try{
   await io.check();
   if(await same(p,writes.get(p)))await io.write(p,previous.get(p));else failed=true
  }catch{failed=true}
  throw Error(e.message+(failed?'。请检查草稿中的 Mulight-backups 备份。':''))
 }
}
