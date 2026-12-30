// The private shelf stays in this browser profile. Shipped code contains no user files.
function createCaseVault({modal,modes,el,node,choose,stopFilm}){
 const $v=id=>document.getElementById('lv'+id),engine=caseAnalyzer();
 const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b};
 const title=s=>String(s||'').trim().slice(0,80);
 const clock=t=>{const cs=Math.round(t*100);return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0')};
 const urlOK=s=>typeof s==='string'&&/^file:\/\/\/(?!\/)/i.test(s)&&parent.location.protocol==='file:';
 const seed=JSON.parse(parent.document.getElementById('ml-casebook')?.textContent||'{"items":[]}');
 const builtin=new Map(seed.items.map(i=>[i.id,i]));
 const official=[$('crFilters'),$('crGallery').querySelector('.cdGrid')];
 const video=$v('Movie'),wave=$v('Wave');
 let records=new Map(builtin),active=null,area='mine',archived=false,links=[],storage,pass=0,tab='official';
 let pending=[],recent,controller,batchBusy=false,attached=[],loaded=false;
 const tip=msg=>{$v('Tip').textContent=msg;$v('Tip').hidden=!msg};
 const fail=e=>tip(e.name==='QuotaExceededError'?'本机存储空间不足，未写入本条。请检查空间或使用本地索引方式。':e.message||'未能保存，请检查浏览器是否允许本地存储。');
 const act=fn=>async(...args)=>{try{await fn(...args)}catch(e){fail(e)}};
 const clean=()=>{pass++;video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();for(const u of links)URL.revokeObjectURL(u);links=[]};
 function localURL(blob){const url=URL.createObjectURL(blob);links.push(url);return url}
 function db(){
  if(!storage)storage=new Promise((ok,no)=>{
   const req=indexedDB.open('Mulight-private-cases-1',1);
   req.onupgradeneeded=()=>{for(const k of ['meta','media'])req.result.createObjectStore(k)};
   req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)
  });
  return storage
 }
 async function transact(stores,method,work){
  const database=await db();
  return new Promise((ok,no)=>{
   const tx=database.transaction(stores,method);
   tx.onabort=()=>no(tx.error||Error('写入已取消'));tx.onerror=()=>no(tx.error||Error('案例存储错误'));
   let req;try{req=work(name=>tx.objectStore(name))}catch(e){tx.abort();no(e);return}
   tx.oncomplete=()=>ok(req?.result)
  })
 }
 const media=id=>transact(['media'],'readonly',s=>s('media').get(id));
 async function refresh(){
  const next=new Map(builtin);
  try{
   const rows=await transact(['meta'],'readonly',s=>s('meta').getAll());
   for(const r of rows){
    if(r.removed){next.delete(r.id);continue}
    if(r.seed&&!builtin.has(r.id))continue;
    next.set(r.id,{...builtin.get(r.id),...r})
   }
   loaded=true
  }catch(e){tip('浏览器未开放案例存储，只能查看随附案例。请用普通窗口重试。')}
  records=next
 }
 async function store(r,blobs){
  const saved=builtin.has(r.id)?{seed:true,id:r.id,title:r.title,mode:r.mode,series:r.series,area:r.area,version:r.version,memo:r.memo,archive:!!r.archive}:r;
  await transact(['meta','media'],'readwrite',s=>{
   if(blobs)s('media').put(blobs,r.id);
   s('meta').put(saved,r.id)
  });records.set(r.id,r)
 }
 function sectionsFor(r){
  const limits=[0,r.duration*.2,r.duration*.8,r.duration],sub=r.files.find(f=>f.lines);
  return ['开头','中段','收尾'].map((title,i)=>{
   const start=limits[i],end=limits[i+1],inside=t=>t>=start&&t<end;
   const cuts=r.cuts.filter(inside).length,peaks=(r.peaks||[]).filter(inside);
   const info=[cuts+' 处候选切点'];
   if(peaks.length)info.push('强音约 '+clock(peaks[0]));
   if(sub&&sub.starts?.length===sub.lines)info.push(sub.starts.filter(inside).length+' 句字幕开始');
   return {title,start,cuts,text:info.join(' · ')}
  })
 }
 function guide(r){
  const sections=[0,...r.cuts,r.duration],spans=sections.slice(1).map((v,i)=>v-sections[i]).sort((a,b)=>a-b);
  const mid=spans[Math.floor(spans.length/2)],first=r.cuts[0],tx=r.files.find(x=>x.lines),strong=r.peaks||[],tr=r.files.find(x=>x.tracks);
  const rhythm=sections.slice(1).map((v,i)=>+(v-sections[i]).toFixed(3)).filter(v=>v>=.25).slice(0,40);
  const pace=mid<1.4?'短镜头密集':mid<3.5?'中等节奏':'长镜头为主';
  const s=r.cuts.length?'首个候选切点约 '+first.toFixed(2)+' 秒，共 '+r.cuts.length+' 处，估算镜头中位时长 '+mid.toFixed(2)+' 秒':'抽样未发现明显硬切，先核对连续运动和内部变化';
  const stages=[...modes[r.mode].beats];
  if(first)stages[0]+=' · 参考 '+first.toFixed(1)+' 秒';
  if(tx)stages[1]+=' · '+tx.lines+' 句';
  const split=sectionsFor(r).map(part=>part.cuts).join(' / ');
  const visual=s+'。画面均值偏'+(r.light<82?'暗':r.light>170?'亮':'中性')+'，帧间变化'+(r.motion>23?'明显':r.motion<7?'较小':'适中')+'。'+(r.cuts.length?'按时长划分，前 20%、中间 60%、后 20% 各有 '+split+' 处候选切点。':'')+(tr?'关联工程的 V1、A1、A2、A3 片段数为 '+tr.tracks.join(' / ')+'。':'');
  const sound=(strong.length?'总混音强段约在 '+strong.slice(0,6).map(t=>t.toFixed(2)).join('、')+' 秒。':r.audio===false?'未发现音轨。':r.audio?'没有明显强音。':'未成功解析音轨，需另行核对。')+
   (tx?'SRT 共 '+tx.lines+' 句，显示期间约 '+(tx.chars/Math.max(.1,tx.spoken)).toFixed(1)+' 字/秒。':'');
  const check={promo:'复核运动主体、转场和重音。只借用节奏关系，不沿用产品镜头。',talk:'听停顿、重音和换气，核对字幕何时揭晓答案。',demo:'核对真实操作、参数改动和结果，检查隐私遮挡。'}[r.mode];
  return {personal:true,title:r.title,mode:r.mode,rhythm:r.cuts.length?rhythm:[],label:r.cuts.length?pace:'连续画面参考',beats:stages,visual,sound,check}
 }
 function drawWave(){
  const g=wave.getContext('2d'),r=active;if(!r)return;
  const w=wave.width,h=wave.height;g.fillStyle='#101417';g.fillRect(0,0,w,h);
  const arr=r.wave||[],step=w/Math.max(1,arr.length);
  g.fillStyle='#9988de';
  arr.forEach((v,i)=>{const b=2+v*.57;g.fillRect(i*step,(h-b)/2,Math.max(1,step*.7),b)});
  g.fillStyle='#ffae63';for(const x of r.cuts)g.fillRect(w*x/r.duration,0,2,12);
  g.fillStyle='#fff';g.fillRect(w*video.currentTime/r.duration,0,3,h)
 }
 const seekTo=t=>{video.pause();if(video.readyState)video.currentTime=Math.max(0,Math.min(t,video.duration-.001))};
 wave.onclick=e=>{if(active)seekTo(e.offsetX/wave.clientWidth*active.duration)};video.ontimeupdate=drawWave;
 video.onerror=()=>{if(video.hasAttribute('src'))$v('Relink').hidden=false};
 video.onloadedmetadata=()=>{$v('Relink').hidden=true};
 const desc=(r)=>[modes[r.mode].name,clock(r.duration),r.width+' × '+r.height,r.fps?r.fps+' fps':'',r.cuts.length+' 个候选切点'].filter(Boolean).join('　/　');
 function detail(r){
  const n=$v('Notes'),p=guide(r),tx=r.files.find(f=>f.lines);
  n.replaceChildren();
  const section=(k,v)=>{n.append(node('h4',k),node('p',v))};
  const ranges=node('div','');ranges.className='lvRanges';
  for(const item of sectionsFor(r)){
   const b=button('',()=>seekTo(item.start));b.append(node('b',item.title+'　'+clock(item.start)),node('small',item.text));ranges.append(b)
  }
  n.append(ranges);
  section('画面与节奏',p.visual);
  section('声音与字幕',p.sound+(tx?' 开场字幕「'+tx.first+'」':''));
  if(r.memo)section('制作经验',r.memo);
  section('下次怎么用',p.check);
  n.append(node('small','约每 '+(1/r.sampleRate).toFixed(2)+' 秒抽样。橙线为候选切点，紫色为相对音量。仅凭成片无法还原源代码、独立音轨或准确的声音类型。'));
  const list=node('details','');list.append(node('summary','完整时间表　·　点击跳转'));
  for(const [name,arr] of [['候选切点',r.cuts],['声音强段',r.peaks||[]],['安静区间起点',(r.pauses||[]).map(x=>x[0])],['字幕起点',tx?.starts||[]]]){
   if(arr.length){list.append(node('h4',name));for(const t of arr)list.append(button(clock(t),()=>seekTo(t)))}
  }
  n.append(list);
  if(r.files.length){
   const files=node('details','');files.append(node('summary','关联文件　·　'+r.files.length+' 份'));
   r.files.forEach((f,i)=>{
    const b=button(f.name,act(async()=>{
     const own=await media(r.id);
     if(own?.files?.[i])saveAs(own.files[i],f.name);
     else if(urlOK(f.url)){const a=node('a','');a.download=f.name;a.href=f.url;a.click()}
     else tip('这是索引中的附件。请从本机原工程打开。')
    }));
    files.append(b,node('small','　'+(f.size/1048576).toFixed(2)+' MB　'+(f.warning||'')),node('br',''))
   });n.append(files)
  }
 }
 async function select(r,group){
  clean();active=r;const token=pass;
  $v('Right').hidden=false;$v('EditBox').hidden=true;
  $v('Title').textContent=r.title;$v('Metrics').textContent=desc(r);
  $v('Versions').replaceChildren(...group.map(x=>new Option(x.version||x.name,x.id)));
  $v('Versions').value=r.id;$v('Versions').hidden=group.length<2;
  $v('Versions').onchange=act(()=>select(records.get($v('Versions').value),group));
  $v('Hide').textContent=r.archive?'移回常用':'归档';
  $v('Backup').hidden=builtin.has(r.id);$v('Delete').hidden=builtin.has(r.id);
  if(r.poster?.startsWith('data:image/jpeg;base64,'))video.poster=r.poster;
  $v('Movie').title='预览 '+r.title+' · '+(r.version||r.name);
  $v('Relink').hidden=true;
  for(const b of $v('List').querySelectorAll('button'))b.classList.toggle('selected',b.dataset.series===r.series);
  $v('Marks').replaceChildren(...[0,...r.cuts.slice(0,5)].map(t=>button(clock(t),()=>seekTo(t))));
  detail(r);drawWave();$v('Right').scrollTop=0;
  if(urlOK(r.url))video.src=r.url;
  else{
   const entry=await media(r.id);
   if(token!==pass)return;
   if(entry?.video)video.src=localURL(entry.video);else $v('Relink').hidden=false
  }
 }
 function list(id){
  const query=$v('Search').value.trim().toLowerCase(),mode=$v('Filter').value;
  const groups=new Map();let total=0;
  const filtered=[...records.values()].filter(r=>r.area===area&&!!r.archive===archived&&(!mode||mode===r.mode))
    .sort((a,b)=>(b.added||0)-(a.added||0));
  for(const r of filtered){
   if(!groups.has(r.series))groups.set(r.series,[]);
   groups.get(r.series).push(r)
  }
  const root=$v('List');root.replaceChildren();let current;
  for(const group of groups.values()){
   if(query&&!group.some(r=>[r.title,r.name,r.memo,r.version].join(' ').toLowerCase().includes(query)))continue;
   total+=group.length;
   const r=group[0],b=button('',act(()=>select(r,group)));b.dataset.series=r.series;
   const img=node('img','');img.alt='';if(r.poster?.startsWith('data:image/jpeg;base64,'))img.src=r.poster;
   const desc=node('span','');desc.append(node('b',r.title),node('small',modes[r.mode].name+'　·　'+(group.length>1?group.length+' 版':clock(r.duration))));
   b.append(img,desc);root.append(b);
   if(!current||group.some(x=>x.id===id))current=group
  }
  $v('Total').textContent=root.children.length+' 部作品　/　'+total+' 个版本';
  if(current)act(()=>select(current.find(x=>x.id===id)||current[0],current))();
  else{clean();active=null;$v('Right').hidden=true;root.append(node('p',query||mode?'没有匹配的案例。':archived?'归档里还没有案例。':'点击「＋ 收录案例」，添加第一部作品。'))}
 }
 function openShelf(a,id,archive=false){
  area=a;archived=archive;tab=a;
  $v('Archive').textContent=archived?'返回常用':'旧版归档';
  $v('Search').value='';$v('Filter').value='';panels();list(id)
 }
 function panels(){
  for(const x of official)x.hidden=tab!=='official';
  $v('Main').hidden=tab==='official';$v('Shelf').hidden=tab==='add';$v('Add').hidden=tab!=='add';
  for(const b of $v('Tabs').children)b.classList.toggle('selected',tab===b.dataset.area);
  el('DeskNote').textContent=tab==='official'?'借用拍法，保留自己的素材和文案':'私有案例　/　本机存储'
 }
 async function page(k){
  if(batchBusy)return tip('正在分析，请等待完成或点击停止。');
  clean();if(k!=='official')stopFilm();tip('');tab=k;panels();
  if(tab==='official'){if(!el('Art').querySelector('video')&&el('Library').querySelector('.selected img'))el('Library').querySelector('.selected').click();return}
  if(!loaded)await refresh();
  if(tab!==k)return;
  if(k==='add'){
   $v('Recent').hidden=!recent||recent.pid!==doc.pid;
   $v('Area').value=area;return
  }
  openShelf(k)
 }
 for(const b of $v('Tabs').children)b.onclick=act(()=>page(b.dataset.area));
 $v('Archive').onclick=()=>openShelf(area,'',!archived);
 $v('Search').oninput=$v('Filter').onchange=()=>list();
 $v('Use').onclick=()=>{
  if(!active)return;const method=guide(active);modal.close();choose(method);
  el('Status').textContent='已采用《'+method.title+'》的节奏与声音分析。制作单只携带片名和方法摘要，不附原片、私人笔记和路径。'
 };
 $v('Edit').onclick=()=>{
  if(!active)return;const r=active;
  for(const key of ['Title','Mode','Area','Version','Memo'])$v('Edit'+key).value=r[key.toLowerCase()]||'';
  $v('EditBox').hidden=false;$v('EditBox').scrollIntoView({block:'nearest'})
 };
 $v('Save').onclick=act(async()=>{
  const t=title($v('EditTitle').value);if(!t||!active)return tip('请填写作品名。');
  const r={...active,title:t,series:t===active.title?active.series:t,mode:$v('EditMode').value,area:$v('EditArea').value,
   version:title($v('EditVersion').value),memo:$v('EditMemo').value};
  await store(r);openShelf(r.area,r.id,!!r.archive);tip('已保存此版本。')
 });
 $v('Hide').onclick=act(async()=>{
  const r={...active,archive:!active.archive};await store(r);list();tip(r.archive?'已归档，原片保留。':'已移回常用。')
 });
 $v('Delete').onclick=act(async()=>{
  if(!active||builtin.has(active.id)||!confirm('移除此版本和它在浏览器里的附件副本？磁盘上的原文件不会改动。'))return;
  const id=active.id;
  await transact(['meta','media'],'readwrite',s=>{s('meta').delete(id);s('media').delete(id)});
  records.delete(id);list();tip('已移除该版本的本机副本。')
 });
 $v('Locate').onchange=act(async()=>{
  const f=$v('Locate').files[0];$v('Locate').value='';if(!f||!active)return;const r=active;
  if(await engine.fingerprint(f)!==r.fingerprint)return tip('文件与记录不符，请重新选择同一版原片。');
  if(r===active){video.src=localURL(f);tip('本次已重新连接视频。')}
 });
 $v('Export').onclick=()=>{
  const r=active;if(!r)return;
  const info={format:'MULIGHT-METHOD-1',method:guide(r),duration:r.duration,cuts:r.cuts,peaks:r.peaks||[],pauses:r.pauses||[],sampleRate:r.sampleRate};
  saveAs(new Blob([JSON.stringify(info,null,2)],{type:'application/json'}),r.title+'-拆解.json')
 };
