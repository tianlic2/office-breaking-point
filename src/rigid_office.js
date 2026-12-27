// Rigid objects and the character solver share units and a 90 Hz time base.
// No rigid body for chips or dust. Motionless objects keep their broadphase
// entry and their original draw slot; one room can wake without waking a floor.
import * as T from 'three'
import R from '../vendor/rapier.js'
import {m,scene,movable} from './build.js'
import {fixtures,register,positionProxy} from './collision_field.js'
const V=T.Vector3,M=T.Matrix4,Q=T.Quaternion,step=1/90
const unit=new V(1,1,1),zero=new V(),offstage=new M().makeTranslation(0,-110,0)
const up=new V(0,1,0),q0=new Q(),tmp=new V(),v=new V(),scale=new V()
const dir=new Q(),shadow=new M(),floorRotation=new Q().setFromAxisAngle(new V(1,0,0),-Math.PI/2)
const footprint={chair:[1.02,.9],monitor:[.59,.37],tumbler:[.14,.14],cup:[.157,.158],keyboard:[.54,.23],papers:[.39,.39]}
const components={
 // local centre, full dimensions, mass (kg), collision family
 monitor:[[0,.013,0,.244,.025,.178,.93],[0,.14,-.035,.045,.26,.04,.22],[0,.305,-.014,.572,.354,.063,2.03]],
 cup:[[0,.076,0,.086,.15,.086,.31]],tumbler:[[0,.072,0,.073,.14,.073,.35]],
 keyboard:[[0,.016,0,.376,.029,.134,.67]],
 papers:[[0,.011,0,.21,.02,.29,.32]],
 chair:[[0,.067,0,.46,.132,.46,3.65,'chair-base'],[0,.263,0,.09,.31,.09,1.79,'chair-base'],
 [0,.46,0,.49,.113,.46,3.15,'chair-seat'],[-.25,.57,0,.051,.213,.21,.45,'chair-arm'],[.25,.57,0,.051,.213,.21,.45,'chair-arm']]
}
const pantryChair=[
 [0,.444,0,.466,.092,.46,2.2,'chair-seat'],[0,.733,.219,.465,.262,.082,1.25,'chair-back']]
for(const x of [-.197,.197])for(const z of [-.182,.182])
 pantryChair.push([x,.204,z,.046,.408,.058,.47,'chair-base'])
