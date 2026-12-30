async function sha(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('')}
const uuid=()=>crypto.randomUUID().toUpperCase(),us=t=>Math.round(1e6*t);
const rootDraft='draft_content.json',metaDraft='draft_meta_info.json',markDraft='mulight-binding.json';
function wav(buffer){
 const pcm=pcm16(buffer),n=pcm.byteLength,h=new DataView(new ArrayBuffer(44));
 const tag=(i,s)=>[...s].forEach((x,j)=>h.setUint8(i+j,x.charCodeAt(0)));
 tag(0,'RIFF');h.setUint32(4,n+36,true);tag(8,'WAVEfmt ');tag(36,'data');
 for(const [i,x] of [[16,16],[24,buffer.sampleRate],[28,4*buffer.sampleRate],[40,n]])h.setUint32(i,x,true);
 for(const [i,x] of [[20,1],[22,2],[32,4],[34,16]])h.setUint16(i,x,true);
 return new Blob([h.buffer,pcm],{type:'audio/wav'})
}
const suffix=a=>{const ext=a.name.split('.').pop().toLowerCase();if(!/^(mov|mp4|mkv|webm|m4v|wav|mp3|aac|m4a|ogg|flac|opus|aif|aiff|wma)$/.test(ext))throw Error('请将 '+a.name+' 转换成 MP4 或 WAV 再同步');return ext};
function prepareDraft(folder,path,old){
 const data=__TEMPLATE__,meta=__META__,now=Date.now()*1000,created=old?.created||now,id=old?.id||uuid(),m=data.materials;
 const {w,h}=outputSize(),duration=us(len),files=new Map(),tracks=data.tracks,groups=[],sources=new Map(),mapping={};
 const move=y=>({alpha:1,rotation:0,flip:{horizontal:false,vertical:false},scale:{x:1,y:1},transform:{x:0,y}});
 Object.assign(data,{id,name:title(),duration,fps,canvas_config:{width:w,height:h,ratio:'original'}});data.config.maintrack_adsorb=false;
 Object.assign(meta,{draft_fold_path:path,draft_name:title(),draft_id:old?.app||id,draft_root_path:folder,draft_cover:'draft_cover.jpg',draft_json_file:path+'/'+rootDraft,draft_new_version:data.new_version,tm_draft_create:created,tm_draft_modified:now,tm_duration:duration,draft_is_invisible:false,streaming_edit_draft_ready:true});
 function lane(l,start,stop){
  const list=groups[l]??=[];
  let row=list.find(r=>r.end<=start);
  if(!row){
   const name=['V1 画面','A1 原声与旁白','A2 配乐','A3 音效','包装','字幕'][l]+(list.length?' '+(list.length+1):'');
   const track={id:uuid(),name,type:l===0?'video':l>3?'text':'audio',is_default_name:false,attribute:0,flag:0,segments:[]};
   row={index:tracks.length,track};list.push(row);tracks.push(track)
  }
  row.end=stop;return row
 }
 function segment(c,l,mid,volume,refs){
  const start=us(c.at),stop=Math.min(duration,us(c.at+c.d)),d=stop-start,row=lane(l,start,stop);
  const s={id:uuid(),material_id:mid,source_timerange:l>3?null:{start:us(c.off),duration:Math.round(d*rateOf(c))},target_timerange:{start,duration:d},render_index:l>3?14000+row.index:row.index,track_render_index:0,track_attribute:0,visible:true,speed:rateOf(c),volume,last_nonzero_volume:volume||1,reverse:false,is_tone_modify:false,common_keyframes:[],keyframe_refs:[],extra_material_refs:refs,enable_adjust:true,enable_color_correct_adjust:false,enable_color_curves:true,enable_color_match_adjust:false,enable_color_wheels:true,enable_lut:true,enable_smart_color_adjust:false,clip:null,hdr_settings:null};
  if(!l||l>3){s.clip=move(l>3?1-c.y/50:0);s.uniform_scale={on:true,value:1}}
  if(!l)s.hdr_settings={intensity:1,mode:1,nits:1000};
  row.track.segments.push(s);if(l===3)mapping[c.id]=s.id
 }
 for(const c of [...doc.clips].sort((a,b)=>a.l-b.l||a.at-b.at)){
  const a=assets.get(c.file),video=c.l===0,derived=!video&&a.video;
  if(derived&&a.audio.stream)throw Error('大视频的内嵌原声未解码。请解除音画关联、移除该原声片段并导入独立音频后重试。');
  const filename='Media/'+a.id+(derived?'-voice.wav':'.'+suffix(a)),file=path+'/'+filename;
  const dur=us(video?a.d:a.audio.duration),mid=uuid(),speed=uuid(),refs=[speed];
  if(!sources.has(filename)){
   const local=uuid();sources.set(filename,local);
   files.set(filename,derived?()=>wav(a.audio):()=>a.file);
   meta.draft_materials[0].value.push({id:local,file_Path:file,extra_info:a.name,duration:dur,type:0,metetype:video?'video':'music',height:video?a.h:0,width:video?a.w:0,create_time:Math.floor(created/1e6),import_time:Math.floor(now/1e6),import_time_ms:now,item_source:1,md5:'',roughcut_time_range:{start:-1,duration:-1},sub_time_range:{start:-1,duration:-1}})
  }
  const media={id:mid,duration:Math.max(dur,us(srcAt(c,c.d))),local_material_id:sources.get(filename),path:file,category_id:'',category_name:'local'};
  if(video)m.videos.push({...media,material_id:mid,material_name:a.name,type:'video',width:a.w,height:a.h,has_audio:false,check_flag:63487,crop:{upper_left_x:0,upper_left_y:0,upper_right_x:1,upper_right_y:0,lower_left_x:0,lower_left_y:1,lower_right_x:1,lower_right_y:1},crop_ratio:'free',crop_scale:1,media_path:'',audio_fade:null});
  else{
   m.audios.push({...media,name:a.name,music_id:mid,type:'extract_music',check_flag:3,app_id:0,copyright_limit_type:'none',effect_id:'',formula_id:'',source_platform:0,wave_points:[]});
   if(c.fi||c.fo){const id=uuid();refs.push(id);m.audio_fades.push({id,fade_in_duration:us(c.fi),fade_out_duration:us(c.fo),type:'audio_fade',fade_type:0})}
  }
  m.speeds.push({id:speed,curve_speed:null,mode:0,speed:rateOf(c),type:'speed'});
  segment(c,c.l,mid,video||!audible(c)?0:Math.pow(10,c.db/20),refs)
 }
 for(const x of [...doc.words].sort((a,b)=>a.at-b.at)){
  if(us(x.at)>=duration)continue;
  const color=x.color.slice(1).match(/../g).map(s=>parseInt(s,16)/255),mid=uuid(),size=x.size*1.5;
  const content=JSON.stringify({text:x.text,styles:[{fill:{content:{solid:{color,alpha:1}}},range:[0,x.text.length],size,bold:x.kind==='pack',italic:false,underline:false}]});
  m.texts.push({id:mid,type:'text',content,font_size:size,text_color:x.color,text_alpha:1,alignment:1,global_alpha:1,line_spacing:.02,letter_spacing:0,check_flag:7,typesetting:0,font_path:'',font_name:'',font_id:'',is_rich_text:true,line_max_width:.92,line_max_width_fixed:false});
  segment(x,x.kind==='pack'?4:5,mid,1,[])
 }
 return {data,meta,files,id,created,mapping}
}
