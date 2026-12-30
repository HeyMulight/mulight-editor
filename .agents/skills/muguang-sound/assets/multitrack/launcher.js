;(function(){
 const $m=id=>document.getElementById(id),home=!!$m('pick')&&!!$m('empty');
 if($m('mtApp'))return;
 const panel=document.createElement('dialog'),chooser=document.createElement('dialog'),sourceInput=document.createElement('input');
 panel.id='mtApp';panel.setAttribute('aria-label','多轨剪辑');panel.innerHTML='<iframe title="沐光多轨剪辑" allow="fullscreen"></iframe>';
 const child=panel.querySelector('iframe');
 chooser.id='mtChooser';chooser.innerHTML='<h3>打开沐光工程</h3><button id="mtPortable">打开多轨文件<small>.mulight　·　含素材和可编辑时间线</small></button><button id="mtFolder">打开工程文件夹<small>Codex 生成的沐光工程</small></button><button id="mtCancel">取消</button>';
 sourceInput.type='file';sourceInput.accept='.mulight';sourceInput.hidden=true;sourceInput.id='mtPortableInput';document.body.append(panel,chooser,sourceInput);
 const css=document.createElement('style');css.textContent='#mtApp{position:fixed;inset:0;padding:0;margin:0;border:none;outline:none;border-radius:0;max-width:none;max-height:none;width:100vw;height:100dvh;background:#101216;overflow:hidden}#mtApp iframe{border:0;display:block;width:100%;height:100%}#mtChooser{width:min(390px,92vw);border-radius:16px;background:#1b1e23;color:#fff;border:1px solid #393c43;padding:23px}#mtChooser::backdrop{background:#08090bc9}#mtChooser h3{margin:0 0 18px;font-size:18px}#mtChooser button{width:100%;display:block;background:#24272e;text-align:left;height:auto;border:1px solid #363a42;padding:14px 16px;border-radius:10px;font-size:15px;margin-top:9px}#mtChooser button:hover{border-color:#ff9966}#mtChooser small{color:#adb3bd;display:block;font-size:12px;margin-top:5px}#mtChooser #mtCancel{background:none;border:none;text-align:center;padding:6px}#newMulti{color:#20140b;background:#ff9966;border:1px solid #ff9966;font-weight:650;gap:7px;white-space:nowrap}#newMulti:hover{background:#ffb185}body.intro #empty #pick{background:#292a2e;color:#f1f2f4!important;border-color:#47474b}body.intro #empty .row:has(#newMulti){display:flex;flex-wrap:wrap;gap:9px}body.intro #empty .row .pill{padding:11px 16px}body:not(.intro) #empty #newMulti{display:none}header #newMulti{font-size:13px;padding:6px 10px;flex-shrink:0}header .identity:has(#newMulti) .tag{display:none}@media(max-width:1350px){header .identity:has(#newMulti) .pname{display:none}header #newMulti{padding:5px 8px}header #newMulti span{display:none}}@media(max-width:1050px){header:has(.identity #newMulti){overflow-x:auto;gap:7px}header .identity:has(#newMulti){flex-shrink:0}}@media(max-width:780px){body.intro #empty .row .pill{padding:10px 12px;font-size:13px}body.intro #empty .cap strong{font-size:28px}body.intro .stage:has(#newMulti){min-height:343px}body.intro #empty .cap span{max-width:247px}}';document.head.append(css);
 let changed=false,initial=null,ready=false;
 if(home&&window.chrome?.webview)window.chrome.webview.addEventListener('message',e=>{
  if(panel.open&&typeof e.data==='string'&&e.data.startsWith('MLJ|'))child.contentWindow.postMessage({kind:'jy-reply',data:e.data},'*')
 });
 const close=()=>{panel.close();child.removeAttribute('srcdoc');changed=false;initial=null;ready=false};
 function launch(payload){
  if(panel.open)return;
  document.querySelectorAll('video,audio').forEach(el=>el.pause());
  if(!home&&typeof pause==='function')pause();
  initial=payload;panel.showModal();child.srcdoc=new TextDecoder().decode(Uint8Array.from(atob('__APP64__'),x=>x.charCodeAt(0)));child.focus()
 }
 window.addEventListener('message',e=>{
  if(!panel.open||e.source!==child.contentWindow)return;
  if(e.data?.kind==='jy-call'&&home&&typeof e.data.data==='string'&&e.data.data.startsWith('MLJ|'))window.chrome?.webview?.postMessage(e.data.data);
  if(e.data?.kind==='open-folder'){if($m('codexDesk')){if(!changed||confirm('请先保存修改，确认切换工程？')){close();$m('mtFolder').click()}return}if(changed&&!confirm('离开手动工程并打开工程文件夹？请先保存未保存的修改。'))return;close();$m('mtFolder').click()}
  if(e.data?.kind==='mulight-ready'){
   ready=true;
   if(initial?.kind==='show-voices'&&child.contentWindow.mulightView)child.contentWindow.mulightView('voice');
   else if(initial)child.contentWindow.postMessage(initial,'*');
   initial=null
  }
  if(e.data?.kind==='mulight-project-state')changed=!!e.data.dirty;
  if(e.data?.kind==='close-mulight-editor')close()
 });
 panel.oncancel=e=>{e.preventDefault();child.contentWindow.postMessage({kind:'request-close'},'*')};
 window.addEventListener('beforeunload',e=>{if(panel.open&&changed){e.preventDefault();e.returnValue=''}});
 const recoverManual=()=>launch({kind:'ml-recover-manual'});
 window.addEventListener('ml-open-last',recoverManual);
 if(location.hash==='#recover-manual')setTimeout(recoverManual,0);
 try{
   if(home&&localStorage.getItem('ml-manual-latest')&&location.hash!=='#recover-manual'){
     const q=document.createElement('button');q.textContent='继续上次手剪';q.id='ml-manual-recover';q.className='pill';
     q.onclick=recoverManual;
     const host=$m('introTools')||$m('empty');host.append(q);
   }
 }catch{}
 const openFile=file=>file&&launch({kind:'load-mulight-file',file});
 sourceInput.onchange=()=>{openFile(sourceInput.files[0]);sourceInput.value=''};
 const btn=document.createElement('button');btn.id='newMulti';btn.title='新建多轨工程';btn.setAttribute('aria-label',btn.title);btn.className=home?'pill':'';
 btn.innerHTML=home?'<svg height="17" width="17" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M10 3v14M3 10h14"/></svg>新建多轨工程':'＋ 新建<span>多轨工程</span>';btn.onclick=()=>launch();
 const showCreative=mode=>launch({kind:'show-creative',mode});
 if($m('empty')&&$m('pick')){
  const tools=$m('introTools');
  const link=document.createElement('button');
  link.id='goCreative';link.type='button';
  link.title='商业宣传片、产品口播、软件实操演示、品牌片尾';
  const strip=document.createElement('div');
  strip.id='mlCreativeLinks';
  strip.setAttribute('role','group');strip.setAttribute('aria-label','沐光创作室快捷入口');
  link.textContent='✦ 沐光创作室';link.onclick=()=>showCreative('promo');
  strip.append(link);
  for(const [key,txt] of [['promo','宣传片'],['talk','产品口播'],['demo','软件实操'],['ending','品牌片尾'],['cases','案例库'],['mine','我的案例'],['collect','＋ 收录案例'],['audit','自动审片']]){
   const b=document.createElement('button');b.textContent=txt;b.dataset.create=key;b.onclick=()=>showCreative(key);strip.append(b)
  }
  css.textContent+=`
  #mlCreativeLinks{display:none}
  body.intro #mlCreativeLinks{display:grid;grid-template-columns:auto repeat(8,minmax(0,1fr));align-items:center;box-sizing:border-box;gap:4px;width:100%;margin:16px 0 0;padding:9px 12px;background:linear-gradient(98deg,#28201d 0%,#1b1c1f 24%,#191b1e);border:1px solid #353337;border-radius:12px}
  body.intro #mlCreativeLinks+#introTools{padding-top:16px}
  #mlCreativeLinks button{min-width:0;display:flex;align-items:center;justify-content:center;min-height:38px;height:auto;line-height:1.45;border:0;border-radius:7px;background:transparent;white-space:nowrap;gap:5px;color:#e5e5e6;font-weight:500;padding:7px 4px;cursor:pointer;font-size:14px}
  #mlCreativeLinks #goCreative{color:#ffab76;font-size:15px;font-weight:650;padding:7px 19px 7px 10px;margin-right:7px;box-shadow:10px 0 0 -9px #685046}
  #mlCreativeLinks button:hover{background:#38302c;color:#ffb487}
  #mlCreativeLinks button:focus-visible{outline:2px solid #ffa56e;outline-offset:1px}
  @media(min-width:781px){body.intro #empty #lens{width:42%;height:100%;right:0;top:50%}}
  @media(min-width:781px) and (max-width:1080px){body.intro #empty #lens{width:39%}}
  @media(max-width:780px){
   body.intro #empty #lens{width:32%;max-width:186px;height:27%;top:22%;right:1%;opacity:.65}
   body.intro #empty .cap span{max-width:100%;text-wrap:balance}
   body.intro #empty .cap small{letter-spacing:.06em}
  }
  @media(max-width:365px){body.intro #empty .cap span br{display:none}body.intro #empty #lens{width:27%;right:1%;top:20%}}
  @media(min-width:981px){body.intro .stage:has(#startAuto){height:clamp(362px,45vh,484px)}}
  @media(max-width:1080px){body.intro #mlCreativeLinks{grid-template-columns:auto repeat(4,minmax(0,1fr));gap:2px 6px}#mlCreativeLinks #goCreative{grid-row:span 2}#mlCreativeLinks button{min-height:35px}}
  @media(max-width:780px){body.intro #mlCreativeLinks{padding:9px;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;margin-top:12px}body.intro #mlCreativeLinks+#introTools{padding-top:12px}#mlCreativeLinks #goCreative{grid-column:1/-1;grid-row:auto;box-shadow:none;justify-content:start;margin:0;padding:4px 7px;min-height:30px}#mlCreativeLinks button{font-size:13px;padding:7px 1px;min-height:36px;background:#222427}}
  @media(max-width:390px){body.intro #mlCreativeLinks{grid-template-columns:repeat(3,minmax(0,1fr))}#mlCreativeLinks #goCreative{grid-column:auto;justify-content:center;padding:4px 0;font-size:13px}}
  @media(max-width:345px){#mlCreativeLinks #goCreative,#mlCreativeLinks button{font-size:12px}}
  `;
  if(tools)tools.before(strip);else $m('stage')?.after(strip);
  const routes={'#creative':'promo','#promo':'promo','#talk':'talk','#demo':'demo','#ending':'ending','#cases':'cases','#mine':'mine','#collect':'collect','#references':'references','#audit':'audit'};
  const route=()=>{if(routes[location.hash])showCreative(routes[location.hash]);else if(location.hash.startsWith('#cases/'))showCreative('cases')};
  window.addEventListener('hashchange',route);route()
 }
 if($m('codexDesk')){
  const pick=document.createElement('input');pick.type='file';pick.accept='.mulight';pick.multiple=false;
  pick.onchange=()=>{openFile(pick.files[0]);pick.value=''};
  window.addEventListener('mulight-local',e=>{
   if(e.detail==='file')pick.click();
   if(e.detail==='new')launch();
   if(e.detail==='voice')launch({kind:'show-voices'})
  });
  $m('mtFolder').onclick=()=>pick.click()
 }else if(home){
  $m('pick').before(btn);
  const headline=document.querySelector('#empty .cap strong');if(headline&&!$m('codexTitle')){headline.textContent='开始你的下一条片子';headline.nextElementSibling.textContent='从空白时间线开始剪，或打开视频逐帧审片。'}
  const row=document.createElement('button');row.id='mtMenu';row.textContent='＋　新建多轨工程';row.onclick=()=>launch();$m('local').before(row);
  const original=$m('open').onclick;
  $m('project').onclick=$m('open').onclick=()=>chooser.showModal();
  $m('mtFolder').onclick=()=>{chooser.close();original()};
  $m('mtCancel').onclick=()=>chooser.close();
  $m('mtPortable').onclick=()=>{chooser.close();sourceInput.click()};
  const drop=document.ondrop;
  document.ondrop=e=>{const files=[...e.dataTransfer.files];if(files.length===1&&/\.mulight$/i.test(files[0].name)){e.preventDefault();return openFile(files[0])}if(files.length>1||files[0]?.type.startsWith('audio/')){e.preventDefault();return launch({kind:'load-new-media',files})}return drop?.(e)};
  if($m('localStudio')){
   window.addEventListener('mulight-local',e=>{
    // A second deep link must not recreate the iframe or replace an incoming file.
    if(panel.open&&['voice','new','cover'].includes(e.detail)){
     if(!ready){
      if(!initial||initial.kind==='show-voices')initial=e.detail==='voice'?{kind:'show-voices'}:null;
      else e.preventDefault();
     }else if(!child.contentWindow.mulightView(e.detail))e.preventDefault();
     return
    }
    if(e.detail==='voice')launch({kind:'show-voices'});
    if(e.detail==='new')launch();
    if(e.detail==='file')chooser.showModal()
   })
  }else{
   if(location.hash==='#multitrack')launch();
   if(location.hash==='#voices')launch({kind:'show-voices'})
  }
 }else{
  const brand=document.querySelector('header .identity .brand');if(brand)brand.after(btn);
  else document.querySelector('header .topright')?.prepend(btn)
 }
})();
