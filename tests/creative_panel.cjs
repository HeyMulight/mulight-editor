// Integration test for the local selection bridge. Requires the verified bank.
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ml-codex-'));
const args=['-B','-X','utf8',path.resolve(__dirname,'../skills/muguang-sound/scripts/codex_studio.py'),'--workspace',temp];
async function run(){
 const dir=path.join(temp,'我的案例');fs.mkdirSync(dir);
 const example={area:'mine',id:'test',title:'样片',version:'初版',series:'A',name:'one.mp4',memo:'私密记录',mode:'demo',
  cuts:[1.5],files:[],duration:3,width:320,height:180,light:80,motion:12,sampleRate:5,peaks:[1],url:'file:///PRIVATE_PATH/s.mp4'};
 fs.writeFileSync(path.join(dir,'案例库.json'),JSON.stringify({format:'MULIGHT-CASEBOOK-1',items:[example]}));
 const server=spawn('python',[...args,'--serve'],{windowsHide:true,stdio:['ignore','pipe','inherit']});
 let browser;
 try{
  const url=await new Promise((resolve,reject)=>{
   let s='';
   const guard=setTimeout(()=>reject(new Error('Panel not ready')),50000);
   server.once('exit',()=>{clearTimeout(guard);reject(new Error('Panel closed'))});
   server.stdout.on('data',chunk=>{
    s+=chunk.toString();const found=s.match(/CODEX_PANEL (http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{40}\/)/);
    if(found){clearTimeout(guard);resolve(found[1])}
   })
  });
  browser=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome'});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6500);
  await page.goto(url);
  if(process.argv[2])await page.screenshot({path:path.resolve(process.argv[2],'codex.png')});
  assert.equal((await page.request.post(url+'creative',{data:{}})).status(),403);
  await page.click('#goCreative');
  const f=page.frames().find(f=>f.url()==='about:srcdoc');
  await f.waitForSelector('#creator[open]');
  assert.equal(await f.locator('#crCodex').textContent(),'交给 Codex');
  for(const mode of ['promo','demo','talk']){
   const sample={promo:'one-shot',talk:'guess',demo:'repair'}[mode];
   await f.click('#crBrowse');await f.click('#crLibrary [data-key="'+sample+'"]');await f.click('#crApply');
   await f.fill('#crTitle','新产品');await f.fill('#crGoal','看得见的初剪');
   await f.selectOption('#crEnd','lab');await f.fill('#crScript','一句话\n换掉片尾');await f.click('#crCodex');
   await f.waitForFunction(()=>$('crStatus').textContent.includes('制作单已选好'));
   const content=execFileSync('python',[...args,'--selection'],{encoding:'utf8'});
   assert(content.includes('沐光创作室'));
   const data=JSON.parse(content.trim().split('\n').at(-1));
   assert.deepEqual(data.script,['一句话','换掉片尾']);assert.equal(data.ending,'lab');assert.equal(data.mode,mode);
   assert.equal(data.caseId,sample);assert(content.includes('案例方法'));
   console.log('PASS local selection',mode,sample)
  }
  assert(!(await page.content()).includes('PRIVATE_PATH'));
  await f.click('#crBrowse');await f.click('#lvTabs [data-area=mine]');
  await f.click('#lvUse');await f.fill('#crScript','长制作单'.repeat(560));await f.click('#crCodex');
  await f.waitForFunction(()=>$('crStatus').textContent.includes('制作单已选好'));
  const selection=execFileSync('python',[...args,'--selection'],{encoding:'utf8'});
  assert(!selection.includes('私密记录'));assert(!selection.includes('PRIVATE_PATH'));
  const method=JSON.parse(selection.trim().split('\n').at(-1)).caseMethod;
  assert.equal(method.title,'样片');assert.deepEqual(method.rhythm,[1.5,1.5]);
  assert.deepEqual(errors,[]);console.log('PASS local case book selection');
 }finally{if(browser)await browser.close();server.kill()}
}
run().catch(e=>{console.error(String(e).replace(/http:\/\/127.0.0.1:\d+\/[a-z0-9]+/gi,'[local]'));process.exitCode=1})
