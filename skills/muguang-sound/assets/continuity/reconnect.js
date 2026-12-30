(()=>{
 if(window!==top||location.hostname!=='127.0.0.1')return
 const base=new URL('./',document.currentScript.src), link=new URL('resume',base)
 if(location.pathname===link.pathname)return
 if('serviceWorker' in navigator)navigator.serviceWorker.register(new URL('offline.js',base),{scope:base.href}).catch(()=>{})
 const note=document.createElement('div')
 note.id='ml-net';note.role='status'
 note.style.cssText='position:fixed;top:9px;left:50%;transform:translateX(-50%);font:13px system-ui;color:#ffe7ce;background:#29211a;border:1px solid #795837;box-shadow:0 4px 20px #0005;padding:8px 14px;z-index:2147483646;border-radius:9px;max-width:88vw;pointer-events:none'
 document.body.append(note);note.hidden=true
 let fail=0,id='',timer,waiting=false
 async function health(){
  if(waiting)return
  waiting=true
  const ac=new AbortController(),out=setTimeout(()=>ac.abort(),2800)
  try{
   const res=await fetch(new URL('health',base),{cache:'no-store',signal:ac.signal})
   if(!res.ok)throw Error()
   const t=(await res.json()).instance
   if(!t)throw Error()
   if(fail||id&&id!==t){
    note.hidden=false;note.textContent='已重新连接 · 正在核对本地修改'
    setTimeout(()=>{if(!fail)note.hidden=true},2600)
    window.dispatchEvent(new Event('ml-reconnected'))
   }
   id=t;fail=0
  }catch{
   fail++;note.hidden=false
   note.textContent=fail<8?'连接中断 · 自动重连中，请保留当前页':'仍在重连 · 若已关闭服务，请双击桌面「沐光剪辑台」'
  }finally{waiting=false;clearTimeout(out);clearTimeout(timer);timer=setTimeout(health,fail?1600:4500)}
 }
 for(let name of ['online','offline','focus','pageshow'])window.addEventListener(name,health)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)health()})
 health()
 if(location.pathname===base.pathname){
   const a=document.createElement('a')
   a.id='ml-resume';a.textContent='继续上次剪辑';a.href=link.href
   a.style.cssText='color:#ffb08a;font:600 13px system-ui;white-space:nowrap;cursor:pointer;text-decoration:none;padding:5px 8px;flex-shrink:0'
   a.title='固定入口 · 可加入收藏夹'
   const h=document.querySelector('header .actions')
   const fit=()=>{
     let menu=document.querySelector('#menu .pop')
     if(innerWidth<1060&&menu)menu.prepend(a)
     else if(h)h.prepend(a)
   }
   fit();window.addEventListener('resize',fit)
 }
})()
