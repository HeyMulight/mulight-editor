import React,{useState as state,useRef as ref,useEffect as effect} from 'react'
import {createRoot} from 'react-dom/client'
import {Player} from '@remotion/player'
import {Scene,styles} from './titles'
import {limit,tc,srt,readSrt,validate,saveAs,pad} from './utils'

const seed=JSON.parse(document.querySelector('#seed').textContent)
const start=seed.job, url=new URL(seed.master,location.href).href, fps=start.fps,frames=start.frames
const stamp=n=>tc(n,fps)
const key='ml_pack_v1_'+seed.project+'_'+seed.rev
const query=new URLSearchParams(location.search)
const m0=(query.get('tab')==='lines'||location.hash==='#lines')?'lines':'titles'
const restore=()=>{try{return validate(JSON.parse(localStorage.getItem(key)),start)}catch{return start}}
const doc=restore()
const settings={split:[50,49,100,12],focus:[71.7,32,100,12],air:[50,72,100,16],impact:[50,49,100,12],end:[50,68,100,15]}
settings.serif=[50,50,100,12]
settings.model=[72,56,94,14]
function styleOf(style){
 const [x,y,size,enter]=settings[style]
 return {style,x,y,size,enter,color:style==='focus'?'#10191a':'#fffdf0'}
}
const first=doc[m0][0], init=query.has('at')?limit(Math.round(+query.get('at')*fps)||0,0,frames-1):first?Math.floor((first.a+first.b)/2):0
function TimeInput({title,value,onChange}){
 const [n,set]=state(value)
 effect(()=>set(value),[value])
 return <label>{title} / 帧<input type="number" min={0} max={frames} value={n} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}} onBlur={()=>{set(value);if(n!=='')onChange(Math.round(+n))}}/></label>
}
function App(){
 const [job,set]=state(doc),[mode,tab]=state(m0),[sel,pick]=state((doc[m0].find(c=>init>=c.a&&init<c.b)||first)?.id),[frame,frameAt]=state(init),[play,playing]=state(false),[msg,note]=state(''),[save,mark]=state(''),[hist,stack]=state([]),[offset,setOffset]=state(false)
 const player=ref(null),file=ref(null),subs=ref(null),stopAt=ref(null),timer=ref(null),input=ref(null)
 const title=mode==='titles',list=job[mode],c=list.find(c=>c.id===sel)||list[0]
 const lines=[...job.lines].sort((a,b)=>a.a-b.a)
 const voice=lines.filter(l=>l.script!==(start.lines.find(q=>q.id===l.id)?.script||''))
 const sorted=[...list].sort((a,b)=>a.a-b.a)
 const notify=s=>{note(s);clearTimeout(timer.current);timer.current=setTimeout(()=>note(''),3800)}
 function seek(f){stopAt.current=null;player.current?.pause();f=limit(f,0,frames-1);player.current?.seekTo(f);frameAt(f)}
 function choose(key,o,go=true){tab(key);pick(o?.id);if(o&&go)seek(Math.floor((o.a+o.b)/2))}
 function change(key){let o=job[key].find(l=>frame>=l.a&&frame<l.b)||job[key][0];choose(key,o,false)}
 effect(()=>{
  let p=player.current
  const update=e=>{let f=e.detail.frame;frameAt(f);if(stopAt.current!==null&&f>=stopAt.current){p.pause();stopAt.current=null}}
  const go=()=>playing(true),halt=()=>playing(false)
  p.addEventListener('frameupdate',update);p.addEventListener('play',go);p.addEventListener('pause',halt);p.addEventListener('ended',halt)
  return ()=>{p.removeEventListener('frameupdate',update);p.removeEventListener('play',go);p.removeEventListener('pause',halt);p.removeEventListener('ended',halt)}
 },[])
 effect(()=>{try{localStorage.setItem(key,JSON.stringify(job));mark('已暂存本机')}catch{mark('请导出参数保存')}},[job])
 function apply(j){
  try{validate(j,start)}catch(e){notify(e.message);return false}
  stack(h=>[...h.slice(-38),job]);set(j);return true
 }
 function patch(props){
  if(play)player.current.pause()
  const next={...c,...props}
  if(apply({...job,[mode]:list.map(k=>k.id===c.id?next:k)})){
   if(frame<next.a||frame>=next.b)seek(Math.floor((next.a+next.b)/2))
  }
 }
 function add(){
  let a=frame,b=frames
  for(const z of sorted)if(z.a<=a&&a<z.b)a=z.b
  b=Math.min(a+Math.round(fps*2),sorted.find(l=>l.a>a)?.a||frames)
  if(a>=b){notify('请将播放头移至空白时段');return}
  const o={a,b,text:title?'输入标题':'新字幕',id:(title?'T':'S')+Date.now(),...(title?styleOf('air'):{script:''})}
  if(apply({...job,[mode]:[...list,o]}))choose(mode,o)
 }
 function undo(){if(!hist.length)return;const last=hist[hist.length-1];set(last);stack(hist.slice(0,-1));choose(mode,last[mode].find(l=>l.id===sel)||last[mode][0],false)}
 function del(){const next=list.filter(q=>q!==c);if(apply({...job,[mode]:next}))choose(mode,next[0])}
 function toggle(){stopAt.current=null;player.current.toggle()}
 function replay(){seek(c.a);stopAt.current=c.b-1;player.current.play()}
 function close(){
  player.current.pause()
  if(window.parent!==window)window.parent.postMessage({action:'ML_close_pack',at:frame/fps},'*')
  else if(seed.desk)location.href=seed.desk
 }
 effect(()=>{function keys(e){if(['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName))return
   if(e.code==='Space'){e.preventDefault();toggle()}else if(e.code==='Escape')close()
   else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(frame+(e.code==='ArrowRight'?1:-1))}}
  window.addEventListener('keydown',keys);return ()=>window.removeEventListener('keydown',keys)})
 async function read(e,isSub){
  let f=e.target.files[0];e.target.value='';if(!f)return
  try{
   if(f.size>3000000)throw Error('文件过大')
   let str=await f.text()
   let v=isSub?{...job,lines:readSrt(str,fps)}:JSON.parse(str.replace(/^\uFEFF/,''))
   if(!isSub&&v.template==='titles'){
    const ratio=frames/v.frames
    v={...job,titles:v.titles.map(o=>({...o,a:limit(Math.round(o.a*ratio),0,frames-1),b:limit(Math.round(o.b*ratio),1,frames),enter:limit(Math.round(o.enter*fps/v.fps),3,36)}))}
    if(!apply(validate(v,start)))return
    choose('titles',v.titles[0]);notify('已套用文字模板，保留字幕与旁白');return
   }
   if(!isSub&&v.project&&v.project!==seed.project)throw Error('参数属于另一工程')
   if(!isSub&&v.revision&&v.revision!==seed.rev)throw Error('版本有变化，请先合并修改')
   validate(v,start)
   if(isSub&&job.lines.length&&!confirm('用 SRT 替换当前字幕与旁白稿？可撤销。'))return
   if(apply(v)){let k=isSub?'lines':mode;choose(k,v[k][0]);notify('已载入')}
  }catch(e){notify(e.message||'请检查文件')}
 }
 function exportParams(){saveAs('沐光-包装与台词.json',JSON.stringify({...job,project:seed.project,revision:seed.rev},null,2));notify('参数已导出，交给 Codex 渲染')}
 function voices(){saveAs('沐光-旁白修改单.json',JSON.stringify({project:seed.project,revision:seed.rev,fps,changes:voice.map(o=>({id:o.id,start:o.a/fps,end:o.b/fps,previous:start.lines.find(q=>q.id===o.id)?.script||'',script:o.script,action:o.script.trim()?'重新配音':'清空旁白'}))},null,2))}
 const props=React.useMemo(()=>({job,media:url,font:window.odfont}),[job])
 const row=(label,k,min,max,unit,step=1)=><label className="sl" key={k}>{label}<input type="range" min={min} max={max} step={step} value={c[k]} onChange={e=>patch({[k]:+e.target.value})}/><output>{c[k]}{unit}</output></label>
 return <>
  <header><button className="back" onClick={close}><span>‹</span>沐光剪辑台</button><div className="switch"><button className={title?'on':''} onClick={()=>change('titles')}>包装</button><button className={!title?'on':''} onClick={()=>change('lines')}>字幕与旁白</button></div>
  <span className="name">{start.name}</span><div className="sp"/><small className={msg?'warn':''}>{msg||save}</small>
  <button disabled={!hist.length} onClick={undo}>撤销</button><button onClick={()=>file.current.click()}>导入参数</button><input ref={file} hidden type="file" accept=".json" onChange={e=>read(e,false)}/>
  <button className="pri" onClick={exportParams}>导出参数</button></header>
  <main><div className="left">
   <div className="viewer">
    <div className="tools"><b>画面预览</b><span className="tag">REMOTION</span><div className="sp"/><small className="mono">{start.width} × {start.height}　{fps} fps</small><button onClick={()=>player.current.requestFullscreen()}>全屏</button></div>
    <div className="stage"><div className="film"><Player ref={player} component={Scene} inputProps={props} durationInFrames={frames} fps={fps} compositionWidth={start.width} compositionHeight={start.height} initialFrame={init} controls={false} clickToPlay={true} style={{width:'100%',height:'100%'}} acknowledgeRemotionLicense={false}/></div></div>
    <div className="transport"><button title="上一帧" onClick={()=>seek(frame-1)}>‹</button><button className="play" onClick={toggle}>{play?'Ⅱ':'▶'}</button><button title="下一帧" onClick={()=>seek(frame+1)}>›</button><time className="current">{stamp(frame)}</time>
    <input type="range" className="sp" min={0} max={frames-1} value={frame} onChange={e=>seek(+e.target.value)}/><time>{stamp(frames)}</time></div>
   </div>
   <div className="rail"><div className="row"><b>文字时间线</b><div className="sp"/><small>{msg||'点片段定位　·　空格播放　·　← → 逐帧'}</small></div>
    {['titles','lines'].map(k=><div className="line" key={k} onClick={e=>{if(e.target===e.currentTarget){let r=e.currentTarget.getBoundingClientRect();seek(Math.round(frames*(e.clientX-r.left)/r.width))}}}>
    <span>{k==='titles'?'包装':'字幕'}</span>
    {job[k].map(o=><button title={o.text} className={mode===k&&c?.id===o.id?'hit':''} key={o.id} style={{left:o.a/frames*100+'%',width:(o.b-o.a)/frames*100+'%'}} onClick={()=>choose(k,o)}>{o.text||'旁白'}</button>)}<i style={{left:frame/frames*100+'%'}}/></div>)}
   </div>
  </div>
  <aside>
   <div className="tools"><b>{title?'包装文字':'逐句编辑'}　{list.length}</b><span className="sp"/><button onClick={add}>＋ {title?'加标题':'加一句'}</button></div>
   <div className="list">{sorted.map((o,i)=><button className={'item '+(c===o?'active':'')} key={o.id} onClick={()=>choose(mode,o)}><time>{stamp(o.a)}</time><b>{o.text||o.script||'未命名'}</b><div className="sp"/>{o.script&&<small className="warn">配音稿</small>}</button>)}{!list.length&&<div className="none">{title?'点击加标题':'本片无对白，可导入 SRT 或新增一句。'}</div>}</div>
   <div className="params">{!c?<div className="note">先把播放头移到需要文字的位置，再添加内容。</div>:<>
    <label>{title?'标题文案':'画面字幕'}<textarea id="words" rows={2} maxLength={title?26:140} value={c.text} onChange={e=>patch({text:e.target.value})}/></label>
    {title?<><div className="two" style={{gridTemplateColumns:'1fr 60px'}}><label>文字模板<select id="style" value={c.style} onChange={e=>patch(styleOf(e.target.value))}>{Object.entries(styles).map(([k,t])=><option value={k} key={k}>{t}</option>)}</select></label>
    <label>字色<input type="color" value={c.color} onChange={e=>patch({color:e.target.value})}/></label></div>
    {row('大小','size',20,160,'%')}{row('水平','x',0,100,'%',.1)}{row('垂直','y',0,100,'%',.1)}{row('入场','enter',3,36,'帧')}
    </>:<><label>旁白稿 · 仅文字<textarea id="script" rows={2} value={c.script} maxLength={400} onChange={e=>patch({script:e.target.value})}/></label><div className="row"><button onClick={()=>patch({script:c.text})}>字幕填入旁白</button><button disabled={!c.script} onClick={()=>patch({text:c.script})}>旁白填入字幕</button></div>
    <p className="note">字幕和旁白稿可以分开改。修改稿件不会改变原声，导出修改单交给 Codex 重配选中的句子。</p></>}
    <div className="two"><TimeInput title="开始" value={c.a} onChange={a=>patch({a})}/><TimeInput title="结束" value={c.b} onChange={b=>patch({b})}/></div>
    <div className="row"><button onClick={replay}>▶ 预览本段</button><span className="sp"/><button onClick={del}>删除</button></div>
    {title&&<p className="note">使用底片预览。这里的修改会暂存到当前浏览器，导出参数后可交给 Codex 出片。</p>}
   </>}</div>
   <div className="actions">{!title&&<><button onClick={()=>subs.current.click()}>导入 SRT</button><input hidden type="file" accept=".srt" ref={subs} onChange={e=>read(e,true)}/></>}
   <button disabled={!list.some(x=>x.text.trim())} onClick={()=>saveAs(title?'包装.srt':'字幕.srt','\uFEFF'+srt(list,fps),'text/plain')}>导出 SRT</button>
   {!title?<button disabled={!voice.length} onClick={voices}>旁白修改单 {voice.length}</button>:<button onClick={()=>saveAs('沐光-文字模板.json',JSON.stringify({...job,template:'titles',lines:[],project:undefined,revision:undefined},null,2))}>导出文字模板</button>}
   </div>
  </aside></main></>
}
createRoot(document.getElementById('root')).render(<App/>)
