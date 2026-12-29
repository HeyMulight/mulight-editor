const screen6=$('screen'),message=(t,bad=false)=>{$('status').textContent=t;$('status').classList.toggle('bad',bad)};
const err=e=>message(e.message||String(e),true);
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
const node=(tag,cls='',str='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=str;return el};
const click=(id,fn)=>$(id).onclick=()=>Promise.resolve().then(fn).catch(err);
const field=(name,input,wide=false)=>{const l=node('label',wide?'wide':'',name);l.append(input);return l};
function input(value,kind,onchange,min,max,step=.1){
 let e=node(kind==='textarea'?'textarea':'input');
 if(typeof kind==='object'){e=node('select');for(const [k,v] of Object.entries(kind))e.add(new Option(v,k))}
 else if(kind!=='textarea'){e.type=kind;if(kind==='number')Object.assign(e,{min,max,step})}
 e.value=value;
 e.onchange=()=>{try{onchange(kind==='number'?e.valueAsNumber:e.value)}catch(ex){e.value=value;err(ex)}};return e;
}
let si=0,li=0,playing=false,seq=0,busy=false,cancelled=false,replace=false,frameReq=0,template=null,scan=null;
let undo=[],redo=[],drag=null,mediaN=0;
const shot=()=>doc.scenes[si],active=()=>shot().layers[li],offset=()=>starts()[si],rel=()=>round(clock-offset());
function stop(){playing=false;seq++;$('play').textContent='▶'}
function checkAssets(d){for(const id of used(d))check(assets.has(id),'缺少素材 '+id);return d}
function mark(){undo.push(JSON.stringify(doc));if(undo.length>70)undo.shift();redo=[]}
function edit(fn,why='已更新，可撤销'){
 stop();const old=copy(doc),i=si,j=li,t=clock;
 try{fn();checkAssets(validate(doc));undo.push(JSON.stringify(old));if(undo.length>70)undo.shift();redo=[];refresh();message(why)}
 catch(e){doc=old;si=i;li=j;clock=t;refresh();throw e}
}
function restore(from,to){
 if(!from.length)return;stop();to.push(JSON.stringify(doc));doc=JSON.parse(from.pop());si=clamp(si,0,doc.scenes.length-1);clock=offset()+Math.min(.55,shot().duration*.55);refresh();message('已切换编辑记录');
}
function setTime(t){
 clock=clamp(t,0,Math.max(0,duration()-1/doc.fps));
 const n=position(clock)[0];
 if(n!==si){si=n;li=focusIndex();sceneList();inspector();lane()}
 $('now').textContent=fmt(clock);$('seek').value=clock;
 $('needle').style.left=(100*clock/duration())+'%';
}
function focusIndex(){const a=shot().layers.findIndex(l=>l.type==='text');return a<0?Math.max(0,shot().layers.length-1):a}
async function paint(){
 const req=++frameReq,t=clock;
 try{await syncMedia(t);if(req===frameReq)draw(screen6,t)}
 catch(e){if(req===frameReq){stop();err(e)}}
}
function jump(t){stop();setTime(t);paint()}
function focus(i){
 stop();si=i;li=focusIndex();clock=offset()+Math.min(.7,shot().duration*.58);refresh();
}
function run(){
 if(playing){stop();return}
 if(clock>=duration()-1/doc.fps-.01)clock=0;
 const token=++seq,t0=performance.now()/1000-clock;playing=true;$('play').textContent='Ⅱ';
 const tick=async()=>{
  if(!playing||token!==seq)return;
  const t=performance.now()/1000-t0;setTime(t);await paint();
  if(token===seq){if(t>=duration()-1/doc.fps)stop();else requestAnimationFrame(tick)}
 };tick();
}
function formatCanvas(){
 const f=Math.min(1,1440/Math.max(doc.width,doc.height));
 screen6.width=Math.round(doc.width*f);screen6.height=Math.round(doc.height*f);
 $('meta').textContent=doc.width+' × '+doc.height+'　'+doc.fps+' fps';
 $('total').textContent=fmt(duration());$('seek').max=duration();
}
function sceneList(){
 const list=$('scenes'),top=list.scrollTop;list.replaceChildren();
 $('count').textContent=doc.scenes.length+' 镜';
 doc.scenes.forEach((s,i)=>{
  const b=node('button','scene'+(i===si?' sel':'')),c=node('canvas');
  c.width=160;c.height=Math.round(160*doc.height/doc.width);
  const div=node('div','fill');div.append(node('b','clip',String(i+1).padStart(2,'0')+' '+s.name),node('small','',s.duration.toFixed(2)+'s · '+transitions[s.transition]));
  b.append(c,div);list.append(b);b.onclick=()=>focus(i);
  draw(c,starts()[i]+s.duration*.67);
 });
 list.scrollTop=top;$('del').disabled=doc.scenes.length===1;
 $('up').disabled=si===0;$('down').disabled=si===doc.scenes.length-1;
}
function lane(){
 const el=$('lane');el.replaceChildren();
 doc.scenes.forEach((s,i)=>{
  const b=node('div','segment'+(i===si?' on':''),String(i+1).padStart(2,'0')+'  '+s.duration.toFixed(2)+'s');
  b.style.width=s.duration/duration()*100+'%';b.title=s.name;el.append(b);
 });
 const hits=Array.isArray(doc.hits)?doc.hits.filter(t=>num(t,0,duration())):[];
 for(const t of hits.slice(0,900)){const m=node('i');m.style.left=t/duration()*100+'%';el.append(m)}
 $('beats').textContent=hits.length?hits.length+' 个声音重音':'点击定位';
 const bar=node('div');bar.id='needle';el.append(bar);
}
function refresh(){
 si=clamp(si,0,doc.scenes.length-1);li=clamp(li,0,Math.max(0,shot().layers.length-1));
 $('name').value=doc.name;formatCanvas();sceneList();lane();inspector();setTime(clock);paint();
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 if(!$('codePanel').hidden)$('source').value=JSON.stringify(doc,null,2);
}
function sceneTime(len){
 const s=shot(),old=s.duration,ratio=len/old;
 for(const l of s.layers){l.start=round(l.start*ratio);l.end=round(l.end*ratio);for(const k of l.keys)k.t=round(k.t*ratio)}
 clock=offset()+rel()*ratio;s.duration=len;
}
function inspector(){
 const s=shot(),l=active(),outer=$('shotSettings'),p=$('props'),list=$('layers');outer.replaceChildren();p.replaceChildren();list.replaceChildren();
 const fields=node('div','fields');
 fields.append(field('镜头名',input(s.name,'text',v=>edit(()=>s.name=v))),field('时长 / 秒',input(s.duration,'number',v=>edit(()=>sceneTime(v)),.08,600,.01)),
 field('入场转场',input(s.transition,transitions,v=>edit(()=>s.transition=v))),field('底色',input(s.bg,'color',v=>edit(()=>s.bg=v))));
 outer.append(fields);
 for(let i=s.layers.length-1;i>=0;i--){
  const x=s.layers[i],b=node('button','layer');b.setAttribute('aria-pressed',i===li);
  b.append(node('em','',roles[x.type]),node('span','clip fill',x.name),node('small','',x.hidden?'已隐藏':x.keys.length?'◆ '+x.keys.length:''));
  b.onclick=()=>{stop();li=i;inspector();if(rel()<x.start||rel()>=x.end)jump(offset()+(x.start+x.end)/2)};
  list.append(b);
 }
 for(const id of ['higher','lower','duplicate','remove','hide'])$(id).disabled=!l;
 if(!l){p.append(node('small','','点新增添加画面图层'));return}
 $('higher').disabled=li===s.layers.length-1;$('lower').disabled=li===0;$('hide').textContent=l.hidden?'显示':'隐藏';
 const grid=node('div','fields');p.append(grid);
 function prop(k,n,kind='number',wide=false,min=-10000,max=10000,step=.1){
  const inp=input(l[k]??'',kind,v=>edit(()=>l[k]=v),min,max,step);inp.dataset.prop=k;grid.append(field(n,inp,wide));
 }
 if(l.type==='media'){
  const opts={'':'空素材槽'};for(const id of assets.keys())opts[id]=id;
  prop('asset','素材',opts,true);
  const b=node('button','wide',l.asset?'替换这层素材':'选择图片或视频');b.onclick=()=>mediaDialog(true);grid.append(b);
  prop('fit','缩放',{cover:'填满',contain:'适应'});prop('offset','素材入点 / 秒','number',false,0,36000,.01);
  const a=assets.get(l.asset);if(a?.video&&a.el.duration<l.offset+l.end-l.start-.02)grid.append(node('small','wide bad','素材不够长，超出部分将保持末帧。'));
 }
 if(l.type==='text')prop('text','文字内容','textarea',true);
 if(l.type==='number'){prop('from','起始数字');prop('value','目标数字');prop('suffix','单位','text');prop('decimals','小数位','number',false,0,5,1)}
 if(['chart','line'].includes(l.type)){
  const e=input(l.values.join(', '),'text',v=>edit(()=>l.values=v.trim().split(/[\s,，]+/).map(Number)));e.dataset.prop='values';grid.append(field('数值，按逗号分隔',e,true));
 }
 if(['number','text'].includes(l.type)){prop('size','字号 / 短边 %');prop('align','对齐',{left:'左对齐',center:'居中'})}
 prop('name','图层名','text');prop('motion','动效',motions);
 if(l.type!=='media')prop('color','颜色','color');
 prop('opacity','不透明度','number',false,0,1,.05);
 prop('x','水平位置 %');prop('y','垂直位置 %');prop('w','宽 %');prop('h','高 %');prop('scale','缩放倍数','number',false,.01,20,.05);prop('rotation','旋转 °');
 prop('start','出现 / 秒','number',false,0,s.duration,.01);prop('end','消失 / 秒','number',false,0,s.duration,.01);
 p.append(node('b','','关键帧 · 镜头内时间'));
 const bar=node('div','row'),mode=input('smooth',{smooth:'缓入缓出',linear:'线性',out:'减速',in:'加速',hold:'保持'},()=>{}),btn=node('button','accent','◆ 记录当前帧');
 btn.id='keyframe';btn.onclick=()=>{try{edit(()=>{
  const k={t:round(rel()),ease:mode.value};for(const n of ['x','y','scale','opacity','rotation'])k[n]=l[n];
  if(l.type==='number')k.value=l.value;
  l.keys=l.keys.filter(x=>Math.abs(x.t-k.t)>.0001);l.keys.push(k);l.keys.sort((a,b)=>a.t-b.t);
 })}catch(e){err(e)}};bar.append(mode,btn);p.append(bar);
 l.keys.forEach((k,i)=>{
  const row=node('div','row'),to=node('button','key',k.t.toFixed(3)+'s  ·  '+k.ease+'  '+(k.x??'')+' / '+(k.y??'')),del=node('button','slim','×');
  to.onclick=()=>jump(offset()+k.t);del.onclick=()=>edit(()=>l.keys.splice(i,1));row.append(to,del);p.append(row);
 });
 p.append(node('small','','在画面上拖动图层，移动播放头后再记一帧。已有关键帧的属性按关键帧插值。'));
}
function tabs(code){
 stop();$('ui').hidden=code;$('codePanel').hidden=!code;
 $('visual').setAttribute('aria-pressed',!code);$('code').setAttribute('aria-pressed',code);
 if(code){$('source').value=JSON.stringify(doc,null,2);$('codeError').textContent=''}
}
function form(title,body,action){
 stop();$('formTitle').textContent=title;$('formBody').replaceChildren(body);
 const em=node('div','bad');$('formBody').append(em);$('form').showModal();
 $('doForm').onclick=()=>{try{action();$('form').close()}catch(e){em.textContent=e.message}};
}
function split(){
 const a=shot(),t=rel();check(t>=.1&&t<=a.duration-.1,'请在镜头内部切分');
 check(a.layers.every(l=>!l.keys.length),'请先复制关键帧场景再分别调整时长');
 const b=copy(a);b.name+=' · B';b.transition='cut';b.duration=round(b.duration-t);a.duration=t;
 a.layers=a.layers.filter(l=>l.start<t);for(const l of a.layers)l.end=Math.min(l.end,t);
 b.layers=b.layers.filter(l=>l.end>t);
 for(const l of b.layers){if(l.type==='media')l.offset+=Math.max(0,t-l.start);l.start=Math.max(0,round(l.start-t));l.end=round(l.end-t)}
 doc.scenes.splice(si+1,0,b);si++;li=focusIndex();
}
function mediaDialog(single){stop();replace=single;$('inMedia').multiple=!single;$('inMedia').click()}
function fileInput(id,fn){
 $(id).onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
  stop();try{await fn(files)}catch(ex){err(ex);if($('analysis').open)$('warn').textContent=ex.message}
 };
}
async function task(name,fn){
 check(!busy,'上一个任务仍在进行');busy=true;cancelled=false;stop();$('progressBar').value=0;$('step').textContent=name;
 $('progress').showModal();
 try{return await fn(p=>{$('progressBar').value=p;$('step').textContent=name+'　'+Math.round(100*p)+'%'},()=>cancelled)}
 finally{busy=false;$('progress').close()}
}
function scanProject(){
 return sanitized({format:'MU6-TEMPLATE',width:doc.width,height:doc.height,fps:doc.fps,hits:doc.hits,bpm:doc.bpm,shots:doc.scenes.map(s=>{
  const y=s.layers.find(l=>l.type==='text')?.y??70;
  return {duration:s.duration,bg:s.bg,accent:s.layers.find(l=>l.type==='shape'&&l.opacity>.6)?.color||'#c6fa73',
   direction:s.layers.find(l=>l.type==='media')?.motion||'none',zone:y<38?'top':y>59?'bottom':'middle',transition:s.transition};
 })});
}
function showTemplate(){
 const d=template=sanitized(template),list=$('refList'),meter=$('meter'),total=d.shots.reduce((s,x)=>s+x.duration,0);
 if(!$('analysis').open)$('analysis').showModal();
 $('sensitivity').disabled=!scan;list.replaceChildren();meter.replaceChildren();
 $('stats').textContent=d.shots.length+' 个镜头 · '+total.toFixed(2)+' 秒 · 平均 '+(total/d.shots.length).toFixed(2)+' 秒　'+d.hits.length+' 个重音'+(d.bpm?' · 约 '+d.bpm+' BPM':'');
 $('warn').textContent=(d.scanRate?'采样 '+d.scanRate.toFixed(1)+' 帧/秒 · ':'')+d.shots.filter(q=>q.confidence<.62).length+' 个低置信切点。位置、动势与转场均可修改。';
 for(const q of d.shots){
  const m=node('div');m.style.width=q.duration/total*100+'%';m.style.background=q.accent;m.title=q.start+'s';meter.append(m);
  const r=node('div','ref');r.append(node('span','num'+(q.confidence<.62?' bad':''),q.start.toFixed(2)));
  for(const [k,kind] of [['duration','number'],['transition',transitions],['direction',motions],['zone',{top:'上部',middle:'中部',bottom:'下部'}],['accent','color']]){
   r.append(input(q[k],kind,v=>{const prev=q[k];q[k]=v;try{showTemplate()}catch(e){q[k]=prev;throw e}},.08,600,.01));
  }list.append(r);
 }
}
async function renderOut(parentPreview){
 const blob=await task('正在逐帧编码 V1', (progress,cancel)=>encode(doc,progress,cancel));
 if(parentPreview){await parent.mulight6Preview(blob,duration(),copy(doc));$('back').click()}
 else{saveAs(doc.name+'-V1.mp4',blob);message('画面轨已导出。配音、配乐与音效保留在原时间线。')}
 paint();
}
function setup(){
 const onCode=()=>!$('codePanel').hidden;
 const protect=()=>{if(onCode()&&$('source').value!==JSON.stringify(doc,null,2))throw Error('请先应用源代码或重置，再执行此操作。')};
 const htmlButton=node('button','slim','导出独立网页');
 $('saveCode').before(htmlButton);
 htmlButton.onclick=async()=>{
  try{
   stop();
   protect();const saved=await embed();
   const base=originalMarkup.cloneNode(true);
   base.querySelector('#project').textContent=JSON.stringify(saved).replace(/</g,'\\u003c');
   saveAs(doc.name+'-代码视频.html',new Blob(['<!doctype html>'+base.outerHTML],{type:'text/html;charset=utf-8'}));
   message('已保存完整 HTML，网页、源码和所用素材可离线打开');
  }catch(e){err(e)}
 };
 for(const [k,n] of Object.entries(roles))$('kind').add(new Option(n,k));
 $('kind').onchange=()=>{const kind=$('kind').value;$('kind').value='';if(kind)edit(()=>{li=shot().layers.length;shot().layers.push(layer(kind,shot().duration))})};
 $('name').onchange=()=>edit(()=>doc.name=$('name').value);
 click('play',run);click('prev',()=>jump(clock-1/doc.fps));click('next',()=>jump(clock+1/doc.fps));
 click('undo',()=>restore(undo,redo));click('redo',()=>restore(redo,undo));click('full',()=>screen6.requestFullscreen());
 $('seek').oninput=e=>jump(+e.target.value);
 $('lane').onclick=e=>{const r=$('lane').getBoundingClientRect();jump((e.clientX-r.left)/r.width*duration())};
 click('visual',()=>tabs(false));click('code',()=>tabs(true));click('resetCode',()=>tabs(true));
 click('saveCode',()=>jsonFile(doc.name+'-源文件',doc));
 click('applyCode',()=>{
  try{const obj=checkAssets(validate(JSON.parse($('source').value)));edit(()=>{doc=obj;clock=Math.min(clock,duration());si=position(clock)[0];li=focusIndex()},'源代码已应用');$('codeError').textContent='已应用'}
  catch(e){$('codeError').textContent=e.message}
 });
 click('format',()=>{
  const grid=node('div','fields'),inputs={};
  for(const [k,name] of [['width','宽度'],['height','高度'],['fps','帧率']]){inputs[k]=input(doc[k],'number',()=>{},1,4096);grid.append(field(name,inputs[k]))}
  form('输出画幅',grid,()=>edit(()=>{for(const k in inputs)doc[k]=+inputs[k].value}));
 });
 click('titles',()=>{
  const txt=input(doc.scenes.map(s=>s.layers.find(l=>l.type==='text')?.text.replace(/\n/g,' ')||'').join('\n'),'textarea',()=>{});
  txt.rows=12;form('每行替换一个镜头的首个文字图层',txt,()=>edit(()=>{
   const lines=txt.value.split('\n');doc.scenes.forEach((s,i)=>{const l=s.layers.find(x=>x.type==='text');if(l&&lines[i]!=null){l.text=lines[i];s.name=lines[i].slice(0,18)}});
  }));
 });
 for(const op of ['addScene','clone','del','up','down','split'])click(op,()=>edit(()=>{
  const a=doc.scenes;
  if(op==='split')return split();
  if(op==='addScene'||op==='clone'){const b=op==='clone'?copy(shot()):makeScene(si+1,{duration:2},'新镜头');a.splice(++si,0,b)}
  if(op==='del'&&a.length>1){a.splice(si,1);si=Math.min(si,a.length-1)}
  if(op==='up'||op==='down'){const dest=si+(op==='up'?-1:1);a.splice(dest,0,a.splice(si,1)[0]);si=dest}
  li=focusIndex();clock=offset()+shot().duration*.5;
 }));
 for(const op of ['higher','lower','duplicate','remove','hide'])click(op,()=>edit(()=>{
  const arr=shot().layers,l=active();
  if(op==='higher'||op==='lower'){const dest=li+(op==='higher'?1:-1);arr.splice(dest,0,arr.splice(li,1)[0]);li=dest}
  if(op==='duplicate')arr.splice(++li,0,copy(l));
  if(op==='remove')arr.splice(li,1);
  if(op==='hide')l.hidden=!l.hidden;
 }));
 click('fill',()=>mediaDialog(false));
 fileInput('inMedia',async files=>{
  check(files.length<=120,'每次最多选择 120 个素材');
  const ids=[];
  await task('读取素材',async (progress,cancel)=>{
   for(const f of files){
    check(!cancel(),'取消读取');check(/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(f.type),'需要 MP4、WebM、JPEG、PNG 或 WebP');
    let id;do{id='clip'+String(++mediaN).padStart(3,'0')}while(assets.has(id));
    assets.set(id,await decode(f));ids.push(id);progress(ids.length/files.length);
   }
  });
  edit(()=>{
   if(replace){active().asset=ids[0];active().offset=0}
   else{
    const offsets={};
    doc.scenes.forEach((s,i)=>{
     let l=s.layers.find(x=>x.type==='media');if(!l){l=layer('media',s.duration);s.layers.unshift(l)}
     l.asset=ids[i%ids.length];const m=assets.get(l.asset);
     const t=offsets[l.asset]||0;
     l.offset=m.video&&t+s.duration<=m.el.duration?t:0;offsets[l.asset]=l.offset+s.duration;
    });
   }
  },'已铺入 '+ids.length+' 个素材，点击素材层可调整入点。');
 });
 click('save',async()=>{protect();stop();jsonFile(doc.name+'.mu6',await embed());message('完整工程已保存，可重新导入。')});
 click('load',()=>$('inPack').click());fileInput('inPack',async ([f])=>{
  const next=await unpack(JSON.parse(await f.text()));doc=next;undo=[];redo=[];template=null;scan=null;focus(0);message('已打开本地工程');
 });
 click('ref',()=>$('inRef').click());click('chooseRef',()=>$('inRef').click());
 click('template',()=>{stop();if(!template)template=scanProject();showTemplate()});
 click('currentTpl',()=>{template=scanProject();scan=null;showTemplate()});
 click('openTpl',()=>$('inTemplate').click());
 fileInput('inTemplate',async ([f])=>{template=sanitized(JSON.parse(await f.text()));scan=null;showTemplate()});
 fileInput('inRef',async ([f])=>{
  const res=await task('本地拆解镜头与声音重音',(progress,cancel)=>analyzeLocal(f,progress,cancel));
  scan=res;$('sensitivity').value='1';template=analyzeRows(res.info,res.frames,res.audio);showTemplate();
 });
 $('sensitivity').onchange=()=>{template=analyzeRows(scan.info,scan.frames,scan.audio,+$('sensitivity').value);showTemplate()};
 click('saveTpl',()=>jsonFile('沐光-剪辑模板',sanitized(template)));
 click('xRef',()=>$('analysis').close());
 click('useTpl',()=>{
  const d=fromTemplate(template,[],$('tplTitles').value.split('\n'));d.hits=template.hits;d.bpm=template.bpm;
  edit(()=>{doc=d;si=0;li=focusIndex();clock=Math.min(.6,shot().duration*.55)},'已套用模板。点击「批量铺入新素材」替换占位镜头。');
  $('analysis').close();tabs(false);
 });
 click('cancelForm',()=>$('form').close());click('cancel',()=>cancelled=true);$('progress').oncancel=e=>{e.preventDefault();cancelled=true};
 click('export',()=>{protect();return renderOut(false)});
 if(window!==parent&&typeof parent.mulight6Close==='function'){
  const take=node('button','','读取原时间线节奏');
  $('currentTpl').after(take);take.onclick=()=>{try{template=sanitized(parent.mulight6Timing());scan=null;showTemplate()}catch(e){$('warn').textContent=e.message}};
  $('back').hidden=$('previewParent').hidden=false;
  click('back',()=>{stop();parent.mulight6Close()});click('previewParent',()=>renderOut(true));
 }
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
  if(e.code==='Space'){e.preventDefault();run()}
  if(e.ctrlKey&&e.key==='z'){e.preventDefault();restore(undo,redo)}
 });
 screen6.onpointerdown=e=>{
  stop();const r=screen6.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;
  const idx=shot().layers.findLastIndex(l=>{
   if(l.hidden||rel()<l.start||rel()>=l.end)return false;
   const [a,b,w,h]=bounds(pose(l,rel()),100,100);return x>=a&&y>=b&&x<=a+w&&y<=b+h;
  });
  if(idx<0)return;li=idx;inspector();const l=active();drag={r,x,y,x0:l.x,y0:l.y,l,old:JSON.stringify(doc)};
  screen6.setPointerCapture(e.pointerId);
 };
 screen6.onpointermove=e=>{
  if(!drag)return;const {r,x,y,x0,y0,l}=drag;
  l.x=round(clamp(x0+(e.clientX-r.left)/r.width*100-x,-150,250));l.y=round(clamp(y0+(e.clientY-r.top)/r.height*100-y,-150,250));
  if(l.keys.length){
   const t=round(rel());l.keys=l.keys.filter(k=>Math.abs(k.t-t)>.0001);l.keys.push({t,x:l.x,y:l.y,ease:'smooth'});l.keys.sort((a,b)=>a.t-b.t);
  }
  draw(screen6,clock);
 };
 screen6.onpointercancel=screen6.onpointerup=()=>{
  if(drag&&JSON.stringify(doc)!==drag.old){undo.push(drag.old);redo=[];refresh()}
  drag=null;
 };
}
async function bootStudio(){
 doc=await unpack(JSON.parse($('project').textContent));setup();focus(0);
 message('选择参考视频拆解节奏，或直接在画布上拖动图层。');
}
const originalMarkup=document.documentElement.cloneNode(true);
originalMarkup.querySelector('#project').textContent='';
bootStudio().catch(err);
