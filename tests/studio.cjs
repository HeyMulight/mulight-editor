// node tests/studio.cjs <new QA folder>. Uses generated media only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{execFileSync:run}=require('node:child_process');
const dir=path.resolve(process.argv[2]),file=n=>path.join(dir,n);
fs.mkdirSync(dir,{recursive:false});
const scripts=path.resolve(__dirname,'../skills/muguang-sound/scripts');
function python(name,...args){return run('python',['-B','-X','utf8',path.join(scripts,name+'.py'),...args],{encoding:'utf8'})}
function ff(name,...args){run('ffmpeg',['-loglevel','error','-nostdin',...args,file(name)])}
ff('action.mp4','-f','lavfi','-i','testsrc2=s=480x270:r=30:d=2','-f','lavfi','-i','sine=d=2','-vf',"drawbox=x=0:y=0:w=iw:h=ih:c=white:t=fill:enable='eq(n,15)'",'-vcodec','libx264','-acodec','aac');
ff('sound.wav','-f','lavfi','-i','sine=d=1.8');
fs.writeFileSync(file('timing.srt'),'1\n00:00:00,100 --> 00:00:00,700\n你听\n\n2\n00:00:01,000 --> 00:00:01,600\n换了吗\n');
python('studio_review',file('action.mp4'),'--srt',file('timing.srt'),'--out',file('qa'));
const review=JSON.parse(fs.readFileSync(file('qa/审片.json')));
assert(review.issues.some(i=>i.code==='flash'&&i.at===.5));
async function runTest(){
 const b=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--mute-audio']});
 try{
  const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(9500);
  const site=pathToFileURL(path.resolve(__dirname,'../studio.html')).href;
  await p.goto(site+'#cases');await p.waitForSelector('#mtApp[open]');
  const f=p.frames().find(x=>x.url()==='about:srcdoc'),click=id=>f.click('#cr'+id),snap=n=>p.screenshot({path:file(n+'.png')});
  const set=async(k,n)=>f.locator('#cr'+k).setInputFiles(file(n));
  await f.waitForSelector('#crDesk[open]');
  assert.equal(await f.locator('#crLibrary button').count(),9);
  for(const id of ['guess','rewind','repair','trace','detail','one-shot'])await f.click('#crLibrary [data-key="'+id+'"]');
  await snap('cases');await click('Apply');
  assert.match(await f.locator('#crChosen').textContent(),/一镜三声/);
  await set('Video','action.mp4');await click('Repeat');for(const k of 'ABC')await set(k,'sound.wav');
  await f.fill('#crHit','0.3');
  const save=p.waitForEvent('download');await click('Plan');await (await save).saveAs(file('brief.json'));
  python('studio_flow','plan',file('brief.json'),file('plan'));
  const plan=JSON.parse(fs.readFileSync(file('plan/分镜.json')));assert.equal(plan.case.id,'one-shot');
  await click('Build');await f.waitForFunction(()=>!busy&&doc.clips.length>0);
  const d=await f.evaluate(()=>doc);
  assert.deepEqual(d.clips.filter(c=>c.l===3).map(c=>c.at),[.3,2.3,4.3]);
  assert.equal(new Set(d.clips.filter(c=>!c.l).map(c=>c.file)).size,1);
  console.log('PASS case -> brief -> storyboard, 3 synchronized sound cues');
  await f.click('#undo');await f.click('#creativeEntry');await f.click('[data-mode=talk]');
  await set('Video','action.mp4');await set('Srt','timing.srt');await click('Build');
  await f.waitForFunction(()=>!busy&&doc.words.length===2);
  assert.deepEqual(await f.evaluate(()=>doc.words.map(w=>w.at)),[.1,1]);
  await f.click('#creativeEntry');await f.click('[data-mode=demo]');await click('Diff');
  await set('Before','action.mp4');await set('After','action.mp4');
  await f.waitForFunction(()=>+$('crScrub').max>1);await click('Plus');
  await f.waitForFunction(()=>Math.abs($('crVBefore').currentTime-1/30)<.001&&Math.abs($('crVAfter').currentTime-1/30)<.001);
  await click('DeskClose');await click('Audit');await set('Film','action.mp4');
  await f.waitForFunction(()=>$('crFacts').textContent.includes('抽样点'));
  await set('Report','qa/审片.json');
  await f.waitForFunction(()=>$('crFacts').textContent.includes('逐帧报告'));
  await f.click('#crFindings button');await f.waitForFunction(()=>$('crViewer').currentTime>.49);
  await snap('review');await click('DeskClose');
  console.log('PASS SRT, comparison scrub, offline sample and timecode report');
  const r=await b.newPage({offline:true});await r.goto(pathToFileURL(file('qa/审片.html')).href);
  await r.click('#list button');await r.waitForFunction(()=>document.querySelector('video').currentTime>.49);
  assert.deepEqual(errors,[]);console.log('PASS flash injection at 00:00.50, navigable local report')
 }finally{await b.close()}
}
runTest().catch(e=>{console.error(e);process.exitCode=1})
