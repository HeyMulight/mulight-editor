// Offline analysis. Incoming source files are read as data and never executed.
function caseAnalyzer(){
 const formats=/\.(mp4|webm|mov|m4v|mkv)$/i;
 const mediaName=s=>String(s).split(/[\\/]/).pop().slice(0,240);
 const bytes=async file=>new Uint8Array(await file.arrayBuffer());
 const sha=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',input)),x=>x.toString(16).padStart(2,'0')).join('');
 const fingerprint=async file=>{
  const n=file.size;
  const chunks=[String(n),...[0,Math.max(0,Math.floor(n/2)-32768),Math.max(0,n-65536)].map(i=>file.slice(i,i+65536))];
  return sha(await new Blob(chunks).arrayBuffer())
 };
 async function extra(f){
  const row={name:mediaName(f.name),size:f.size};
  if(!/\.(srt|vtt|mulight|mu6|wav|mp3|m4a|flac|aac|ogg|blend|jsx|tsx|ts|js|py|csv|txt|md|json|mov)$/i.test(row.name))throw Error('不支持的附件格式 '+row.name);
  if(/\.srt$/i.test(f.name)&&f.size<3000000){
   const sec=t=>t.replace(',','.').split(':').reduce((a,b)=>a*60+Number(b),0);
   const lines=(await f.text()).replace(/\r/g,'').trim().split(/\n[ \t]*\n+/).map(x=>{
    const m=x.match(/(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)[^\n]*\n([\s\S]+)/);
    if(m&&sec(m[2])>sec(m[1]))return {time:sec(m[1]),d:sec(m[2])-sec(m[1]),text:m[3].trim()}
   }).filter(Boolean);
   if(lines.length)Object.assign(row,{first:lines[0].text.slice(0,95),lines:lines.length,spoken:lines.reduce((s,x)=>s+x.d,0),chars:lines.reduce((s,x)=>s+x.text.length,0),starts:lines.slice(0,150).map(x=>x.time)});
   else row.warning='未识别时间码'
  }
  if(/\.mulight$/i.test(f.name)){
   try{
    const size=new DataView(await f.slice(0,12).arrayBuffer()).getUint32(8,true);
    if(await f.slice(0,8).text()!=='MLTRACK1'||size>16777216)throw Error();
    const {doc:d,rows}=JSON.parse(await f.slice(12,12+size).text());
    if(rows.reduce((n,r)=>n+r.size,12+size)!==f.size)throw Error();
    row.tracks=[0,1,2,3].map(i=>d.clips.filter(c=>c.l===i).length);row.words=d.words.length
   }catch{row.warning='无法读取多轨结构'}
  }
  return row
 }
 async function sound(file,d){
  let buffer;
  if(d>1200)return {audio:null};
  try{
   if(/\.(mov|mp4|m4v)$/i.test(file.name))buffer=await movieAudio(file);
   if(!buffer?.getChannelData&&file.size<160*1024**2)buffer=await startAudio().decodeAudioData(await file.arrayBuffer())
  }catch{
   if(file.size<160*1024**2)try{buffer=await startAudio().decodeAudioData(await file.arrayBuffer())}catch{}
  }
  if(!buffer?.getChannelData)return {audio:null};
  const samples=buffer.getChannelData(0),hop=Math.max(1,Math.round(buffer.sampleRate/20)),levels=[];
  for(let i=0;i<samples.length;i+=hop){
   let sum=0,n=0;
   for(let j=i;j<Math.min(i+hop,samples.length);j+=4){sum+=samples[j]*samples[j];n++}
   levels.push(Math.sqrt(sum/Math.max(n,1)))
  }
  const max=levels.reduce((v,x)=>Math.max(v,x),1e-7),wave=Array(Math.min(140,levels.length)).fill(0);
  let from=null;const pauses=[],peaks=[];
  levels.forEach((v,i)=>{
   const j=Math.floor(i*wave.length/levels.length);wave[j]=Math.max(wave[j],Math.round(100*v/max));
   if(v<.004&&from===null)from=i;
   if(from!==null&&(v>=.004||i+1===levels.length)){if(i-from>=7&&pauses.length<32)pauses.push([from/20,i/20]);from=null}
  });
  for(const {v,t} of levels.map((v,i)=>({v,t:i/20})).sort((a,b)=>b.v-a.v)){
   if(v<.006||peaks.length>=10)break;
   if(peaks.every(k=>Math.abs(t-k)>.65)&&t<d)peaks.push(t)
  }
  return {wave,audio:true,peaks:peaks.sort((a,b)=>a-b),pauses}
 }
 async function inspect(f,opts,attachments,onprogress,signal){
  if(!f.size||!formats.test(f.name))throw Error('请选择可播放的本地视频。');
  if(attachments.length>48)throw Error('单个案例最多关联 48 个附件。');
  const v=document.createElement('video'),url=URL.createObjectURL(f);
  v.preload='auto';v.muted=true;v.playsInline=true;
  const cancelled=()=>{if(signal.aborted)throw Error('已停止')};
  try{
   const loaded=mounted(v,'loadeddata',20000);v.src=url;await loaded;
   const d=v.duration;if(!Number.isFinite(d)||d<=0)throw Error('无法读取时长，请转成标准 MP4。');
   const width=v.videoWidth,height=v.videoHeight,cv=document.createElement('canvas'),pic=document.createElement('canvas');
   cv.width=64;cv.height=36;pic.width=288;pic.height=162;
   const g=cv.getContext('2d',{willReadFrequently:true}),paint=pic.getContext('2d');
   const count=Math.min(960,Math.max(1,Math.ceil(d*5))),step=d/count,delta=[],colors=[];
   let prev,old,top=-1e6,posterAt=0,total=0;
   for(let i=0;i<count;i++){
    cancelled();
    const t=i*step;
    if(Math.abs(v.currentTime-t)>.001){const ready=mounted(v,'seeked',10000);v.currentTime=t;await ready}
    g.drawImage(v,0,0,64,36);const px=g.getImageData(0,0,64,36).data;
    let sum=0,squared=0,diff=0,detail=0,chroma=0;const y=[],avg=[0,0,0];
    for(let j=0;j<px.length;j+=4){
     const p=.299*px[j]+.587*px[j+1]+.114*px[j+2];sum+=p;squared+=p*p;
     if(j%256)detail+=Math.abs(p-y.at(-1));
     chroma+=Math.max(px[j],px[j+1],px[j+2])-Math.min(px[j],px[j+1],px[j+2]);
     if(prev)diff+=Math.abs(prev[j/4]-p);y.push(p);
     for(let k=0;k<3;k++)avg[k]+=px[j+k]/2304
    }
    const mean=sum/2304,pos=i/count;
    const score=Math.min(53,Math.sqrt(Math.max(0,squared/2304-mean*mean)))*.8-.19*Math.abs(mean-100)+Math.min(22,detail/2268)+Math.min(66,chroma/2304)*.28-Math.abs(pos-.38)*15-(pos<.1||pos>.82?46:0);
    if(score>top){
     top=score;posterAt=t;const s=Math.min(288/width,162/height);
     paint.fillStyle='#0c1013';paint.fillRect(0,0,288,162);paint.drawImage(v,(288-width*s)/2,(162-height*s)/2,width*s,height*s)
    }
    total+=mean;if(prev){delta.push(diff/2304);colors.push(avg.reduce((s,x,k)=>s+Math.abs(x-old[k]),0)/3)}
    prev=y;old=avg;
    if(i%3===0)onprogress((i+1)/count*.83,'提取画面与候选切点')
   }
   const cuts=[];
   delta.forEach((n,i)=>{
    const around=delta.slice(Math.max(0,i-4),i+5).sort((a,b)=>a-b),base=delta.length>4?around[Math.floor(around.length/2)]:0;
    const t=(i+1)*step;
    if(t>.09&&t<d-.09&&n>=Math.max(18,base*1.65)&&(colors[i]>7||n>34)&&n>=Math.max(delta[i-1]||0,delta[i+1]||0)&&(!cuts.length||t-cuts.at(-1)>.23))cuts.push(+t.toFixed(3))
   });
   cancelled();onprogress(.86,'提取声音强弱和停顿');
   const audio=await sound(f,d);cancelled();
   const files=[];for(const attachment of attachments)files.push(await extra(attachment));
   const title=(opts.title||mediaName(f.name).replace(/\.[^.]+$/,'')).slice(0,80);
   const mode=opts.mode!=='auto'?opts.mode:/演示|实操|demo|操作|软件|教程|录屏|返修/i.test(title)?'demo':/讲解|解说|口播|旁白|配音|narrat/i.test(title)||files.some(x=>x.lines)?'talk':'promo';
   const fingerprintValue=await fingerprint(f);
   const key=f.size<=128*1024**2?'local-'+await sha(await f.arrayBuffer()):'sample-'+fingerprintValue;
   return {id:key,fingerprint:fingerprintValue,area:opts.area,mode,title,series:title,version:opts.version||mediaName(f.name),name:mediaName(f.name),size:f.size,
    width,height,duration:d,poster:pic.toDataURL('image/jpeg',.78),posterAt,sampleRate:1/step,cuts,light:Math.round(total/count),
    motion:delta.reduce((s,n)=>s+n,0)/Math.max(1,delta.length),...audio,files,memo:opts.memo,added:Date.now()}
  }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
 }
 return {inspect,fingerprint,extra}
}
