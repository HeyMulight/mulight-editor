'use strict';
(async()=>{
 const post=(path,body)=>fetch(path,{method:'POST',body});
 try{
  const task=JSON.parse($('project').textContent);
  if(task.op==='analyze'){
   const buf=new Uint8Array(await(await fetch('frames')).arrayBuffer());
   const audio=task.audio?beats(new Float32Array(await(await fetch('sound')).arrayBuffer()),16000):{hits:[],bpm:null};
   const n=64*36*3,frames=[];let prev;
   for(let i=0;i<buf.length;i+=n){
    const f=sample(buf.subarray(i,i+n),i/n/task.info.fps,prev);prev=f;
    const {gray,bins,...stats}=f;frames.push(stats);
   }
   await post('result',JSON.stringify(sanitized(analyzeRows(task.info,frames,audio,task.threshold))));
  }else if(task.op==='make'){
   const t=sanitized(task.template),d=fromTemplate(t,task.ids,task.titles);
   d.name=task.name;d.hits=t.hits;d.bpm=t.bpm;
   await post('result',JSON.stringify(validate(d)));
  }else{
   doc=await unpack(task.project);
   await document.fonts.ready;
   if(task.op==='validate'){await post('result',JSON.stringify({duration:duration(),shots:starts(),layers:doc.scenes.map(s=>s.layers.length)}));return}
   if(task.op==='render'){
    const result=await encode(doc,()=>{},()=>false);
    await post('result',result);
   }else throw Error('未知操作');
  }
 }catch(e){await post('error',String(e.message||e))}
})();
