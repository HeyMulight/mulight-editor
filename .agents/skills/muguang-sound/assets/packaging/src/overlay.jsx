import React from 'react'
import {createRoot} from 'react-dom/client'
import {Player} from '@remotion/player'
import {Plates} from './titles'
window.mountMulight=(node,job)=>{
 const root=createRoot(node)
 const ref=React.createRef()
 const change=j=>root.render(<Player ref={ref} component={Plates} inputProps={{job:j,font:window.odfont}} durationInFrames={job.frames} fps={job.fps} compositionWidth={job.width} compositionHeight={job.height} controls={false} clickToPlay={false} style={{width:'100%',height:'100%',background:'transparent'}}/>)
 let last=-1
 change(job)
 return {update:j=>{last=-1;change(j)},at:n=>{if(n!==last&&ref.current){ref.current.seekTo(n);last=n}}}
}
