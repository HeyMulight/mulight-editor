// Build an audio-only view of an ordinary interleaved MOV/MP4 for Web Audio.
// Copy the movie index, never the full video. Fragmented files use the streaming path.
async function movieAudio(file){
 const type=(v,i)=>String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+i,4));
 const check=x=>{if(!x)throw Error('无法独立索引此音频')};
 const sizeAt=(v,i)=>v.getUint32(i)===1?Number(v.getBigUint64(i+8)):v.getUint32(i);
 let moov;
 for(let p=0;p+8<=file.size;){
  const b=new DataView(await file.slice(p,p+16).arrayBuffer()),s=sizeAt(b,0);check(s>=8&&p+s<=file.size);
  if(type(b,4)==='moov'){check(s<32000000);moov=new DataView(await file.slice(p,p+s).arrayBuffer());break}
  p+=s
 }
 check(moov);
 const u=i=>moov.getUint32(i);
 function boxes(start){
  const list=[],end=start+sizeAt(moov,start);check(end<=moov.byteLength);
  for(let i=start+(u(start)===1?16:8);i+8<=end;){
   const n=sizeAt(moov,i);check(n>=8&&i+n<=end);list.push({key:type(moov,i+4),i});i+=n
  }
  return list
 }
 const get=(p,k)=>{const b=boxes(p).find(x=>x.key===k);check(b);return b.i};
 check(!boxes(0).some(b=>b.key==='mvex'));
 let index;
 for(const t of boxes(0).filter(x=>x.key==='trak')){
  const mdia=get(t.i,'mdia'),kind=type(moov,get(mdia,'hdlr')+16);
  if(kind==='soun'&&!index)index=get(get(mdia,'minf'),'stbl');
  else moov.setUint32(t.i+4,0x66726565)
 }
 if(!index)return null;
 const tbl=boxes(index).find(x=>x.key==='stco'||x.key==='co64');check(tbl);
 const wide=tbl.key==='co64',count=u(tbl.i+12),stsc=get(index,'stsc'),stsz=get(index,'stsz'),unit=u(stsz+12),rows=u(stsc+12),samples=u(stsz+16);
 check(rows&&count&&count<=200000&&samples<=10000000);
 const ftyp=new Uint8Array([0,0,0,20,102,116,121,112,77,52,65,32,0,0,0,0,105,115,111,109]),mdat=new DataView(new ArrayBuffer(8));mdat.setUint32(4,0x6d646174);
 let r=0,s=0,offset=ftyp.byteLength+moov.byteLength+8;
 const chunks=[];
 for(let i=0;i<count;i++){
  const p=tbl.i+16+i*(wide?8:4),at=wide?Number(moov.getBigUint64(p)):u(p);
  if(r+1<rows&&u(stsc+16+(r+1)*12)===i+1)r++;
  const n=u(stsc+20+r*12);check(n>0&&s+n<=samples);
  let size=unit*n;if(!unit)for(let j=s;j<s+n;j++)size+=u(stsz+20+j*4);
  check(at+size<=file.size&&offset+size<300*1024*1024);
  if(wide)moov.setBigUint64(p,BigInt(offset));else moov.setUint32(p,offset);
  chunks.push(file.slice(at,at+size));offset+=size;s+=n
 }
 check(s===samples);mdat.setUint32(0,offset-ftyp.length-moov.byteLength);
 const b=new Blob([ftyp,moov,mdat,...chunks],{type:'audio/mp4'});
 return startAudio().decodeAudioData(await b.arrayBuffer())
}
