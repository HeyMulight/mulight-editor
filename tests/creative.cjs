// node tests/creative.cjs [optional directory for rendered samples]
// FFmpeg synthesizes all media. Jianying tests use isolated browser storage.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process');
const dir=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'creative-'));
fs.mkdirSync(dir,{recursive:true});
const tmp=n=>path.join(dir,n);
const ff=(name,...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y',...args,tmp(name)]);
ff('sample.mp4','-f','lavfi','-i','testsrc2=s=480x270:r=30:d=5','-f','lavfi','-i','sine=frequency=330:duration=5','-vcodec','libx264','-pix_fmt','yuv420p','-acodec','aac');
ff('still.mp4','-f','lavfi','-i','color=c=blue:s=480x270:r=30:d=2','-vcodec','libx264');
ff('line.wav','-f','lavfi','-i','sine=frequency=420:duration=3.6','-af',"volume=enable='between(t,1.7,1.9)':volume=0");
ff('bed.wav','-f','lavfi','-i','anoisesrc=d=10:c=pink:a=0.04');
async function check(){
 const browser=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--mute-audio']});
 const errors=[];
 try{
  for(const mode of ['promo','talk','demo']){
   const page=await browser.newPage({viewport:{width:1440,height:900},offline:true,acceptDownloads:true});
   page.setDefaultTimeout(9000);page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://test.invalid/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../studio.html'))}));
   await page.goto('https://test.invalid/#'+mode);
   const f=page.frames().find(f=>f.url()==='about:srcdoc');
   const state=()=>f.evaluate(()=>structuredClone(doc)), input=(id,...files)=>f.locator('#cr'+id).setInputFiles(files.map(tmp));
   const build=async(id='crBuild')=>{
    await f.click('#'+id);
    await f.waitForFunction(()=>!busy&&(!$('creator').open||$('crStatus').classList.contains('error')),null,{timeout:26000});
    assert(!await f.locator('#creator').isVisible(),await f.locator('#crStatus').textContent());
   };
   const ending=async()=>{await f.click('#creativeEntry');await f.click('[data-mode=ending]')};
   await f.waitForSelector('#creator[open]');
   assert.equal(await f.locator('[aria-pressed=true]').getAttribute('data-mode'),mode);
   await f.fill('#crTitle','测试 '+mode);
   await f.fill('#crScript','先看效果\n再看操作');
   await input('Video','sample.mp4','still.mp4');await input('Music','bed.wav');
   if(mode==='talk')await input('Voice','line.wav');
   const key={promo:'editor',talk:'sfx',demo:'lab'}[mode];
   await f.selectOption('#crEnd',key);
   await build();
   const a=await state(),body={promo:6,talk:3.6,demo:7}[mode];
   assert.equal(a.creative.body,body);assert.equal(a.words.length,2);
   const tail=a.clips.filter(c=>c.brandEnd);
   assert.deepEqual(tail.map(c=>[c.l,c.at,c.d,c.endKey]),[[0,body,4,key],[3,body,4,key]]);
   assert.equal(a.clips.filter(c=>c.l===0).length,3);
   assert.equal(a.clips.find(c=>c.l===2).d,body);
   if(mode==='talk'){
    assert(Math.abs(a.words[1].at-1.8)<.13);assert(a.words.every(w=>w.kind==='captions'));
    assert.equal(a.clips.filter(c=>c.l===1).length,1)
   }
   if(mode==='demo')assert.deepEqual(a.words.map(w=>w.at),[0,5]);
   if(mode==='promo')assert.equal(a.clips[0].d,4);
   if(process.argv[2])await page.screenshot({path:tmp(mode+'.png')});
   const download=async(id,name)=>{
    const promise=page.waitForEvent('download',{timeout:120000});await f.click('#'+id);
    const item=await promise;await item.saveAs(tmp(name));assert(!await item.failure())
   };
   await download('save',mode+'.mulight');
   await f.click('#new');await f.locator('#project').setInputFiles(tmp(mode+'.mulight'));
   await f.waitForFunction(()=>!busy&&doc.clips.length>0);
   assert.deepEqual((await state()).clips,a.clips);
   console.log('PASS',mode,'reopen',a.clips.length,'clips',a.words.length,'titles');
   if(mode==='talk'){
    const result=await f.evaluate(async()=>{
     const base=await (await parent.navigator.storage.getDirectory()).getDirectoryHandle('com.lveditor.draft',{create:true});
     const io=await webStore(base,'D:/Tests/com.lveditor.draft');syncState=await applyDraft(io);done();
     const draft=await jsonOf(await io.read(rootDraft));
     return {tracks:draft.tracks.map(t=>t.name),shots:draft.tracks[0].segments.length,texts:draft.materials.texts.length}
    });
    assert.equal(result.shots,3);assert.equal(result.texts,2);
    for(const track of ['A1','A2','A3'])assert(result.tracks.some(t=>t.startsWith(track)));
    console.log('PASS isolated draft',result);
    if(process.argv[2])await download('export','talk.mp4')
   }
   await ending();await f.selectOption('#crEnd',key==='lab'?'editor':'lab');await build();
   assert.deepEqual((await state()).clips.filter(c=>!c.brandEnd),a.clips.filter(c=>!c.brandEnd));
   await ending();await build('crRemove');assert(!(await state()).clips.some(c=>c.brandEnd));
   await f.click('#undo');assert.equal((await state()).clips.length,a.clips.length);
   await f.evaluate(()=>doc.tracks[3].lock=true);await ending();await f.click('#crRemove');
   assert.match(await f.locator('#crStatus').textContent(),/锁定/);
   assert.equal((await state()).clips.length,a.clips.length);
   await f.click('#crDismiss');await f.evaluate(()=>{doc.tracks[3].lock=false;doc.clips.find(c=>c.brandEnd&&c.l===3).db=-8});
   await f.click('#creativeEntry');await input('Video','still.mp4');await f.fill('#crScript','追加');await build();
   const again=await state();
   assert.equal(again.clips.filter(c=>c.brandEnd).length,2);
   assert.equal(again.clips.find(c=>c.brandEnd&&c.l===3).db,-8);
   assert.equal(again.clips.find(c=>c.brandEnd).at,body+2);
   await f.click('#creativeEntry');await f.click('[data-mode=talk]');
   await input('Video','still.mp4');await input('Voice','line.wav');await f.click('#crBuild');
   await f.waitForFunction(()=>!busy&&$('crStatus').classList.contains('error'));
   assert.match(await f.locator('#crStatus').textContent(),/画面比人声短/);
   assert.deepEqual((await state()).clips,again.clips);
   if(mode==='demo'){
    const plan={title:'从代码到时间线',creative:{mode:'demo',ending:'editor'},ratio:'4:5',
     clips:[{track:'V1',file:'sample.mp4',start:0,frames:60,original_audio:true},{track:'A2',file:'bed.wav',start:0,frames:90}],
     words:[{text:'对比',kind:'pack',start:6,frames:32},{text:'调整声音',start:40,frames:28}]};
    const generated=tmp('source-'+Date.now()+'.mulight');
    fs.writeFileSync(tmp('shots.json'),JSON.stringify(plan));
    execFileSync('python',['-B','-X','utf8',path.resolve(__dirname,'../skills/muguang-sound/scripts/source_timeline.py'),tmp('shots.json'),generated]);
    await f.click('#crDismiss');await f.click('#new');await f.click('#discard');await f.locator('#project').setInputFiles(generated);
    await f.waitForFunction(()=>!busy&&doc.title==='从代码到时间线');
    const src=await state();assert.equal(src.ratio,'4:5');assert.equal(src.words.length,2);
    assert.deepEqual(src.clips.filter(c=>c.brandEnd).map(c=>[c.l,c.at]),[[0,3],[3,3]]);
    await ending();
    const choose=async file=>{
     const chooser=page.waitForEvent('filechooser');
     await f.selectOption('#crEnd','custom');await (await chooser).setFiles(file)
    };
    await choose(tmp('still.mp4'));await build();
    const own=(await state()).clips.filter(c=>c.brandEnd);
    assert.deepEqual(own.map(c=>[c.l,c.at,c.d,c.endKey]),[[0,3,2,'custom']]);
    await ending();await build('crRemove');
    assert.deepEqual((await state()).clips,src.clips.filter(c=>!c.brandEnd));
    console.log('PASS code-generated source timeline, audio overhang and silent custom ending')
   }
   await page.close()
  }
  assert.deepEqual(errors,[]);console.log('PASS replace, remove, undo, lock, append, insufficient footage')
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
