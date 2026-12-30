import React from 'react'
import {AbsoluteFill,useCurrentFrame,useVideoConfig,staticFile,delayRender,continueRender,cancelRender,Video} from 'remotion'

export const styles={split:'破风 · 双侧展开',focus:'对焦 · 切线显影',air:'留白 · 缓慢舒展',impact:'并行 · 巨字压入',end:'落款 · 收束显影'}
styles.serif='电影 · 宋体舒展'
styles.model='型号 · 品牌落款'
const mid='#ff4b23', clamp=t=>Math.min(1,Math.max(0,t)), ease=t=>1-Math.pow(1-clamp(t),4), sm=t=>clamp(t)**2*(3-2*clamp(t))
const transform=(x,y,s=1)=>'translate('+x+' '+y+') scale('+s+')'
function useFace(font){
 const [h]=React.useState(()=>delayRender('Loading title outlines'))
 React.useEffect(()=>{
  const face=new FontFace('ODBlack','url("'+font+'")',{weight:'900'})
  face.load().then(f=>{document.fonts.add(f);continueRender(h)}).catch(cancelRender)
 },[font,h])
}
const white='#fffdf0'
const Ink=({text,size=300,track=0,slant=0.16,width=1,x=0,y=0,fill,children})=>{
 const chars=Array.from(text),advance=size+track
 return <g transform={'translate('+x+' '+y+') matrix('+width+' 0 '+(-slant)+' 1 0 0)'} fill={fill}>
  {chars.map((c,i)=><text key={i} x={(i-(chars.length-1)/2)*advance} y={size*.378} fontSize={size} textAnchor="middle">{c}</text>)}{children}</g>
}
const line=(x,y,w,h,color,alpha=1)=><path transform={transform(x,y)} opacity={alpha} d={'M0 0h'+w+'l'+(-.45*h)+' '+h+'h'+(-w)+'Z'} fill={color}/>
function Card({c,index,frame}){
 const k=frame-c.a,r=c.b-frame, txt=c.text, chars=Array.from(txt),s=c.style, t=(k+.55)/c.enter,d=clamp(k/(c.b-c.a)),fade=sm((r-.45)/(s==='end'?18:5)),uid='od'+index
 const color=c.color||white
 if(s==='serif'||s==='model'){
  const base=s==='model',sz=160*c.size/100,opacity=sm(k/c.enter)*sm((r-1)/(c.exit||7))
  return <g transform={transform(c.x*38.4,c.y*21.6+(base?0:27*(1-ease(t))))} opacity={opacity}>
    <text fill={color} fontFamily={base?'Arial,sans-serif':'STSong,SimSun,serif'} fontWeight={400} textAnchor="middle" dominantBaseline="central" fontSize={sz} style={{letterSpacing:(base?.09:.21+.09*(1-ease(t/2.4)))*sz+'px',textShadow:'0 3px 18px #0009'}}>
    {base&&txt.startsWith('α')?<><tspan fill="#FA7735" fontSize={sz*1.21}>α</tspan>{txt.slice(1)}</>:txt}
    </text></g>
 }
 let body=null,tonal=null
 if(s==='split'||s==='impact'){
  let hit=s==='impact'
  const halves=[chars.slice(0,Math.ceil(chars.length/2)),chars.slice(Math.ceil(chars.length/2))]
  tonal=<rect width="3840" height="1920" y="120" fill="url(#edge)"/>
  body=halves.map((ch,q)=>{
   if(ch.length===0)return null
   let dir=q?1:-1, time=(k+.7-(hit?0:q*Math.round(c.enter*.28)))/c.enter, p=ease(time), trail=1-p
   if(time<=0)return null
   let x=dir*((chars.length===1?0:hit?1200:1150)+(hit?85:36)*d + (hit?655:-900)*trail)
   let size=hit?1008:504,w=Math.min(hit?.904:1.012,1100/size/ch.length), slant=hit?.156:.197
   let z=hit?1+.88*trail+.035*(1-d)**2:1+.022*trail,track=hit?0:1
   let origin=dir*(ch.length*size*w*.42),bound=chars.length===1?0:hit?485:515
   const clip=uid+'cut'+q,blur=uid+'velocity'+q
   // The moving aperture protects the subject in the middle and holds clear of the matte.
   return <g key={q} opacity={sm(time*4)*fade}>
     <defs>
      <clipPath id={clip}><path d={chars.length===1?'M-2000 -1800H2000V1800H-2000Z':'M'+(dir*bound+217)+' -1280H'+dir*2480+'V1280H'+(dir*bound-217)+'Z'}/></clipPath>
      <filter id={blur} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={((hit?51:83)*trail)+' '+((hit?27:1)*trail)}/></filter>
     </defs>
     <g clipPath={'url(#'+clip+')'}>
      <g transform={transform(x,hit?0:20,z)} filter={trail>.013?'url(#'+blur+')':undefined}>
       <Ink text={ch.join('')} size={size} track={track} slant={slant} width={w}/>
      </g>
      {!hit&&line(x+origin-(q?1:0)*(126+568*trail),350,126+568*trail,18,mid,sm(time*2))}
     </g>
   </g>
  })
 }else if(s==='focus'){
  const p=ease(t), focus=1-p,wide=Math.min(1,4/chars.length)
  tonal=<rect width="3840" height="1920" y="120" fill="url(#daylight)"/>
  body=<g opacity={fade}>
   <defs><clipPath id={uid}><path d={'M-970 -440H'+(-920+1960*p)+'l-150 880H-1100Z'}/></clipPath>
    <filter id={uid+'f'} x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation={34*focus}/></filter></defs>
   <g clipPath={'url(#'+uid+')'}><g filter={focus>.006?'url(#'+uid+'f)':undefined}>
    <Ink text={txt} size={365*wide} width={.99} slant={.171} track={-1+58*focus+5*d} x={-120*focus+14*d}/>
   </g></g>
   {line(-726+1205*ease(t*.85),237,(251+710*focus)*sm(t*3),15,mid)}
  </g>
 }else if(s==='air'){
   const a=ease(t),sz=Math.min(209,2420/chars.length)
   tonal=<rect width="3840" height="1920" y="120" fill="url(#ground)"/>
   body=<g opacity={sm(t*1.62)*fade} transform={transform(0,(1-a)*34)}>
    <Ink text={txt} size={sz} width={.98} track={15+65*a+42*d} slant={.04}/>
   </g>
 }else{
  const h=Math.min(112,2150/chars.length),adv=h+32+5*d
  body=chars.map((l,j)=>{
   const u=(k+.5-j/Math.max(1,chars.length-1)*c.enter*.4)/c.enter,e=ease(u)
   const x=(j-(chars.length-1)/2)*adv
   return <g key={j} opacity={fade*sm(u*2)} transform={transform(x,(1-e)*108)}>
   {l==='，'?<path d="M-19 20h32L-1 59h-21Z" fill={mid}/>:<Ink text={l} size={h} slant={.075}/>}</g>
  })
 }
 return <g fill={color}>
   <g opacity={sm((k+1)/6)*sm(r/6)}>{tonal}</g>
   <g transform={transform(c.x*38.4,c.y*21.6,c.size/100)}>{body}</g>
  </g>
}
export function Plates({job,font}){
 const frame=useCurrentFrame(),{width,height}=useVideoConfig()
 useFace(font||staticFile('Black.otf'))
 const cap=job.lines.find(c=>frame>=c.a&&frame<c.b&&c.text)
 const size=Math.min(width*.024,height*.045)
 return <AbsoluteFill>
 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3840 2160" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{fontFamily:'ODBlack,sans-serif',fontWeight:900}}>
  <defs>
   <linearGradient id="edge"><stop stopColor="#031014" stopOpacity=".56"/><stop offset=".5" stopColor="#051014" stopOpacity=".035"/><stop offset="1" stopColor="#031014" stopOpacity=".56"/></linearGradient>
   <radialGradient id="daylight" cx=".73" cy=".29" r=".29"><stop stopColor="#fffcea" stopOpacity=".39"/><stop offset="1" stopColor="#fffcea" stopOpacity="0"/></radialGradient>
   <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#050b11" stopOpacity="0" offset=".46"/><stop stopColor="#050b11" stopOpacity=".58" offset=".77"/><stop stopColor="#050b11" stopOpacity=".14" offset="1"/></linearGradient>
  </defs>
  {job.titles.map((c,i)=>frame>=c.a&&frame<c.b&&c.text?<Card key={c.id} index={i} c={c} frame={frame}/>:null)}
 </svg>
 {cap?<div style={{position:'absolute',width:'88%',left:'6%',bottom:'8.8%',color:'white',textAlign:'center',fontFamily:'ODBlack',fontWeight:900,fontSize:size,whiteSpace:'pre-wrap',overflowWrap:'anywhere',textShadow:'0 2px 5px #000,0 5px 28px #000'}}>{cap.text}</div>:null}
 </AbsoluteFill>
}
export function Scene({job,media,font}){
 return <AbsoluteFill style={{background:'#080a0c'}}>
  <Video src={media||staticFile('master.mp4')} useWebAudioApi={false} style={{width:'100%',height:'100%',objectFit:'contain'}}/>
  <Plates job={job} font={font}/>
 </AbsoluteFill>
}

