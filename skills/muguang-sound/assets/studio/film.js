'use strict';
// MU6 is a declarative scene graph. It never executes imported source.
const $=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x));
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),round=t=>Math.round(t*10000)/10000;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const rgb=s=>/^#[0-9a-f]{6}$/i.test(s),curves=['linear','out','in','smooth','hold'];
const ease=(p,mode)=>mode==='hold'?(p<1?0:1):mode==='smooth'?p*p*(3-2*p):mode==='in'?p**3:mode==='out'?1-(1-p)**3:p;
const roles={media:'素材',text:'文字',number:'数字',chart:'柱图',shape:'色块',line:'折线'};
const motions={none:'静止',rise:'上移淡入',pop:'弹入',fade:'淡入',push:'推进',pull:'拉远',left:'左移',right:'右移',wipe:'揭幕'};
const transitions={cut:'硬切',mix:'叠化',black:'过黑',white:'闪白',slide:'推镜'};
const props={x:[-150,250],y:[-150,250],w:[.1,500],h:[.1,500],size:[.1,100],opacity:[0,1],scale:[.01,20],rotation:[-1440,1440],value:[-1e12,1e12]};
const assets=new Map(),clones=new WeakMap();
let doc,clock=0;
function duration(d=doc){return round(d.scenes.reduce((a,b)=>a+b.duration,0))}
function starts(d=doc){let sum=0;return d.scenes.map(s=>{let t=sum;sum+=s.duration;return round(t)})}
function validate(d){
 check(d?.format==='MU6'&&Array.isArray(d.scenes)&&d.scenes.length&&d.scenes.length<=300,'需要有效的 MU6 场景工程');
 check([d.width,d.height].every(n=>Number.isInteger(n)&&n>=160&&n<=4096&&n%2===0)&&d.width*d.height<=8400000&&num(d.fps,10,60),'画幅需要偶数边长，帧率 10–60');
 check(typeof d.name==='string'&&d.name.length<=120,'工程名称无效');
 for(const s of d.scenes){
  check(typeof s.name==='string'&&num(s.duration,.08,600)&&rgb(s.bg)&&Object.hasOwn(transitions,s.transition)&&Array.isArray(s.layers)&&s.layers.length<=60,'检查场景的时长、转场、图层与颜色');
  for(const l of s.layers){
   check(Object.hasOwn(roles,l.type)&&Object.hasOwn(motions,l.motion)&&rgb(l.color)&&typeof l.name==='string','图层类型、动效或色值无效');
   check(num(l.start,0,s.duration)&&num(l.end,l.start+.001,s.duration+.00001),'图层起止需位于场景内');
   for(const [k,r] of Object.entries(props))if(l[k]!=null)check(num(l[k],...r),'参数越界 '+k);
   check(['x','y','w','h','opacity','scale','rotation','size'].every(k=>Number.isFinite(l[k])),'缺少图层位置、大小或透明度');
   if(l.type==='media')check(typeof l.asset==='string'&&num(l.offset,0,36000),'素材编号或入点无效');
   if(l.type==='text')check(typeof l.text==='string'&&l.text.length<=3000,'文字内容无效');
   if(l.type==='number')check(num(l.from,-1e12,1e12)&&num(l.value,-1e12,1e12)&&Number.isInteger(l.decimals)&&num(l.decimals,0,5),'数字图层格式有误');
   if(['chart','line'].includes(l.type))check(Array.isArray(l.values)&&l.values.length>0&&l.values.length<=150&&l.values.every(n=>num(n,0,1e10)),'图表需要 1–150 个非负数字');
   check(Array.isArray(l.keys)&&l.keys.length<=500,'关键帧格式错误');
   let last=-1;
   for(const k of l.keys){
    check(num(k.t,0,s.duration)&&k.t>last&&curves.includes(k.ease||'linear'),'关键帧按时间递增，单位为场景秒');
    for(const [field,val] of Object.entries(k))if(!['ease','t'].includes(field))check(Object.hasOwn(props,field)&&num(val,...props[field]),'关键帧属性无效 '+field);
    last=k.t;
   }
  }
 }
 check(duration(d)<=1200,'单个工程最长 20 分钟');return d;
}
function layer(type,len,extra={}){
 const l={type,name:roles[type],x:50,y:50,w:70,h:30,size:10,scale:1,rotation:0,opacity:1,start:0,end:len,color:'#f6f8fc',motion:'rise',keys:[]};
 const preset={media:{w:100,h:100,motion:'none',asset:'',offset:0,fit:'cover'},text:{text:'输入标题',align:'center',weight:800},shape:{w:24,h:8,color:'#c6fa73',radius:0,motion:'wipe'},number:{from:0,value:86,decimals:0,suffix:'%',size:18,align:'center'},chart:{values:[20,35,22,55,86],color:'#c6fa73',motion:'none'},line:{values:[20,35,22,55,86],color:'#c6fa73',motion:'none'}};
 return Object.assign(l,preset[type],extra);
}
function makeScene(i,q,title,asset='',portrait=false){
 const len=q.duration,accent=q.accent||'#cbfc70',y=q.zone==='top'?31:q.zone==='middle'?54:73;
 const layers=[layer('media',len,{name:'镜头 '+(i+1),asset,motion:q.direction||'push'}),
   layer('shape',len,{name:'压暗背景',x:50,y:50,w:100,h:100,motion:'none',opacity:.3,color:'#040814'}),
   layer('shape',len,{name:'标记',x:9,y:y-10,w:4,h:.7,color:accent}),
   layer('text',len,{name:'标题',text:title||'镜头 '+String(i+1).padStart(2,'0'),x:7,y,w:86,h:18,size:portrait?10:11,align:'left'}),
   layer('text',len,{name:'序号',text:'N° '+String(i+1).padStart(2,'0'),x:7,y:10,w:40,h:5,size:3,align:'left',weight:600,motion:'fade'})];
 return {name:title||'镜头 '+(i+1),duration:len,bg:q.bg||'#131b28',transition:q.transition||'cut',layers};
}
function fromTemplate(t,ids=[],titles=[]){
 check(t?.format==='MU6-TEMPLATE'&&Array.isArray(t.shots)&&t.shots.length<=300,'模板格式无效');
 const scenes=t.shots.map((q,i)=>makeScene(i,q,titles[i],ids.length?ids[i%ids.length]:'',t.height>t.width));
 return validate({format:'MU6',name:'未命名剪辑',width:t.width,height:t.height,fps:t.fps,scenes});
}
function pose(layer,t){
 const l={...layer};
 for(const field of Object.keys(props)){
  let prev={t:0,[field]:l[field]};
  for(const k of l.keys){
   if(k[field]===undefined)continue;
   if(k.t>t){const u=ease(clamp((t-prev.t)/(k.t-prev.t)),k.ease);l[field]=prev[field]+(k[field]-prev[field])*u;break}
   l[field]=k[field];prev=k;
  }
 }
 const p=clamp((t-l.start)/(l.end-l.start)),e=ease(clamp(p*Math.max(1.8,(l.end-l.start)/.52)),'out');
 if(l.motion==='rise'){l.y+=7*(1-e);l.opacity*=e}
 if(l.motion==='fade')l.opacity*=e;
 if(l.motion==='pop'){l.scale*=.75+.25*e+.08*Math.sin(e*Math.PI);l.opacity*=e}
 if(l.motion==='push')l.scale*=1+.085*p;
 if(l.motion==='pull')l.scale*=1.085-.085*p;
 if(['left','right'].includes(l.motion)){l.scale*=1.12;l.x+=(l.motion==='left'?1:-1)*(5-10*p)}
 l.reveal=l.motion==='wipe'?e:1;l.progress=p;
 return l;
}
const bounds=(l,w,h)=>{const a=l.w*w/100,b=l.h*h/100;return [l.x*w/100-(l.align==='left'?0:a/2),l.y*h/100-b/2,a,b]};
function drawLayer(g,l,w,h){
 const x=w*l.x/100,y=h*l.y/100,a=w*l.w/100,b=h*l.h/100,u=Math.min(w,h)/100;
 const z=l.align==='left'?0:-a/2;
 g.save();g.globalAlpha*=clamp(l.opacity);g.translate(x,y);g.rotate(l.rotation*Math.PI/180);g.scale(l.scale,l.scale);
 if(l.reveal<1){g.beginPath();g.rect(z,-b/2,a*l.reveal,b);g.clip()}
 g.fillStyle=g.strokeStyle=l.color;
 if(l.type==='media'){
  const m=assets.get(l.asset);
  if(m){
   const src=l._source||m.el,iw=src.videoWidth||src.naturalWidth,ih=src.videoHeight||src.naturalHeight;
   const f=(l.fit==='contain'?Math.min:Math.max)(a/iw,b/ih);
   g.beginPath();g.rect(-a/2,-b/2,a,b);g.clip();g.drawImage(src,-iw*f/2,-ih*f/2,iw*f,ih*f);
  }else if(!l.asset){
   const c=g.createRadialGradient(.2*w,-.15*h,0,.2*w,-.15*h,w*.64);
   c.addColorStop(0,'#56658588');c.addColorStop(1,'#03081300');g.fillStyle=c;g.fillRect(-a/2,-b/2,a,b);
  }
 }else if(l.type==='shape'){
  g.beginPath();g.roundRect(-a/2,-b/2,a,b,clamp(+l.radius||0,0,50)*u);g.fill();
 }else if(l.type==='text'||l.type==='number'){
  const keyed=l.keys.some(k=>k.value!=null);
  const factor=keyed?1:ease(clamp(l.progress*1.45),'out');
  const value=l.type==='text'?l.text:(l.prefix||'')+(l.from+(l.value-l.from)*factor).toFixed(l.decimals)+(l.suffix||'');
  const lines=value.split('\n'),size=u*l.size;
  g.font=(Number(l.weight)||800)+' '+size+'px "Arial","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
  g.textBaseline='middle';g.textAlign=l.align==='left'?'left':'center';
  const f=Math.min(1,a/Math.max(1,...lines.map(s=>g.measureText(s).width)),b/(size*1.14*lines.length));
  g.scale(f,f);lines.forEach((str,i)=>g.fillText(str,0,(i-(lines.length-1)/2)*size*1.15));
 }else{
  const n=l.values.length,mx=Math.max(...l.values,1),p=ease(clamp(l.progress*1.55),'out');
  if(l.type==='chart')l.values.forEach((v,i)=>{const bh=b*v/mx*ease(clamp(p*1.45-i/n*.45),'out');g.fillRect(-a/2+a*i/n,b/2-bh,a/n*.73,bh)});
  else{
   g.lineWidth=u*.5;g.lineCap=g.lineJoin='round';g.beginPath();
   l.values.forEach((v,i)=>{const px=-a/2+a*i/Math.max(1,n-1),py=b/2-v*b/mx*p;if(i)g.lineTo(px,py);else g.moveTo(px,py)});
   g.stroke();
  }
 }
 g.restore();
}
function position(t,d=doc){
 const offsets=starts(d),i=Math.max(0,offsets.findLastIndex(x=>x<=t+1e-7));
 return [i,round(t-offsets[i])];
}
function parts(t,d=doc){
 const [i,k]=position(t,d),s=d.scenes[i],p=clamp(k/Math.min(.38,s.duration*.32)),kind=i?s.transition:'cut';
 const layers=[];
 if(i&&p<1&&['mix','slide'].includes(kind))layers.push({i:i-1,t:Math.max(0,d.scenes[i-1].duration-1/d.fps),a:1,x:0});
 layers.push({i,t:k,a:kind==='mix'?p:1,x:kind==='slide'?1-ease(p,'out'):0,tint:kind==='white'?'#ffffff':'#000000',flash:['white','black'].includes(kind)?1-p:0});
 return layers;
}
function draw(canvas,t,d=doc){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d',{alpha:false});
 for(const part of parts(t,d)){
  const s=d.scenes[part.i];g.save();g.translate(w*part.x,0);
  g.fillStyle=s.bg;g.globalAlpha=part.a;g.fillRect(0,0,w,h);
  for(const l of s.layers)if(!l.hidden&&l.start<=part.t&&part.t<l.end)drawLayer(g,{...pose(l,part.t),_source:clones.get(l)?.el},w,h);
  if(part.flash){g.globalAlpha=part.flash;g.fillStyle=part.tint;g.fillRect(0,0,w,h)}
  g.restore();
 }
}
const waitFor=(e,name,timeout=15000)=>new Promise((ok,no)=>{
 const clear=()=>{clearTimeout(timer);e.removeEventListener(name,good);e.removeEventListener('error',bad)};
 function good(){clear();ok()}function bad(){clear();no(Error('无法解码媒体，请转为 H.264 MP4 或 PNG/JPEG'))}
 const timer=setTimeout(bad,timeout);e.addEventListener(name,good);e.addEventListener('error',bad);
});
async function seek(v,t){
 const goal=clamp(t,0,Math.max(0,v.duration-.025));
 if(Math.abs(v.currentTime-goal)<.0005&&v.readyState>=2&&!v.seeking)return;
 const p=waitFor(v,'seeked');v.currentTime=goal;await p;
}
async function syncMedia(t,d=doc){
 const jobs=[],occupied=new Set();
 for(const p of parts(t,d))for(const l of d.scenes[p.i].layers){
  if(l.type!=='media'||!l.asset||l.hidden||p.t<l.start||p.t>=l.end)continue;
  const m=assets.get(l.asset);
  check(m,'缺少素材 '+l.asset);
  if(m.video){
   let source=m;
   if(occupied.has(l.asset)){
    let other=clones.get(l);
    if(other?.blob!==m.blob){dispose(other);other=await decode(m.blob);clones.set(l,other)}
    source=other;
   }else if(clones.has(l)){dispose(clones.get(l));clones.delete(l)}
   occupied.add(l.asset);jobs.push(seek(source.el,l.offset+p.t-l.start));
  }
 }
 await Promise.all(jobs);
}
async function decode(blob){
 const video=blob.type.startsWith('video/'),el=video?document.createElement('video'):new Image(),url=URL.createObjectURL(blob);
 try{
  if(video){el.muted=true;el.preload='auto';el.playsInline=true;const p=waitFor(el,'loadeddata');el.src=url;await p;check(Number.isFinite(el.duration)&&el.duration>0,'视频时长无效')}
  else{el.src=url;await el.decode();check(el.naturalWidth>0,'图片无效')}
  return {video,el,blob,url};
 }catch(e){URL.revokeObjectURL(url);throw e}
}
function dispose(m){if(!m)return;if(m.video){m.el.pause();m.el.removeAttribute('src');m.el.load()}URL.revokeObjectURL(m.url)}
function used(d=doc){return [...new Set(d.scenes.flatMap(s=>s.layers.filter(l=>l.type==='media'&&l.asset).map(l=>l.asset)))]}
async function embed(d=doc){
 const data={};
 for(const id of used(d)){
  const m=assets.get(id);check(m,'缺少素材 '+id);
  data[id]=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(m.blob)});
 }
 return {format:'MU6-PACK',film:d,data};
}
async function unpack(input){
 const pack=input.format==='MU6-PACK',d=validate(pack?input.film:input);
 if(!pack){for(const id of used(d))check(assets.has(id),'缺少素材 '+id+'，请导入完整工程');return d}
 const next=new Map();
 try{
  for(const id of used(d)){
   check(/^[a-zA-Z0-9_-]{1,60}$/.test(id),'素材编号无效');
   const str=input.data[id];
   check(/^data:(image\/(jpeg|png|webp)|video\/(mp4|webm));base64,/.test(str),'仅支持工程内置的本地媒体');
   const bin=atob(str.split(',')[1]),u=new Uint8Array(bin.length);
   for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   next.set(id,await decode(new Blob([u],{type:str.split(';')[0].slice(5)})));
  }
 }catch(e){next.forEach(dispose);throw e}
 assets.forEach(dispose);assets.clear();next.forEach((v,k)=>assets.set(k,v));return d;
}
