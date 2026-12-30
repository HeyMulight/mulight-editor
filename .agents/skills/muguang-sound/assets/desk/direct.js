// Local, deterministic edits. Never sends text or saves a draft on its own.
;(()=>{
const btn=document.createElement('button'),dlg=document.createElement('dialog');
btn.id='direct';btn.textContent='指令微调';btn.title='移动、增减音量或静音当前片段';
$('listen').before(btn);dlg.id='directPanel';dlg.style.width='min(565px,94vw)';
dlg.innerHTML='<div class="between"><h2>指令微调</h2><button class="ic" id="dx" aria-label="关闭">✕</button></div><p id="dclip" style="color:var(--mint)"></p><input id="dcommand" style="width:100%;padding:12px" aria-label="调整选中的片段" autocomplete="off" placeholder="往后移0.2秒，音量降低3dB"><p class="row" style="flex-wrap:wrap"><button>提前0.1秒</button><button>往后移0.2秒，降低3dB</button><button>提高2dB</button><button>静音</button><button>取消静音</button></p><p id="dpreview" role="status"></p><p class="small">仅调整当前片段，可撤销。其他剪辑需求可复制给 Codex，附带片段编号和时间码。</p><div class="between"><button id="dask">复制给 Codex</button><button class="action" id="dapply" disabled>应用到时间线</button></div>';
document.body.append(dlg);
let chosen,planned;
function parse(c,txt){
 let pos=c.s,g=c.db,muted=c.mute,ok=false;
 const parts=txt.trim().replace(/\s+/g,'').replace(/。$/,'').split(/[,，、]|然后|并且|再|并/);
 for(const p of parts){
  let a=p.match(/^(?:把)?(?:这条音效|这条|当前片段|这个片段)?(提前|延后|推迟|往前移?|向前移?|往后移?|向后移?)(\d+(?:\.\d+)?)(毫秒|秒|ms|s)$/i);
  if(a){pos+=Math.round(Number(a[2])*hz*(/^(ms|毫秒)$/i.test(a[3])?.001:1))*(/前/.test(a[1])?-1:1);ok=true;continue}
  a=p.match(/^(?:音量|增益|声音)?(降低|减小|调低|提高|增大|调高|加|减|\+|-)(\d+(?:\.\d+)?)(?:db|分贝)$/i);
  if(a){g+=Number(a[2])*(/^(降低|减小|调低|减|-)$/.test(a[1])?-1:1);ok=true;continue}
  if(/^(静音|取消静音|解除静音)$/.test(p)){muted=p==='静音';ok=true;continue}
  return null
 }
 if(!ok||!Number.isFinite(pos+g)||pos<0||pos+c.e-c.s>N||g>12||g< -36) return null;
 return {s:pos,e:pos+c.e-c.s,db:+g.toFixed(3),mute:muted}
}
const describe=c=>(c.s/hz).toFixed(3)+' s　'+c.db+' dB'+(c.mute?'　已静音':'');
function show(){
 planned=parse(chosen,$('dcommand').value);$('dapply').disabled=!planned;
 $('dpreview').textContent=planned?describe(chosen)+'　→　'+describe(planned):$('dcommand').value?'无法安全应用，请检查指令、片段边界和音量范围。':'可输入前后移动、增减分贝、静音或取消静音。'
}
btn.onclick=()=>{if(!ready||!get())return toast('请先选中片段');pause();chosen=get();$('dclip').textContent='#'+chosen.id+' · '+chosen.lab+' '+chosen.name+'　'+describe(chosen);$('dcommand').value='';show();dlg.showModal();$('dcommand').focus()};
$('dx').onclick=()=>dlg.close();$('dcommand').oninput=show;
dlg.querySelectorAll('p button').forEach(b=>b.onclick=()=>{$('dcommand').value=b.textContent;show()});
$('dapply').onclick=()=>{show();if(!planned||get()!==chosen)return;dlg.close();updateClip(c=>Object.assign(c,planned));jump(chosen.s);toast('已调整当前片段，可撤销。尚未提交。')};
dlg.onkeydown=e=>e.stopPropagation();
$('dask').onclick=async()=>{const txt=$('dcommand').value.trim();if(!txt){$('dcommand').focus();return}
 let v='沐光工程 '+seed.title+' R'+seed.rev+'，片段 #'+chosen.id+' '+chosen.lab+' '+chosen.name+'，当前起点 '+(chosen.s/hz).toFixed(3)+' 秒，增益 '+chosen.db+' dB。请先核对片段及未提交修改，再按要求调整。'+txt;
 try{await navigator.clipboard.writeText(v);$('dpreview').textContent='已复制，粘贴给 Codex 即可。'}catch{$('dpreview').textContent=v}
};
const link=document.createElement('a');link.textContent='制作监看 ↗';link.href='制作监看.html';link.target='_blank';link.rel='noopener';link.style.cssText='color:var(--mint);white-space:nowrap;text-decoration:none;font-size:13px';
$('help').before(link);
if(location.hostname==='127.0.0.1'&&/^\/[a-f0-9]{40}\/projects\/[a-f0-9]{24}\//.test(location.pathname)){
 const home=document.createElement('a');home.textContent='← 首页';home.title='返回首页';home.setAttribute('aria-label','返回首页');home.href='../../';home.style.cssText='color:#ffab7b;text-decoration:none;white-space:nowrap;font-size:13px';
 const brand=document.querySelector('header .brand');brand.before(home);
 home.className='mlPanelHome';
 const css=document.createElement('style');css.textContent='@media(max-width:1050px){header .identity:has(.mlPanelHome) .brand{display:none}}@media(max-width:720px){header .identity:has(.mlPanelHome){gap:8px} header .identity .mlPanelHome{font-size:12px}}';document.head.append(css);
 link.href='./';link.removeAttribute('target');link.textContent='制作监看'
}
const style=document.createElement('style');style.textContent='.identity{min-width:0}.pname{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.topright{flex-shrink:0}.cliptools{flex-wrap:wrap}@media(max-width:1180px){.identity .tag{display:none}.topright{gap:4px}.topright button{padding:6px}.topright button:not(.action) span{display:none}}@media(max-width:820px){.topright .ic,.identity .sep,.pname{display:none}.topright{flex-wrap:wrap;justify-content:flex-end}.topright a{font-size:12px!important}header{min-height:72px;height:auto}.brand{flex-shrink:0}}';document.head.append(style)
})();

