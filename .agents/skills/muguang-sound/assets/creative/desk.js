// All case methods live in the shared catalogue. No imported material is sent to a server.
function createStudioDesk({cases,modes,el,node,dialog,choose,getMode}){
 const modal=el('Desk'),fields=['A','B','C'],videos=['VBefore','VAfter','Viewer'];
 const draw=(where,...nodes)=>el(where).replaceChildren(...nodes);
 const button=(t,fn)=>{const b=node('button',t);b.type='button';b.onclick=fn;return b};
 const urls=new Map();
 const posters=__CASE_POSTERS__;
 let film;
 function stopFilm(){
  if(!film)return;
  film.onerror=film.ontimeupdate=null;film.pause();film.removeAttribute('src');film.load();film.remove();film=null
 }
 modal.addEventListener('close',stopFilm);
 const vault=createCaseVault({modal,el,modes,node,choose,stopFilm});
 let selected,serial=0,report,source='',pictures='',notes=[],fileName='';
 function show(id,title,note){
  el('Preview').pause();
  for(const s of ['Gallery','Screen','PairReview'])el(s).hidden=s!==id;
  el('DeskTitle').textContent=title;el('DeskNote').textContent=note;
  modal.showModal();modal.scrollTop=0
 }
 function clearVideo(n){
  const v=el(n);v.pause();v.removeAttribute('src');v.load();
  if(urls.has(n))URL.revokeObjectURL(urls.get(n));urls.delete(n)
 }
 function loadVideo(n,f){
  clearVideo(n);const u=URL.createObjectURL(f);urls.set(n,u);el(n).src=u
 }
 el('DeskClose').onclick=()=>modal.close();
 modal.addEventListener('close',()=>{
  serial++;for(const n of videos)clearVideo(n);
  for(const k of ['Before','After','Film','Report'])el(k).value='';
  report=null
 });
 function art(c){
  // Inline diagrams illustrate a technique, never imitate recorded product evidence.
  const paint=(d,extra='')=>'<path d="'+d+'" fill="none" stroke="'+c.tint+'" stroke-width="2" '+extra+'/>';
  const box=(x,y,w,h,opacity=.25)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+c.tint+'" opacity="'+opacity+'"/>';
  const text=(x,y,s)=>'<text x="'+x+'" y="'+y+'" fill="'+c.tint+'" font-size="10" font-family="Consolas,monospace">'+s+'</text>';
  let g='';
  if(c.mode==='demo'){
   const a=c.id==='repair'?150:205;
   for(const [i,k] of [a,a+35].entries()){
    const y=22+46*i;g+=text(18,y+12,i?'B':'A')+box(45,y,k,19,.64)+box(48+k,y,280-k,19)+box(331,y,157,19,.38);
    for(let j=0;j<68;j++)g+=box(46+j*6.5,y+22,3,3+Math.abs(Math.sin(j*.4))*6,.4)
   }
   g+=paint('M'+(a+60)+' 10v103 M329 10v103','stroke-dasharray="3 3"')+text(344,14,'SYNC')
  }else if(c.id==='rewind'){
   for(let i=0;i<2;i++){
    const x=24+i*244;g+=box(x,16,217,92,.08)+box(x+90,45,46,35,.8)+box(x+156,40,14,14,.92);
    g+=paint('M'+(x+29)+' '+(i?27:90)+' L'+(x+159)+' 47','stroke-dasharray="5 4"')
   }
  }else if(c.id==='detail'){
   for(let j=0;j<3;j++){
    const x=8+j*168;g+=box(x,12,160,98,.08);
    for(let k=0;k<j+1;k++)g+=paint('M'+(x+67-j*13+26*k)+' 92l21 -62','style="stroke-width:'+(28-5*j)+';opacity:'+(1-.25*k)+'"')
   }
  }else{
   for(let j=0;j<3;j++){
    const x=14+j*166;g+=box(x,14,151,95,.07)+text(x+9,30,'0'+(j+1));
    if(c.id==='guess')g+='<circle cx="'+(x+78)+'" cy="39" r="13" fill="'+c.tint+'"/>'+paint('M'+(x+44)+' 53h68');
    else g+=paint('M'+(x+24)+' 50l42 -17 35 12 23 -7');
    for(let i=0;i<42;i++){const h=2+Math.abs(Math.sin(i*.7+j)*16*Math.exp(-Math.abs(i-15)/(5+j*8)));g+=box(x+13+i*3,78-h,2,2*h,.9)}
   }
  }
  el('Art').innerHTML='<svg aria-hidden="true" viewBox="0 0 510 122" style="background:#101418">'+g+'</svg>'
 }
 function screening(c){
  const frame=node('div',''),chapters=node('div',''),note=node('small','');
  const source='https://heymulight.com/mulight-editor/showcase/'+c.id+'.mp4';
  const offline=parent.location.protocol==='file:'&&!!parent.chrome?.webview;
  if(offline){
   const picture=document.createElement('img');picture.src=posters[c.id];picture.alt=c.title;picture.style.cssText='width:100%;display:block;aspect-ratio:16/9;object-fit:cover';
   const copy=button('复制官网成片地址',async()=>{
    try{await navigator.clipboard.writeText(source);copy.textContent='地址已复制，在浏览器打开'}catch{note.textContent=source;note.style.overflowWrap='anywhere'}
   });
   note.textContent='桌面版离线运行。观看完整成片请把地址粘贴到浏览器。';
   for(const [t,name] of c.film.chapters)chapters.append(node('small','0:'+String(t).padStart(2,'0')+'　'+name));
   chapters.className='crChapters';frame.className='crWebHint';frame.append(copy,note);
   draw('Art',picture,frame,chapters);return
  }
  const v=document.createElement('video');film=v;
  frame.className='crFilm';chapters.className='crChapters';v.playsInline=true;v.preload='none';
  v.poster=posters[c.id];v.setAttribute('aria-label',c.title+' · 官方成片');
  const time=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const play=button('▶　播放成片　'+time(c.film.duration),()=>start(0));play.className='crWatch';
  function failure(){
   if(film!==v)return;
   note.textContent='暂时无法播放，请检查网络后重试。下方制作方法可离线使用。';note.hidden=false;
   play.textContent='重新加载成片';play.hidden=false;v.controls=false
  }
  async function start(t){
   if(film!==v)return;
   note.hidden=true;play.hidden=true;v.controls=true;
   try{
    if(!v.hasAttribute('src')||v.error){v.src=source;v.load()}
    v.currentTime=t;await v.play()
   }catch(e){if(e.name!=='AbortError')failure()}
  }
  note.hidden=true;v.onerror=failure;
  for(const [t,name] of c.film.chapters){
   const b=button('',()=>start(t));b.append(node('small',time(t)),document.createTextNode(name));chapters.append(b)
  }
  v.ontimeupdate=()=>{for(const [i,b] of Array.from(chapters.children).entries()){
   b.classList.toggle('selected',v.currentTime>=c.film.chapters[i][0]&&v.currentTime<(c.film.chapters[i+1]?.[0]??Infinity))
  }};
  frame.append(v,play);draw('Art',frame,chapters,note)
 }
 function detail(c){
  stopFilm();selected=c;if(c.film)screening(c);else art(c);
  for(const b of el('Library').children)b.classList.toggle('selected',b.dataset.key===c.id);
  el('Reading').scrollTop=0;
  draw('Study',node('strong',c.hook),node('p',c.story),node('b','画面与声音'),node('p',c.visual+' '+c.sound),node('b','复核重点'),node('p',c.check),node('small',c.avoid));
  el('Apply').textContent='采用方法　·　'+modes[c.mode].name
 }
 function filter(k){
  const list=cases.filter(c=>!k||k===c.mode);
  for(const b of el('Filters').children)b.classList.toggle('selected',b.dataset.key===k);
  draw('Library',...list.map(c=>{const b=button('',()=>detail(c));b.dataset.key=c.id;
   const desc=node('div','');desc.append(node('small',modes[c.mode].name+'　·　'+(c.film?c.film.duration+' 秒':'制作方法')),node('b',c.title),node('span',c.theme));
   if(c.film){
    const cover=document.createElement('img');cover.src=posters[c.id];cover.alt='';b.append(cover)
   }
   b.append(desc);return b}));
  detail(list[0])
 }
 draw('Filters',...['',...Object.keys(modes)].map(k=>{const b=button(k?modes[k].name:'全部  '+cases.length,()=>filter(k));b.dataset.key=k;return b}));
 function browse(area='official'){show('Gallery','案例库','借用拍法，保留自己的素材和文案');filter('');if(modes[getMode()])detail(cases.find(c=>c.mode===getMode()));const deep=cases.find(c=>parent.location.hash==='#cases/'+c.id);if(deep&&area==='official')detail(deep);vault.page(typeof area==='string'?area:'official')}
 el('Chosen').onclick=el('Browse').onclick=browse;
 el('Apply').onclick=()=>{modal.close();choose(selected);el('Status').textContent='已选《'+selected.title+'》。分镜和复核要求会随制作单交给 Codex。';el('Chosen').scrollIntoView({block:'nearest'})};
 el('Repeat').onchange=()=>el('TriFiles').hidden=!el('Repeat').checked;
 el('Srt').onchange=()=>{const f=el('Srt').files[0];el('SrtInfo').textContent=f?'按时间码排字幕，优先使用 '+f.name:'可选 SRT，保留原始时间码';el('DropSrt').hidden=!f};
 el('DropSrt').onclick=()=>{el('Srt').value='';el('Srt').onchange()};
 function reset(){for(const k of fields)el(k).value='';el('Hit').value='0';el('Repeat').checked=false;el('Repeat').onchange();el('DropSrt').click()}
 function extras(mode){
  return(mode==='promo'&&el('Repeat').checked?[...fields.map(k=>el(k).files[0]?.name),'每遍音效入点 '+el('Hit').value+' 秒']:mode==='talk'?[el('Srt').files[0]?.name]:[]).filter(Boolean)
 }
 async function subtitles(duration){
  const file=el('Srt').files[0];
  if(file.size>1500000)throw Error('SRT 文件太大。');
  const sec=s=>round(s.replace(',','.').split(':').reduce((a,b)=>a*60+Number(b),0));
  let prev=0;
  return (await file.text()).replace(/\r/g,'').trim().split(/\n[ \t]*\n+/).map(block=>{
   const m=block.match(/^(?:\d+\s+)?(\d+:[0-5]\d:[0-5]\d[.,]\d+)\s*-->\s*(\d+:[0-5]\d:[0-5]\d[.,]\d+)[^\n]*\n([\s\S]+)$/);
   if(!m)throw Error('请使用 UTF-8 编码的标准 SRT。');
   const at=sec(m[1]),end=sec(m[2]);
   if(at<prev||end<=at||end>duration+.0001)throw Error('字幕重叠、过短或越界，请核对 '+m[1]+'。');
   prev=end;return {at,d:round(end-at),text:m[3].trim().replace(/\n/g,' ')}
  })
 }
 function beats(lengths,audio){
  const wave=audio.getChannelData(0),stride=audio.sampleRate/fps;
  const strength=f=>{let value=0;for(let j=Math.floor(f*stride);j<(f+1)*stride;j+=8)value+=Math.abs(wave[j]||0);return value};
  let start=0;
  for(let i=0;i<lengths.length-1;i++){
   let best=0,score=0;
   for(let skip=0;skip<=Math.min(7,Math.floor(lengths[i]*.12));skip++){
    const frame=start+lengths[i]-skip,power=strength(frame),delta=power-strength(frame-1);
    if(power>1&&delta>power*.4&&delta>score){best=skip;score=delta}
   }
   lengths[i]-=best;start+=lengths[i]
  }
 }
 function sync(t){
  const bar=el('Scrub');bar.value=String(cap(t,0,Number(bar.max)));
  for(const k of ['VBefore','VAfter'])if(el(k).readyState)el(k).currentTime=Number(bar.value);
  el('PairTime').textContent=Number(bar.value).toFixed(3)+' 秒　/　共同区间 '+Number(bar.max).toFixed(2)+' 秒　·　30 帧时间线'
 }
 for(const side of ['Before','After']){
  el(side).onchange=()=>{const f=el(side).files[0];if(f)loadVideo('V'+side,f)};
  el('V'+side).onloadedmetadata=()=>{
   const duration=Math.min(el('VBefore').duration,el('VAfter').duration);
   if(Number.isFinite(duration)){el('Scrub').max=duration-.001;sync(0)}
  }
 }
 el('Scrub').oninput=()=>sync(+el('Scrub').value);
 el('Minus').onclick=()=>sync(+el('Scrub').value-1/fps);el('Plus').onclick=()=>sync(+el('Scrub').value+1/fps);
 el('Diff').onclick=()=>{el('Scrub').max=0;el('PairTime').textContent='载入两段视频，按 30 帧时间线对照。';show('PairReview','返修对照','同步拖动查看同一时刻，原文件保持不变')};
function showResults(list,info,manual,origin){
  source=origin;notes=list.slice(0,300);
  el('Facts').textContent=info;
  const check=cases.find(c=>c.id===doc.creative?.caseId)?.check;
  draw('Human',node('h3','人工复核'),...[...manual,...(origin==='doc'&&check?[check]:[])].map(s=>node('p',s)));
  el('Viewer').hidden=origin==='doc'||!urls.has('Viewer');
  el('ScreenMsg').textContent=notes.length?notes.length+' 个提示，点击时间定位。对照实验和刻意留白可按创意保留。':'本轮规则未发现异常。请继续检查下列项目。';
  if(!doc.clips.length&&origin==='doc')el('ScreenMsg').textContent='还没有时间线。可选本地成片，或在生成初剪后返回检查。';
  draw('Findings',...notes.map(item=>{
   const b=button('',()=>{
    if(origin==='doc'){modal.close();dialog.close();stop();seek(cap(item.at,0,len));follow(true);return}
    const v=el('Viewer');
    if(!urls.has('Viewer')){el('ScreenMsg').textContent='请选择与报告对应的成片，或打开报告目录中的审片.html。';return}
    v.pause();v.currentTime=Math.max(0,item.at+.003)
   });
   b.append(node('time',item.at.toFixed(2)+' s'),document.createTextNode(item.title),node('small','　'+item.note));return b
  }))
 }
 function checkDoc(){
  serial++;report=null;
  const items=[],flag=(at,title,note)=>items.push({at,title,note});
  let prev=0;fileName=doc.title;
  for(const c of doc.clips.filter(c=>!c.l).sort((a,b)=>a.at-b.at)){
   if(c.at>prev+.025)flag(prev,'画面留空',((c.at-prev).toFixed(2))+' 秒');
   if(c.at<prev-.01)flag(c.at,'画面重叠','核对叠化和重影。');
   if(c.d<.12)flag(c.at,'极短镜头','检查是否误切成闪帧。');
   prev=c.at+c.d
  }
  if(len>prev+.12)flag(prev,'尾部没有画面','检查后段声轨和留黑。');
  for(const c of doc.clips){
   if(doc.tracks[c.l].mute)flag(c.at,'轨道已静音',layers[c.l]);
   if(c.l>=2&&rateOf(c)!==1)flag(c.at,'声音速度改变','检查节奏。');
   if(c.l===2&&c.db<-22)flag(c.at,'配乐音量偏低',c.db+' dB，试听重拍。')
  }
  const tags=doc.clips.filter(c=>c.brandEnd&&!c.l);
  if(tags.length>1)flag(tags[1].at,'片尾被拆分或重复','确认结尾完整。');
  let wordEnd=0;
  for(const w of [...doc.words].sort((a,b)=>a.at-b.at)){
   if(w.at+w.d>len+.01)flag(w.at,'文字越界',w.text);
   if(w.kind!=='captions')continue;
   if(w.at<wordEnd-.01)flag(w.at,'字幕时间重叠',w.text);
   if(w.text.length>w.d*8||w.d<.5||w.text.length>24)flag(w.at,'复核阅读速度',w.text);
   wordEnd=w.at+w.d
  }
  showResults(items,'工程检查　/　'+doc.clips.length+' 个片段　·　'+doc.words.length+' 条文字　·　'+len.toFixed(2)+' 秒',['核对主体和字幕遮挡、配音语气及动作音。','成片快检按时间抽样。请让 Codex 对最终导出文件执行逐帧审片，再载入审片.json。'],'doc')
 }
 function showFull(){
  const s=report.stats;
  showResults(report.issues,'逐帧报告　/　'+report.film+'　·　'+s.frames+' 帧　·　'+s.fps+' fps',report.manual,'full');
  if(!urls.has('Viewer'))el('ScreenMsg').textContent+=' 选择同名成片可定位。'
 }
 el('Report').onchange=async()=>{
  const f=el('Report').files[0];el('Report').value='';if(!f)return;
  try{
   if(f.size>2500000)throw Error();
   const r=JSON.parse(await f.text());
   if(r.format!=='MULIGHT-REVIEW-1'||!r.stats||typeof r.film!=='string'||!Array.isArray(r.manual)||!Array.isArray(r.issues)||!r.issues.every(i=>Number.isFinite(i.at)))throw Error();
   serial++;if(fileName!==r.film||source==='doc')clearVideo('Viewer');
   fileName=r.film;report=r;showFull()
  }catch{el('ScreenMsg').textContent='请选择逐帧审片生成的审片.json。'}
 };
 el('Film').onchange=async()=>{
  const f=el('Film').files[0];el('Film').value='';if(!f)return;
  const tag=++serial;fileName=f.name;const v=el('Viewer');
  v.hidden=false;v.controls=false;draw('Findings');loadVideo('Viewer',f);
  el('ScreenMsg').textContent='正在读取本地视频…';
  try{
   if(v.readyState<2)await mounted(v,'loadeddata',16000);
   if(tag!==serial)return;
   const d=v.duration;
   if(!Number.isFinite(d)||d<.04)throw Error('视频时长无效');
   if(report?.film===f.name&&Math.abs(report.stats.duration-d)<.15){showFull();return}
   report=null;
   const cv=document.createElement('canvas');cv.width=56;cv.height=32;
   const g=cv.getContext('2d',{willReadFrequently:true});
   const list=[],flag=(at,title,note)=>list.push({at,title,note});
   const count=Math.min(720,Math.max(2,Math.ceil(d*4))),step=d/count;
   let last,hold=0,dark=0;
   for(let i=0;i<count;i++){
    if(tag!==serial)return;
    const t=(i+.25)*step;
    if(i%5===0)el('ScreenMsg').textContent='成片抽样　'+(i+1)+' / '+count+'　·　关闭窗口可停止';
    if(Math.abs(v.currentTime-t)>.001){const ready=mounted(v,'seeked',9000);v.currentTime=t;await ready}
    if(tag!==serial)return;
    g.drawImage(v,0,0,56,32);const px=g.getImageData(0,0,56,32).data;
    let diff=0,max=0;
    for(let j=1;j<px.length;j+=4){max=Math.max(max,px[j]);if(last)diff+=Math.abs(px[j]-last[j])}
    if(max<14&&!dark)flag(t,'疑似黑场','抽样点接近全黑。');
    dark=max<14;
    hold=last&&diff/1792<.35?hold+1:0;
    if(hold===Math.max(2,Math.ceil(1.5/step)))flag(Math.max(0,t-hold*step),'画面近乎静止','确认定格或静态界面。');
    last=px
   }
   v.currentTime=0;
   let audio='未扫描声轨';
   if(f.size<180*1024*1024&&d<=360){
    try{
     const b=await startAudio().decodeAudioData(await f.arrayBuffer());
     if(tag!==serial)return;
     const w=b.getChannelData(0),n=Math.floor(b.sampleRate/10);
     let quiet=0,peak=0,history=[];
     for(let i=0;i+n<=w.length;i+=n){
      let sum=0;
      for(let j=i;j<i+n;j++){peak=Math.max(peak,Math.abs(w[j]));sum+=w[j]*w[j]}
      const rms=Math.sqrt(sum/n);history.push(rms);
      quiet=rms<.0006?quiet+1:0;
      if(quiet===10)flag(Math.max(0,i/b.sampleRate-.9),'静音超过 1 秒','核对总混音。');
      if(history.length===24){
       if(Math.min(...history.slice(0,10))>Math.max(.005,Math.max(...history.slice(-10))*3.5)){
        flag(i/b.sampleRate-1.2,'混音持续变弱','需要结合配乐干轨判断。');history=[]
       }else history.shift()
      }
     }
     audio='首声道采样峰值 '+(20*Math.log10(Math.max(peak,.000001))).toFixed(1)+' dBFS';
     if(peak>=1)flag(0,'采样峰值过高','检查编码和限幅。')
    }catch{audio='无可解码音频';flag(0,'无法读取音轨','确认是否为无声底片。')}
   }
   if(tag===serial)showResults(list,'成片快检　/　'+count+' 个抽样点　·　'+audio,['抽样可能漏掉短暂闪烁和叠化，最终交付请对成片运行逐帧审片。','核对动作声、音乐、台词、画面遮挡和品牌落款。'],'film')
  }catch(e){if(tag===serial)el('ScreenMsg').textContent='快检未完成。'+e.message}
  finally{if(tag===serial)v.controls=true}
 };
 el('SaveNotes').onclick=()=>saveAs(new Blob([[fileName,el('Facts').textContent,...notes.map(i=>i.at.toFixed(3)+' s　'+i.title+'　'+i.note),el('Human').innerText].join('\n')],{type:'text/plain;charset=utf-8'}),'沐光复核清单.txt');
 function audit(){show('Screen','自动审片','时间线检查 · 成片快检 · 逐帧报告');checkDoc()}
 el('Audit').onclick=audit;el('CheckDoc').onclick=checkDoc;
 return {reset,browse,audit,extras,beats,subtitles}
}
