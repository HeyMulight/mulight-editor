// Frame statistics only. Reference pixels and audio never enter a saved template.
function beats(samples,sr){
 const hop=Math.max(1,Math.round(sr*.02)),rms=[];
 for(let i=0;i<samples.length-hop;i+=hop){
  let v=0;for(let j=i;j<i+hop;j++)v+=samples[j]*samples[j];
  rms.push(Math.sqrt(v/hop));
 }
 const onset=rms.map((v,i)=>Math.max(0,v-(rms[i-1]||0)*.97)),points=[];
 const average=onset.reduce((a,b)=>a+b,0)/Math.max(1,onset.length);
 for(let i=2;i<onset.length-2;i++){
  const a=onset[i];if(a<.001||a<average*2.6||a<Math.max(...onset.slice(i-2,i+3)))continue;
  if(points.length&&i-points.at(-1)<9){if(onset[points.at(-1)]<a)points.pop();else continue}
  points.push(i);
 }
 let bpm=null,score=0;
 if(points.length>=5)for(let lag=16;lag<=45;lag++){
  let a=0,b=0,c=0;
  for(let i=lag;i<onset.length;i++){
   a+=onset[i]*onset[i-lag];b+=onset[i]**2;c+=onset[i-lag]**2;
  }
  const ratio=a/Math.sqrt(b*c||1);
  if(ratio>Math.max(score,.20)){bpm=Math.round(3000/lag);score=ratio}
 }
 return {bpm,hits:points.map(i=>round(i*hop/sr))};
}
function sample(rgb,t,prev,step=3){
 const bins=new Float32Array(64),areas=[0,0,0],sum=[0,0,0],n=64*36;
 let diff=0,edge=0,cx=0,bright=0;const gray=new Uint8Array(n);
 for(let i=0;i<n;i++){
  const r=rgb[i*step],g=rgb[i*step+1],b=rgb[i*step+2];
  sum[0]+=r;sum[1]+=g;sum[2]+=b;
  bins[((r>>6)<<4)+((g>>6)<<2)+(b>>6)]++;
  const v=(r*54+g*183+b*19)>>8;gray[i]=v;
  if(i%64){const q=Math.abs(v-gray[i-1]);areas[Math.floor(i/768)]+=q;edge+=q;cx+=q*(i%64)}
  if(prev)diff+=Math.abs(v-prev.gray[i]);
  bright+=v;
 }
 let hist=0;
 if(prev)for(let i=0;i<bins.length;i++)hist+=Math.abs(bins[i]-prev.bins[i]);
 return {t,gray,bins,areas,bright:bright/n,cx:cx/(edge||1),sum:sum.map(x=>x/n),diff:diff/n,score:prev?diff/n*.72+hist/n*29:0};
}
const avg=(a,fn)=>a.reduce((v,x)=>v+fn(x),0)/Math.max(1,a.length);
const hexRGB=a=>'#'+a.map(n=>clamp(Math.round(n),0,255).toString(16).padStart(2,'0')).join('');
function analyzeRows(info,frames,audio,threshold=1){
 check(frames.length>0&&info.duration>=.12,'参考片过短');
 const cand=[],scanRate=frames.length/info.duration,window=Math.max(2,Math.round(scanRate*.37));
 for(let i=1;i<frames.length-1;i++){
  const f=frames[i],neighborhood=frames.slice(Math.max(1,i-window),i+window+1).map(x=>x.score).sort((a,b)=>a-b);
  const floor=neighborhood[Math.floor((neighborhood.length-1)*.45)]||0;
  const a=frames[i-1],b=frames[i+1];
  const flash=Math.abs(a.bright-b.bright)<12&&Math.abs(f.bright-a.bright)>45&&b.score>28;
  if(flash){i++;continue}
  if(f.score>=Math.max(20*threshold,10+floor*1.75*threshold)&&f.score>=a.score&&f.score>b.score&&f.t>=.20&&info.duration-f.t>=.2)cand.push({...f,index:i,confidence:clamp(f.score/Math.max(36,floor*3.5),.1,.99)});
 }
 const cuts=[];
 for(const c of cand.sort((a,b)=>b.score-a.score)){
  if(cuts.every(b=>Math.abs(c.t-b.t)>=.25))cuts.push(c);
  if(cuts.length===299)break;
 }
 cuts.sort((a,b)=>a.t-b.t);
 const marks=[{index:0,t:0,confidence:1},...cuts,{t:info.duration,index:frames.length}];
 const shots=marks.slice(0,-1).map((m,i)=>{
  const next=marks[i+1],seg=frames.slice(m.index,next.index),part=seg.slice(1);
  const energy=avg(part,f=>f.diff),spread=avg(seg,f=>f.bright),source=[0,1,2].map(k=>avg(seg,f=>f.sum[k]));
  const accent=hexRGB(source.map(x=>x*.86+90));
  const direction=seg.at(-1).cx-seg[0].cx;
  const quiet=[0,1,2].map(k=>avg(seg,f=>f.areas[k]));
  const zone=quiet[2]<=quiet[0]*1.1?'bottom':'top';
  let transition='cut';
  if(i){
   const prior=frames[m.index-1];
   if(Math.min(prior.bright,seg[0].bright)<15&&spread>30)transition='black';
   else if(Math.max(prior.bright,seg[0].bright)>242&&spread<195)transition='white';
   else if((seg[1]?.score||0)>12&&prior.score>12&&m.score<48)transition='mix';
  }
  return {start:round(m.t),duration:round(round(next.t)-round(m.t)),transition,zone,energy:round(energy),brightness:round(spread),
     accent,bg:hexRGB(source.map(x=>x*.26)),direction:Math.abs(direction)>4?(direction<0?'left':'right'):(energy>11?'none':'push'),confidence:round(m.confidence)};
 });
 return {format:'MU6-TEMPLATE',width:info.width,height:info.height,fps:info.fps,shots,bpm:audio.bpm,hits:audio.hits,scanRate:round(scanRate)};
}
function sanitized(t){
 check(t?.format==='MU6-TEMPLATE'&&Array.isArray(t.shots)&&t.shots.length>0&&t.shots.length<=300,'无效拆解模板');
 let start=0;
 const shots=t.shots.map(q=>{
  check(num(q.duration,.08,600)&&Object.hasOwn(transitions,q.transition)&&Object.hasOwn(motions,q.direction)&&rgb(q.accent)&&rgb(q.bg),'检查模板的时长、动势、颜色和转场');
  const o={start:round(start),duration:q.duration,transition:q.transition,direction:q.direction,accent:q.accent,bg:q.bg,zone:['top','middle','bottom'].includes(q.zone)?q.zone:'bottom'};
  for(const k of ['confidence','energy','brightness'])if(num(q[k],0,255))o[k]=q[k];
  start+=q.duration;return o;
 });
 const obj={format:'MU6-TEMPLATE',width:t.width,height:t.height,fps:t.fps,shots,
  bpm:num(t.bpm,30,300)?t.bpm:null,hits:Array.isArray(t.hits)?t.hits.filter(n=>num(n,0,start)).slice(0,6000):[],scanRate:num(t.scanRate,0,240)?t.scanRate:null};
 fromTemplate(obj);return obj;
}
function dims(w,h){
 const ratio=Math.min(1,1920/Math.max(w,h),1080/Math.min(w,h));
 return {width:Math.max(160,Math.round(w*ratio/2)*2),height:Math.max(160,Math.round(h*ratio/2)*2)};
}
async function analyzeLocal(file,progress,cancel){
 const item=await decode(file),v=item.el;
 try{
  check(item.video&&v.duration>=.2&&v.duration<=1200,'选择 0.2 秒至 20 分钟的视频');
  const info={...dims(v.videoWidth,v.videoHeight),fps:30,duration:round(v.duration)};
  const tiny=document.createElement('canvas');tiny.width=64;tiny.height=36;
  const ctx=tiny.getContext('2d',{willReadFrequently:true});
  const count=Math.ceil(v.duration*Math.min(10,3600/v.duration)),frames=[];
  let prev=null;
  for(let i=0;i<count;i++){
   check(!cancel(),'已取消拆解');
   const t=i/count*v.duration;await seek(v,t);
   ctx.drawImage(v,0,0,64,36);const f=sample(ctx.getImageData(0,0,64,36).data,t,prev,4);
   prev=f;const {gray,bins,...row}=f;frames.push(row);
   if(i%2===0)progress(i/count*.94);
  }
  let audio={bpm:null,hits:[]};
  if(file.size<220e6&&v.duration<450)try{
   const c=new OfflineAudioContext(1,1,16000),b=await c.decodeAudioData(await file.arrayBuffer());
   audio=beats(b.getChannelData(0),b.sampleRate);
  }catch{}
  progress(1);return {info,frames,audio};
 }finally{dispose(item)}
}
