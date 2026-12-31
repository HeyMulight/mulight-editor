// node tests/firstcut.cjs [isolated workspace] [optional screenshot directory]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const at=n=>path.resolve(__dirname,'..',n), shots=process.argv[3], ws=process.argv[2]
const file=n=>pathToFileURL(n).href
const styles=['电影感 Vlog','音乐卡点混剪','口播精剪＋字幕','治愈系日常']
const tasks=['发一段文案','发一条视频','发一堆素材','发一条参考片','发甲方修改截图','打开多轨时间线','分轨导入剪映']
;(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
 try{
 const errors=[]
 async function test(mode,link){
 const ctx=await browser.newContext({viewport:{width:1440,height:910},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true})
 const p=await ctx.newPage();p.setDefaultTimeout(5700)
 p.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 let count=0
 p.on('request',req=>{if(req.url().endsWith('firstcut.html'))count++})
 const photo=async n=>{if(shots)await p.screenshot({path:path.resolve(shots,mode+n+'.jpg'),quality:90,fullPage:true})}
 await p.goto(link);await p.waitForSelector('#mlFirst')
 assert.equal(count,0);assert.equal(await p.locator('#mlLesson iframe').count(),0)
 await photo('-home')
 for(let w of [1366,1090,930,780,540,390,320,1440]){
  await p.setViewportSize({width:w,height:w==1440?910:800})
  const b=await p.locator('#mlFirst').boundingBox()
  assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=w && b.y+b.height<800,mode+' home width '+w)
  await p.locator('#mlFirst').click({trial:true})
  if(w===390)await photo('-mobile')
 }
 await p.click('#mlFirst')
 let f=p.frameLocator('#mlLesson iframe')
 await f.locator('.opt').first().waitFor()
 assert.equal(count,1)
 await photo('-first')
 for(let i=0;i<4;i++){
  await f.locator('.opt').nth(i).click()
  await f.locator('video').evaluate(v=>new Promise((yes,no)=>{let check=()=>{if(!v.paused&&v.currentTime>0.1){clearInterval(t);yes()}};const t=setInterval(check,70);setTimeout(()=>{clearInterval(t);no(Error('play'))},3500)}))
  assert.equal(await f.locator('#tag').textContent(),styles[i])
  assert((await f.locator('#idea').innerText()).includes('→'))
  await f.locator('#choose').click()
  if(mode==='panel')await f.getByText('查看或复制完整指令').click()
  let txt=await f.locator('#prompt').inputValue()
  assert(txt.includes('沐光剪辑台')&&txt.includes('剪映'))
  await f.locator('#send').click()
  await f.getByText('已复制 ✓').waitFor()
  await f.locator('#x').click()
  if(i===0||i===2){
   await f.locator('#practice').click()
   if(mode==='panel')await f.getByText('手动下载练习片或复制指令').click()
   const [dl]=await Promise.all([p.waitForEvent('download'),f.locator('a.download').click()])
   let buf=fs.readFileSync(await dl.path())
   assert(buf.length>200000&&buf.toString('ascii',4,8)==='ftyp')
   assert(dl.suggestedFilename().includes(i===0?'海边':'口播'))
   await f.locator('#x').click()
  }
 }
 await f.locator('#guess').click()
 if(mode==='panel')await f.getByText('查看或复制完整指令').click()
 assert((await f.locator('#prompt').inputValue()).includes('时间码'));await f.locator('#x').click()
 for(let w of [880,390,320]){
  await p.setViewportSize({width:w,height:810})
  if(w===390)await photo('-lesson390')
  await f.locator('#how').click();await f.locator('#x').click()
  assert(await f.locator('body').evaluate(e=>e.scrollWidth<=e.clientWidth))
 }
 await p.click('#mlExit')
 assert.equal(await p.locator('#mlLesson iframe').count(),0)
 await p.setViewportSize({width:1140,height:820})
 await p.goto(link+'#firstcut');await f.locator('#touch').waitFor();await p.reload();await f.locator('#touch').waitFor()
 await p.click('#mlExit')
 if(mode==='panel'){
  await p.click('#startAuto');assert.equal(await p.locator('#tasks button').count(),7)
  for(let i=0;i<tasks.length;i++) assert((await p.locator('#tasks button').nth(i).innerText()).includes(tasks[i]))
  await photo('-tasks');await p.click('#beginFromTasks');await f.locator('#touch').waitFor();await p.click('#mlExit')
  await p.click('#myLists');assert.equal(await p.locator('#lists button').count(),5)
  for(let i=0;i<5;i++){
   await p.locator('#lists button').nth(i).click()
   const res=await ctx.request.get(link+'list/'+i)
   assert(res.ok())
   const content=await res.text()
   if(i===3)assert.equal(content.trim().split('\n').length,601)
   if(i===4)assert(styles.every(x=>content.includes(x))&&content.includes(link+'#firstcut'))
  }
  await p.locator('#detail .listrow').filter({hasText:'新手试剪'}).locator('button').click()
  await f.locator('.opt').first().waitFor();await p.click('#mlExit')
  await p.click('#startAuto');await p.locator('#tasks button').nth(2).click()
  assert.equal(await p.locator('#tasks button').nth(2).getAttribute('aria-pressed'),'true')
 }
 await ctx.close()
 console.log('PASS',mode,'home, lazy load, playback ×4, prompts, downloads ×2, return, deep link, mobile')
 }
 if(process.env.ML_WEB)await test('web',process.env.ML_WEB)
 else await test('manual',file(at('studio.html')))
 if(ws){
 const state=JSON.parse(fs.readFileSync(path.join(ws,'work/mulight-codex/panel.json'),'utf8'))
 assert.equal(state.count,600)
 const page=await browser.newPage()
 await page.goto(file(path.join(state.guide,'欢迎.html')))
 assert.equal(await page.locator('#examples').getAttribute('href'),state.url+'#firstcut')
 assert.equal(await page.locator('#taskMenu li').count(),7)
 assert.equal(await page.locator('nav button').count(),5)
 assert(styles.every(x=>fs.readFileSync(path.join(state.guide,'05-使用入口清单.md'),'utf8').includes(x)))
 await page.close()
 await test('panel',state.url)
 console.log('PASS welcome, 7 tasks, 5 lists, 600 sound rows, task selection')
 }
 assert.deepEqual(errors,[])
 } finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,700).replace(/127[.]0[.]0[.]1:\d+\/[a-f0-9]{40}/g,'LOCAL'));process.exitCode=1})
