import {Recliner} from './recliner.js'
import {register} from './collision_field.js'
import {includeSolid,bakeVolume} from './bounce.js'
// Local construction frames in metres. Bake each opaque surface into spatial batches once.
import * as T from 'three'
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js'
export const scene=new T.Scene(), shell=new T.Group(), solids=[], m={}, V=T.Vector3
shell.name='tomorrow/architects-1757'
scene.add(shell)
let seed=416
export const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export const pick=a=>a[Math.floor(rand()*a.length)]
const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry(), cache=new Map(), groups=new Map()
let frame=new T.Matrix4()
function memo(id,fn){if(!cache.has(id))cache.set(id,fn());return cache.get(id)}
function pose(x,y,z,a,b,c,yaw=0,pitch=0,roll=0){
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).scale(new V(a,b,c)).setPosition(x,y,z)
}
export function at(x,y,z,yaw,fn,pitch=0,roll=0){
  const prev=frame; frame=frame.clone().multiply(pose(x,y,z,1,1,1,yaw,pitch,roll))
  fn(); frame=prev
}
export function block(x,z,w,d,top=Infinity){
  const p=new V(x,0,z).applyMatrix4(frame),e=frame.elements
  const a=(Math.abs(e[0])*w+Math.abs(e[8])*d)/2,b=(Math.abs(e[2])*w+Math.abs(e[10])*d)/2
  const rect=[p.x-a,p.z-b,p.x+a,p.z+b]
  if(Number.isFinite(top))rect.top=top
  if(item){
    item.rect=rect;item.rest=rect.slice()
    if(item.kind==='chair')rect.rolling=true
  }
  solids.push(rect)
}
// Collect a single, local-space prototype per finish. Its instance index
// remains stable for the HDR velocity pass, including while it sleeps.
const prototypes=new Map()
export const movable=[]
let item=null
export function prop(kind,variant,draw,meta={}){
 const key=kind+'-'+variant
 const set=prototypes.get(key)||{key,instances:[],meshes:[]}
 prototypes.set(key,set)
 const slot=set.instances.length
 item={kind,variant,slot,set,home:frame.clone(),inv:frame.clone().invert(),...meta}
 movable.push(item);set.instances.push(item)
 try{draw()}finally{item=null}
}
let back=null
export function flexibleBack(fn){
 if(item)return fn()
 back=new Recliner(frame)
 try{fn()}finally{back=null}
}
export function shape(geo,mat,color,local,tiling){
  if(item?.slot||item&&mat==='ao')return
  const matrix=frame.clone().multiply(local),e=matrix.elements
  if(item)matrix.premultiply(item.inv)
  if(!m[mat]) throw Error('Unknown '+mat)
  const id=item?item.set.key+'|'+mat:mat+'|'+Math.floor((e[12]+10)/10)+'|'+Math.floor((e[14]+25)/12.5)
  if(!groups.has(id))groups.set(id,{mat,set:item?.set,list:[],nv:0,ni:0})
  const g=groups.get(id)
  if(!item&&m[mat].isMeshStandardMaterial&&!m[mat].transparent&&mat!=='leaf'&&mat!=='paper')includeSolid(geo,matrix)
  g.list.push({geo,matrix,tint:new T.Color(color),tiling,back})
  g.nv+=geo.attributes.position.count
  g.ni+=geo.index?.count??geo.attributes.position.count
}
export function box(mat,col,x,y,z,w,h,d,r=0){
  const geo=r?memo([w,h,d,r].join(':'),()=>new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.49,h*.49,d*.49))):cube
  shape(geo,mat,col,pose(x,y,z,r?1:w,r?1:h,r?1:d),m[mat].userData.tile?[w,h,d]:null)
}
export function collider(kind,x,y,z,w,h,d){
 if(item)return
 const c=register(frame,kind,x,y,z,w,h,d)
 if(back&&kind==='chair-back')back.track(c)
}
export function fixture(kind,mat,col,x,y,z,w,h,d,r=0){
 box(mat,col,x,y,z,w,h,d,r)
 collider(kind,x,y,z,w,h,d)
}
export function slab(mat,col,x,y,z,w,h,d,r=0,kind='cabinet'){
 fixture(kind,mat,col,x,y,z,w,h,d,r)
 const top=kind==='desk'||kind==='sofa'?frame.elements[13]+y+h*.5:Infinity
 block(x,z,w,d,top)
}
export function face(mat,col,x,y,z,w,h,yaw=0,pitch=0){
 // Multiple layouts share one atlas and one draw per cell.
 const atlas=/^(display|print)([0-5])$/.exec(mat)
 if(!atlas)return shape(plane,mat,col,pose(x,y,z,w,h,1,yaw,pitch))
 const id=Number(atlas[2])
 const g=memo('panel'+id,()=>{
  const q=plane.clone(),uv=q.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(id%2+.004+.992*uv.getX(i))/2,(2-Math.floor(id/2)+.006+.988*uv.getY(i))/3)
  return q
 })
 shape(g,atlas[1]==='print'?'paper':'screen',col,pose(x,y,z,w,h,1,yaw,pitch))
}
export const flat=(mat,col,x,y,z,w,h)=>face(mat,col,x,y,z,w,h,0,-Math.PI/2)
export function cyl(mat,col,x,y,z,r,h,rt=r,n=16){
 const g=memo('cy'+n+'/'+(rt/r),()=>new T.CylinderGeometry(rt/r,1,1,n))
 shape(g,mat,col,pose(x,y,z,r,h,r))
}
export function rod(mat,col,a,b,r,n=7){
 const p=new V(...a),q=new V(...b),dir=q.clone().sub(p)
 const t=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.clone().normalize()))
 t.scale(new V(r,dir.length(),r)).setPosition(p.lerp(q,.5))
 shape(memo('rod'+n,()=>new T.CylinderGeometry(1,1,1,n)),mat,col,t)
}
export function oval(mat,col,x,y,z,a,b,c){shape(memo('oval',()=>new T.SphereGeometry(1,12,8)),mat,col,pose(x,y,z,a,b,c))}
export function shade(x,y,z,w,d){flat('ao',0xffffff,x,y+.001+rand()*.0005,z,w,d)}
export function glow(x,y,z,w,h,c){face('glow',c,x,y,z,w,h)}
export function finish(){
 bakeVolume()
 const p=new V(),n=new V(),nm=new T.Matrix3()
 // The same metal stand, keybed or armature can appear with different
 // textiles, paper art or screen UVs. Group each finish independently.
 const movingMaterials=new Map(),batches=new Map()
 for(const [name,g] of groups){
  if(!g.set){batches.set(name,g);continue}
  const geometry=g.list.map(o=>[o.geo.id,o.tint.getHex(),o.tiling,
     o.matrix.elements.map(x=>Math.round(x*1e6))])
  const key=g.mat+'|'+JSON.stringify(geometry)
  if(!batches.has(key))batches.set(key,{...g,name,sets:[]})
  batches.get(key).sets.push(g.set)
 }
 for(const [group,{mat,set,sets,list,nv,ni,name=group}] of batches){
  const geo=new T.BufferGeometry(),pos=new Float32Array(nv*3),normal=new Float32Array(nv*3),color=new Float32Array(nv*3),uv=new Float32Array(nv*2),index=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
  let v=0,j=0
  for(const {geo:g,matrix,tint,tiling,back} of list){
   const a=g.attributes,count=a.position.count,idx=g.index
   if(back)back.range(geo,v*3,count*3)
   nm.getNormalMatrix(matrix)
   for(let i=0;i<(idx?idx.count:count);i++)index[j++]=v+(idx?idx.array[i]:i)
   for(let i=0;i<count;i++,v++){
    p.fromBufferAttribute(a.position,i).applyMatrix4(matrix).toArray(pos,v*3)
    n.fromBufferAttribute(a.normal,i)
    let u=a.uv.getX(i),t=a.uv.getY(i)
    if(tiling){
      const [w,h,d]=tiling,scale=m[mat].userData.tile
      u*=(Math.abs(n.x)>.7?d:w)/scale;t*=(Math.abs(n.y)>.7?d:h)/scale
      u+=matrix.elements[12]*.63;t+=matrix.elements[14]*.87
    }
    uv[v*2]=u;uv[v*2+1]=t
    n.applyMatrix3(nm).normalize().toArray(normal,v*3); tint.toArray(color,v*3)
   }
  }
  for(const [id,data,size] of [['position',pos,3],['normal',normal,3],['color',color,3],['uv',uv,2]])geo.setAttribute(id,new T.BufferAttribute(data,size))
  geo.setIndex(new T.BufferAttribute(index,1))
  if(set){
   // Mobile solids are excluded from the baked volume and cached sun.
   // Reuse texture maps, but do not mix fixed and moving MRT shaders.
   if(!movingMaterials.has(mat)){
    const base=m[mat],copy=base.depthWrite?base.clone():base
    if(copy!==base){
     copy.onBeforeCompile=base.onBeforeCompile
     copy.customProgramCacheKey=base.customProgramCacheKey
     copy.userData.finishName=mat
    }
    movingMaterials.set(mat,copy)
   }
   const material=movingMaterials.get(mat)
   const count=sets.reduce((n,s)=>n+s.instances.length,0)
   const mesh=new T.InstancedMesh(geo,material,count)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.name=name;mesh.userData.finish=mat;mesh.receiveShadow=!!material.isMeshStandardMaterial
   if(mat==='glass')mesh.renderOrder=2
   let offset=0
   for(const s of sets){
    for(const it of s.instances)mesh.setMatrixAt(offset+it.slot,it.home)
    s.meshes.push({mesh,offset})
    offset+=s.instances.length
   }
   scene.add(mesh)
   continue
  }
  const mesh=new T.Mesh(geo,m[mat]);mesh.name=name
  mesh.receiveShadow=mesh.isMesh&&!!mesh.material.isMeshStandardMaterial
  mesh.castShadow=mesh.receiveShadow&&!mesh.material.transparent&&!mesh.material.userData.noCast
  if(mat==='glow')mesh.renderOrder=3
  if(mat==='glass')mesh.renderOrder=2
  shell.add(mesh)
 }
 groups.clear();cache.clear()
}
