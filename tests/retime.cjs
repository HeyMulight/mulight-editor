// node tests/retime.cjs file.mulight  (three contiguous shots, first with linked audio, two overlapping A3)
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
async function check(){
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const page=await browser.newPage({offline:true,acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://test.invalid/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../studio.html'))}));
  await page.goto('https://test.invalid/#multitrack');
  const f=page.frames().find(f=>f.url()==='about:srcdoc');
  await f.waitForFunction(()=>!!$('sync').onclick);
  await f.locator('#project').setInputFiles(process.argv[2]);
  await f.waitForFunction(()=>!busy&&doc.clips.length>=6);
  const results=await f.evaluate(async()=>{
   const ok=(x,why)=>{if(!x)throw Error(why)};
   const ioFiles=new Map(),io={folder:'D:/Test/com.lveditor.draft',read:async p=>ioFiles.get(p)||null,
    write:async(p,b)=>{ioFiles.set(p,b)},size:async p=>ioFiles.get(p)?.size??-1,check:async()=>{}};
   const run=async()=>{try{syncState=await applyDraft(io)}finally{done()}};
   const root=async()=>jsonOf(await io.read(rootDraft)),put=x=>ioFiles.set(rootDraft,asBlob(x));
   const v=doc.clips.find(x=>!x.l),w=cutPair(v),third=cutPair(w),pair=v.d+w.d;
   const saved=()=>JSON.stringify([doc.clips.filter(x=>x.l>=2||x===third),doc.words,end()]);
   const initial=saved(),duration=v.d;
   doc.tracks[1].lock=true;
   ok(!retime(v,6,true)&&v.d===duration,'locked A1');
   doc.tracks[1].lock=false;
   ok(!retime(v,500,true)&&v.d===duration,'no negative duration');
   ok(retime(v,6,true)&&Math.abs(v.d-duration-.2)<1e-6&&Math.abs(v.d+w.d-pair)<1e-6,'borrow 6');
   ok(initial===saved()&&rateOf(v)===rateOf(linked(v)[1]),'fixed anchors');
   await run();
   const base=syncState.id,j=await root(),first=j.tracks[0].segments[0],fx=j.tracks.filter(t=>t.name.startsWith('A3'));
   ok(first.speed===rateOf(v)&&first.speed!==1&&j.materials.speeds.some(s=>s.id===first.extra_material_refs[0]&&s.speed===first.speed),'native speed');
   ok(fx.length===2,'overlapping effects');
   const c=doc.clips.find(x=>x.l===3),other=fx[1].segments[0];
   other.volume=.442;first.clip.rotation=12.5;other.custom={preserve:'manual'};
   const otherCopy=JSON.stringify(other);
   put(j);
   c.db-=3;c.at+=.2;render();
   await run();
   const merged=await root(),out=merged.tracks.filter(t=>t.name.startsWith('A3'));
   ok(syncState.patched===1&&syncState.id===base&&JSON.stringify(out[1].segments[0])===otherCopy&&merged.tracks[0].segments[0].clip.rotation===12.5,'lost refinement');
   const s=out[0].segments[0];
   ok(s.target_timerange.start===us(c.at)&&Math.abs(20*Math.log10(s.volume)-c.db)<1e-6,'wrong FX');
   const block=async why=>{
    const prev=ioFiles.get(rootDraft);let stopped=false;
    try{await run()}catch{stopped=true}
    ok(stopped&&ioFiles.get(rootDraft)===prev,why)
   };
   c.db-=1;s.volume=.821;put(merged);await block('both changed gain');
   s.volume=s.last_nonzero_volume;s.common_keyframes=[{}];put(merged);await block('keyframes');
   s.common_keyframes=[];out[0].attribute=1;put(merged);await block('locked');
   out[0].attribute=0;put(merged);
   v.d-=.01;await block('unsupported picture rewrite');v.d+=.01;
   const previous=ioFiles.get(rootDraft);
   ioFiles.set(rootDraft,new Blob(['protected']));await block('protected');
   ioFiles.set(rootDraft,previous);
   const rev=syncState.rev;syncState.rev=rev-1;await block('stale');syncState.rev=rev;
   return {guard:true,sameDraft:base===syncState.id,rev,fx:out.length,third:third.at}
  });
  assert.deepEqual(errors,[]);console.log('PASS',results)
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});

