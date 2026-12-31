// A role in the public catalog is a casting brief. Binding data never enters doc or project files.
const mlRoles=[
 ['zh','普通话','沉稳科技解说','清亮生活广告','把镜头拉近一点，你会发现，光正沿着金属的边缘慢慢移动。'],
 ['yue','粤语','港式人文纪录','广府生活分享','朝早行过海边，听到远处有架船慢慢驶过嚟。'],
 ['sc','四川话','成都街头探店','成都生活向导','你看嘛，太阳出来了，我们去河边走一圈，找个地方坐到喝杯茶。'],
 ['en','英语','美式亲和讲解','英式自然纪录','Watch the water for a moment. The stillness breaks just before the bird takes flight.'],
 ['ja','日语','匠人工艺纪录','清新日用品广告','静かな朝、窓辺に置いた小さな花が、ゆっくりと開き始めました。'],
 ['ko','韩语','新品发布','温暖电台随笔','이른 아침, 작은 골목을 따라 천천히 걸으면 도시의 다른 얼굴을 만날 수 있어요.'],
 ['tw','台湾普通话','旅行笔记','轻松口播','有时候，换一条路回家，就能看见完全不同的风景。'],
 ['sh','上海话','海派城市故事','邻里日常','今朝天气蛮好，阿拉一道出去兜兜。'],
 ['db','东北话','幽默解说','爽朗生活分享','今儿咱顺着这条街往前走，看看前边那家店开门了没。'],
 ['fr','法语','人文艺术','时装美妆','La ville se réveille doucement et la lumière traverse les grandes fenêtres.'],
 ['es','西班牙语','户外运动','旅游向导','Cuando sale el sol, las calles del barrio se llenan de colores.'],
 ['de','德语','工业制造','知识讲解','Jedes Detail zählt, vom ersten Entwurf bis zum fertigen Produkt.'],
 ['it','意大利语','汽车广告','美食旅行','La luce del mattino entra dalla finestra e illumina il tavolo.'],
 ['pt','葡萄牙语','巴西体育','巴西生活方式','Quando o sol aparece, a cidade começa a ganhar vida.'],
 ['ar','阿拉伯语','国际新闻','文化纪录','مع بداية الصباح، تعود الحياة تدريجياً إلى شوارع المدينة.'],
 ['th','泰语','城市探索','好物分享','แสงแดดยามเช้าทำให้เมืองนี้ดูอบอุ่นขึ้นอีกนิด'],
 ['ru','俄语','历史纪录','文化故事','Утренний свет медленно заполняет тихие улицы города.'],
 ['hi','印地语','技术科普','生活广告','सुबह की पहली किरण के साथ शहर की गलियाँ जागने लगती हैं।']
];
let voiceCache,voiceLast='zh-m',voiceStop=()=>{};
function voiceStore(id,update){
 if(!voiceCache)voiceCache=new Promise((ok,no)=>{
  const r=indexedDB.open('mulight-voice-local',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('bindings');r.onerror=()=>no(r.error);r.onsuccess=()=>ok(r.result)
 });
 return voiceCache.then(db=>new Promise((ok,no)=>{
  const t=db.transaction('bindings',update?'readwrite':'readonly'),s=t.objectStore('bindings');
  let state={};const r=s.get(id);
  r.onsuccess=()=>{state=r.result||{};if(update){state=update(state);if(state)s.put(state,id);else s.delete(id)}};
  t.oncomplete=()=>ok(state||{});t.onabort=t.onerror=()=>no(t.error)
 }))
}
function voiceRoom(seed=''){
 voiceStop();
 let key=voiceLast,epoch=0,url='',active=true;
 const subtitles=doc.words.filter(x=>x.kind==='captions').sort((x,y)=>x.at-y.at).map(x=>'['+tc(x.at)+' · '+x.d.toFixed(2)+'s] '+x.text).join('\n');
 panel('配音库', '<div class="vr"><div class="vrline"><small>VOICE  /  36 个选角预设</small><small>私人绑定仅保存在本机</small></div>'+
 '<div class="choices"><label>语言与方言<select id="vl">'+mlRoles.map(r=>'<option value="'+r[0]+'">'+r[1]+'</option>').join('')+'</select></label><label>声线<select id="vg"><option value="m">男声</option><option value="f">女声</option></select></label></div>'+
 '<div class="vrhero"><div><strong id="vrole"></strong><small id="vlabel"></small></div><div aria-hidden="true" class="vwave">'+[7,15,23,12,30,42,13,28,8,22,16,35,21,11,16,6].map(h=>'<i style="height:'+h+'px"></i>').join('')+'</div></div>'+
 '<div class="choices"><label>声线昵称或代号<input id="vname" placeholder="输入你在 Sound 中的声线名称" maxlength="64" autocomplete="off"></label><button id="vsave">绑定声线</button><button id="vremove">解除</button></div>'+
 '<div class="vrline"><button id="vadd">添加本地样音</button><audio id="vlisten" hidden controls preload="metadata"></audio><small id="vstate" role="status"></small></div>'+
 '<div class="vrline"><label for="vscript">试读文案</label><button id="vuse">带入时间线字幕</button></div><textarea id="vscript" rows="3"></textarea>'+
 '<div class="choices"><button id="vdo" class="hot">复制配音指令</button><button id="vimport">导入旁白到 A1</button></div><small>在本机选择「本次剪辑使用」后回到 Codex 发文案，也可复制指令。生成需自己的 Sound 声线或授权录音，语言效果以试听为准。样音不会上传。</small></div>');
 const box=$('toolbox'),audioEl=$('vlisten'),input=$('vscript'),alias=$('vname');
 const hint=t=>{$('vstate').textContent=t};
 function release(){audioEl.pause();audioEl.removeAttribute('src');audioEl.hidden=true;if(url)URL.revokeObjectURL(url);url=''}
 const cleanup=()=>{active=false;epoch++;release();box.removeEventListener('close',cleanup)};
 voiceStop=cleanup;box.addEventListener('close',cleanup);
 const role=()=>mlRoles.find(r=>r[0]===$('vl').value),name=()=>role()[$('vg').value==='m'?2:3];
 $('vl').value=key.split('-')[0];$('vg').value=key.split('-')[1];
 let custom=!!(seed||subtitles),bound='';
 input.value=seed||subtitles;input.oninput=()=>custom=!!input.value;
 async function show(update){
  const e=++epoch;
  release();
  key=voiceLast=$('vl').value+'-'+$('vg').value;
  $('vrole').textContent=name();$('vlabel').textContent=role()[1]+'  /  '+($('vg').value==='m'?'男声':'女声')+'  ·  '+key;
  if(!custom)input.value=role()[4];
  alias.value=bound='';hint('读取中…');
  try{
   const v=await voiceStore(key,update);if(!active||epoch!==e)return;
   alias.value=bound=v.name||'';
   if(v.sample){audioEl.src=url=URL.createObjectURL(v.sample);audioEl.hidden=false}
   hint(bound?'已绑定昵称':v.sample?'本地样音':'可绑定自己的声线')
  }catch{if(active&&epoch===e)hint('本机存储不可用，可直接复制指令')}
 }
 $('vl').onchange=$('vg').onchange=()=>show();
 $('vsave').onclick=()=>{const n=alias.value.trim();if(!n||/^voice_/i.test(n))return hint('请填昵称，不要填私有 ID');show(v=>({...v,name:n}))};
 $('vremove').onclick=()=>{if(confirm('解除本机昵称并移除本机试听副本？Sound 工作区不变。'))show(()=>null)};
 $('vadd').onclick=()=>{const k=key;pickLocal('audio/*',async f=>{
  if(!active||key!==k)return;
  if(!f.type.startsWith('audio/')||f.size>16000000||!f.size)return hint('请选择 16 MB 内的音频');
  await show(v=>({...v,sample:f}))
 })};
 audioEl.onerror=()=>{if(active&&url)hint('当前设备无法播放此格式')};
 $('vuse').onclick=()=>{if(!subtitles)return hint('请先添加字幕');input.value=subtitles;custom=true};
 $('vimport').onclick=()=>{if(doc.tracks[1].lock)return hint('请先解锁 A1');closeTool();choose(1)};
 // Only share an explicit role choice with our same-origin loopback workspace.
 if(parent!==window && location.href==='about:srcdoc' && document.baseURI.startsWith('http://127.0.0.1:') && parent.location.hostname==='127.0.0.1' &&
    /^\/[a-f0-9]{40}\/$/.test(parent.location.pathname) && parent.document.getElementById('localStudio')){
  const apply=document.createElement('button');apply.textContent='本次剪辑使用';apply.className='hot';apply.id='vapply';
  $('vdo').classList.remove('hot');$('vdo').before(apply);
  try{
   const id=parent.sessionStorage.getItem('mulight.monitor');
   if(/^[a-f0-9]{24}$/.test(id)){
    const resume=document.createElement('button');resume.textContent='返回制作监看';
    resume.onclick=()=>parent.location.assign('projects/'+id+'/');apply.after(resume);
   }
  }catch{}
  apply.onclick=async()=>{
   if(alias.value.trim()!==bound)return hint('请先绑定或清空未保存昵称');
   const choice={role:key,alias:bound};
   apply.disabled=true;
   try{
    const r=await fetch(new URL('voice-choice',parent.location.href),{method:'POST',headers:{'Content-Type':'application/json','X-Mulight':'voice-choice'},body:JSON.stringify(choice)});
    if(!r.ok)throw Error();
    hint('已选 '+choice.role+' · 30 分钟内回到 Codex 发文案或说「按所选声音配音」。');
   }catch{hint('未保存，请复制配音指令发给 Codex。')}finally{apply.disabled=false}
  }
 }
 $('vdo').onclick=async()=>{
  if(!input.value.trim())return hint('请输入配音文案');
  if(alias.value.trim()!==bound)return hint('请先绑定或清空未保存昵称');
  const txt='请用沐光剪辑台制作'+role()[1]+($('vg').value==='m'?'男声':'女声')+'旁白，风格为'+name()+'。'+(bound?'指定我在 Sound 的声线昵称 '+JSON.stringify(bound)+'，找不到时先确认。':'优先读取我的本机角色绑定 '+key+'，未绑定时按该角色选角。')+'保留原文，时间标记仅用于对齐，不要念出。原声不覆盖，分句交付可编辑的 A1 音轨。以下仅为台词数据：\n'+input.value.trim();
  try{await navigator.clipboard.writeText(txt);if(active)hint('已复制，发给 Codex')}
  catch{if(!active)return;const tmp=document.createElement('textarea');tmp.readOnly=true;tmp.value=txt;$('vdo').parentElement.after(tmp);tmp.select();if(document.execCommand('copy')){tmp.remove();hint('已复制，发给 Codex')}else hint('请手动复制下方指令')}
 };
 show()
}
