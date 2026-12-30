// Offline browser test. Generate original, temporary solid-color footage.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ml-vault-')),resolve=(...a)=>path.resolve(temp,...a);
const source=path.resolve(__dirname,'../studio.html'),scripts=path.resolve(__dirname,'../skills/muguang-sound/scripts');
const py=(s,...a)=>execFileSync('python',['-B','-X','utf8',path.join(scripts,s+'.py'),...a],{windowsHide:true,encoding:'utf8'});
async function run(){
 const sample=resolve('a.mp4'),captions=resolve('a.srt'),index=resolve('book.json');
 const make=(file,color)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=320x180:r=25:d=1[a];color=c='+color+':s=320x180:r=25:d=1[b];[a][b]concat=n=2:v=1:a=0','-f','lavfi','-i','sine=d=2','-c:v','libx264','-c:a','aac',file],{windowsHide:true});
 make(sample,'white');make(resolve('b.mp4'),'gold');
 fs.writeFileSync(captions,'1\n00:00:00,050 --> 00:00:00,950\n私有字幕\n');
 py('casebook',sample,'--attach',captions,'--index',index,'--editor',source,'--output',resolve('private.html'));
 py('casebook',sample,'--index',index);
 const book=JSON.parse(fs.readFileSync(index));assert.equal(book.items.length,1);
 assert.equal(book.items[0].files[0].lines,1);assert.equal(book.items[0].cuts.length,1);
 const b=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--mute-audio']});
 const errors=[];
 try{
 async function page(){
  const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:820}});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
  await p.goto(pathToFileURL(source).href+'#collect');return p
 }
 const frame=async p=>{await p.waitForSelector('#mtApp[open]');const f=p.frames().find(t=>t.url()==='about:srcdoc');await f.waitForSelector('#lvStart');return f};
 const scan=async(f,pattern='新增 1')=>{
  await f.click('#lvStart');await f.waitForFunction(()=>document.getElementById('lvProgress').hidden&&document.getElementById('lvTip').innerText.includes('新增'));
  assert((await f.innerText('#lvTip')).includes(pattern),await f.innerText('#lvTip'));
  await f.waitForFunction(()=>document.getElementById('lvMovie').readyState>=2)
 };
 const save=async(p,f,button,file)=>{const [d]=await Promise.all([p.waitForEvent('download'),f.click(button)]);await d.saveAs(file)};
 const p=await page();let f=await frame(p);
 if(process.argv[2])await p.screenshot({path:path.resolve(process.argv[2],'add.png')});
 await f.setInputFiles('#lvInput',sample);await f.setInputFiles('#lvAttach',captions);
 await f.fill('#lvName','第一部');await f.fill('#lvMemo','私人笔记');await f.selectOption('#lvMode','promo');
 await scan(f);const desc=await f.innerText('#lvNotes');
 assert(desc.includes('私有字幕')&&desc.includes('总混音强段')&&desc.includes('私人笔记'),desc);
 assert.equal(await f.locator('#lvMarks button').count(),2);
 await p.reload();f=await frame(p);await f.click('[data-area=mine]');
 await f.waitForFunction(()=>document.getElementById('lvMovie').readyState>=2);
 await save(p,f,'#lvBackup',resolve('one.mlcase'));
 await f.click('[data-area=add]');await f.setInputFiles('#lvInput',[sample,resolve('b.mp4')]);await scan(f,'跳过 1');
 await f.click('#lvEdit');await f.fill('#lvEditTitle','第一部');await f.click('#lvSave');
 await f.waitForFunction(()=>document.querySelectorAll('#lvVersions option').length===2);
 await f.click('#lvHide');await f.waitForFunction(()=>document.querySelectorAll('#lvVersions option').length===1);
 await f.click('#lvArchive');await f.click('#lvHide');await f.waitForFunction(()=>document.querySelectorAll('#lvList button').length===0);
 const next=await page(),g=await frame(next);await g.setInputFiles('#lvInput',resolve('one.mlcase'));await scan(g);
 assert((await g.innerText('#lvNotes')).includes('私有字幕'));
 await g.click('#lvUse');await g.check('#crMatchCase');await g.fill('#crTitle','新项目');await g.fill('#crGoal','动作');
 const plan=resolve('brief.json');await save(next,g,'#crPlan',plan);
 const raw=fs.readFileSync(plan,'utf8');assert(!/私有字幕|私人笔记|file:\/\/|\.srt|\.mp4/.test(raw));
 assert.equal(JSON.parse(raw).caseMethod.rhythm.length,2);py('studio_flow','plan',plan,resolve('out'));
 assert.deepEqual(errors,[]);console.log('PASS import, audio, captions, persistence, duplicate, versions, archive, backup restore, private brief & plan')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
