// Single, silent AVC track for V1. Audio tracks are retained in the parent editor.
function saveAs(name,blob){
 const a=document.createElement('a'),url=URL.createObjectURL(blob);
 a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const jsonFile=(name,data)=>saveAs(name+'.json',new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
function mux(samples,cfg,w,h,fps){
 const zero=n=>new Uint8Array(n),str=s=>new TextEncoder().encode(s);
 const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]),u16=n=>new Uint8Array([n>>>8,n]);
 const join=(...arr)=>{const buf=zero(arr.reduce((sum,x)=>sum+x.byteLength,0));let i=0;for(const a of arr){buf.set(a,i);i+=a.byteLength}return buf};
 const box=(kind,...a)=>{const payload=join(...a);return join(u32(8+payload.length),str(kind),payload)};
 const full=(kind,n,...a)=>box(kind,u32(n),...a);
 const rate=120000,delta=Math.round(rate/fps),count=samples.length,dur=count*delta;
 const matrix=join(u32(65536),zero(12),u32(65536),zero(12),u32(1073741824));
 const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'));
 const size=samples.reduce((v,x)=>v+x.buf.length,0);
 check(size<1700000000,'画面过长，请分段导出');
 const mvhd=full('mvhd',0,zero(8),u32(rate),u32(dur),u32(65536),u16(256),zero(10),matrix,zero(24),u32(2));
 const tkhd=full('tkhd',7,zero(8),u32(1),zero(4),u32(dur),zero(16),matrix,u32(w*65536),u32(h*65536));
 const mdhd=full('mdhd',0,zero(8),u32(rate),u32(dur),u16(21956),zero(2));
 const hdlr=full('hdlr',0,zero(4),str('vide'),zero(12),str('Mulight Video\0'));
 const avc1=box('avc1',zero(6),u16(1),zero(16),u16(w),u16(h),u32(4718592),u32(4718592),zero(4),u16(1),zero(32),u16(24),u16(65535),box('avcC',cfg));
 const stsd=full('stsd',0,u32(1),avc1),stts=full('stts',0,u32(1),u32(count),u32(delta));
 const stsc=full('stsc',0,u32(1),u32(1),u32(count),u32(1)),stco=full('stco',0,u32(1),u32(ftyp.length+8));
 const sizes=zero(count*4),view=new DataView(sizes.buffer),keys=[];
 samples.forEach((s,i)=>{view.setUint32(i*4,s.buf.length);if(s.key)keys.push(u32(i+1))});
 const stbl=box('stbl',stsd,stts,full('stss',0,u32(keys.length),...keys),stsc,full('stsz',0,u32(0),u32(count),sizes),stco);
 const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
 const minf=box('minf',full('vmhd',1,zero(8)),dinf,stbl);
 const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)));
 return new Blob([ftyp,u32(size+8),str('mdat'),...samples.map(s=>s.buf),moov],{type:'video/mp4'});
}
async function encode(d,notify,cancel){
 validate(d);
 check(typeof VideoEncoder!=='undefined','当前浏览器没有 WebCodecs，请在桌面 Chrome 或 Edge 打开，或使用 Skill 离线渲染。');
 const w=d.width,h=d.height,fps=d.fps,n=Math.round(duration(d)*fps);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const samples=[];let cfg,failure;
 const encoder=new VideoEncoder({output:(chunk,info)=>{
   if(info?.decoderConfig?.description)cfg=new Uint8Array(info.decoderConfig.description);
   const buf=new Uint8Array(chunk.byteLength);chunk.copyTo(buf);
   samples.push({buf,key:chunk.type==='key',pts:chunk.timestamp});
 },error:e=>failure=e});
 try{
  const config={codec:w*h>2100000||fps>30?'avc1.420034':'avc1.420029',width:w,height:h,framerate:fps,
   bitrate:clamp(Math.round(w*h*fps*.225),2500000,55000000),latencyMode:'realtime',avc:{format:'avc'},hardwareAcceleration:'prefer-software'};
  let yes=await VideoEncoder.isConfigSupported(config);
  if(!yes.supported){delete config.hardwareAcceleration;yes=await VideoEncoder.isConfigSupported(config)}
  check(yes.supported,'当前浏览器不支持此规格的 H.264 编码，可用桌面 Chrome 或 Skill 离线渲染');
  encoder.configure(config);
  for(let i=0;i<n;i++){
   check(!cancel(),'已取消导出');if(failure)throw failure;
   while(encoder.encodeQueueSize>5){await new Promise(ok=>setTimeout(ok,6));if(failure)throw failure}
   const t=i/fps;
   await syncMedia(t,d);draw(canvas,t,d);
   const frame=new VideoFrame(canvas,{timestamp:Math.round(1e6*t),duration:Math.round(1e6/fps)});
   try{encoder.encode(frame,{keyFrame:i%Math.round(2*fps)===0})}finally{frame.close()}
   if(i%5===0){notify(i/n);await new Promise(ok=>setTimeout(ok,0))}
  }
  await encoder.flush();if(failure)throw failure;
  check(cfg&&samples.length===n&&samples.every((x,i)=>!i||x.pts>samples[i-1].pts),'编码器丢帧或帧顺序错误，已中止导出');
  return mux(samples,cfg,w,h,fps);
 }finally{if(encoder.state!=='closed')encoder.close()}
}
