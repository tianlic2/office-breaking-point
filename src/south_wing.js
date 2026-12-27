import * as T from 'three'
import {at,box as B,slab as S,fixture,collider,face,cyl,shade} from './build.js'
import {wall,glazing} from './architecture.js'
import {doors} from './floorplan.js'
import {art} from './furniture.js'
import {drawings} from './project.js'
import {studio,samples} from './exhibition.js'
import {garden,coffee} from './winter_garden.js'
import {review,printRoom} from './screening.js'

const pi=Math.PI,walnut=0x975c38,brass=0xc69868,iron=0x363335
function openings(start,end,spans){
 let last=start
 for(const [l,r]of spans){
  at((last+l)/2,0,0,0,()=>wall(l-last))
  for(const s of [l,r])B('wood',walnut,s,1.37,0,.089,2.74,.271)
  fixture('header','wood',walnut,(l+r)/2,3.075,0,r-l+.09,.69,.27)
  B('led',0xffbf71,(l+r)/2,2.72,0,r-l-.135,.018,.04)
  B('steel',brass,(l+r)/2,.003,0,r-l,.006,.24)
  last=r
 }
 at((last+end)/2,0,0,0,()=>wall(end-last))
}
function facade(x,z,w,yaw,n){
 at(x,0,z,yaw,()=>{
  collider('glass',0,1.72,0,w,3.44,.055)
  face('glass',0xffffff,0,1.73,0,w,3.19)
  B('stone',0xc5ad96,0,.113,0,w,.226,.28)
  B('steel',iron,0,.222,.044,w,.034,.24)
  B('steel',iron,0,3.25,.015,w,.234,.23)
  B('stone',0x716459,0,-.17,-.74,w+.21,.25,1.56)
  B('steel',iron,0,-.019,-1.5,w,.072,.07)
  for(let j=0;j<=n;j++){
   const x=w*(j/n-.5)
   B('steel',iron,x,1.74,0,.064,3.4,.156)
   B('steel',brass,x,1.74,.08,.014,3.4,.008)
  }
  B('steel',iron,0,2.788,0,w,.046,.112)
 })
}
const eastDoors=[[26.4,28.59],[34.13,36.26],[38.13,40.22],[46.18,48.2]]
function envelope(){
 for(const [x,k] of [[-.59,8],[13.02,9]])at(x,1.54,24.89,pi,()=>{
  B('steel',brass,0,0,0,.832,.271,.041)
  face('room'+k,0xffffff,0,0,.023,.82,.259)
 })
 at(0,0,25,0,()=>openings(-10,20,doors))
 at(20,0,37.5,pi/2,()=>wall(25))
 at(10.5,0,50,0,()=>wall(19))
 facade(-9.99,37.5,25,pi/2,13)
 facade(-4.5,49.99,11,pi,6)
 B('stone',0xbdac99,5,-.115,37.5,30,.23,25)
 B('paint',0x30292b,5,3.52,37.5,30,.18,25)
 // Large terrazzo slabs and brass reveals at changes in floor finish.
 for(let i=-9;i<20;i+=1.5)B('stone',0x73675a,i,.0004,37.5,.006,.0008,25)
 for(let z=26;z<50;z+=1.5)B('stone',0x73675a,5,.0004,z,30,.0008,.006)
 at(11.9,0,0,-pi/2,()=>openings(25,50,eastDoors))
 at(0,0,37,0,()=>openings(11.9,20,[[17.6,19.52]]))
 at(0,0,39,0,()=>openings(1,11.9,[[1.6,3.55],[9.15,11.38]]))
 at(1,0,0,-pi/2,()=>openings(39,50,[[40,42.13],[46.78,49]]))
 for(const x of [-.13,11.88])for(const z of [29.89,36.27]){
  S('stone',0xd1bda5,x,1.7,z,.41,3.4,.49,0,'wall')
  B('steel',brass,x,.077,z,.43,.154,.506)
 }
 // A pair of frameless glazed fins separates the window lounge from
 // the design team. Both ends are open, and the lights can break.
 at(-.13,0,33.08,-pi/2,()=>glazing(5.9))
 art(-5.42,25.123,0,3.21,1.41,0)
 for(const z of [26.45,38.13,48.42]){
  cyl('stone',0xd5c7b5,-9.26,1.7,z,.387,3.4,.387,28)
  S('steel',iron,-9.26,.053,z,.71,.106,.71)
  collider('wall',-9.26,1.7,z,.734,3.4,.734)
  shade(-9.26,0,z,1.82,1.82)
 }
}
export function southWing(atlas){
 drawings(atlas);envelope()
 garden();coffee();studio();samples();printRoom();review()
}

// Conservative portal test on the world bounds of fixed batches only.
// All of the building remains in the static sun and probe captures.
function through(c,u,near,far,l,r,spans){
 const a=-c/near,b=-c/far
 const lo=u+Math.min((l-u)*a,(l-u)*b)-.025
 const hi=u+Math.max((r-u)*a,(r-u)*b)+.025
 for(let i=0;i<spans.length;i++)if(lo<spans[i][1]&&hi>spans[i][0])return true
 return false
}
export function prepareVisibility(root){
 const list=[],frustum=new T.Frustum(),vp=new T.Matrix4()
 for(const mesh of root.children){
  if(!mesh.isMesh||!mesh.visible||mesh.isInstancedMesh)continue
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const box=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld).expandByScalar(.15)
  const {min,max}=box
  const inside=min.x>=-10.35&&max.x<=20.35&&min.y>=-.65
  list.push({mesh,box,inside})
 }
 return camera=>{
  camera.updateWorldMatrix(true,false)
  const p=camera.position
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const {mesh,box,inside}of list){
   const {min,max}=box
   let visible=frustum.intersectsBox(box)
   if(visible&&inside){
    if(p.z<25&&min.z>25||p.z>25&&max.z<25)
     visible=through(p.z-25,p.x,min.z-p.z,max.z-p.z,min.x,max.x,doors)
    if(visible&&p.z>25&&min.z>25&&(p.x<11.9&&min.x>11.9||p.x>11.9&&max.x<11.9))
     visible=through(p.x-11.9,p.z,min.x-p.x,max.x-p.x,min.z,max.z,eastDoors)
   }
   mesh.visible=visible
  }
 }
}
