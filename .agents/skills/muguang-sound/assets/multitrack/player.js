let origin=0,epoch=0,nodes=[],ticker=0,activeVideo=null,lastVideo='';
function clock(){
 $('now').textContent=tc(pos);$('end').textContent='/ '+tc(len);$('needle').style.left=(startX()+pos*scale)+'px';$('needle').hidden=pos*scale<tracks.scrollLeft-.25;actions()
}
tracks.addEventListener('scroll',()=>{if($('needle'))$('needle').hidden=pos*scale<tracks.scrollLeft-.25});
function drawFrame(v){
 const width=dim.width,height=dim.height;pen.fillStyle='#000';pen.fillRect(0,0,width,height);
 if(!v||v.readyState<2||!v.videoWidth)return overlay(pen,pos);
 const scale=Math.min(width/v.videoWidth,height/v.videoHeight),w=v.videoWidth*scale,h=v.videoHeight*scale;
 pen.drawImage(v,(width-w)/2,(height-h)/2,w,h);overlay(pen,pos)
}
function picture(){let t=pos===len?Math.max(0,len-.001):pos;return doc.clips.find(c=>!c.l&&t>=c.at-.00005&&t<c.at+c.d-.00001)}
function paint(){
 const c=picture(),v=c?assets.get(c.file).v:null;
 if(activeVideo!==v){activeVideo?.pause();activeVideo=v}
 if(!c){lastVideo='';drawFrame(null);return}
 if(v.playbackRate!==rateOf(c))v.playbackRate=rateOf(c);
 const t=Math.min(v.duration-.001,Math.max(0,srcAt(c,pos-c.at)));
 if(lastVideo!==c.id||Math.abs(v.currentTime-t)>(playing?.125:.008)){
  if(Math.abs(v.currentTime-t)>.005)v.currentTime=t;
  lastVideo=c.id;v.onseeked=()=>{if(v===activeVideo)drawFrame(v)}
 }
 if(playing&&v.paused&&!v.ended)v.play().catch(()=>{});
 if(v.readyState>=2)drawFrame(v)
}
function stop(){
 playing=false;epoch++;activeVideo?.pause();cancelAnimationFrame(ticker);
 for(const node of nodes){try{node.stop()}catch{}try{node.disconnect()}catch{}}
 nodes=[];$('play').innerHTML=icon('play')
}
function seek(t){stop();pos=cap(round(t),0,len);paint();clock()}
function schedule(start){
 const solo=doc.tracks.some(k=>k.solo);
 for(const c of doc.clips){
  const a=assets.get(c.file),track=doc.tracks[c.l];
  if(!c.l||!a.audio||track.mute||solo&&!track.solo||c.at+c.d<=pos)continue;
  const offset=Math.max(0,pos-c.at),when=start+Math.max(0,c.at-pos),d=Math.min(c.d-offset,(a.audio.duration-c.off)/rateOf(c)-offset);
  if(d<=0)continue;
  const amp=ctx.createGain();amp.connect(bus);
  const gain=Math.pow(10,c.db/20),envelope=t=>gain*Math.max(0,Math.min(1,c.fi?t/c.fi:1,c.fo?(c.d-t)/c.fo:1));
  amp.gain.setValueAtTime(envelope(offset),when);
  const times=[c.fi,c.d-c.fo,c.fi+c.fo>c.d?c.d*c.fi/(c.fi+c.fo):c.d,c.d];
  for(const t of times.sort((x,y)=>x-y))if(t>offset&&t<=c.d)amp.gain.linearRampToValueAtTime(envelope(t),when+t-offset);
  if(a.audio.stream){
   const el=new Audio(a.url);el.preload='auto';el.playbackRate=rateOf(c);el.preservesPitch=false;el.currentTime=srcAt(c,offset);
   const src=ctx.createMediaElementSource(el);src.connect(amp);
   const startTimer=setTimeout(()=>{el.currentTime=srcAt(c,offset+Math.max(0,ctx.currentTime-when));el.play().catch(()=>tell('音轨播放失败，请检查文件编码'))},Math.max(0,(when-ctx.currentTime)*1000));
   const stopTimer=setTimeout(()=>el.pause(),Math.max(0,(when+d-ctx.currentTime)*1000));
   nodes.push({stop(){clearTimeout(startTimer);clearTimeout(stopTimer);el.pause();el.removeAttribute('src');el.load()},disconnect(){src.disconnect();amp.disconnect()}})
  }else{
   const src=ctx.createBufferSource();src.buffer=a.audio;src.connect(amp);
   src.playbackRate.value=rateOf(c);src.start(when,srcAt(c,offset),d*rateOf(c));nodes.push(src)
  }
 }
}
async function play(){
 if(!len||playing)return;
 if(pos>=len-.002)pos=0;
 startAudio();const token=++epoch;await ctx.resume();
 if(token!==epoch)return;
 paint();
 if(activeVideo?.seeking)await mounted(activeVideo,'seeked',2200).catch(()=>{});
 if(epoch!==token)return;
 playing=true;$('play').innerHTML=icon('pause');
 const lead=.035;origin=ctx.currentTime+lead-pos;schedule(origin+pos);
 function tick(){
  if(!playing||epoch!==token)return;
  pos=cap(ctx.currentTime-origin,0,len);paint();clock();follow();
  if(rec)$('progress').value=pos/len;
  if(pos>=len){stop();if(rec?.state==='recording')rec.stop();return}
  ticker=requestAnimationFrame(tick)
 }
 tick()
}
$('play').onclick=()=>playing?stop():play().catch(e=>{stop();tell('无法播放 · '+e.message)});
$('prev').onclick=()=>{seek(pos-1/fps);follow()};$('next').onclick=()=>{seek(pos+1/fps);follow()};
$('monitor').onclick=()=>$('play').click();
$('export').onclick=async()=>{
 if(!doc.clips.some(c=>c.l===0)||busy)return;
 const size=outputSize();if(doc.quality===2160||canEncode())return exportOffline(size);
 if(!window.MediaRecorder||!dim.captureStream)return tell('浏览器不支持录制，请使用新版 Chrome 或 Edge');
 const mime=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(v=>MediaRecorder.isTypeSupported(v));
 if(!mime)return tell('此浏览器无法导出视频');
 const ext=mime.includes('mp4')?'mp4':'webm',old=pos,chunks=[];
 let cancelled=false,target,stream;
 function clean(){
  if(target)try{bus.disconnect(target)}catch{}
  if(stream)stream.getTracks().forEach(t=>t.stop());
  stop();rec=null;done();render();seek(old)
 }
 try{
  dim.width=size.w;dim.height=size.h;seek(0);startAudio();await ctx.resume();
  wait('正在导出 '+ext.toUpperCase(),'按实际时长录制，请保持窗口在前台。');
  if(activeVideo?.seeking)await mounted(activeVideo,'seeked',3000);
  paint();target=ctx.createMediaStreamDestination();bus.connect(target);
  stream=dim.captureStream(fps);stream.addTrack(target.stream.getAudioTracks()[0]);
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:9000000,audioBitsPerSecond:192000});
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  rec.onerror=()=>{cancelled=true;tell('编码失败，请切换浏览器再试');clean()};
  rec.onstop=()=>{if(!cancelled&&chunks.length){saveAs(new Blob(chunks,{type:mime}),title()+'.'+ext);tell('已生成 '+ext.toUpperCase()+' 视频')}clean()};
  $('abort').hidden=false;$('abort').onclick=()=>{cancelled=true;if(rec?.state==='recording')rec.stop();stop()};
  rec.start(1000);await play()
 }catch(e){cancelled=true;if(rec?.state==='recording')rec.stop();clean();tell('导出未完成 · '+e.message)}
};
document.addEventListener('keydown',e=>{
 if(busy||$('creator').open||$('toolbox').open||$('muLayers').open||$('confirm').open||e.target.matches('input,select,textarea')||e.altKey)return;
 const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
 const action=mod?({z:e.shiftKey?'redo':'undo',y:'redo',s:'save',d:'copy',o:'open'})[key]:({' ':'play',s:'split',delete:'remove',backspace:'remove',arrowleft:'prev',arrowright:'next',home:'home',escape:'esc'})[key];
 if(!action)return;e.preventDefault();
 if(action==='home')seek(0);else if(action==='esc'){if(drag)finishDrag(true);else if(playing)stop();else select('')}else $(action).click()
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec){$('abort').click();tell('已停止导出，请保持窗口在前台以免丢帧')}});
// The local Codex host and its srcdoc share an origin. Switch views in place.
let voiceDraft=null;
window.mulightView=view=>{
 const box=$('toolbox'),voice=box.open&&$('vscript');
 if(busy||rec||drag||$('confirm').open||$('muLayers').open||$('wait').open||(box.open&&!voice))return false;
 stop();$('vlisten')?.pause();
 if(view==='voice'&&!voice){
  voiceRoom(voiceDraft?.pid===doc.pid?voiceDraft.text:'');
  voiceDraft=null
 }
 if(view==='new'&&voice){
  voiceDraft={pid:doc.pid,text:voice.value};
  closeTool()
 }
 return true
};
$('toolbox').addEventListener('close',()=>{
 if(!$('toolbox').open&&$('vscript'))parent.postMessage({kind:'mulight-voice-closed'},'*')
});
window.addEventListener('message',e=>{if(e.source!==parent)return;
 if(e.data?.kind==='load-mulight-file'&&e.data.file instanceof File)openFile(e.data.file);
 if(e.data?.kind==='show-voices')voiceRoom();
 if(e.data?.kind==='load-new-media')addFiles(e.data.files);
 if(e.data?.kind==='request-close')$('back').click()
});
$('voices').onclick=()=>voiceRoom();initTools();render();changed(false);parent.postMessage({kind:'mulight-ready'},'*');

