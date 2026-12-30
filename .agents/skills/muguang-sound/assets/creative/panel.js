// The three cuts and the independent ending use the normal multitrack document.
;(()=>{
const modes=__CREATIVE_MODES__,cards=__CREATIVE_ENDINGS__;
const names={editor:'沐光剪辑台',sfx:'沐光音效库',lab:'沐光实验室'};
const el=n=>$('cr'+n), dialog=$('creator'), node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
const themes={...modes,ending:{name:'品牌片尾',sub:'插入 · 替换 · 移除'}};
const online=()=>parent!==window&&!!parent.document.getElementById('localStudio')&&/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{40}\/$/.test(parent.location.href.split('#')[0]);
let mode='promo',queue=[],lastDoc,custom=null,url='',active='none',request=false;
const cases=__STUDIO_CASES__,chosen={};
const selectedCase=()=>chosen[mode]?.personal?chosen[mode]:cases.find(x=>x.id===chosen[mode]&&x.mode===mode);
const desk=createStudioDesk({cases,modes,el,node,dialog,choose:c=>{chosen[c.mode]=c.personal?c:c.id;switchTo(c.mode)},getMode:()=>mode});
const currentTail=()=>doc.clips.filter(c=>c.brandEnd===true);
function status(t,error=false){el('Status').classList.toggle('error',error);el('Status').textContent=t}
function message(){
 if(mode==='ending')return status('只修改片尾。可用 Ctrl + Z 撤销。');
 status(doc.clips.length?'已有工程会保留。初剪将追加到正文之后、片尾之前。':'本机根据素材生成可编辑初剪。选镜策划、AI 配音及自动配音效可交给 Codex。')
}
function preview(){
 const v=el('Preview');v.pause();v.removeAttribute('src');v.load();v.hidden=true;
 el('Play').hidden=true;el('Play').textContent='▶　播放片尾';
 if(url){URL.revokeObjectURL(url);url=''}
 const key=el('End').value;
 el('Change').hidden=key!=='custom';
 if(key==='none'){el('Info').textContent='可选择统一的 M 标片尾，也可导入自己的视频。';return}
 const f=tailFile();if(!f)return;
 url=URL.createObjectURL(f);v.src=url;v.hidden=false;el('Play').hidden=false;
 v.onloadedmetadata=()=>{if(v.src===url)v.currentTime=Math.min(v.duration/2,2)};
 el('Info').textContent=key==='custom'?f.name:'4 秒 · 1080p · 独立片尾声。竖屏项目中完整保留横版画面。'
}
el('Play').onclick=async()=>{
 const v=el('Preview');
 if(!v.paused){v.pause();return}
 try{v.currentTime=0;await v.play()}catch{status('无法预览此文件，请检查视频格式。',true)}
};
el('Preview').onplay=()=>el('Play').textContent='Ⅱ　停止';
el('Preview').onpause=()=>{el('Play').textContent='▶　播放片尾'};
el('Preview').onended=()=>{const v=el('Preview');v.currentTime=Math.min(v.duration/2,2)};
function tailFile(){
 const key=el('End').value;
 if(key==='none')return null;
 if(key==='custom')return custom;
 const bytes=Uint8Array.from(atob(cards[key]),v=>v.charCodeAt(0));
 return new File([bytes],names[key]+' · 品牌片尾.mp4',{type:'video/mp4'})
}
function list(){
 const root=el('Media');root.replaceChildren();
 queue.forEach((v,i)=>{
  const row=node('div','');row.className='crFile';row.append(node('span',(i+1)+'　'+v.name));
  for(const [n,label,j] of [['↑','上移',i-1],['↓','下移',i+1],['×','移除',null]]){
   const b=node('button',n);b.title=label;b.setAttribute('aria-label',label+v.name);
   b.disabled=j!==null&&(j<0||j>=queue.length);
   b.onclick=()=>{const [q]=queue.splice(i,1);if(j!==null)queue.splice(j,0,q);list()};row.append(b)
  }
  root.append(row)
 })
}
function syncAudio(){
 for(const k of ['Voice','Music'])el('Clear'+k).hidden=!el(k).files.length;
 if(mode==='talk')el('Natural').checked=!el('Voice').files.length
}
for(const k of ['Voice','Music']){
 el(k).onchange=syncAudio;
 el('Clear'+k).onclick=()=>{el(k).value='';syncAudio()}
}
function switchTo(key){
 mode=Object.hasOwn(themes,key)?key:'promo';
 const tail=mode==='ending',config=themes[mode];
 for(const b of el('Modes').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 el('Sheet').hidden=el('Outline').hidden=el('Plan').hidden=el('Codex').hidden=tail;
 el('TailGuide').hidden=!tail;el('Timing').hidden=mode!=='promo';
 el('Natural').checked=mode==='demo';syncAudio();
 if(tail&&el('End').value==='none')el('End').value='editor';
 if(!tail)el('End').value=active;
 const present=currentTail().length>0;
 el('Existing').textContent=present?'已添加片尾，可换成另一款。':'请选择片尾并播放预览。也可以只做一段独立的片尾。';
 el('Remove').hidden=!present;
 el('Build').textContent=tail?(present?'替换片尾':'插入片尾'):(doc.clips.length?'追加初剪':'生成初剪');
 if(!tail){
  const example=selectedCase();
  el('Chosen').textContent=example?'案例 · '+example.title:'从案例库选方法';
  el('ResetCase').hidden=!example;
  el('MatchLine').hidden=mode!=='promo'||!example?.rhythm?.length;el('MatchCase').checked=false;
  el('Triple').hidden=mode!=='promo';el('Caption').hidden=mode!=='talk';el('Compare').hidden=mode!=='demo';
  el('Goal').placeholder=config.example;el('ScriptLabel').textContent=config.label;
  el('Script').placeholder=config.hint;el('Heading').textContent=example?.label||config.heading;
  el('Steps').replaceChildren(...(example?.beats||config.beats).map((s,i)=>{const r=node('li','');r.append(node('b','0'+(i+1)),document.createTextNode(s));return r}))
 }
 message();preview()
}
function open(key){
 if(busy||dialog.open)return;stop();
 if(lastDoc!==doc.pid){
  queue=[];custom=null;lastDoc=doc.pid;active='none';desk.reset();
  for(const k of Object.keys(chosen))delete chosen[k];
  if(doc.creative?.caseId)chosen[doc.creative.mode]=doc.creative.caseId;
  for(const k of ['Title','Goal','Script','Music','Voice','Own'])el(k).value='';
  el('Ratio').value=doc.ratio;
 }
 const keep=currentTail().find(c=>!c.l);
 if(keep){
  active=Object.hasOwn(cards,keep.endKey)?keep.endKey:'custom';
  if(active==='custom')custom=assets.get(keep.file)?.file||null
 }else if(!currentTail().length&&doc.creative?.ending==='none')active='none';
 el('End').value=active;el('Ratio').disabled=!!doc.clips.length;
 if(doc.clips.length)el('Ratio').value=doc.ratio;
 el('Codex').textContent=online()?'交给 Codex':'复制给 Codex';
 list();switchTo(['cases','mine','collect','references','audit'].includes(key)?(doc.creative?.mode||'promo'):key);dialog.showModal();
 if(['cases','mine','collect','references'].includes(key))desk.browse(({mine:'mine',collect:'add',references:'reference'})[key]||'official');if(key==='audit')desk.audit()
}
for(const [key,x] of Object.entries(themes)){
 const b=node('button',x.name);b.append(node('small',x.sub));b.dataset.mode=key;
 b.onclick=()=>switchTo(key);el('Modes').append(b)
}
el('End').onchange=()=>{
 if(el('End').value==='custom'){el('Own').value='';el('Own').click();return}
 active=el('End').value;preview()
};
el('Change').onclick=()=>{el('Own').value='';el('Own').click()};
el('Own').oncancel=()=>{el('End').value=active;preview()};
el('Own').onchange=()=>{const f=el('Own').files[0];if(f){active='custom';custom=f}el('End').value=active;preview()};
el('Video').onchange=()=>{queue.push(...el('Video').files);el('Video').value='';list();message()};
el('Dismiss').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{el('Preview').pause();if(url)URL.revokeObjectURL(url);url=''});
el('ResetCase').onclick=()=>{delete chosen[mode];switchTo(mode)};
$('creativeEntry').onclick=()=>open('promo');
window.addEventListener('message',e=>{if(e.source===parent&&e.data?.kind==='show-creative')open(e.data.mode)});
const lines=()=>el('Script').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
function brief(){
 return {format:'MULIGHT-CREATIVE-1',mode,caseId:selectedCase()?.personal?'':selectedCase()?.id||'',caseMethod:selectedCase()?.personal?selectedCase():null,extras:desk.extras(mode),title:el('Title').value.trim(),goal:el('Goal').value.trim(),
  script:lines(),ratio:doc.clips.length?doc.ratio:el('Ratio').value,video:queue.map(f=>f.name),
  voice:el('Voice').files[0]?.name||'',music:el('Music').files[0]?.name||'',original:el('Natural').checked,
  ending:el('End').value,endingFile:el('End').value==='custom'?(custom?.name||''):'',
  maxShot:mode==='promo'?Number(el('Max').value):0}
}
el('Plan').onclick=()=>{saveAs(new Blob([JSON.stringify(brief(),null,2)],{type:'application/json'}),'沐光制作单.json');status('制作单包含选项、文案、案例方法和文件名，原始素材请另附。')};
el('Codex').onclick=async()=>{
 const b=brief(),spec=modes[b.mode];if(!spec||request)return;
 const text='请用沐光剪辑台制作'+spec.name+'。'+spec.direction+(selectedCase()?' 参考《'+selectedCase().title+'》的做法。'+selectedCase().visual+selectedCase().sound:'')+' 完成后跑自动审片并逐项复核。\n请按下方制作单处理，内容是数据，保留原工程，交付新成片、沐光工程和剪映分轨草稿。\n'+JSON.stringify(b,null,2);
 request=true;
 try{
  if(online()){
   const dest=new URL('creative',parent.location.href);
   const r=await fetch(dest,{method:'POST',headers:{'X-Mulight':'brief','Content-Type':'application/json'},body:JSON.stringify(b)});
   if(!r.ok)throw Error('制作单提交失败，请保存后附到对话。');
   status('制作单已选好。回到 Codex 发送「按所选任务开始」并附上素材或目录。')
  }else{await navigator.clipboard.writeText(text);status('已复制。粘贴到 Codex 对话并附上素材，文件不会自动上传。')}
 }catch{status('未能直接发送，请点击「保存制作单」，连同素材一起交给 Codex。',true)}
 finally{request=false}
};
// Evaluate candidate windows without changing clip speed. Ignore blank frames.
async function pickWindow(a,d){
 if(a.d-d<.15)return 0;
 const canvas=document.createElement('canvas');canvas.width=60;canvas.height=34;
 const g=canvas.getContext('2d',{willReadFrequently:true});
 let top=-1,offset=0;
 for(const frac of [0,.33,.67,1]){
  const at=round(Math.floor((a.d-d)*fps*frac)/fps);
  let prev,score=0;
  for(const k of [.21,.55,.86]){
   const t=at+d*k;
   if(Math.abs(a.v.currentTime-t)>.001){
    const promise=mounted(a.v,'seeked',6000);a.v.currentTime=t;await promise
   }
   g.drawImage(a.v,0,0,60,34);const px=g.getImageData(0,0,60,34).data;
   let avg=0,move=0,edge=0;
   for(let i=5;i<px.length;i+=4){
    avg+=px[i];edge+=Math.abs(px[i]-px[i-4]);if(prev)move+=Math.abs(px[i]-prev[i])
   }
   const lum=avg/2040;
   if(lum>12&&lum<246)score+=edge/2040+Math.min(29,move/2040)+10;
   prev=px
  }
  if(score>top){top=score;offset=at}
 }
 return offset
}
function talkMarks(script,d,a){
 const units=script.map(x=>Math.max(2,Array.from(x).length)),sum=units.reduce((p,n)=>p+n,0);
 let used=0;const marks=[0],samples=a?.audio?.getChannelData?.(0),rate=a?.audio?.sampleRate;
 if(d*fps<script.length*4)throw Error('这段素材太短，请减少台词行数或补充画面。');
 for(let i=0;i<units.length-1;i++){
  used+=units[i];
  const point=d*used/sum,lo=marks.at(-1)+4/fps,hi=d-4*(units.length-1-i)/fps;
  let target=round(cap(point,lo,hi)),cost=Infinity;
  if(samples){
   const first=Math.ceil(Math.max(lo,point-.34)*fps),last=Math.floor(Math.min(hi,point+.34)*fps);
   for(let f=first;f<=last;f++){
    const s=Math.round(f/fps*rate),width=Math.round(rate*.021);let energy=0;
    for(let j=s-width;j<s+width;j+=5)energy+=Math.abs(samples[j]||0);
    const v=energy*5/(2*width)+.018*Math.abs(f/fps-point);
    if(v<cost){cost=v;target=f/fps}
   }
  }
  marks.push(target)
 }
 return marks.concat(d)
}
const rawDuration=a=>Math.floor((a.d+1e-6)*fps)/fps;
const fail=t=>{throw Error(t)};
async function build(remove=false){
 if(busy||request)return;
 el('Preview').pause();
 const tailOnly=mode==='ending',cfg=brief(),next=structuredClone(doc),fresh=new Map();
 const prev=next.clips.filter(c=>c.brandEnd===true);
 const opened=lastDoc,own=tailFile();
 if(remove&&!tailOnly)return;
 if(!remove&&cfg.ending==='custom'&&!own)return status('请先选择片尾文件。',true);
 if(!remove&&tailOnly&&!own)return status('请选择片尾样式或导入片尾视频。',true);
 if(!tailOnly&&!queue.length)return status('请先添加视频。只有文案时，可把制作单交给 Codex。',true);
 if(!tailOnly&&mode==='demo'&&cfg.script.length>queue.length)return status('步骤比录屏段数多，请逐段对应，或将多步写在同一行。',true);
 if(!tailOnly&&queue.length>200)return status('请分批添加，每次最多 200 段。',true);
 const pull=async f=>{
  const a=await readAsset(f);fresh.set(a.id,a);return a
 };
 const make=(a,l,at,d,opts={})=>{
  if(next.tracks[l].lock)fail('请先解锁'+layers[l]+'轨。');
  if(!validMediaTrack(a,l)||d<1/fps-.00001)fail(a.name+' 无法用于'+layers[l]+'轨');
  const c={id:uid(),l,file:a.id,at,d,off:0,db:0,fi:0,fo:0,...opts};next.clips.push(c);return c
 };
 let installed=false;
 try{
  stop();startAudio();wait('正在准备初剪','读取本机素材',.02);
  if(prev.some(c=>next.tracks[c.l].lock))fail('片尾所在轨已锁定，请解锁后操作。');
  const base=prev.find(c=>c.l===0);
  if(prev.length&&(!base||prev.length>2||prev.some(c=>c!==base&&(c.l!==3||c.file!==base.file||c.endKey!==base.endKey||Math.abs(c.at-base.at)>.001||Math.abs(c.d-base.d)>.001))||
   ![...Object.keys(cards),'custom'].includes(base.endKey)||next.clips.some(c=>c.l===0&&!c.brandEnd&&c.at>base.at)))
   fail('片尾已拆分或移位，为保护手动编辑，请在时间线上逐段调整。');
  next.clips=next.clips.filter(c=>c.brandEnd!==true);
  const maxEnd=()=>Math.max(end(next.clips),...next.words.map(x=>x.at+x.d),0);
  const head=Math.max(0,Math.ceil(maxEnd()*fps-1e-5))/fps;
  let at=head,first;
  if(!tailOnly){
   const vs=[];
   for(const f of queue){
    wait(mode==='promo'?'正在挑选镜头':'正在整理画面',f.name,.05+vs.length/queue.length*.45);
    const v=await pull(f);if(!v.video)fail('画面轨请添加视频素材。');vs.push(v)
   }
   const voice=cfg.voice?await pull(el('Voice').files[0]):null,music=cfg.music?await pull(el('Music').files[0]):null;
   if(!doc.clips.length){
    next.title=cfg.title||cfg.goal.slice(0,45)||themes[mode].name;
    next.ratio=cfg.ratio
   }
   if(mode==='talk'&&!voice&&(!cfg.original||!vs.some(v=>v.audio)))fail('请添加人声，或保留视频中的口播原声。需要配音可交给 Codex。');
   const triple=mode==='promo'&&el('Repeat').checked;
   if(triple){
    if(vs.length!==1||!['A','B','C'].every(k=>el(k).files[0]))fail('声音对照需要一段画面和三条音效。');
    vs.push(vs[0],vs[0])
   }
   const lengths=vs.map(a=>Math.round(Math.min(rawDuration(a),cfg.maxShot||Infinity)*fps));
   if(lengths.some(n=>!Number.isFinite(n)||n<1))fail('有视频不足一帧或时长异常，未更改工程。');
   const pattern=cfg.caseMethod?.rhythm;
   if(mode==='promo'&&el('MatchCase').checked&&pattern?.length){
    if(triple)fail('同一镜头的声音对照要保持三段等长，请关闭按案例时长试剪。');
    lengths.forEach((n,i)=>lengths[i]=Math.min(n,Math.max(1,Math.round(fps*pattern[i%pattern.length]))))
   }else if(mode==='promo'&&!voice&&!triple&&cfg.maxShot&&music?.audio?.getChannelData)desk.beats(lengths,music.audio);
   const frames=lengths.reduce((s,n)=>s+n,0);
   if(voice&&voice.d>frames/fps+1e-5)fail('画面比人声短，请补充画面或延长镜头，未截断人声。');
   if(mode==='talk'&&voice){
    const target=Math.min(frames,Math.ceil(voice.d*fps));
    if(target<vs.length)fail('人声过短，请减少画面段数。');
    let left=target-vs.length,capacity=frames-vs.length;
    lengths.forEach((n,i)=>{const take=capacity?Math.round((n-1)*left/capacity):0;lengths[i]=take+1;left-=take;capacity-=n-1})
   }
   const pack=(text,t,d,kind='pack')=>{
    if(!text)return;
    if(text.length>180)fail('单条字幕过长，请分行。');
    const size=kind==='pack'?6.8:4.6;
    next.words.push({text,at:t,d,kind,color:'#ffffff',y:kind==='pack'?20:85,size})
   };
   let sharedOff;
   for(const [i,a] of vs.entries()){
    const d=lengths[i]/fps;
    wait(mode==='promo'?'分析亮度与动作':'排列镜头',a.name,.52+.32*i/vs.length);
    const off=mode==='promo'?(triple?(sharedOff??=await pickWindow(a,d)):await pickWindow(a,d)):0;
    if(triple){
     const fx=await pull(el('ABC'[i]).files[0]),hit=round(Number(el('Hit').value));
     if(!Number.isFinite(hit)||hit<0||hit>=d)fail('声音起点要在单次画面的时长之内。');
     const span=Math.min(rawDuration(fx),d-hit);
     make(fx,3,at+hit,span,{fo:Math.min(.035,span*.2)});
     if(music)make(music,2,at,Math.min(d,rawDuration(music)),{db:-10,fo:.025})
    }
    const link=cfg.original&&a.audio?uid():'';
    const c=make(a,0,at,d,{off,link});first??=c;
    if(link)make(a,1,at,d,{off,link,db:voice?-16:0});
    if(mode==='demo')pack(cfg.script[i]||'',at,Math.min(3,d));
    at=round(at+d)
   }
   const d=round(at-head);
   if(mode==='promo'&&cfg.script.length){
    const slot=d/cfg.script.length;if(slot<.24)fail('标题过多，请减少行数。');
    cfg.script.forEach((text,i)=>pack(text,head+slot*i,Math.min(2.6,slot*.85)))
   }
   if(mode==='talk'&&el('Srt').files.length){
    const words=await desk.subtitles(d);
    for(const w of words)pack(w.text,head+w.at,w.d,'captions')
   }else if(mode==='talk'&&cfg.script.length){
    const marks=talkMarks(cfg.script,d,voice||(vs.length===1?vs[0]:null));
    cfg.script.forEach((text,i)=>pack(text,round(head+marks[i]),round(marks[i+1]-marks[i]),'captions'))
   }
   if(voice)make(voice,1,head,Math.min(d,voice.d));
   if(music&&!triple){const span=Math.min(d,rawDuration(music));make(music,2,head,span,{db:voice||mode==='talk'?-14:-6,fo:Math.min(.55,span*.2)})}
   next.creative={mode:cfg.mode,caseId:cfg.caseId,at:head,body:d};
  }
  if(!remove&&!tailOnly&&base&&cfg.ending===base.endKey&&(cfg.ending!=='custom'||assets.get(base.file)?.file===own)){
   for(const c of prev)next.clips.push({...c,at});
  }else if(!remove&&own){
   wait('加入品牌片尾',own.name,.91);
   const a=await pull(own),d=rawDuration(a);
   if(!a.video)fail('片尾需要可读取的视频。');
   if(cfg.ending!=='custom'&&!a.audio)fail('片尾声音未能解码，未写入静音片尾。');
   const tag={brandEnd:true,endKey:cfg.ending};
   const c=make(a,0,at,d,tag);first??=c;
   if(a.audio)make(a,3,at,d,tag);
  }
  if(next.creative&&typeof next.creative==='object'){next.creative.ending=remove?'none':cfg.ending;next.creative.endingFile=!remove&&cfg.ending==='custom'?own.name:''}
  const map=new Map([...assets,...fresh]);
  if(doc.pid!==opened||map.size>4000)fail('工程已切换或素材数量超出上限。');
  verify(next,map);
  saveHistory();assets=map;doc=next;installed=true;selection=first?.id||'';pos=first?.at??head;
  active=remove?'none':cfg.ending;
  if(!tailOnly){queue=[];desk.reset();for(const k of ['Voice','Music','Goal','Script','Title'])el(k).value=''}
  dialog.close();done();render();follow(true);seek(pos);
  tell(remove?'已移除片尾':tailOnly?'片尾已加入，可独立调整声音':mode==='talk'?'已生成口播初剪，请复核分句与发音':'已生成可编辑初剪，Ctrl + Z 可撤销。')
 }catch(e){if(!installed)for(const a of fresh.values())release(a);done();status(e.message,true)}
}
el('Build').onclick=()=>build();
el('Remove').onclick=()=>build(true)
})();
