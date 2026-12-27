// Millimetre drawings. U runs from the palm to the business end (-local X).
// Weld each rigid assembly into a single shared microfinish atlas. Movable
// carriages, ribbons, springs and canopy are separate from this operation.
import * as T from 'three'
import {joint,mesh,box,canvas,V,pi} from './rig.js'
export const RUBBER=0,IRON=1,TITANIUM=2,BRASS=3,AMBER=4,CARMINE=5,WOOD=6,COPPER=7,
 IVORY=8,BLUE=9,LEATHER=10,CHROME=11,SLATE=12,BLACK=13,TEAL=14,PLUM=15
const colors=[
 [43,44,42,.73,.04],[66,69,73,.38,.72],[169,181,188,.32,.81],[216,166,89,.313,.83],
 [250,165,33,.39,.064],[170,30,29,.29,.105],[104,51,32,.38,.044],[209,110,54,.28,.83],
 [221,212,180,.366,.095],[30,53,78,.371,.29],[55,38,30,.58,.018],[221,222,215,.214,.929],
 [82,104,111,.45,.47],[21,23,27,.62,.073],[18,123,128,.327,.21],[54,36,62,.37,.23]
]
const S=144,G=6,W=S*4
let alloy
const TAU=2*pi,{cos,sin,max,min,abs}=Math
export function atlas(){
 if(alloy)return alloy
 const paint=new Uint8ClampedArray(W*W*4),orm=new Uint8ClampedArray(paint.length),normal=new Uint8ClampedArray(paint.length)
 let state=171367
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const relief=new Float32Array(W*W)
 for(let k=0;k<16;k++){
  const [r,g,b,rough,metal]=colors[k],brushed=metal>.4
  const x0=(k%4)*S,y0=(k>>2)*S
  const scuffs=new Float32Array(S*S)
  for(let n=0;n<(brushed?78:32);n++){
   const x0=rand()*S,y0=rand()*S,len=rand()*43+3,dy=rand()*.93-.5
   for(let i=0;i<len;i++){
    const x=x0+i|0,y=y0+i*dy|0
    if(y>=0&&y<S&&x<S)scuffs[x+y*S]=sin(pi*i/len)*(.27+.73*rand())
   }
  }
  for(let y=0;y<S;y++){
   const stripe=rand()-.5
   for(let x=0;x<S;x++){
    const i=x0+x+(y0+y)*W,d=i*4
    const u=x/S,v=y/S
    const worn=max(0,(4+G-min(x,y,S-1-x,S-1-y))/(4+G))
    const grain=(rand()-.5),nick=scuffs[x+y*S]
    let val=grain*(brushed?14:8)+stripe*(brushed?13:1)+sin(x*.064+y*.121)*2.4
    let h=grain*(brushed?.13:.22)+stripe*(brushed?.092:.006)
    if(k===WOOD){
     const t=sin(y*.61+sin(x*.067+y*.03)*1.2+sin(y*.21+x*.044)*1.2)
     val+=10*t+8*sin(y*.166+.54*sin(u*TAU));h+=.049*t
    }
    if(k===RUBBER||k===LEATHER){
     const t=sin((u+v)*TAU*14)*sin((v-u)*TAU*14)
     h+=t*.137;val+=t*9
    }
    relief[i]=h-nick*.195-.248*worn
    const l=1+(val+nick*62+17*worn)/153
    paint[d]=l*r+nick*18;paint[d+1]=l*g+nick*22;paint[d+2]=l*b+nick*31
    orm[d]=255;orm[d+1]=(rough+.086*grain+stripe*.037+.07*nick-.097*worn)*255;orm[d+2]=metal*255
    paint[d+3]=orm[d+3]=255
   }
  }
 }
 for(let i=0;i<relief.length;i++){
  const dx=(relief[i-1]||0)-(relief[i+1]||0),dy=(relief[i-W]||0)-(relief[i+W]||0)
  const len=127/Math.sqrt(1+dx*dx+dy*dy)
  normal[i*4]=128+dx*len;normal[i*4+1]=128+dy*len;normal[i*4+2]=128+len;normal[i*4+3]=255
 }
 function texture(rgb){
  const t=new T.DataTexture(new Uint8Array(rgb.buffer),W,W)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true
  t.anisotropy=4;t.needsUpdate=true
  return t
 }
 const map=texture(paint),roughnessMap=texture(orm)
 map.colorSpace=T.SRGBColorSpace
 alloy=new T.MeshStandardMaterial({map,normalMap:texture(normal),normalScale:new T.Vector2(.56,.56),
  roughnessMap,metalnessMap:roughnessMap,roughness:1,metalness:1})
 alloy.userData.workshop=true;alloy.name='工具箱 · 烤漆 / 胡桃木 / 黄铜 / 拉丝钢'
 return alloy
}
const dummy=new T.MeshBasicMaterial()
function part(o,k){o.userData.finish=k;return o}
export function block(p,k,u,y,z,a,b,c,r=0){
 return part(box(p,dummy,-u*.001,y*.001,z*.001,a*.001,b*.001,c*.001,r*.001),k)
}
export function cyl(p,k,u,y,z,r,h,axis='x',n=24){
 const m=mesh(p,new T.CylinderGeometry(.001*r,.001*r,.001*h,n),dummy,-.001*u,.001*y,.001*z)
 if(axis==='x')m.rotation.z=pi/2
 if(axis==='z')m.rotation.x=pi/2
 return part(m,k)
}
// A revolved section with independent radii, alternating grooves and eased edges.
export function turn(p,k,rows,n=36){
 const pos=[],uv=[],idx=[]
 for(let i=0;i<rows.length;i++){
  const [x,w,b=w]=rows[i]
  for(let j=0;j<=n;j++){
   const a=TAU*j/n
   pos.push(-x*.001,cos(a)*w*.001,sin(a)*b*.001)
   uv.push(i/(rows.length-1),j/n)
   if(i&&j){
    const d=i*(n+1)+j,e=d-n-1
    idx.push(e-1,d-1,e,d-1,d,e)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
 const a=new V(),b=new V(),normal=g.attributes.normal
 for(let i=0;i<rows.length;i++){
  const j=i*(n+1)
  a.fromBufferAttribute(normal,j).add(b.fromBufferAttribute(normal,j+n)).normalize()
  normal.setXYZ(j,a.x,a.y,a.z);normal.setXYZ(j+n,a.x,a.y,a.z)
 }
 return part(mesh(p,g,dummy),k)
}
export function rod(p,k,a,b,r,n=7){
 const start=new V(...a).multiplyScalar(.001),end=new V(...b).multiplyScalar(.001)
 start.x*=-1;end.x*=-1
 const d=end.clone().sub(start)
 const o=mesh(p,new T.CylinderGeometry(.001*r,.001*r,d.length(),n,1,true),dummy)
 o.position.lerpVectors(start,end,.5)
 o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize())
 return part(o,k)
}
export function loop(p,k,pts,r,steps,closed=false){
 const curve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new V(-x*.001,y*.001,z*.001)),closed)
 return part(mesh(p,new T.TubeGeometry(curve,steps,r*.001,7,closed),dummy),k)
}
export function stud(p,u,y,z,rad=2.9,tilt=.36){
 cyl(p,IRON,u,y,z,rad*1.26,1.4,'y')
 cyl(p,TITANIUM,u,y-.85,z,rad,1.6,'y')
 block(p,BLACK,u,y-1.677,z,1.36*rad,.18,.73).rotation.y=tilt
}
export function weld(parent,name,draw){
 const src=new T.Group()
 draw(src);src.updateMatrixWorld()
 const coords=[],uv=[],normal=[],idx=[]
 const v=new V(),m=new T.Matrix3()
 src.traverse(obj=>{
  if(!obj.isMesh)return
  const k=obj.userData.finish
  if(!Number.isInteger(k))throw new Error('Undefined tool finish in '+name)
  const gx=(k%4)*S+G,gy=(k>>2)*S+G,sz=S-G*2
  const g=obj.geometry,a=g.attributes,off=coords.length/3,count=a.position.count
  m.getNormalMatrix(obj.matrixWorld)
  for(let j=0;j<count;j++){
   v.fromBufferAttribute(a.position,j).applyMatrix4(obj.matrixWorld);coords.push(v.x,v.y,v.z)
   v.fromBufferAttribute(a.normal,j).applyMatrix3(m).normalize();normal.push(v.x,v.y,v.z)
   uv.push((gx+sz*a.uv.getX(j))/W,(gy+sz*a.uv.getY(j))/W)
  }
  for(let j=0;j<(g.index?.count??count);j++)idx.push(off+(g.index?g.index.array[j]:j))
  g.dispose()
 })
 const g=new T.BufferGeometry()
 for(const [key,values,n] of [['position',coords,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,n))
 g.setIndex(idx);g.computeBoundingSphere()
 const o=mesh(parent,g,atlas());o.name=name
 return o
}
export function handle(p,base,edging,cap,texture=true){
 const profile=[[-72,0],[-72,17],[-68,18.5],[-62,17.7],[-56,15.95]]
 for(let i=0;i<13;i++){
  const a=-54+i*9
  if(texture)profile.push([a,15.85],[a+.72,15.35],[a+1.6,15.35],[a+2.4,15.85])
  else profile.push([a,15.85+.18*sin(i*.47)])
 }
 profile.push([60,16.35],[64,18.4],[68,18.4],[69,0])
 turn(p,base,profile,32)
 turn(p,cap,[[-77,.1],[-76,15],[-74,18.5],[-71,19],[-68,18.78]],32)
 for(const u of [-68,-63,56,61])turn(p,edging,[[u,16],[u+.4,u<0?18.66:17.8],[u+1.85,u<0?18.55:18.05],[u+2,16]])
}
export function printPlate(p,u,y,z,w,h,paint,round=false){
 const map=canvas(512,round?512:256,paint)
 const g=round?new T.CircleGeometry(.0005*w,48):new T.PlaneGeometry(w*.001,h*.001)
 const mat=new T.MeshStandardMaterial({map,roughness:.43,metalness:.16})
 const o=mesh(p,g,mat,-u*.001,y*.001,z*.001)
 o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new V(0,0,1),new V(-1,0,0),new V(0,-1,0)))
 return o
}
export function keyline(g,x,y,r,w,color){
 g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke()
}