$v('Backup').onclick=act(async()=>{
  if(!active||builtin.has(active.id))return;const r=active,entry=await media(r.id);
  if(!entry?.video)return tip('本条没有本机副本。');
  const raw=[entry.video,...entry.files],header=new TextEncoder().encode(JSON.stringify({
   area:r.area,mode:r.mode,title:r.title,version:r.version,memo:r.memo,
   media:raw.map((f,i)=>({size:f.size,type:f.type,name:i===0?r.name:r.files[i-1].name}))
  }));
  const size=new DataView(new ArrayBuffer(4));size.setUint32(0,header.length,true);
  saveAs(new Blob(['MLCASE01',size.buffer,header,...raw],{type:'application/octet-stream'}),r.title+'.mlcase');
  tip('备份含完整原片、笔记和附件，仅供私人保存。')
 });
 async function unpack(file){
  const size=new DataView(await file.slice(0,12).arrayBuffer()).getUint32(8,true);
  if(await file.slice(0,8).text()!=='MLCASE01'||size>150000)throw Error('无效的案例备份。');
  const data=JSON.parse(await file.slice(12,12+size).text());let at=12+size;
  if(!Array.isArray(data.media)||!data.media.length||data.media.length>49)throw Error('备份文件数量异常。');
  const parts=data.media.map((x,i)=>{
   if(!Number.isSafeInteger(x.size)||x.size<0||at+x.size>file.size||typeof x.name!=='string')throw Error('备份不完整。');
   const raw=file.slice(at,at+x.size);at+=x.size;
   return new File([raw],x.name.split(/[\\/]/).pop(),{type:i?'application/octet-stream':/^video\/[a-z0-9-]+$/i.test(x.type)?x.type:'video/mp4'})
  });
  if(at!==file.size)throw Error('备份文件长度异常。');
  return {file:parts[0],files:parts.slice(1),opts:{area:data.area==='reference'?'reference':'mine',mode:Object.hasOwn(modes,data.mode)?data.mode:'auto',
   title:title(data.title),version:title(data.version),memo:String(data.memo||'').slice(0,1200)}}
 }
 function enqueue(files){
  if(batchBusy)return;
  if(!files.length)tip('');
  pending=Array.from(files);attached=[];$v('Attach').value='';$v('Attached').textContent='单片可关联 SRT、分轨、工程和源文件';
  $v('Queue').textContent=pending.length?pending.length+' 个文件　'+pending.map(f=>f.name).join('、'):'';
  const multi=pending.length!==1||/\.mlcase$/i.test(pending[0]?.name||'');
  $v('Single').hidden=multi;
  for(const id of ['Name','Version']){$v(id).disabled=multi;$v(id).value=''}
  $v('Memo').value=''
 }
 $v('Input').onchange=()=>{enqueue($v('Input').files);$v('Input').value=''};
 $v('Attach').onchange=()=>{attached=[...$v('Attach').files];$v('Attached').textContent=attached.map(x=>x.name).join('、')||'未选附件'};
 $v('Recent').onclick=()=>{if(recent?.pid===doc.pid)enqueue([recent.file])};
 window.addEventListener('mulight-export-ready',e=>{if(e.detail?.blob instanceof Blob)recent={pid:doc.pid,file:new File([e.detail.blob],e.detail.name,{type:e.detail.blob.type})}});
 for(const name of ['dragover','dragleave','drop'])$v('Drop').addEventListener(name,e=>{
  e.preventDefault();e.stopPropagation();$v('Drop').classList.toggle('over',name==='dragover');
  if(name==='drop')enqueue(e.dataTransfer.files)
 });
 $v('Privacy').textContent='本地分析后，视频和附件副本存入当前浏览器或桌面版。清理站点数据、换浏览器或本机服务端口变化后可能无法读取。请使用「备份」保留 .mlcase，重新选择该文件可恢复。代码文件仅存档，不运行。';
 const block=state=>{
  batchBusy=state;
  for(const e of $v('Add').querySelectorAll('button,input,select,textarea'))if(e.id!=='lvCancel')e.disabled=state;
  $v('Progress').hidden=$v('Cancel').hidden=!state;
  for(const b of $v('Tabs').children)b.disabled=state
 };
 $v('Cancel').onclick=()=>controller?.abort();
 $v('Start').onclick=act(async()=>{
  if(batchBusy)return;
  if(!pending.length)return tip('请先选择成片或 .mlcase 备份。');
  const signal=(controller=new AbortController()).signal,results=[];
  const initial={area:$v('Area').value,mode:$v('Mode').value,title:title($v('Name').value),version:title($v('Version').value),memo:$v('Memo').value};
  let last,success=0,duplicates=0;
  $v('Progress').value=0;block(true);
  try{
   await refresh();if(!loaded)throw Error('当前环境不支持本地存储。');
   for(const [i,raw] of pending.entries()){
    if(signal.aborted)break;
    const progress=(v,text)=>{tip((i+1)+' / '+pending.length+'　'+raw.name+'　·　'+text);$v('Progress').value=(i+v)/pending.length};
    try{
     progress(0,'核对文件');
     const {file,files,opts}=/\.mlcase$/i.test(raw.name)?await unpack(raw):{file:raw,files:attached,opts:initial};
     const fp=await engine.fingerprint(file);
     const match=[...records.values()].find(x=>x.size===file.size&&x.fingerprint===fp);
     if(match&&file.size>128*1024**2){
      results.push(file.name+' 已有相同大小和首中尾样本，请核对版本。');duplicates++;last=match;continue
     }
     const r=await engine.inspect(file,opts,files,progress,signal);
     if(signal.aborted)break;
     if(records.has(r.id)){duplicates++;last=records.get(r.id);continue}
     if(match&&match.id.startsWith('sample-')){duplicates++;last=match;continue}
     progress(.97,'保存本机副本');
     await store(r,{video:new Blob([file],{type:file.type}),files:files.map(x=>new Blob([x],{type:x.type}))});
     success++;last=r
    }catch(e){if(signal.aborted)break;results.push(raw.name+'　'+(e.name==='QuotaExceededError'?'本机空间不足。':e.message))}
   }
  }finally{block(false);controller=null}
  const stopped=signal.aborted;
  enqueue([]);
  if(!modal.open)return;
  if(last)openShelf(last.area,last.id,!!last.archive);
  tip((stopped?'已停止。':'')+'新增 '+success+' 个版本，跳过 '+duplicates+' 个重复或相似文件。'+(results.length?'\n'+results.join('\n'):''))
 });
 modal.addEventListener('close',()=>{controller?.abort();clean();if(!batchBusy)enqueue([])});
 return {page,reset:()=>{recent=null;enqueue([])}}
}
