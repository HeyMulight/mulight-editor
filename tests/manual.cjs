// node tests/manual.cjs input.mp4 music.wav sfx.wav
// Supply short local media. This test uses a temporary offline origin, never an installed editor.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
async function check(){
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const page=await browser.newPage({offline:true,acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://test.invalid/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../studio.html'))}));
  await page.goto('https://test.invalid/#multitrack');
  const frame=page.frames().find(f=>f.url()==='about:srcdoc');
  await frame.waitForFunction(()=>!!$('sync').onclick);
  for(const tool of ['reference','pack','captions','watch','revision','parameters','order']){
   await frame.click('#'+tool);await frame.click('#dismiss')
  }
  for(const [lane,file] of [[0,process.argv[2]],[2,process.argv[3]],[3,process.argv[4]]]){
   await frame.evaluate(i=>{into=i},lane);
   await frame.locator('#files').setInputFiles(file);
   await frame.waitForFunction(i=>!busy&&doc.clips.some(c=>c.l===i),lane)
  }
  const result=await frame.evaluate(async()=>{
   const base=await (await parent.navigator.storage.getDirectory()).getDirectoryHandle('com.lveditor.draft',{create:true});
   const store=()=>webStore(base,'D:/Projects/com.lveditor.draft'),io=await store();
   const c=doc.clips.find(c=>c.l===3),v=doc.clips.find(c=>!c.l);
   doc.clips.push({...c,id:uid(),db:-3,fi:.01});
   doc.words.push({kind:'captions',at:0,d:1,size:5,y:85,color:'#abcdef',text:'Subtitle'});
   select(v.id);seek(v.d/2);command('split');render();
   const a=syncState=await applyDraft(io);done();
   const first=await jsonOf(await io.read(rootDraft));
   select(v.id);command('remove');doc.title='Updated';render();
   const b=syncState=await applyDraft(await store());done();
   const changed=await jsonOf(await io.read(rootDraft));
   const original=await hashBlob(await io.read(rootDraft));
   let rollback=false,guard=false;
   doc.title='Simulated write failure';
   try{await applyDraft({...io,write:(p,x)=>{if(p===metaDraft)throw Error('injected');return io.write(p,x)}})}
   catch(e){rollback=e.message==='injected'&&await hashBlob(await io.read(rootDraft))===original}
   done();changed.tracks[0].segments[0].volume=.42;await io.write(rootDraft,asBlob(changed));
   try{await applyDraft(io)}catch{guard=(await jsonOf(await io.read(rootDraft))).tracks[0].segments[0].volume===.42}
   done();doc.quality=2160;doc.ratio='16:9';render();
   return {same:a.id===b.id&&a.path===b.path,rev:b.rev,rollback,guard,
     split:first.tracks[0].segments.length,edited:changed.tracks[0].segments.length,source:changed.tracks[0].segments[0].source_timerange.start,
     layers:first.tracks.filter(t=>t.name.startsWith('A3')).length,word:first.materials.texts.length,size:outputSize()}
  });
  assert(result.same&&result.guard&&result.rollback&&result.source>0);
  assert.equal(result.rev,2);assert.equal(result.split,2);assert.equal(result.edited,1);
  assert.equal(result.layers,2);assert.equal(result.word,1);assert.deepEqual(result.size,{w:3840,h:2160});
  assert.deepEqual(errors,[]);console.log('PASS',result)
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
