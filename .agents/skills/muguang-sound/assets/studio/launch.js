;(function(){
 const style=document.createElement('style');style.textContent='#ml6{width:100vw;height:100dvh;max-width:none;max-height:none;border:0;background:#101215;padding:0;border-radius:0;overflow:hidden}#ml6 iframe{border:0;width:100%;height:100%;display:block}#mlOpen6{background:#252629;color:#f2efec;border-color:#43444a}.identity{min-width:0}.pname{max-width:20vw;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}.topright{flex-shrink:0}@media(max-width:1350px){.pname,.identity .tag,.identity>.sep{display:none}}@media(max-width:1060px){.topright{gap:3px}.topright button{padding:5px 7px}.topright button span{display:none}}@media(max-width:900px){header{height:auto;flex-wrap:wrap;gap:6px;padding:7px}.topright{flex-shrink:1;flex-wrap:wrap}}';
 document.head.append(style);
 const button=document.createElement('button'),panel=document.createElement('dialog');
 button.id='mlOpen6';button.textContent='分层工具';button.title='V6.0 参考片拆解和动态图层';
 $('mlReview').before(button);panel.id='ml6';document.body.append(panel);
 let child,activeURL;const original='media/picture.mp4';
 button.onclick=()=>{
  pause();if(!child){child=document.createElement('iframe');child.title='沐光 6.0 代码视频';child.allow='fullscreen';child.srcdoc=new TextDecoder().decode(bytes('/*STUDIO64*/'));panel.append(child)}
  panel.showModal();
 };
 panel.oncancel=e=>{e.preventDefault();child?.contentWindow?.document?.getElementById('back')?.click()};
 window.mulight6Close=()=>panel.close();
 window.mulight6Timing=()=>{
  const v=seed.video,cuts=[0,...(v.shots||[]),v.frames];
  return {format:'MU6-TEMPLATE',width:v.width,height:v.height,fps:v.fps,hits:seed.data.clips.filter(c=>c.tr===2&&!c.mute).map(c=>(c.s+c.mark)/hz),
   shots:cuts.slice(1).map((b,i)=>({duration:+((b-cuts[i])/v.fps).toFixed(6),direction:'none',transition:'cut',bg:'#15202a',zone:'bottom',accent:'#c6fa73'}))};
 };
 const reset=document.createElement('button');reset.textContent='还原 V1';reset.style.display='none';button.after(reset);
 reset.onclick=()=>{pause();v.src=original;v.muted=true;v.load();URL.revokeObjectURL(activeURL);activeURL=null;reset.style.display='none';jump(0);button.textContent='模板 · 代码视频'};
 window.mulight6Preview=async(blob,len)=>{
  if(Math.abs(len-duration)>.05)throw Error('当前时间线为 '+duration.toFixed(3)+' 秒，请先匹配时长或单独导出');
  pause();if(activeURL)URL.revokeObjectURL(activeURL);activeURL=URL.createObjectURL(blob);
  v.src=activeURL;v.muted=true;v.load();jump(0);reset.style.display='';button.textContent='代码视频 · 试放';toast('临时试放 · 原剪映工程未变。保存代码工程后可由 Codex 写回。');
 };
 if(location.hash==='#studio6')button.click();
})();
