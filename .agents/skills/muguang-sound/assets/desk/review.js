// Only saved revisions are compared. This panel never applies imported instructions.
;(()=>{
const open=document.createElement('button'),dlg=document.createElement('dialog');
open.id='mlReview';open.textContent='返修对照';open.title='查看甲方意见、两版差异和验收结果';
$('save').before(open);document.body.append(dlg);dlg.id='ml5';dlg.onkeydown=e=>e.stopPropagation();
const style=document.createElement('style');
style.textContent=[
'#mlReview{color:#f3d2b9;border-color:#82523b}#ml5{width:min(1160px,96vw);max-height:94dvh;background:#15181d;padding:0;color:#f2f5f8;font-size:14px;line-height:1.55}',
'#ml5 .bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}#ml5 .space{flex:1}#ml5 .top{padding:16px 22px;border-bottom:1px solid #353940}#ml5 strong{font-size:18px}#ml5 .num{color:#ffac84;font:600 13px monospace}',
'#ml5 .body5{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);gap:22px;padding:20px 22px}#ml5 .body5>*{min-width:0}#ml5 .mut{color:#abb5c3;font-size:12px;overflow-wrap:anywhere}#ml5 .pending{color:#ffc07b}#ml5 .pass{color:#9de3ce}',
'#ml5 .tabs{margin:0 0 12px}#ml5 button{border-radius:7px;font-size:13px;height:auto;min-height:33px}#ml5 button[aria-pressed=true]{border-color:#97bf6d;color:#c7fa88;background:#293524}',
'#ml5 .stack{display:grid;gap:8px;overflow:auto;max-height:52vh;padding-right:5px;scrollbar-width:thin}#ml5 .ticket{display:block;white-space:normal;text-align:left;padding:12px 14px;line-height:1.5;overflow-wrap:anywhere;width:100%;background:#20242b}#ml5 .ticket[aria-pressed=true]{background:#232c25}#ml5 .ticket b{font-weight:500;font-size:14px;color:white;display:block;margin:5px 0}#ml5 .ticket .mut{display:block;white-space:pre-line}',
'#ml5 video{display:block;position:static;background:#090b0f;width:100%;aspect-ratio:16/9;height:auto;max-height:36vh;border-radius:9px;object-fit:contain;margin:10px 0}#ml5 .info{padding:11px 0;white-space:pre-line;overflow-wrap:anywhere}#ml5 .bottom{padding:13px 22px;border-top:1px solid #30353d}#ml5 .warn{color:#ffbf79;margin-top:10px;font-size:13px;max-height:80px;overflow:auto}#ml5 input{display:none}#ml5::backdrop{background:#050709bf}',
'@media(max-width:780px){#ml5 .body5{grid-template-columns:1fr;padding:12px;gap:15px}#ml5 .stack{max-height:31vh}#ml5 .top,#ml5 .bottom{padding:12px}#ml5 video{max-height:28vh}#ml5 .bar{gap:6px}}'
].join('');document.head.append(style);
dlg.innerHTML=[
'<div class="bar top"><span class="num">MU / 6.0</span><strong>返修对照</strong><span id="mlVer" class="mut"></span><div class="space"></div><button id="mlDown">导出验收单</button><button id="mlX" aria-label="关闭返修对照">✕</button></div>',
'<div class="body5"><div><div class="bar"><button id="mlA">A　修改前</button><button id="mlB">B　修改后</button><button id="mlAB">连播 A → B</button><div class="space"></div><span id="mlAt" class="num"></span></div>',
'<video id="mlPlayer" controls playsinline preload="metadata"></video><div class="bar"><button id="mlGo">定位时间线</button><span id="mlAnchor" class="mut"></span></div><div class="info mut" id="mlProof"></div><div id="mlState"></div><div class="warn" id="mlWarnings"></div></div>',
'<div><div class="bar tabs"><button id="mlTickets">甲方意见</button><button id="mlChanges">版本差异</button><button id="mlHold">待确认</button><div class="space"></div><span id="mlCount" class="mut"></span></div><div class="stack" id="mlList"></div></div></div>',
'<div class="bar bottom"><div style="flex:1;min-width:180px" class="mut" id="mlTip">将修改截图发给 Codex，保存后在这里逐条复核。仅对比已保存版本。</div><button id="mlImport">导入两版 JSON</button><input type="file" multiple accept=".json" id="mlFiles"><button id="mlBack">当前工程</button></div>'
].join('');
const player=$('mlPlayer'),live={...seed,id:seed.project},receipt=seed.report.review||seed.audit;
let A,B,job,changes,mode,rows,index,side,external=false,auto=false,cut=0,serial=0,point=0;
const nextPoint=document.createElement('button');nextPoint.textContent='下一处';$('mlAnchor').after(nextPoint);
nextPoint.onclick=()=>{point=(point+1)%rows[index].times.length;play(1)};
const fmt5=t=>Number(t).toFixed(3)+'s',describe=c=>c?'#'+c.id+' '+c.lab+'  '+fmt5(c.s/hz)+' – '+fmt5(c.e/hz)+'  '+c.db+' dB'+(c.mute?' 静音':''):'无';
const text=(id,t)=>$(id).textContent=t,press=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
const clipMap=x=>new Map(x.data.clips.map(c=>[c.id,c]));
function compare(a,b){
 if(!a)return [];
 const left=clipMap(a),right=clipMap(b),out=[];
 const sig=(c,x)=>JSON.stringify([c.s,c.e,c.of,c.mark,c.fi,c.fo,c.db,c.mute,c.tr,c.name,c.lab,x.sources?.[c.buf]??c.buf]);
 for(const id of new Set([...left.keys(),...right.keys()])){
  const u=left.get(id),v=right.get(id);
  if(u&&v&&sig(u,a)===sig(v,b))continue;
  const details=[];
  if(u&&v){
   if(u.s!==v.s)details.push('移动 '+((v.s-u.s)/hz).toFixed(3)+'s');
   if(u.db!==v.db)details.push('增益 '+Number((v.db-u.db).toFixed(3))+' dB');
   if(u.fi!==v.fi||u.fo!==v.fo)details.push('淡入/淡出 '+fmt5(v.fi/hz)+' / '+fmt5(v.fo/hz));
   if(u.of!==v.of)details.push('入点 '+fmt5(v.of/hz));
   if((a.sources?.[u.buf]??u.buf)!==(b.sources?.[v.buf]??v.buf))details.push('已换音源');
  }
  out.push({id:'#'+id,status:!u?'新增':!v?'移除':'调整',text:(v||u).name,proof:[describe(u)+' → '+describe(v),details.join(' · ')],times:[[(u||v).s/hz,(v||u).s/hz]]});
 }
 b.data.tracks.forEach((t,i)=>{const old=a.data.tracks[i];if(!old)return;
  const delta=['mute','solo','db'].filter(k=>t[k]!==old[k]).map(k=>k+' '+old[k]+' → '+t[k]);
  if(delta.length)out.push({id:'A'+(i+1),status:'整轨',text:['人声','配乐','音效'][i],proof:delta,times:[[0,0]]});
 });
 if(a.video.picture!==b.video.picture)out.unshift({id:'V1',status:'画面',text:'主画面已替换',proof:['详见当批换镜记录'],times:job?.items.find(x=>x.proof.some(p=>p.startsWith('V1 ')))?.times||[[0,0]]});
 return out;
}
function warnings(){
 if(job)return job.warnings;
 let seen=new Map(),w=[];
 for(const c of B.data.clips.slice().sort((a,b)=>a.s-b.s)){
  if(c.tr!==2||c.mute||!/^SFX /.test(c.lab))continue;
  const t=(c.s+c.mark)/hz;
  if(t-seen.get(c.lab)<3)w.push(fmt5(t)+' · '+c.lab+' 三秒内重复');
  seen.set(c.lab,t);
 }
 return w;
}
function stop(){serial++;auto=false;player.pause();player.onloadedmetadata=null;player.onseeked=null}
function play(which,go=false,chain=false){
 stop();side=which;auto=chain;
 const target=which?B:A,t=rows[index]?.times?.[point]?.[which]??0,token=serial;
 press('mlA',!side);press('mlB',!!side);
 const count=rows[index]?.times?.length||0;
 nextPoint.style.display=count>1&&!external?'inline-flex':'none';
 text('mlAt',fmt5(t));text('mlAnchor',external?'仅查看参数':count?'位置 '+(point+1)+' / '+count:'完整预览');
 if(external||!target)return;
 const src='revisions/v'+String(target.rev).padStart(3,'0')+'/预览.mp4';
 const start=()=>{
  if(token!==serial)return;
  cut=Math.min(player.duration,t+1.65);
  player.currentTime=Math.max(0,t-(go ? 0.9 : 0));
  if(go)player.play().catch(()=>{if(serial===token)text('mlAnchor','请点播放器播放')});
 };
 if(player.getAttribute('src')===src&&player.readyState)start();
 else{player.onloadedmetadata=start;player.src=src;player.load()}
}
function advance(){if(!auto)return;if(!side)play(1,true,true);else stop()}
player.ontimeupdate=()=>{if(auto&&player.currentTime>=cut)advance()};player.onended=advance;
player.onerror=()=>{if(!external)text('mlAnchor','未找到预览。请保持 revisions 文件夹与剪辑台相邻。')};
function choose(i){
 index=i;point=0;
 Array.from($('mlList').querySelectorAll('button')).forEach((n,j)=>n.setAttribute('aria-pressed',String(i===j)));
 const timed=!!rows[i]?.times?.length;
 $('mlGo').disabled=!timed||external;$('mlAB').disabled=!A||external||!timed;
 play(1);
}
function tab(key){
 mode=key;const all=job?.items||[];
 rows=key==='mlChanges'?changes:key==='mlHold'?all.filter(t=>['待确认','待复看'].includes(t.status)):all;
 for(const k of ['mlTickets','mlChanges','mlHold'])press(k,k===key);
 const list=$('mlList');list.replaceChildren();list.scrollTop=0;
 text('mlCount',rows.length+' 项');
 if(!rows.length)list.textContent=key==='mlHold'?'没有待确认项':key==='mlTickets'?'还没有截图返修记录。将甲方意见发给 Codex，即可在此复核。':A?'没有可识别的参数差异':'当前只保存了一版，下一版会自动显示差异。';
 rows.forEach((row,i)=>{
  const btn=document.createElement('button');btn.className='ticket';btn.onclick=()=>choose(i);
  const tag=document.createElement('span'),title=document.createElement('b'),proof=document.createElement('span');
  tag.className=['待确认','待复看'].includes(row.status)?'pending':'pass';
  tag.textContent=row.id+'   '+row.status+'   '+(row.times?.length?fmt5(row.times[0][1]):'');
  title.textContent=row.text;proof.textContent=row.proof.filter(Boolean).join('\n');proof.className='mut';
  btn.append(tag,title,proof);list.append(btn);
 });choose(0);
}
function state(s){
 text('mlState',external?'外部参数对比 · 只读':s?.message||(!seed.linked?'本地工程 · 未绑定剪映':'剪映状态待核对'));
 $('mlState').className=!external&&s?.code==='ok'?'pass':'pending';
}
function load(a,b,isExternal=false){
 stop();A=a;B=b;external=isExternal;job=external?null:receipt;changes=compare(a,b);
 player.hidden=external;player.style.display=external?'none':'block';if(external){player.removeAttribute('src');player.load()}
 $('mlA').disabled=!A||external;$('mlB').disabled=external;
 text('mlVer',(A?'R'+A.rev+' → ':'')+'R'+B.rev+' · '+(external?'导入参数':seed.title));
 text('mlProof',job?[job.items.filter(t=>t.status==='技术通过').length+' / '+job.items.length+' 项技术通过',job.picture,job.audio,job.extra].join('\n'):external?'导入文件仅对比参数，未读取外部视频。':'已保存版本 · '+seed.report.clips+' 段音频 · 峰值 '+seed.report.peakDB+' dBFS');
 if(job?.inspection)text('mlProof','仅核对当前版本 · '+job.items.length+' 条意见\n来源命中表示母版区间有画面被采用，完整度和剪辑效果需复看。未执行修改。');
 if(job?.inspection&&!A)text('mlB','当前版本');
 else text('mlB','B　修改后');
 text('mlWarnings',warnings().join('　'));state(seed.sync);
 text('mlTip',external?'外部文件只用于对比，不会写入工程。':'将修改截图发给 Codex，保存后在这里复核。对照不含未保存的调整。');
 if(!external&&/^https?:$/.test(location.protocol))fetch('state',{cache:'no-store'}).then(r=>r.json()).then(s=>{if(!external)state(s)}).catch(()=>{});
 tab(job?'mlTickets':'mlChanges');
}
open.onclick=()=>{pause();dlg.showModal();load(seed.previous,live)};
if(location.hash==='#review')window.addEventListener('load',()=>open.click(),{once:true});
const homeBtn=document.createElement('button');homeBtn.textContent='返回审片';homeBtn.title='返回成片与批注';
homeBtn.onclick=()=>{if(history.length>1&&['#review','#desk'].includes(location.hash))history.back();else location.href='审片台.html'};
const panelHome=document.querySelector('.mlPanelHome');
if(panelHome){
 homeBtn.textContent='审片';
 homeBtn.onclick=()=>location.assign('审片台.html');
 panelHome.after(homeBtn)
}else document.querySelector('.identity').prepend(homeBtn);
$('mlX').onclick=()=>dlg.close();dlg.onclose=()=>{stop();player.removeAttribute('src');player.load()};
for(const id of ['mlTickets','mlHold','mlChanges'])$(id).onclick=()=>tab(id);
$('mlA').onclick=()=>play(0,true);$('mlB').onclick=()=>play(1,true);$('mlAB').onclick=()=>play(0,true,true);
$('mlGo').onclick=()=>{const t=rows[index].times[point][1];dlg.close();jump(t*hz)};
$('mlBack').onclick=()=>load(seed.previous,live);
$('mlImport').onclick=()=>$('mlFiles').click();
$('mlFiles').onchange=async e=>{
 try{
  const files=[...e.target.files];
  if(files.length!==2||files.some(f=>f.size>12e6))throw Error();
  const pair=await Promise.all(files.map(async f=>JSON.parse((await f.text()).replace(/^\uFEFF/,''))));
  for(const s of pair){
   s.id=s.id??s.project;
   if(!s.id||typeof s.id!=='string'||!Number.isSafeInteger(s.rev)||!Array.isArray(s.data?.tracks)||!Array.isArray(s.data.clips)||s.data.clips.some(c=>!Number.isInteger(c.id)||![c.s,c.e,c.mark,c.db].every(Number.isFinite)))throw Error();
   s.video=s.video||{};
  }
  if(pair[0].id!==pair[1].id||pair[0].rev===pair[1].rev)throw Error();
  pair.sort((a,b)=>a.rev-b.rev);load(pair[0],pair[1],true);
 }catch{text('mlTip','请选择同一工程的两个不同版本的工程.json。')}
 finally{e.target.value=''}
};
$('mlDown').onclick=()=>{
 const lines=[$('mlVer').textContent,$('mlState').textContent,$('mlProof').textContent];
 for(const r of [...(job?.items||[]),...changes])lines.push('',r.id+' '+r.status+' '+r.text,...r.proof);
 lines.push('',...warnings(),'本单为技术复核记录，审美及事实另核。');
 const u=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='沐光-返修验收-R'+B.rev+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);
};
})();
