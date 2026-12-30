// A rate maps timeline seconds to original source seconds. Never change the global clock.
const rateOf=c=>c.rate??1,srcAt=(c,t)=>c.off+t*rateOf(c);
function cutPair(c){
 return doc.clips.find(k=>k.l===0&&k!==c&&Math.abs(k.at-c.at-c.d)<.00001)
}
function retime(c,request,roll=false){
 if(!c||c.l||busy||barrier(c))return;
 const next=roll&&cutPair(c);
 function reject(msg){tell(msg);inspect();return false}
 if(!Number.isFinite(request))return reject('请输入有效数字');
 if(roll&&(!next||blocked(next)||!Number.isInteger(request)))return reject('需要两个相邻且已解锁的镜头，移动量须为整帧');
 const delta=roll?request/fps:0,edge=c.at+c.d,zoneEnd=next?next.at+next.d:edge;
 const edits=[];
 for(const shot of next?[c,next]:[c]){
  const group=linked(shot);
  if(group.some(k=>k!==shot&&(k.l!==1||k.file!==shot.file||Math.abs(k.at-shot.at)>.00001||Math.abs(k.d-shot.d)>.00001)))return reject('音画关联异常，请先核对原声');
  const d=shot.d+(shot===c?delta:-delta),at=shot===c?c.at:shot.at+delta;
  if(d<1/fps-.000001)return reject('每个镜头至少保留一帧');
  const rate=roll?shot.d*rateOf(shot)/d:request;
  if(rate<.25||rate>4)return reject('倍率须在 0.25× 至 4× 之间');
  for(const k of group){
   const a=assets.get(k.file);
   if(k.off+d*rate>a.d+.00002)return reject('素材余量不足，最高约 '+(Math.floor((a.d-k.off)/d*100)/100)+'×。可使用下方的移动切点。');
   edits.push([k,{at,d,rate}])
  }
 }
 stop();
 saveHistory();
 for(const [k,v] of edits){Object.assign(k,v);normalize(k)}
 pos=roll?edge+delta:c.at;lastVideo='';render();follow();
 const n=doc.clips.filter(x=>x.l===3&&x.at<zoneEnd&&x.at+x.d>c.at).length;
 tell('后续镜头与配乐位置未动'+(n?' · 请复核区间内 '+n+' 条音效':''));
 return true
}
function speedFields(c){
 const next=cutPair(c),r=+rateOf(c).toFixed(6);
 return '<label>固定时长变速 / 倍<input type="number" id="m-rate" min="0.25" max="4" step="any" value="'+r+'"></label>'+
 (next?'<div class="row"><label>移动切点 / 帧<input id="rollFrames" type="number" step="1" value="0"></label><button type="button" id="rollCut" style="align-self:end">应用</button></div><small>正数延长本镜，等量缩短下一镜。保留两段源范围。</small>':'')+
 '<p>音乐与独立音效保持原位。'+(c.link?'关联原声随画面变速。':'')+'请复核镜头内部动作。</p>'
}
function bindSpeed(c){
 $('m-rate').onchange=e=>retime(c,e.target.valueAsNumber);
 if($('rollCut'))$('rollCut').onclick=()=>retime(c,$('rollFrames').valueAsNumber,true)
}
