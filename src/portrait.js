import {groom} from './groom.js'
import {faceMesh,auricles} from './facial_relief.js'
import {expression,landmarks} from './expression.js'
import * as T from 'three'
import {portraitRange} from './portrait_detail.js'
import {joint,mesh,mat,wire,box,batch} from './rig.js'
// Template geometry only. Each face retains its own eyes, shader uniforms and expression weights.

export function portrait(head,map,id=-1,frames=id<0||id===1){
 const coworker=id>=0,glazed=frames
 const index=coworker?id:3
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const face=mat(0xfff9f6,.61,0,{map})
 const glasses=mat(0xc69a5e,.29,.85),lens=mat(0xc8e1fd,.06,.4,{opacity:.092,transparent:true,depthWrite:false})
 const surface=faceMesh(head,face,index,landmarks[index])
 for(const s of [-1,1]){
  if(!glazed)continue
  // Full rim with a flattened brow and recessed temples.
  const rim=[[-.027,.012],[-.02,.016],[.01,.0165],[.027,.014],[.029,.008],[.026,-.011],[.019,-.015],[-.018,-.015],[-.025,-.011],[-.027,.012]]
  const frame=joint(head,s*.036,.115,.097);frame.rotation.y=s*.232
  wire(frame,glasses,rim.map(([u,v])=>[s*u,v,0]),.00114)
  box(frame,lens,0,.001,0,.053,.029,.001,.0004)
  wire(head,glasses,[[s*.063,.125,.09],[s*.078,.124,.079],[s*.083,.125,.014],[s*.084,.12,-.02]],.0016)
  box(head,glasses,s*.067,.125,.089,.008,.004,.003,.0008)
 }
 if(glazed)wire(head,glasses,[[-.01,.119,.104],[0,.123,.107],[.01,.119,.104]],.0014)
 batch(head)
 auricles(head,index)
 const animate=expression(surface,index),hair=groom(head,index)
 const tick=(dt,t,look,speed,talk,age,hit,fall,f)=>{
  animate(dt,t,look,talk,age,hit,fall,f)
  hair(dt,t,look,speed,hit,fall)
 }
 tick.lod=portraitRange(head)
 return tick
}
