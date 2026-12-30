// Render the very same multitrack app with a temporary, offline browser profile.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function runtime(){
 // Prefer the caller's installed package. Codex Desktop also ships a private Node runtime.
 try{return require('playwright')}catch(error){
  if(error.code!=='MODULE_NOT_FOUND')throw error;
  const library=path.join(os.homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright');
  if(fs.existsSync(path.join(library,'package.json')))return require(library);
  throw Error('找不到 Playwright。请检查当前 Node 和 Codex 运行环境，或在剪辑台手动导出后执行审片。')
 }
}
async function render(){
 const [html,project,dir,action]=process.argv.slice(2);
 const b=await runtime().chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1600,height:900}});
  p.setDefaultTimeout(120000);
  await p.route('https://local.invalid/**',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:fs.readFileSync(html)}));
  await p.goto('https://local.invalid/');
  await p.waitForFunction(()=>!!$('project').onchange);
  await p.locator('#project').setInputFiles(path.resolve(project));
  await p.waitForFunction(()=>!busy&&(doc.clips.length||$('msg').textContent.includes('打开失败')));
  if(!await p.evaluate(()=>doc.clips.length))throw Error('工程未能载入');
  if(action==='capture'){
   const shot=async name=>{await p.waitForTimeout(280);await p.screenshot({path:path.join(dir,name+'.png')})};
   const original=await p.evaluate(()=>structuredClone(doc));
   const take=original.clips.find(c=>c.l===3&&!c.brandEnd&&!original.tracks[3].lock);
   if(!take)throw Error('此操作演示需要一条已解锁的正文 A3 音效。');
   const item=p.locator('.block[data-id="'+take.id+'"]');
   await p.waitForFunction(()=>!busy);
   await p.evaluate(t=>{seek(t);follow(true)},take.at);
   await item.scrollIntoViewIfNeeded();
   await shot('01-时间线');
   await item.click({position:{x:Math.max(1,Math.floor((await item.boundingBox()).width/2)),y:12}});
   await p.waitForSelector('#m-db',{timeout:8000});
   await shot('02-原始参数');
   const slider=p.locator('#m-db');
   await slider.focus();
   const direction=take.db<=-54?'ArrowRight':'ArrowLeft';
   for(let i=0;i<6;i++){
    await p.locator('#m-db').press(direction);
    if(i===2)await shot('03-调整中')
   }
   const updated=await p.evaluate(()=>structuredClone(doc));
   const after=updated.clips.find(c=>c.id===take.id);
   const before=take.db;
   take.db=after.db;
   if(Math.abs(after.db-before)<5.5||JSON.stringify(original.clips)!==JSON.stringify(updated.clips))throw Error('操作结果不符，未交付修改副本');
   await shot('04-修改后');
   const save=p.waitForEvent('download',{timeout:9000});await p.click('#save');
   await (await save).saveAs(path.join(dir,'操作副本.mulight'));
   fs.writeFileSync(path.join(dir,'操作记录.json'),JSON.stringify({track:'A3',at:take.at,before,after:after.db,otherClipsUnchanged:true},null,2));
   return
  }
  const file=p.waitForEvent('download',{timeout:1200000});
  await p.click('#export');
  const item=await Promise.race([file,p.waitForFunction(()=>!busy&&$('msg').textContent.includes('未导出'),null,{timeout:1200000}).then(()=>{throw Error('导出失败')})]);
  const ext=path.extname(item.suggestedFilename());
  if(!['.mp4','.mov'].includes(ext))throw Error('浏览器不支持 MP4 或 MOV 导出');
  const out=path.join(dir,'master'+ext);
  if(fs.existsSync(out))throw Error('成片已存在');
  await item.saveAs(out);
  if(await item.failure())throw Error('导出失败');
 }finally{await b.close()}
}
render().catch(e=>{console.error(String(e).slice(0,450));process.exitCode=1})
