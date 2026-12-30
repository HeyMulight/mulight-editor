// Run with Node, Playwright, Python, FFmpeg and the installed 600-file bank.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('node:path'),cp=require('node:child_process'),os=require('node:os')
const ws=fs.mkdtempSync(path.join(os.tmpdir(),'ml-reconnect-')),py=process.argv[2]||'python'
const wait=n=>new Promise(r=>setTimeout(r,n))
let proc,log='',b,tab,errors=[]
async function start(){
  log=''
  proc=cp.spawn(py,['-B','-X','utf8',path.join(__dirname,'continuity_fixture.py'),ws,...process.argv.slice(3)],{stdio:['ignore','pipe','pipe'],windowsHide:true})
  for(let r of [proc.stdout,proc.stderr])r.on('data',x=>log+=x.toString())
  for(let i=0;i<260&&!log.includes('PANEL_READY')&&proc.exitCode===null;i++)await wait(125)
  if(!log.includes('PANEL_READY'))throw Error(log.slice(-500))
  return JSON.parse(fs.readFileSync(path.join(ws,'work/mulight-codex/panel.json'))).url
}
async function fresh(){
 const p=await b.newPage({viewport:{width:1274,height:900}})
 p.setDefaultTimeout(11000)
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message.slice(0,130))})
 p.on('dialog',dialog=>dialog.accept())
 return p
}
async function mounted(p){await p.waitForFunction(()=>window.mlMounted===true);await p.waitForSelector('#ml-lock-V1')}
;(async()=>{
 let base=await start()
 const health=async()=>await (await fetch(base+'health')).json()
 const initial=await health()
 const item=(await(await fetch(base+'projects')).json())[0]
 const desk=base+'projects/'+item.id+'/'+encodeURIComponent('沐光剪辑台.html')+'#desk'
 b=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--mute-audio']})
 tab=await fresh()
 await tab.goto(desk)
 await mounted(tab)
 await tab.waitForFunction(()=>document.querySelector('#ml-recovery').textContent.includes('保存'))
 const rect=await tab.locator('#canvas').boundingBox()
 await tab.mouse.click(rect.x+rect.width*.24,rect.y+65)
 await tab.click('#ml-split')
 assert.equal(await tab.evaluate(()=>mlItems.length),7)
 await tab.click('#ml-lock-V1')
 await tab.locator('.ml-type-track').getByText('独立文字',{exact:true}).first().click()
 const f=tab.frameLocator('#ml-pack-overlay')
 await f.locator('#words').waitFor()
 await tab.context().setOffline(true)
 fs.writeFileSync(path.join(ws,'cut'),'test')
 await f.locator('#words').fill('断线时仍可修改')
 await wait(250)
 await f.locator('.back').first().click()
 await tab.locator('#ml-pack-overlay').waitFor({state:'hidden'})
 await tab.evaluate(()=>{const slider=document.querySelector('#track1 input[type=range]');slider.value=-5;slider.dispatchEvent(new Event('input',{bubbles:true}));jump(80000)})
 await tab.waitForFunction(()=>!document.querySelector('#ml-net').hidden)
 console.log('PASS disconnected, saved while offline')
 let restarted=false
 for(let j=0;j<150;j++){
  try{let back=await health();if(back.instance!==initial.instance&&back.pid!==initial.pid){restarted=true;break}}catch{}
  await wait(150)
 }
 assert(restarted);await tab.context().setOffline(false)
 await tab.waitForFunction(()=>document.querySelector('#ml-recovery').innerText.includes('已自动保存'))
 async function verify(page){
   await mounted(page)
   const got=await page.evaluate(()=>[mlItems.length,model.tracks[1].db,mlRead().titles[0].text,JSON.parse(localStorage.getItem(mlStorage+'_controls')).locks[0],cur])
   assert.deepEqual(got.slice(0,4),[7,-5,'断线时仍可修改',true])
   assert(Math.abs(got[4]-80000)<1900,got.join('/'))
 }
 await verify(tab)
 const file=base+'recover/'+item.id
 const data=await (await fetch(file)).json()
 assert.equal(data.payload.job.titles[0].text,'断线时仍可修改')
 const bad=await fetch(file,{method:'POST',headers:{Origin:'https://example.com','X-Mulight':'recovery','Content-Type':'application/json'},body:JSON.stringify(data)})
 assert.equal(bad.status,403)
 const clash=await fetch(file,{method:'POST',headers:{Origin:new URL(base).origin,'X-Mulight':'recovery','Content-Type':'application/json'},body:JSON.stringify({...data,request:'second',base:'stale'})})
 assert.equal(clash.status,409)
 console.log('PASS same address new worker, CAS, cross-origin refusal')
 const p2=await fresh()
 await p2.goto(base+'resume');await verify(p2)
 console.log('PASS fresh context disk recovery, timeline, locks, text, gain, playhead')
 await p2.close()
 if(await tab.evaluate(()=>!!navigator.serviceWorker?.controller)){
    await tab.context().setOffline(true)
    await tab.reload({waitUntil:'domcontentloaded'})
    await tab.waitForSelector('body:has-text("正在重新连接")')
    await tab.context().setOffline(false);await verify(tab)
    console.log('PASS offline reload recovery')
 }
 await tab.goto(base+'#multitrack');let frame=tab.frameLocator('#mtApp iframe')
 await frame.locator('#files').setInputFiles(path.join(ws,'source.mp4'))
 await tab.waitForFunction(()=>document.querySelector('#mtApp iframe')?.contentDocument?.querySelector('#dirty')?.innerText==='已自动保存')
 await tab.waitForFunction(()=>localStorage.getItem('ml-last-v8')==='manual')
 await tab.goto(base+'resume')
 await tab.waitForFunction(()=>document.querySelector('#mtApp iframe')?.contentDocument?.querySelector('#dirty')?.innerText==='已恢复')
 const child=await (await tab.locator('#mtApp iframe').elementHandle()).contentFrame()
 assert.equal(await child.evaluate(()=>doc.clips.length),1)
 console.log('PASS manual project, imported file, restore')
 const other=await fresh()
 await other.goto(base+'resume')
 await other.waitForFunction(()=>document.querySelector('#mtApp iframe')?.contentDocument?.querySelector('#dirty')?.innerText==='已恢复')
 const target=await (await other.locator('#mtApp iframe').elementHandle()).contentFrame()
 assert.deepEqual(await target.evaluate(()=>[doc.clips.length,[...assets.values()][0].file.size]),[1,fs.statSync(path.join(ws,'source.mp4')).size])
 console.log('PASS desktop recovery in fresh profile, including media')
 await other.close()
 const beforeFault=await health()
 fs.writeFileSync(path.join(ws,'unhealthy'),'simulate 503')
 let healthy=false
 for(let i=0;i<115;i++){
   await wait(200)
   try{if((await health()).pid!==beforeFault.pid){healthy=true;break}}catch{}
 }
 assert(healthy)
 assert.equal(await child.evaluate(()=>doc.clips.length),1)
 console.log('PASS unhealthy live process replaced, manual media intact')
 await b.close();b=null
 proc.kill();await wait(1800)
 assert.equal(await start(),base)
 const restored=await (await fetch(base+'recover/'+item.id)).json()
 assert.equal(restored.payload.job.titles[0].text,'断线时仍可修改')
 assert.equal(restored.payload.model.tracks[1].db,-5)
 console.log('PASS full service restart on original URL')
 assert.deepEqual(errors,[])
})().catch(e=>{console.error(e.stack.slice(0,720),log.slice(-115));process.exitCode=1})
.finally(async()=>{if(b)await b.close();if(proc)proc.kill()})

