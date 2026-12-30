'use strict';
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],cap=(x,min,max)=>Math.max(min,Math.min(max,x));
const paths={back:'M15 5L8 12l7 7',plus:'M12 4v16M4 12h16',folder:'M2 19V5h8l2 3h10v11ZM2 11h20',save:'M4 3h12l5 5v13H3V3Zm3 0v6h9V3M7 21v-8h10v8',export:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',video:'M3 5h18v14H3zM9 9l6 3-6 3z',audio:'M3 10v4m4-8v12m5-16v20m5-14v8m4-6v4',left:'M6 5v14m12-14L8 12l10 7z',right:'M18 5v14M6 5l10 7-10 7z',play:'M6 4v16l13-8z',pause:'M8 4v16m8-16v16',undo:'M8 4 3 9l5 5M4 9h10a6 6 0 1 1 0 12h-3',redo:'M16 4l5 5-5 5m4-5H10a6 6 0 1 0 0 12h3',split:'M4 7a3 3 0 1 1 5 2 3 3 0 1 1-5-2M4 17a3 3 0 1 0 5-2 3 3 0 1 0-5 2M9 9l11 10M9 15 20 5',trash:'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',copy:'M9 9h12v12H9zM5 15H3V3h12v2',snap:'M4 4h5v9a3 3 0 0 0 6 0V4h5v9a8 8 0 0 1-16 0zM4 8h5m6 0h5',fit:'M3 5v14m18 0V5M6 12h12m-3-3 3 3-3 3m-6-6-3 3 3 3',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',free:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 7v3'};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
for(const el of all('[data-i]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.i));
const layers=['画面','原声','配乐','音效'],ids=['V1','A1','A2','A3'],colors=['#91c8fb','#70dfc6','#b6a2fa','#ffb96e'],bases=['#254256','#193b38','#332c51','#493421'];
const fps=30,round=t=>Math.round(t*fps)/fps,uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join(''),esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
const blank=()=>({pid:uid(),quality:1080,words:[],notes:[],title:'未命名工程',ratio:'auto',clips:[],tracks:layers.map(()=>({lock:false,mute:false,solo:false}))});
let doc=blank(),assets=new Map(),selection='',pos=0,past=[],future=[],magnetic=true,drag=null,playing=false,busy=false,zoom=1,scale=52,len=0,dirty=false,timer,ctx,bus,rec=null;
const picked=()=>doc.clips.find(x=>x.id===selection),end=(clips=doc.clips)=>clips.reduce((a,c)=>Math.max(a,c.at+c.d),0),dim=$('monitor'),pen=dim.getContext('2d',{alpha:false});
function tc(t,short=false){let f=Math.max(0,Math.round(t*fps)),n=v=>String(v).padStart(2,'0');return n(Math.floor(f/(60*fps)))+':'+n(Math.floor(f/fps)%60)+(short?'':'.'+n(Math.round(f%fps*100/fps)))}
function tell(s){clearTimeout(timer);$('msg').textContent=s;$('msg').hidden=false;timer=setTimeout(()=>$('msg').hidden=true,3400)}
function changed(on=true){dirty=on;$('dirty').textContent=dirty?'未保存':'已就绪';parent.postMessage({kind:'mulight-project-state',dirty},'*')}
function wait(title,detail='',p=0){busy=true;$('task').textContent=title;$('detail').textContent=detail;$('progress').value=p;if(!$('wait').open)$('wait').showModal()}
function done(){busy=false;$('wait').close();$('abort').hidden=true}
$('wait').oncancel=e=>e.preventDefault();
function saveHistory(snapshot=doc){past.push(structuredClone(snapshot));if(past.length>80)past.shift();future=[];changed()}
function historyStep(from,to){if(!from.length||busy)return;const next=from.at(-1);for(let i=0;i<4;i++)if(doc.tracks[i].lock&&JSON.stringify(doc.clips.filter(c=>c.l===i))!==JSON.stringify(next.clips.filter(c=>c.l===i)))return tell('请先解锁 '+ids[i]);stop();to.push(doc);doc=from.pop();selection='';changed();render()}
function startAudio(){if(!ctx){ctx=new AudioContext({sampleRate:48000});bus=ctx.createGain();bus.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}
async function mounted(video,evt,timeout=12000){return new Promise((ok,fail)=>{let t=setTimeout(bad,timeout);function clean(){clearTimeout(t);video.removeEventListener(evt,ready);video.removeEventListener('error',bad)}function ready(){clean();ok()}function bad(){clean();fail(Error('无法读取此媒体，请使用浏览器支持的格式'))}video.addEventListener(evt,ready);video.addEventListener('error',bad)})}
function release(a){if(a.v){a.v.pause();a.v.removeAttribute('src');a.v.load()}URL.revokeObjectURL(a.url)}
function waveOf(b){const N=Math.min(20000,Math.max(1200,Math.ceil(b.duration*100))),arr=new Float32Array(N),s=b.getChannelData(0),hop=Math.max(1,Math.floor(s.length/N/110));for(let i=0;i<s.length;i+=hop){const j=Math.floor(i*N/s.length);arr[j]=Math.max(arr[j],Math.abs(s[i]))}return arr}
async function readAsset(f,id=uid()){
 const isVideo=f.type.startsWith('video/')||/\.(mov|mp4|mkv|webm|m4v)$/i.test(f.name);
 const a={id,file:f,url:URL.createObjectURL(f),video:isVideo,name:f.name};
 try{
 if(isVideo){
  const v=a.v=document.createElement('video');v.playsInline=true;v.muted=true;v.preload='auto';const ready=mounted(v,'loadeddata');v.src=a.url;await ready;
  a.w=v.videoWidth;a.h=v.videoHeight;a.d=v.duration;if(!a.w||!a.h)throw Error('没有可读取的视频画面');
  let c=document.createElement('canvas');c.width=144;c.height=Math.round(144*a.h/a.w);c.getContext('2d').drawImage(v,0,0,c.width,c.height);a.thumb=c.toDataURL('image/jpeg',.8)
 }
 if(f.size<300*1024*1024&&(!isVideo||a.d<1200)){
  try{a.audio=await startAudio().decodeAudioData(await f.arrayBuffer());a.wave=waveOf(a.audio)}catch{if(!isVideo)throw Error('无法解码音频，请转为 WAV 或 MP3')}
 }else if(isVideo&&a.d<1200&&/\.(mp4|m4v|mov)$/i.test(f.name)){
  try{a.audio=await movieAudio(f);if(a.audio)a.wave=waveOf(a.audio)}
  catch{a.audio={stream:true,duration:a.d}}
 }else{
  const probe=new Audio();probe.preload='metadata';
  const pending=mounted(probe,'loadedmetadata');probe.src=a.url;await pending;
  a.audio={stream:true,duration:probe.duration};probe.removeAttribute('src');probe.load()
 }
 if(!isVideo)a.d=a.audio.duration;
 if(!(Number.isFinite(a.d)&&a.d>=1/fps&&a.d<=43200))throw Error('素材时长不受支持');
 return a
 }catch(e){release(a);throw e}
}
const limit=3600*24;
function validMediaTrack(a,i){return i===0?a.video:!!a.audio}
function placement(a,i,at){
 if(!validMediaTrack(a,i))throw Error(i===0?'画面轨只能放视频':'该文件没有可解码的音频');
 const linked=i===0&&!!a.audio;if(doc.tracks[i].lock||(linked&&doc.tracks[1].lock))throw Error('请先解锁目标轨道');
 const same=doc.clips.filter(c=>c.l===i);
 const d=Math.floor(fps*(i===0?a.d:a.audio.duration)+.00001)/fps;
 if(at==null)at=end(same);
 at=Math.max(0,round(at));
 if(!i)for(const c of same.sort((a,b)=>a.at-b.at))if(at<c.at+c.d-.001&&at+d>c.at+.001)at=c.at+c.d;
 if(at+d>limit)throw Error('时间线超过 24 小时');
 const clip={id:uid(),file:a.id,l:i,at,d,off:0,db:0,fi:0,fo:0,link:linked?uid():''};
 doc.clips.push(clip);if(linked)doc.clips.push({...clip,id:uid(),l:1});selection=clip.id;return clip
}
function addOne(id,i,at){stop();const a=assets.get(id);if(!a)return;try{let copy=structuredClone(doc);const clip=placement(a,i??(a.video?0:2),at);saveHistory(copy);pos=clip.at;render();follow(true)}catch(e){tell(e.message)}}
let into=null;
function choose(i=null){into=i;$('files').value='';$('files').click()}
$('files').onchange=()=>addFiles([...$('files').files],into);
$('import').onclick=$('startHint').onclick=()=>choose();
async function addFiles(files,i=null,at=null){
 if(!files.length||busy)return;
 if(files.length===1&&/\.mulight$/i.test(files[0].name))return openFile(files[0]);
 if(i!==null&&doc.tracks[i].lock)return tell('轨道已锁定');
 stop();startAudio();const before=structuredClone(doc);let errs=[],first,n=0;
 for(const f of files){
  wait('正在导入素材',f.name,++n/files.length);
  try{
   const a=await readAsset(f);assets.set(a.id,a);
   const dest=i??(a.video?0:/音效|sfx|whoosh|fx[-_]/i.test(f.name)?3:/原声|旁白|voice|vocal/i.test(f.name)?1:2);
   const c=placement(a,dest,at);if(!first)first=c;if(at!==null)at=c.at+c.d;
   if(a.video&&!a.audio&&a.v.webkitAudioDecodedByteCount>0)errs.push('该视频仅导入画面，原声请另行导入')
   if(a.audio?.stream)errs.push('此素材按需播放，导出前请另行导入可解码的音频')
  }catch(e){errs.push(f.name+' · '+e.message)}
 }
 if(first){saveHistory(before);selection=first.id;pos=first.at;zoom=1}else if(files.length)changed();
 done();render();follow(true);if(errs.length)tell(errs.slice(0,2).join('　'))
}
function saveAs(blob,name){let a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000)}
function title(){return (doc.title||'未命名工程').replace(/[\\/:*?"<>|\x00-\x1F]/g,'-').slice(0,80)}
function save(){
 stop();const files=[...assets.values()],rows=files.map(a=>({id:a.id,name:a.name,type:a.file.type,size:a.file.size}));
 const raw=new TextEncoder().encode(JSON.stringify({format:'MULIGHT-TIMELINE-1',doc,rows,pos,zoom,binding:deltaReceipt(syncState)}));if(raw.length>16777216){tell('工程记录过大，无法保存');return false}
 const size=new DataView(new ArrayBuffer(4));size.setUint32(0,raw.length,true);
 saveAs(new Blob(['MLTRACK1',size.buffer,raw,...files.map(a=>a.file)],{type:'application/octet-stream'}),title()+'.mulight');
 changed(false);$('dirty').textContent='已导出工程';tell('已发起下载，工程文件包含原始素材');return true
}
function confirmLoss(next){
 if(busy)return;stop();if(!dirty)return next();
 const d=$('confirm');d.showModal();$('cancel').onclick=()=>d.close();$('discard').onclick=()=>{d.close();next()};$('keep').onclick=()=>{if(save()){d.close();next()}}
}
function replaceAll(next,map,t=0,z=1){
 $('muLayers').querySelector('iframe').removeAttribute('srcdoc');lastVideo='';activeVideo=null;
 stop();for(const a of assets.values())release(a);doc=next;assets=map;syncState=null;past=[];future=[];selection='';pos=t;zoom=z;changed(false);render();follow(true)
}
function verify(o,map){
 const check=x=>{if(!x)throw Error('工程数据损坏或版本不支持')},num=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h,id=x=>typeof x==='string'&&/^[0-9a-f]{20}$/.test(x);
 validateExtras(o);check(o&&typeof o.title==='string'&&o.title.length<=80&&['auto','16:9','9:16','1:1','4:5'].includes(o.ratio)&&Array.isArray(o.tracks)&&o.tracks.length===4);
 check(o.tracks.every(t=>['lock','mute','solo'].every(k=>typeof t[k]==='boolean')));
 check(Array.isArray(o.clips)&&o.clips.length<=50000);
 const seen=new Set();let last=-1;
 for(const c of [...o.clips].sort((x,y)=>x.at-y.at)){
  check(id(c.id)&&!seen.has(c.id)&&id(c.file)&&map.has(c.file)&&Number.isInteger(c.l)&&num(c.l,0,3)&&validMediaTrack(map.get(c.file),c.l));seen.add(c.id);
  check(num(c.at,0,limit)&&num(c.d,.001,limit-c.at+.0001)&&num(c.off,0,limit)&&num(c.db,-60,12)&&num(c.fi,0,c.d)&&num(c.fo,0,c.d)&&(!c.link||id(c.link)));
  check((c.rate===undefined||num(c.rate,.25,4))&&srcAt(c,c.d)<=map.get(c.file).d+(rateOf(c)===1?.15:.0001));
  if(c.l>1)check(rateOf(c)===1);
  if(!c.l){check(last<=c.at+.0001);last=c.at+c.d}
 }
}
async function restore(f){
 stop();startAudio();let map=new Map();wait('正在读取工程',f.name);
 try{
 const prefix=new DataView(await f.slice(0,12).arrayBuffer());
 if(await f.slice(0,8).text()!=='MLTRACK1')throw Error('请选择由新建多轨工程保存的 .mulight 文件');
 const length=prefix.getUint32(8,true);if(length>16777216)throw Error('工程头部过大');
 const {rows,doc:next,pos:t,zoom:z,format,binding}=JSON.parse(await f.slice(12,12+length).text());
 if(format!=='MULIGHT-TIMELINE-1'||!Array.isArray(rows)||rows.length>4000)throw Error('无法读取此工程');
 let cursor=12+length;
 for(const r of rows){
  if(!/^[0-9a-f]{20}$/.test(r.id)||map.has(r.id)||!Number.isSafeInteger(r.size)||r.size<=0||cursor+r.size>f.size||typeof r.name!=='string'||typeof r.type!=='string')throw Error('素材记录不完整');
  wait('正在恢复工程',r.name,cursor/f.size);
  const file=new File([f.slice(cursor,cursor+r.size)],r.name,{type:r.type});cursor+=r.size;
  map.set(r.id,await readAsset(file,r.id))
 }
 if(cursor!==f.size)throw Error('工程长度不匹配');
 if(next&&!('pid' in next))next.pid=(await sha(new Uint8Array(await f.slice(12,12+length).arrayBuffer()))).slice(0,20);verify(next,map);replaceAll(next,map,Number.isFinite(t)?cap(t,0,end(next.clips)):0,Number.isFinite(z)?cap(z,.2,6):1);map=null;syncState=deltaReceipt(binding)||null;refreshTools();tell('已恢复 '+doc.clips.length+' 个片段')
 }catch(e){if(map)for(const a of map.values())release(a);tell('打开失败 · '+e.message)}
 finally{done()}
}
function openFile(file){if(file)confirmLoss(()=>restore(file))}
$('save').onclick=save;$('new').onclick=()=>confirmLoss(()=>replaceAll(blank(),new Map()));
$('open').onclick=()=>{$('project').value='';$('project').click()};$('project').onchange=()=>openFile($('project').files[0]);
$('back').onclick=()=>confirmLoss(()=>{changed(false);parent.postMessage({kind:'close-mulight-editor'},'*')});
$('name').onchange=()=>{saveHistory();doc.title=$('name').value.trim()||'未命名工程';render()};
$('format').onchange=()=>{stop();saveHistory();doc.ratio=$('format').value;render()};
for(const e of all('[data-open]'))e.onclick=()=>$(e.dataset.open).classList.add('drawer');
for(const e of all('[data-close]'))e.onclick=()=>$(e.dataset.close).classList.remove('drawer');

