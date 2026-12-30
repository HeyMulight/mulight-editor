// Run with node tests/home_entry.cjs. No network or system clipboard required.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
 try{
  const page=await browser.newPage({offline:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.lastCopy=text}}));
  page.setDefaultTimeout(8000);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  for(const [width,height] of [[1281,960],[1366,768],[980,660],[820,640],[390,844],[320,640]]){
   await page.setViewportSize({width,height});
   const entry=await page.locator('#webEntry').boundingBox();
   assert(entry&&entry.y+entry.height<=height&&entry.x+entry.width<=width);
   await page.click('#webEntry',{trial:true})
  }
  await page.click('#primary');assert.match(await page.evaluate(()=>window.lastCopy),/--global/);
  await page.click('#webEntry');await page.waitForSelector('#mlCreativeLinks');
  assert(page.url().endsWith('/studio.html'));
  for(const width of [1677,1366,1281,1081,1080,1024,981,900,781,780,540,412,390,360,320]){
   await page.setViewportSize({width,height:width===1677?926:760});
   const result=await page.evaluate(()=>{
    const rect=key=>document.querySelector(key).getBoundingClientRect();
    const links=rect('#mlCreativeLinks'),stage=rect('#stage'),tools=rect('#introTools');
    const items=[...document.querySelectorAll('#mlCreativeLinks button')];
    const hit=items.some((b,i)=>items.slice(i+1).some(c=>{
     const a=b.getBoundingClientRect(),d=c.getBoundingClientRect();
     return d.left<a.right&&d.right>a.left&&d.top<a.bottom&&d.bottom>a.top
    }));
    return items.length===9&&!hit&&stage.bottom<=links.top&&links.bottom<=tools.top&&links.right<=innerWidth&&
       document.documentElement.scrollWidth<=innerWidth&&items.every(b=>b.offsetHeight>0&&b.scrollWidth<=b.clientWidth+1)
   });
   assert(result,'Clipped or overlapping controls at '+width)
  }
  const destinations={promo:'',talk:'',demo:'',ending:'',cases:'#crLibrary',mine:'#lvList',collect:'#lvStart',audit:'#crScreen'};
  for(const [key,section] of Object.entries(destinations)){
   await page.click('#mlCreativeLinks [data-create="'+key+'"]');
   const frame=page.frameLocator('#mtApp iframe');
   await frame.locator(section||'#crModes [data-mode="'+key+'"][aria-pressed=true]').waitFor({state:'visible'});
   if(section)await frame.locator('#crDeskClose').click();
   await frame.locator('#crDismiss').click();
   await page.reload();await page.waitForSelector('#mlCreativeLinks')
  }
  await page.click('#goCreative');await page.frameLocator('#mtApp iframe').locator('#creator[open]').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS browser entry, copy, 15 editor widths and all 9 navigation buttons')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
