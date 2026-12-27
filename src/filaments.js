// A fixed triangle buffer with an HDR centre line and a soft outer edge.
// All strokes are depth-tested in the same world pass as the tools.
import * as T from 'three'
const V=T.Vector3,core=[4.5,6.4,8.5],halo=[.77,1.12,7.5]
export function filaments(parent,limit,name){
 const g=new T.BufferGeometry(),idx=[]
 const positions=new T.BufferAttribute(new Float32Array(limit*12),3)
 const colors=new T.BufferAttribute(new Float32Array(limit*16),4)
 for(let j=0;j<limit;j++){
  const a=j*4;idx.push(a,a+1,a+2,a+2,a+1,a+3)
 }
 g.setIndex(idx)
 g.setAttribute('position',positions.setUsage(T.DynamicDrawUsage))
 g.setAttribute('color',colors.setUsage(T.DynamicDrawUsage))
 const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexColors:true,blending:T.AdditiveBlending,forceSinglePass:true})
 m.userData.transient=true
 const o=new T.Mesh(g,m);parent.add(o);o.frustumCulled=false;o.name=name;o.visible=false
 const along=new V(),span=new V(),last=new V(),to=new V(),diff=new V()
 let count=0
 function band(a,b,width,c,alpha,end=alpha){
  if(count>=limit||alpha<=0&&end<=0)return
  const j=count++*4,dx=span.x*width,dy=span.y*width,dz=span.z*width
  positions.setXYZ(j,a.x-dx,a.y-dy,a.z-dz);positions.setXYZ(j+1,a.x+dx,a.y+dy,a.z+dz)
  positions.setXYZ(j+2,b.x-dx,b.y-dy,b.z-dz);positions.setXYZ(j+3,b.x+dx,b.y+dy,b.z+dz)
  for(let k=0;k<4;k++)colors.setXYZW(j+k,...c,k<2?alpha:end)
 }
 function line(a,b,eye,r,core,halo,alpha,end=alpha){
  span.subVectors(eye,a).cross(along.subVectors(b,a)).normalize()
  if(halo){band(a,b,r*6.6,halo,alpha*.085,end*.085);band(a,b,r*2.56,halo,.29*alpha,.29*end)}
  band(a,b,r,core,alpha,end)
 }
 function arc(a,b,eye,r,steps,seed,strength,drift,c=core,h=halo){
  last.copy(a)
  let state=seed>>>0
  function noise(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296-.5}
  for(let j=1;j<=steps;j++){
   const f=j/steps
   diff.set(noise(),noise(),noise())
   to.lerpVectors(a,b,f).addScaledVector(diff,Math.sin(f*Math.PI)*drift)
   line(last,to,eye,r*(1+noise()*.54),c,h,strength)
   last.copy(to)
  }
 }
 function flush(){
  o.visible=count>0
  if(count){
   g.setDrawRange(0,count*6)
   positions.clearUpdateRanges();positions.addUpdateRange(0,count*12);positions.needsUpdate=true
   colors.clearUpdateRanges();colors.addUpdateRange(0,count*16);colors.needsUpdate=true
  }
  count=0
 }
 return {line,arc,flush,o}
}
