export const limit=(n,a,b)=>Math.max(a,Math.min(b,n))
export const pad=n=>('0'+n).slice(-2)
export function tc(n,fps){let s=Math.floor(n/fps);return [pad(Math.floor(s/60)),pad(s%60),pad(Math.floor(n%fps))].join(':')}
function stamp(n,fps){
 let ms=Math.round(n*1000/fps),s=Math.floor(ms/1000)
 return [pad(Math.floor(s/3600)),pad(Math.floor(s/60)%60),pad(s%60)].join(':')+','+('00'+(ms%1000)).slice(-3)
}
export function srt(lines,fps){return [...lines].filter(c=>c.text.trim()).sort((a,b)=>a.a-b.a).map((c,i)=>(i+1)+'\r\n'+stamp(c.a,fps)+' --> '+stamp(c.b,fps)+'\r\n'+c.text.trim()+'\r\n').join('\r\n')}
export function readSrt(t,fps){
 const toFrame=part=>{let [h,m,s,ms]=part.split(/[:,.]/).map(Number);return Math.round(((h*60+m)*60+s+ms/1000)*fps)}
 return t.replace(/^\uFEFF/,'').trim().replace(/\r/g,'').split(/\n\s*\n/).map((b,i)=>{
  let m=b.match(/^(?:\d+\s*\n)?(\d{2}:\d\d:\d\d[,.]\d{3})\s*-->\s*(\d{2}:\d\d:\d\d[,.]\d{3})\s*\n([\s\S]+)$/)
  if(!m)throw Error('第 '+(i+1)+' 条 SRT 格式有误')
  return {a:toFrame(m[1]),b:toFrame(m[2]),id:'S'+(i+1),text:m[3].trim(),script:''}
 })
}
export function validate(j,original){
 if(['format','width','height','frames','fps'].some(k=>j[k]!==original[k]))throw Error('画幅、帧率或时长不匹配')
 for(let key of ['lines','titles']){
  if(!Array.isArray(j[key])||j[key].length>1000)throw Error('条目异常')
  const ids=new Set()
  let end=0
  for(let c of [...j[key]].sort((a,b)=>a.a-b.a)){
   if(!Number.isInteger(c.a)||!Number.isInteger(c.b)||c.a<0||c.b<=c.a||c.b>j.frames)throw Error('时间超出片长')
   if(key==='lines'&&c.a<end)throw Error('两句字幕时段重叠')
   end=c.b
   if(typeof c.id!=='string'||ids.has(c.id)||typeof c.text!=='string'||c.text.length>300)throw Error('条目格式有误')
   ids.add(c.id)
   if(key==='titles'){
    if(!['focus','split','air','impact','end','serif','model'].includes(c.style)||!/^#[\da-f]{6}$/i.test(c.color)||!['size','enter','x','y'].every(k=>Number.isFinite(c[k])&&c[k]>=0&&c[k]<=180)||c.enter<1||c.size<1)throw Error('样式数值异常')
   }else if(typeof c.script!=='string'||c.script.length>500)throw Error('旁白文稿格式有误')
  }
 }
 return j
}
export function saveAs(name,data,type='application/json'){
 let url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a')
 a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