function boxes(o){
 if(o.kind==='chair'&&o.variant==='canteen')return pantryChair
 if(o.kind==='chair'){
  const back=o.variant==='director'?[0,.849,.21,.473,.716,.148,2.4,'chair-back']:[0,.839,.216,.418,o.variant===3?.75:.51,.089,1.62,'chair-back']
  return [...components.chair,back]
 }
 if(o.kind==='pane')return [[0,0,0,o.width,2.472,.024,0,'glass']]
 if(o.variant==='archive')return [[0,.01,0,.326,.018,.24,.45]]
 return components[o.kind]
}
function render(o,matrix){
 for(const {mesh,offset} of o.set.meshes){
  const bare=o.kind==='keyboard'&&o.broken&&mesh.userData.finish!=='rubber'
  mesh.setMatrixAt(offset+o.slot,bare?offstage:matrix)
  mesh.instanceMatrix.needsUpdate=true
  // InstancedMesh lazily recomputes its own bounds on the next visibility test.
  mesh.boundingSphere=null
 }
}
// Only this batch is visible to the local sun depth camera. The player still
// sees the rounded edge mesh, individual casters, cables, keycaps, etc.
function sunCasters(){
 let count=0
 const cache=new Map()
 for(const o of movable){
  if(o.kind!=='chair'&&o.kind!=='monitor')continue
  if(!cache.has(o.set)){
   const pieces=[]
   const box=(x,y,z,w,h,d,pitch=0,yaw=0)=>{
    const q=new Q().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
    pieces.push(new M().compose(new V(x,y,z),q,new V(w,h,d)))
   }
   if(o.kind==='monitor'){
    box(0,.012,0,.241,.021,.178)
    box(0,.143,-.035,.041,.252,.039)
    box(0,.304,-.007,.565,.345,.043)
    box(0,.302,-.036,.36,.227,.026)
   }else if(o.variant==='canteen'){
    for(const part of pantryChair)box(...part.slice(0,6))
   }else{
    box(0,.456,0,.455,.102,.428)
    box(0,.26,0,.07,.34,.07)
    for(let i=0;i<5;i++){
     const theta=i*2*Math.PI/5
     box(Math.sin(theta)*.15,.108,Math.cos(theta)*.15,.041,.041,.291,.214,theta)
     box(Math.sin(theta)*.295,.04,Math.cos(theta)*.295,.045,.075,.071,0,theta)
    }
    for(const s of [-1,1]){
     box(s*.254,.54,0,.025,.22,.052)
     box(s*.254,.66,0,.046,.029,.2)
    }
    const high=o.variant==='director'
    box(0,high?.82:.804,high?.212:.21,high?.455:.39,high?.7:.49,high?.105:.027,.133)
    if(o.variant===3)box(0,1.176,.25,.254,.109,.099)
   }
   cache.set(o.set,pieces)
  }
  o.castParts=cache.get(o.set);o.castOffset=count;count+=o.castParts.length
 }
 const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),count)
 batch.name='办公室 · 动态投影轮廓'
 batch.layers.set(2)
 batch.frustumCulled=false
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(batch)
 const mat=new M()
 return o=>{
  if(!o.castParts)return
  let i=o.castOffset
  for(const m of o.castParts)batch.setMatrixAt(i++,mat.multiplyMatrices(o.matrix,m))
  batch.instanceMatrix.needsUpdate=true
 }
}
function contactShadows(){
 const g=new T.PlaneGeometry(1,1)
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(12).fill(1),3))
 const mesh=new T.InstancedMesh(g,m.ao,movable.length)
 mesh.name='随动物件 · 遮蔽';mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 return mesh
}
function take(o,body){
 const r=body.rotation(),p=body.translation()
 o.rotation.set(r.x,r.y,r.z,r.w).normalize()
 o.pos.set(p.x,p.y,p.z)
 o.matrix.compose(o.pos,o.rotation,unit)
}
import {depth} from './floorplan.js'
export const ready=R.init()
export function rigidOffice({collision,push,strikeActor}){
 const world=new R.World({x:0,y:-9.81,z:0})
 world.timestep=step
 world.numSolverIterations=5
 world.integrationParameters.maxCcdSubsteps=3
 const queue=new R.EventQueue(true),colliders=new Map(),active=new Set(),removed=new Set()
 const shades=contactShadows(),updateCast=sunCasters(),floors=[]
 const query=new R.Ray(zero,zero),probe=new R.Ball(.044)
 let time=0,remainder=0,dirty=false,awakePeak=0
 function fixed(kind,c,pos,yaw=0){
  c.setTranslation(pos.x,pos.y,pos.z).setFriction(kind==='floor'?.6:.51).setRestitution(.05)
  if(yaw)c.setRotation(dir.setFromAxisAngle(up,yaw))
  const s=world.createCollider(c)
  colliders.set(s.handle,{kind,fixed:true})
 }
 fixed('floor',R.ColliderDesc.cuboid(15,.13,depth/2),new V(5,-.13,depth/2-25))
 fixed('ceiling',R.ColliderDesc.cuboid(15,.12,depth/2),new V(5,3.36,depth/2-25))
 for(const c of fixtures){
  const y=(c.y0+c.h)*.5
  fixed(c.kind,R.ColliderDesc.cuboid(c.localHx,(c.h-c.y0)*.5,c.localHz),new V(c.x,y,c.z),c.yaw)
  if(c.kind==='desk'||c.kind==='cabinet'&&c.h<1.3)floors.push(c)
  if(c.kind==='desk')c.kick=(n,speed,imp,p)=>{if(speed>1.2&&imp>2)push(null,n,speed,imp,p)}
 }
 function shadows(o,hidden){
  if(o.kind==='pane')return
  let mat=offstage
  if(!hidden){
   const chair=o.kind==='chair'
   const {x,z,y}=o.pos
   let level=0
   if(!chair&&y>.37)for(const table of floors){
    if(table.h<=y+.065&&Math.abs(table.x-x)<table.hx&&Math.abs(table.z-z)<table.hz)level=Math.max(level,table.h)
   }
   const a=Math.max(0,1-(y-level)*(chair?.77:2.65))
   if(a>.02){
    const [w,d]=footprint[o.kind]
    const e=o.matrix.elements
    dir.setFromAxisAngle(up,Math.atan2(e[8],e[10])).multiply(floorRotation)
    mat=shadow.compose(tmp.set(x,level+.002,z),dir,scale.set(w*a,d*a,1))
   }
  }
  shades.setMatrixAt(o.id,mat)
  shades.instanceMatrix.needsUpdate=true
 }
 function sync(o){
  o.inverse.copy(o.rotation).invert()
  render(o,o.matrix);shadows(o,false);updateCast(o)
  for(const c of o.proxies){c.disabled=false;positionProxy(c,o.matrix)}
  if(o.rect){
   if(!o.disturbed)for(let i=0;i<4;i++)o.rect[i]=o.rest[i]
   else{
    let l=Infinity,r=-Infinity,b=Infinity,u=-Infinity
    for(const c of o.proxies){
     l=Math.min(l,c.x-c.hx);r=Math.max(r,c.x+c.hx)
     b=Math.min(b,c.z-c.hz);u=Math.max(u,c.z+c.hz)
    }
    Object.assign(o.rect,{0:l,1:b,2:r,3:u})
   }
  }
 }
 for(const [id,o] of movable.entries()){
  const pane=o.kind==='pane',chair=o.kind==='chair'
  o.id=id;o.proxies=[];o.pos=new V();o.rotation=new Q();o.inverse=new Q();o.matrix=o.home.clone()
  o.home.decompose(o.pos,o.rotation,scale)
  o.prev=o.pos.clone();o.vel=new V();o.spin=new V()
  const def=pane?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()
    .setCanSleep(true).setSleeping(true).setCcdEnabled(true)
    .setLinearDamping(chair?.43:o.kind==='papers'?.97:.18).setAngularDamping(chair?.91:.52)
  const body=o.body=world.createRigidBody(def.setTranslation(...o.pos.toArray()).setRotation(o.rotation))
  body.userData=o
  for(const [x,y,z,w,h,d,mass,kind=o.kind] of boxes(o)){
   const c=o.kind==='cup'||o.kind==='tumbler'?R.ColliderDesc.cylinder(h*.5,w*.5):R.ColliderDesc.cuboid(w*.5,h*.5,d*.5)
   c.setTranslation(x,y,z).setFriction(chair&&o.variant!=='canteen'&&y<.1?.085:.54).setRestitution(chair?.12:.17)
   c.setMass(mass).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS|R.ActiveEvents.COLLISION_EVENTS).setContactForceEventThreshold(chair?110:pane?8:4)
   const col=world.createCollider(c,body)
   colliders.set(col.handle,o)
   const a=register(o.home,kind,x,y,z,w,h,d)
   a.owner=o;a.local=new V(x,y,z);a.half=new V(w*.5,h*.5,d*.5)
   a.kick=(n,speed,imp,p)=>push(o,n,speed,imp,p)
   o.proxies.push(a)
  }
  o.mass=body.mass();o.radius=chair?.34:o.kind==='monitor'?.29:o.kind==='keyboard'?.19:o.kind==='papers'?.16:.053
  if(pane)shades.setMatrixAt(id,offstage)
  sync(o)
 }
 function updateQueries(){
  world.propagateModifiedBodyPositionsToColliders()
  world.updateSceneQueries()
  dirty=false
 }
 // In this Rapier build the child colliders inherit a body's enabled state
 // on the next simulation step. Queries may run immediately, or for an entire
 // quiet room without another step. Disable the shapes *before* their parent.
 function enable(b,value){
  if(value)b.setEnabled(true)
  for(let i=0;i<b.numColliders();i++)b.collider(i).setEnabled(value)
  if(!value)b.setEnabled(false)
 }
 function remove(o){
  enable(o.body,false)
  for(const a of o.proxies)a.disabled=true
  if(o.rect)o.rect.fill(999)
  active.delete(o);removed.add(o);dirty=true
  render(o,offstage);shadows(o,true)
 }
 function show(o,matrix){render(o,matrix)}
 function release(o,p,q,speed,spin){
  const b=o.body
  o.disturbed=true
  b.setTranslation(p,true);b.setRotation(q,true)
  enable(b,true)
  b.setLinvel(speed,true);b.setAngvel(spin,true)
  removed.delete(o);active.add(o);dirty=true
  take(o,b);o.vel.copy(speed);o.prev.copy(p);sync(o)
 }
 function kick(o,impulse,p){
  if(removed.has(o)||o.kind==='pane')return
  o.disturbed=true
  const b=o.body
  if(o.kind==='chair'&&impulse.lengthSq()>110&&o.slide<=0){
   o.slide=1.18;o.travel=0
  }
  b.applyImpulseAtPoint(impulse,p,true)
  active.add(o)
  cap(b,17,24)
 }
 function cap(b,lim,omega){
  v.copy(b.linvel())
  if(v.lengthSq()>lim*lim)b.setLinvel(v.setLength(lim),true)
  v.copy(b.angvel())
  if(v.lengthSq()>omega*omega)b.setAngvel(v.setLength(omega),true)
 }
 // Ray hits on the actual collision hulls. A narrow sweep also reaches
 // small loose objects on a desk without selecting one behind the panel.
 function cast(eye,forward,len,wide=false,omit){
  if(dirty)updateQueries()
  query.origin=eye;query.dir=forward
  const h=world.castRay(query,len,true,undefined,undefined,undefined,omit?.body)
  let obj=h&&colliders.get(h.collider.handle),distance=h?.toi??len
  if(wide&&(!obj||obj.fixed)){
   const near=world.castShape(eye,q0,forward,probe,distance,true)
   if(near){
    const hit=colliders.get(near.collider.handle)
    if(hit&&!hit.fixed){obj=hit;distance=near.toi}
   }
  }
  if(!obj||removed.has(obj))return null
  return {obj,distance,point:new V().copy(eye).addScaledVector(forward,distance)}
 }
 function wake(b){
  if(b.userData&&!removed.has(b.userData))active.add(b.userData)
 }
 // CCD can complete an impact during an intermediate substep without a
 // contact-force event. Recover that pair from collision-start and the
 // measured momentum change. Never process both reports for the same pair.
 const seen=new Set()
 function eventID(a,b){
  const x=colliders.get(a)?.id??-1
  const y=colliders.get(b)?.id??-1
  return (Math.min(x,y)+2)*2048+Math.max(x,y)+2
 }
 function collisionStart(i,k,begin){
  if(!begin||seen.has(eventID(i,k)))return
  const a=colliders.get(i),b=colliders.get(k)
  if(!a||!b||removed.has(a)||removed.has(b))return
  const power=o=>{
   if(o.fixed||o.kind==='pane'||!o.disturbed)return 0
   v.copy(o.body.linvel()).sub(o.vel);v.y+=step*9.81
   return v.length()*o.mass
  }
  const impulse=Math.max(power(a),power(b))
  if(impulse<.052)return
  seen.add(eventID(i,k));events.push([a,b,impulse])
 }
 function impact(e){
  const a=colliders.get(e.collider1()),b=colliders.get(e.collider2())
  if(!a||!b||removed.has(a)||removed.has(b))return
  const force=e.totalForceMagnitude()*step
  // Do not mutate the world inside a physics callback.
  if(force>.048){
   seen.add(eventID(e.collider1(),e.collider2()))
   events.push([a,b,force])
  }
 }
 // CCD avoids tunnelling after launch. Before a gentle release use the
 // actual shape to check a clear landing spot and a hand-to-spot segment.
 const above=new V()
 function setDown(o,eye,forward){
  if(dirty)updateQueries()
  const h=Math.hypot(forward.x,forward.z)
  if(!h||forward.y>-.12)return null
  const reach=Math.min(1.18,Math.max(.48,(eye.y-.76)*h/-forward.y))
  const q=new Q().setFromAxisAngle(up,Math.atan2(-forward.x,-forward.z))
  const local=o.proxies[0],shape=o.body.collider(0).shape
  for(const delta of [0,-.15,.14,-.31]){
   const len=reach+delta
   above.set(eye.x+forward.x*len/h,eye.y,eye.z+forward.z*len/h)
   let surface=null
   for(const c of floors){
    const dx=above.x-c.x,dz=above.z-c.z
    if(c.h>eye.y||c.h<.43||Math.abs(c.cos*dx-c.sin*dz)>c.localHx-o.radius*.69||
       Math.abs(c.sin*dx+c.cos*dz)>c.localHz-o.radius*.69)continue
    if(!surface||c.h>surface.h)surface=c
   }
   if(!surface)continue
   above.y=surface.h+.014
   v.copy(local.local).applyQuaternion(q).add(above)
   if(world.intersectionWithShape(v,q,shape))continue
   tmp.subVectors(v,eye)
   const dist=tmp.length()
   const obstacle=cast(eye,tmp.normalize(),Math.max(.06,dist-.057))
   if(!obstacle)return {p:above,q}
  }
  return null
 }
 const events=[]
 function tick(dt){
  if(!active.size){if(dirty)updateQueries();remainder=0;return}
  remainder+=dt
  while(remainder>=step){
   events.length=0;time+=step;remainder-=step
   for(const o of active){
    o.prev.copy(o.pos);o.vel.copy(o.body.linvel());o.spin.copy(o.body.angvel())
   }
   world.step(queue)
   world.forEachActiveRigidBody(wake)
   seen.clear()
   queue.drainContactForceEvents(impact)
   queue.drainCollisionEvents(collisionStart)
   for(const o of active){
    const b=o.body
    take(o,b)
    if(o.pos.y<-.75||o.pos.y>5||!Number.isFinite(o.pos.lengthSq())){
     remove(o);o.lost=true;continue
    }
    if(!o.disturbed&&o.pos.distanceToSquared(o.prev)>.000004)o.disturbed=true
    if(!b.isSleeping())cap(b,18,27)
    else{sync(o);active.delete(o)}
   }
   awakePeak=Math.max(awakePeak,active.size)
   for(const [a,b,j] of events){
    if(!removed.has(a)&&!removed.has(b))collision(a,b,j)
   }
   for(const o of active){
    if(o.flight>0){
     o.flight-=step
     if(o.vel.lengthSq()>3.2)strikeActor(o)
    }else if(o.slide>0){
     o.slide-=step
     o.travel+=o.pos.distanceTo(o.prev)
     if(o.travel>.078&&o.vel.x*o.vel.x+o.vel.z*o.vel.z>2.72)strikeActor(o)
    }
   }
  }
  for(const o of active)sync(o)
  if(dirty)updateQueries()
 }
 function reset(){
  active.clear();removed.clear();events.length=0;queue.clear()
  time=remainder=awakePeak=0
  for(const o of movable){
   const b=o.body
   o.matrix.copy(o.home).decompose(o.pos,o.rotation,scale)
   o.prev.copy(o.pos);o.vel.copy(zero);o.spin.copy(zero)
   o.disturbed=o.lost=false;o.flight=o.slide=o.travel=0
   if(!b.isEnabled())enable(b,true)
   b.setTranslation(o.pos,false);b.setRotation(o.rotation,false)
   if(o.kind!=='pane'){b.setLinvel(zero,false);b.setAngvel(zero,false);b.sleep()}
   sync(o)
  }
  updateQueries()
 }
 return {kick,release,show,remove,cast,setDown,tick,reset,
  metrics:()=>({bodies:world.bodies.len(),colliders:world.colliders.len(),awake:active.size,awakePeak,time})}
}
