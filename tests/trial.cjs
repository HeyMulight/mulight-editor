// node tests/trial.cjs path/to/video1.mp4 path/to/video2.mp4 [shots] [installed skill root]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trial-user-')),sk=path.resolve(process.argv[5]||path.join(__dirname,'../skills/muguang-sound')),shots=process.argv[4]
const py=process.env.ML_PYTHON||'python',samples=process.argv.slice(2,4).map(f=>path.resolve(f))
const args=['-B','-X','utf8',path.join(sk,'scripts','codex_studio.py'),'--workspace',dir]
const command=k=>cp.execFileSync(py,[...args,k],{encoding:'utf8',windowsHide:true}).trim()
const server=cp.spawn(py,[...args,'--serve'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
let browser
;(async()=>{
 const url=await new Promise((yes,no)=>{
  let s='',t=setTimeout(()=>no(Error('server timeout')),25000)
  server.once('exit',()=>{clearTimeout(t);no(Error('server closed'))})
  server.stdout.on('data',b=>{s+=String(b);let m=s.match(/CODEX_PANEL (http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{40}\/)/);if(m){clearTimeout(t);yes(m[1])}})
 })
 browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:1320,height:922},permissions:['clipboard-read','clipboard-write']});p.setDefaultTimeout(4200)
 let errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))errors.push('off-origin request')})
 const snap=async name=>{if(shots)await p.screenshot({path:path.join(shots,name+'.jpg'),quality:91})}
 await p.goto(url);await p.locator('#newMulti').waitFor()
 for(let w of [1440,1280,1150,1101,1100,990,900,810,780,675,530,390,320,1320]){
  await p.setViewportSize({width:w,height:w===1320?925:800})
  const rects=await p.evaluate(()=>['startAuto','mlFirst','newMulti','open'].map(id=>{const el=document.getElementById(id),b=el.getBoundingClientRect();return [Math.round(b.x),Math.round(b.right),Math.round(b.y),Math.round(b.bottom),el.scrollWidth-el.clientWidth]}))
  for(const [i,b] of rects.entries()){
   assert(b[0]>=0&&b[1]<=w+1&&b[2]>0&&b[3]<=800&&b[4]<=1,'width '+w+JSON.stringify(rects))
   for(let c of rects.slice(i+1))assert(b[3]<=c[2]||b[1]<=c[0]||c[1]<=b[0]||c[3]<=b[2],'overlap at '+w)
  }
  await p.locator('#mlFirst').click({trial:true})
  if([320,390,810,1101,1320].includes(w))await snap('home'+w)
 }
 await p.click('#mlFirst')
 const f=p.frameLocator('#mlLesson iframe')
 await f.getByText('交给 Codex 试剪',{exact:true}).waitFor()
 await snap('first')
 assert(command('--firstcut').includes('NO_TRIAL'))
 for(const [i,key] of ['film','pulse','talk','rest'].entries()){
  await f.locator('.opt').nth(i).click()
  await f.locator('#practice').click()
  await f.getByText('选用这段练习片').click()
  await f.locator('#title').filter({hasText:'已选好'}).waitFor()
  const line=command('--firstcut'),x=JSON.parse(line.split('\n').pop())
  assert(line.includes('MULIGHT_FIRSTCUT')&&x.style===key&&x.source==='sample'&&x.media.length===1)
  assert(fs.existsSync(x.media[0])&&fs.statSync(x.media[0]).size>230000)
  if(i===3)cp.execFileSync(process.env.ML_FFMPEG||'ffmpeg',['-nostdin','-v','error','-y','-i',x.media[0],'-vf','scale=320:-2','-t','2','-an',path.join(dir,'preview.mp4')],{windowsHide:true})
  if(i===1){assert.equal(command('--selection'),line);await snap('success')}
  await f.locator('#x').click()
  console.log('PASS',key,'built-in sample to CLI')
 }
 await f.locator('#choose').click();await f.getByText('使用对话里的素材').click()
 await f.locator('#title').filter({hasText:'已选好'}).waitFor()
 assert(command('--selection').includes('"source": "chat"'));await f.locator('#x').click()
 await f.locator('#guess').click();await f.locator('#trialFiles').setInputFiles(samples)
 await f.locator('#title').filter({hasText:'已选好'}).waitFor()
 const auto=JSON.parse(command('--firstcut').split('\n').pop())
 assert(auto.style==='auto'&&auto.media.length===2)
 for(let i=0;i<2;i++)assert(fs.readFileSync(samples[i]).equals(fs.readFileSync(auto.media[i])))
 await p.click('#mlExit');await p.click('#startAuto')
 await p.locator('#tasks button').nth(1).click()
 await p.waitForFunction(async()=> (await (await fetch('state')).json()).option===2)
 assert(command('--selection').includes('发一条视频'));assert(command('--firstcut').includes('NO_TRIAL'))
 const bad=await p.request.post(url+'trial',{data:{style:'rest',source:'files',files:['../../bad']}})
 assert.equal(bad.status(),403)
 const untrusted=await p.request.post(url+'trial',{headers:{Origin:new URL(url).origin,'X-Mulight':'firstcut'},data:{style:'film',source:'files',files:['../../bad']}})
 assert.equal(untrusted.status(),400)
 assert.deepEqual(errors,[])
 console.log('PASS styles, chat, local file identity, auto, 14 widths, reset, origin and path checks')
})().catch(e=>{console.error(String(e.stack||e).slice(0,700).replace(/127[.]0[.]0[.]1:\d+\/[a-f0-9]{40}/g,'LOCAL'));process.exitCode=1}).finally(async()=>{if(browser)await browser.close();server.kill()})

