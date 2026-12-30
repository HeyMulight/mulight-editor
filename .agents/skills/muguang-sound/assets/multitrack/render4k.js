// Frame-stepped rendering. One AVC and one stereo audio chunk in the MP4.
const canEncode=()=>typeof VideoEncoder!=='undefined';
function movie(samples,cfg,w,h,audio,aac){
 const zero=n=>new Uint8Array(n),str=s=>new TextEncoder().encode(s);
 const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]),u16=n=>new Uint8Array([n>>>8,n]);
 const join=(...arr)=>{const b=zero(arr.reduce((s,x)=>s+x.byteLength,0));let i=0;for(const a of arr){b.set(a,i);i+=a.byteLength}return b};
 const box=(k,...a)=>{const p=join(...a);return join(u32(8+p.length),str(k),p)},full=(k,n,...a)=>box(k,u32(n),...a);
 const matrix=join(u32(65536),zero(12),u32(65536),zero(12),u32(1073741824)),rate=48000,dur=samples.length*(rate/fps);
 const ftyp=aac?box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41')):box('ftyp',str('qt  '),u32(512),str('qt  '));
 const size=a=>a.reduce((v,x)=>v+x.buf.length,0),vs=size(samples),total=vs+size(audio);
 if(total>=4e9)throw Error('文件超过 4 GB，请分段导出');
 const mvhd=full('mvhd',0,zero(8),u32(rate),u32(dur),u32(65536),u16(256),zero(10),matrix,zero(24),u32(3));
 const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
 function track(v){
  const list=v?samples:audio,n=list.length,delta=v?rate/fps:aac?1024:1,count=v||aac?n:dur;
  const tkhd=full('tkhd',7,zero(8),u32(v?1:2),zero(4),u32(dur),zero(12),u16(v?0:256),zero(2),matrix,u32(v?w*65536:0),u32(v?h*65536:0));
  const mdhd=full('mdhd',0,zero(8),u32(rate),u32(count*delta),u16(21956),zero(2));
  const hdlr=full('hdlr',0,zero(4),str(v?'vide':'soun'),zero(12),str('Mulight\0'));
  const es=full('esds',0,new Uint8Array([3,25,0,2,0,4,17,64,21,0,6,0,0,2,238,0,0,2,238,0,5,2,17,144,6,1,2]));
  const entry=v?box('avc1',zero(6),u16(1),zero(16),u16(w),u16(h),u32(4718592),u32(4718592),zero(4),u16(1),zero(32),u16(24),u16(65535),box('avcC',cfg)):
   box(aac?'mp4a':'sowt',zero(6),u16(1),zero(8),u16(2),u16(16),zero(4),u32(rate*65536),aac?es:zero(0));
  const sizes=zero(n*4),view=new DataView(sizes.buffer),keys=[];
  list.forEach((x,i)=>{view.setUint32(i*4,x.buf.length);if(x.key)keys.push(u32(i+1))});
  const stbl=box('stbl',full('stsd',0,u32(1),entry),full('stts',0,u32(1),u32(count),u32(delta)),v?full('stss',0,u32(keys.length),...keys):zero(0),
   full('stsc',0,u32(1),u32(1),u32(count),u32(1)),full('stsz',0,u32(v||aac?0:4),u32(count),v||aac?sizes:zero(0)),full('stco',0,u32(1),u32(ftyp.length+8+(v?0:vs))));
  const minf=box('minf',v?full('vmhd',1,zero(8)):full('smhd',0,zero(4)),dinf,stbl);
  const priming=v||!aac?0:Math.min(count*delta-dur,Math.max(0,Math.round(-audio[0].ts*rate/1e6)));
  const edts=v?zero(0):box('edts',full('elst',0,u32(1),u32(dur),u32(priming),u32(65536)));
  return box('trak',tkhd,edts,box('mdia',mdhd,hdlr,minf))
 }
 const moov=box('moov',mvhd,track(true),track(false));
 return new Blob([ftyp,u32(total+8),str('mdat'),...samples.map(x=>x.buf),...audio.map(x=>x.buf),moov],{type:aac?'video/mp4':'video/quicktime'})
}
const audible=c=>!doc.tracks[c.l].mute&&(!doc.tracks.some(t=>t.solo)||doc.tracks[c.l].solo);
async function mixOffline(frames){
 const count=frames*48000/fps;
 if(count>48000*1800)throw Error('请将长片分段导出，每段不超过 30 分钟');
 const ctx=new OfflineAudioContext(2,count,48000);
 for(const c of doc.clips){
  if(!c.l||!audible(c))continue;
  const a=assets.get(c.file);if(a.audio?.stream)throw Error('大文件原声未解码，请单独导入音频并静音该轨，或同步到剪映导出');
  const src=ctx.createBufferSource(),amp=ctx.createGain();src.buffer=a.audio;src.connect(amp);amp.connect(ctx.destination);
  const at=t=>Math.pow(10,c.db/20)*Math.max(0,Math.min(1,c.fi?t/c.fi:1,c.fo?(c.d-t)/c.fo:1));
  amp.gain.setValueAtTime(at(0),c.at);
  for(const t of [c.fi,c.d-c.fo,c.fi+c.fo>c.d?c.d*c.fi/(c.fi+c.fo):c.d,c.d].sort((a,b)=>a-b))if(t>0&&t<=c.d)amp.gain.linearRampToValueAtTime(at(t),c.at+t);
  src.playbackRate.value=rateOf(c);src.start(c.at,c.off,c.d*rateOf(c))
 }
 return ctx.startRendering()
}
function pcm16(audio){
 const n=audio.length,b=new Int16Array(n*2);
 for(let j=0;j<2;j++){const s=audio.getChannelData(Math.min(j,audio.numberOfChannels-1));for(let i=0;i<n;i++)b[i*2+j]=Math.round(cap(s[i],-1,1)*32767)}
 return b
}
async function encodeMix(audio){
 const conf={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000};
 if(typeof AudioEncoder==='undefined'||!(await AudioEncoder.isConfigSupported(conf)).supported)return {list:[{buf:new Uint8Array(pcm16(audio).buffer)}],aac:false};
 const list=[];let failure;
 const enc=new AudioEncoder({output:c=>{const buf=new Uint8Array(c.byteLength);c.copyTo(buf);list.push({ts:c.timestamp,buf})},error:e=>failure=e});
 try{
  enc.configure(conf);
  for(let i=0;i<audio.length;i+=1024){
   const data=new Float32Array(2048);audio.copyFromChannel(data.subarray(0,1024),0,i);audio.copyFromChannel(data.subarray(1024),1,i);
   const f=new AudioData({format:'f32-planar',numberOfChannels:2,numberOfFrames:1024,sampleRate:48000,timestamp:Math.round(i*1e6/48000),data});
   enc.encode(f);f.close();if(enc.encodeQueueSize>120)await new Promise(r=>setTimeout(r,4));if(failure)throw failure
  }
  await enc.flush();if(failure||!list.length)throw failure||Error('音轨编码失败');return {list,aac:true}
 }finally{if(enc.state!=='closed')enc.close()}
}
async function exportOffline({w,h}){
 if(!canEncode())return issue('此环境无法逐帧导出','请在最新版桌面 Chrome 或 Edge 中打开工程。');
 stop();const before=pos,n=Math.round(len*fps),samples=[];
 let cfg,failure,enc,cancel=false,bytes=0;
 try{
  wait('准备导出 '+w+' × '+h,'正在渲染多轨混音');$('abort').hidden=false;$('abort').onclick=()=>cancel=true;
  const conf={codec:w*h>2100000?'avc1.420034':'avc1.42002a',width:w,height:h,framerate:fps,bitrate:cap(w*h*6,4000000,58000000),latencyMode:'realtime',avc:{format:'avc'},hardwareAcceleration:'prefer-software'};
  if(!(await VideoEncoder.isConfigSupported(conf)).supported)delete conf.hardwareAcceleration;
  if(!(await VideoEncoder.isConfigSupported(conf)).supported)throw Error('当前设备不支持所选 H.264 分辨率，请换用桌面 Chrome 或剪映导出');
  const audio=await encodeMix(await mixOffline(n));if(cancel)return;
  enc=new VideoEncoder({output:(c,m)=>{
   if(m?.decoderConfig?.description)cfg=new Uint8Array(m.decoderConfig.description);
   const buf=new Uint8Array(c.byteLength);c.copyTo(buf);bytes+=buf.length;samples.push({buf,key:c.type==='key',ts:c.timestamp})
  },error:e=>failure=e});enc.configure(conf);
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';
  for(let i=0;i<n;i++){
   if(cancel)return;if(failure)throw failure;
   pos=i/fps;const c=picture();g.fillStyle='#000';g.fillRect(0,0,w,h);
   if(c){
    const v=assets.get(c.file).v,t=cap(srcAt(c,pos-c.at)+.00001,0,v.duration-.001);v.pause();
    if(Math.abs(v.currentTime-t)>.0001||v.seeking){const ready=mounted(v,'seeked',20000);v.currentTime=t;await ready}
    const r=Math.min(w/v.videoWidth,h/v.videoHeight),dw=v.videoWidth*r,dh=v.videoHeight*r;g.drawImage(v,(w-dw)/2,(h-dh)/2,dw,dh)
   }
   overlay(g,pos);
   const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
   try{enc.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
   while(enc.encodeQueueSize>3&&!failure&&!cancel)await new Promise(r=>setTimeout(r,5));
   if(bytes>1900000000)throw Error('编码数据超过 1.9 GB，请分段导出');
   if(i%4===0)wait('逐帧导出 '+w+' × '+h,'第 '+(i+1)+' / '+n+' 帧 · H.264 + '+(audio.aac?'AAC':'PCM'),(i+1)/n)
  }
  await enc.flush();if(cancel)return;
  if(failure||!cfg||samples.length!==n||samples.some((x,i)=>x.ts!==Math.round(i*1e6/fps)))throw failure||Error('视频帧校验未通过');
  const blob=movie(samples,cfg,w,h,audio.list,audio.aac);
  const saveName=title()+'-'+w+'x'+h+(audio.aac?'.mp4':'.mov');
  saveAs(blob,saveName);window.dispatchEvent(new CustomEvent('mulight-export-ready',{detail:{blob,name:saveName}}));tell('已生成 '+w+' × '+h+' · '+n+' 帧')
 }catch(e){if(!cancel)issue('未导出成片',e.message)}
 finally{if(enc&&enc.state!=='closed')enc.close();done();lastVideo='';seek(before)}
}
