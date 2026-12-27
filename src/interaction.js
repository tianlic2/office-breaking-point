// Furniture, loose props and interior glazing share physical hit queries.
// Impulses from the 90 Hz character solver are collected per body and applied
// before the rigid step. A material transition can only be awarded once.
import * as T from 'three'
import {fallenContact} from './body_reach.js'
import {rigidOffice} from './rigid_office.js'
import {breakage} from './breakage.js'
import {movable} from './build.js'
import {kit,reachFor,CANOPY} from './weapons.js'
import {stroke} from './ruler_motion.js'
import {nearby} from './collision_field.js'

const V=T.Vector3,Q=T.Quaternion
const {clamp,smoothstep}=T.MathUtils
const names={pane:'玻璃隔断',chair:'办公椅',cup:'咖啡杯',papers:'文件',keyboard:'键盘',monitor:'显示器',tumbler:'水杯'}
const liftable=new Set(['cup','papers','keyboard','tumbler'])
const unit=new V(1,1,1)
const neutral=()=>({broken:0,tosses:0,throwHits:0,throwPanes:0,sweeps:0,ricochets:0,partitions:0,brokenScreens:0,objects:0,carried:0,
 deskHits:0,chairHits:0,bumps:0,ragPushes:0,worldHits:0,toppled:0})
export function interaction(d,camera,hands,team,chief,fx,hitActor,event,noise){
 const effects=breakage()
 const gustRay=new V()
 const stats=neutral(),trace=[],pending=new Map(),thumped=new Map()
 const move=new V(),fwd=new V(),right=new V(),speed=new V(),vec=new V(),space=new V(),tempQ=new Q()
 const projectile=new V(),horizontal=new V(),closest=new V(),destination=new V(),axis=new V()
 const carryPose=new T.Matrix4()
 let time=0,held=null,hint=null,shoot=false
 const sound=fx.prop
 function record(type,o,force){
  if(trace.length>=70)trace.shift()
  trace.push({type,kind:o?.kind,id:o?.id,force:+force.toFixed(2),t:+time.toFixed(3)})
 }
 function shakeDesk(point,force,from){
  if(force<1.2)return
  const cell=Math.round(point.x*1.5)*100+Math.round(point.z*1.5)
  if(time-(thumped.get(cell)??-9)<.42)return
  thumped.set(cell,time)
  const power=clamp(force*.17,.19,1.55)
  let count=0
  for(const o of movable){
   if(o===from||o.gone||o===held||o.kind==='chair'||o.kind==='pane'||o.disturbed&&time-o.touched<.48)continue
   const p=o.pos,r=Math.hypot(p.x-point.x,p.z-point.z)
   if(r>1.22||Math.abs(point.y-p.y)>.29||p.y<.49)continue
   const weight=(1-r*.65)*power
   move.subVectors(p,point);move.y=0
   if(move.lengthSq()<1e-5)move.set(1,0,0)
   move.normalize().multiplyScalar(.52);move.y=1.2
   const screen=o.kind==='monitor'
   move.multiplyScalar(weight*o.mass*(screen?.54:1))
   vec.copy(o.pos);vec.y+=screen?.38:.022
   if(screen)vec.z+=.079
   o.touched=time;rigid.kick(o,move,vec)
   count++
  }
  if(count){stats.ricochets+=count;record('desk-chain',from,count)}
 }
 function broke(o,p,vel,force,reason){
  if(o.broken||o.gone||o===held)return
  o.broken=true;stats.broken++
  record(reason,o,force)
  const kind=o.kind
  if(kind==='monitor'){
   stats.brokenScreens++;effects.mark(o,p);effects.flash(p,13);sound('screen',p,.88)
  }else if(kind==='keyboard'){
   sound('plastic',p,.74);sound('keycaps',p,.32)
   effects.scatter(kind,p,vel,support(p))
  }else{
   rigid.remove(o);o.gone=true
   if(kind==='pane'){
    effects.rupture(o,p,vel);sound('shatter',p,1.02)
    stats.partitions++
   }else{
    const top=support(p)
    effects.scatter(kind,p,vel,top)
    if(kind==='cup'){sound('spill',p,.72);sound('plastic',p,.36,.81)}
    else if(kind==='tumbler'){sound('china',p,.87);sound('spill',p,.45,1.19)}
    else sound('leaf',p,.72)
   }
  }
  noise(p,kind==='pane'?14.8:kind==='monitor'?9:5.8)
  event(kind,reason)
 }
 function support(p){
  for(const c of nearby(p.x,p.z)){
   if(c.kind==='desk'&&Math.abs(c.x-p.x)<c.hx&&Math.abs(c.z-p.z)<c.hz&&p.y>=c.h-.012)return c.h
  }
  return 0
 }
 function glass(o,p,vel,energy,reason){
  if(o.gone||time-o.shock<.085)return
  o.shock=time
  if(energy>=1||o.cracked&&energy>.28){
   broke(o,p,vel,energy,reason)
  }else if(energy>.2){
   effects.mark(o,p,time);o.cracked=true;effects.flash(p,5);sound('crack',p,.58)
   record('crack',o,energy)
  }
 }
 // Buffer only the strongest contact on each object for this frame.
 function push(o,n,s,imp,p){
  if(o?.gone||s<.72||imp<.18)return
  const before=pending.get(o)
  if(before&&before.imp>=imp)return
  pending.set(o,{n:n.clone(),s,imp,p:p.clone()})
 }
 function transfer(){
  for(const [o,{n,s,imp,p}] of pending){
   if(!o){shakeDesk(p,imp,null);continue}
   if(o.gone||o===held||time-o.bump<.115)continue
   o.bump=time
   const strength=Math.min(imp*.86,s*4.62,24)
   speed.copy(n).multiplyScalar(-Math.min(7,s))
   if(o.kind==='pane'){
    glass(o,p,speed,s*.235+imp*.028,'ragdoll')
   }else{
    move.copy(n).multiplyScalar(-Math.min(o.mass*3.3,strength))
    rigid.kick(o,move,p)
    if(o.kind==='chair'){
     sound('caster',p,clamp(strength*.035,.08,.72))
    }else if(imp>2.45&&s>1.5)broke(o,p,speed,imp,'ragdoll')
   }
   stats.ragPushes++;record('rag-push',o,strength)
  }
  pending.clear()
 }
 // Normal impulse comes from Rapier. Use pre-contact velocity so a collision
 // with zero restitution still has the correct pitch, momentum and loudness.
 function collision(a,b,j){
  let o=a,surface=b
  if(a.fixed||a.kind==='pane'||!b.fixed&&b.kind!=='pane'&&a.vel.lengthSq()<b.vel.lengthSq()){o=b;surface=a}
  if(o.fixed||o.kind==='pane'||o.gone||o===held)return
  const v=o.vel,velocity=Math.sqrt(v.lengthSq()+.23*o.spin.lengthSq()*o.radius**2)
  if(velocity<.64||j<o.mass*.08)return
  if(time<o.gentleUntil){
   if(time-o.noise>.36){
    sound(o.kind==='papers'?'paperbag':'grip',o.pos,.2,.93)
    o.noise=time
   }
   return
  }
  const point=o.pos.clone()
  if(o.kind==='chair')point.y+=.54
  else if(o.kind==='monitor')point.y+=.16
  if(surface.kind==='pane'){
   const hit=point.clone().sub(surface.pos).applyQuaternion(surface.inverse)
   hit.set(clamp(hit.x,-surface.width*.48,surface.width*.48),clamp(hit.y,-1.2,1.2),0).applyMatrix4(surface.matrix)
   const energy=velocity*.061+Math.min(1.5,j*.12)
   glass(surface,hit,v,energy,'collision')
   if(o.flight>0&&surface.gone)stats.throwPanes++
  }else if(surface.kind==='desk'&&j>2.4){
   point.y=surface.fixed?Math.max(point.y,.715):point.y
   shakeDesk(point,Math.min(13,j),o)
  }
  if(!surface.fixed&&surface.kind!=='pane'&&surface.kind!=='chair'&&j>surface.mass*1.68&&velocity>2.4){
   broke(surface,surface.pos.clone().lerp(point,.34),v,j,'collision')
  }
  if(velocity>2&&j>o.mass*.66&&o.kind!=='chair'){
   if(o.kind!=='monitor'||velocity>2.24)broke(o,point,v,j,'collision')
  }
  if(o.kind==='chair'&&!o.toppled&&o.matrix.elements[5]<.63){
   stats.toppled++;o.toppled=true;event('chair','collision')
  }
  if(o.gone||time-o.noise<.175)return
  o.noise=time
  const energy=clamp(.08+j*.078,.11,.75)
  const key={chair:'clunk',monitor:'screen',keyboard:'plastic',papers:'paperbag',cup:'grip',tumbler:'crack'}[o.kind]
  if(key)sound(key,point,energy,clamp(.86+velocity*.03,.8,1.2))
  if(j>2)record('contact-'+surface.kind,o,j)
 }
 function strikeActor(o){
  // Test the displacement since the previous fixed tick, stopping at the
  // first world collision. No second hit on a rebound.
  let actor=null,best=2
  const chair=o.kind==='chair',size=chair?.434:o.radius*.77+.206
  const from=space.copy(o.prev)
  if(chair)from.y+=.463
  axis.subVectors(o.pos,o.prev)
  if(axis.lengthSq()<1e-7)return
  for(let i=-1;i<team.people.length;i++){
   const boss=i===-1
   const a=boss?chief:team.people[i]
   if(a.rig.dying){
    if(a.root.visible){
     const u=fallenContact(a.rig,from,axis,chair?.24:o.radius*.77,best,p=>{
      horizontal.subVectors(p,from)
      const distance=horizontal.length()
      return distance<.03||!rigid.cast(from,horizontal.normalize(),distance-.015,false,o)
     })
     if(u<best){best=u;actor=a}
    }
    continue
   }
   if(boss&&(d.stage!=='boss'||d.out||d.hp<=0))continue
   if(!boss&&(!a.root.visible||a.fall||a.hp<=0))continue
   const p=boss?chief.position:a.p
   const height=(1.58-.625*a.fear.sink-.535*a.fear.flat)*a.scale
   horizontal.set(p.x-from.x,p.y+clamp(from.y-p.y,.28,height)-from.y,p.z-from.z)
   const u=clamp(horizontal.dot(axis)/axis.lengthSq(),0,1)
   if(chair&&horizontal.dot(axis)<=0)continue
   if(u>=best||horizontal.addScaledVector(axis,-u).lengthSq()>size*size)continue
   closest.copy(p);closest.y=p.y+clamp(from.y-p.y,.28,height)
   horizontal.subVectors(closest,from)
   const distance=horizontal.length()
   if(distance>.03&&rigid.cast(from,horizontal.normalize(),distance-.015,false,o))continue
   best=u;actor=a
  }
  if(!actor)return
  o.flight=0
  const p=projectile.copy(from).addScaledVector(axis,best)
  const dir=o.vel.clone(),force=dir.length()
  if(chair){
   // Arrest the caster at the shin. Feed the lateral load back to balance,
   // without turning a resting chair into a repeatable damage source.
   o.slide=0;stats.bumps++
   const hard=force>3.05
   hitActor(actor,p.clone(),dir.normalize(),hard?2:1,hard,'chair')
   record('chair-bump',o,force)
   o.body.setLinvel({x:-o.vel.x*.23,y:Math.max(.08,o.vel.y),z:-o.vel.z*.23},true)
   o.body.setAngvel(vec.copy(o.spin).multiplyScalar(.52),true)
   sound('clunk',p,.61)
   return
  }
  const heavy=o.fast&&force>6
  const damage=heavy?(o.kind==='keyboard'?3:2):1
  hitActor(actor,p.clone(),dir.normalize(),damage,heavy,o.kind)
  if(!actor.rig.dying||actor.rig.ragdoll.afterHits===0)stats.throwHits++
  record('throw-hit',o,force)
  const out=o.vel.clone().multiplyScalar(-.17);out.y=1.72
  o.body.setLinvel(out,true)
  if(force>3.7)broke(o,p,o.vel,force,'throw')
 }
 const rigid=rigidOffice({collision,push,strikeActor})
 function look(){
  if(held||d.carry){hint=null;return null}
  const reach=reachFor(d)
  camera.getWorldDirection(fwd)
  hint=rigid.cast(camera.position,fwd,Math.max(2.02,reach),true)
  if(!hint)return null
  hint.name=names[hint.obj.kind]||''
  hint.grab=liftable.has(hint.obj.kind)&&hint.distance<=2.02
  hint.inReach=hint.distance<=reach
  return hint
 }
 function smack(hit,direction,fraction=1){
  const {obj:o,point:p}=hit
  const hammer=d.weapon===5,bat=d.weapon===4,heavy=d.heavy
  const power=(heavy?1:.62)*d.power*fraction
  const key=o.kind
  if(o.fixed){
   if(key==='desk'||key==='drawer'||key==='cabinet'){
    sound('knock',p,.65*power)
    shakeDesk(p,power*8.1,null);stats.deskHits++
   }else{
    const hard=key==='jamb'||key==='glass'
    sound(hard?'crack':'wall',p,.57*power)
    if(hard&&(hammer||d.weapon===2))effects.flash(p,7)
   }
   return
  }
  if(o.gone||o===held)return
  stats.objects++;o.touched=time;o.gentleUntil=-1
  if(key==='pane'){
   speed.copy(direction).multiplyScalar(3.95*power)
   glass(o,p,speed,power*(hammer?1.53:bat?1.08:.83),'direct')
   return
  }
  move.copy(direction)
  const chair=key==='chair',screen=key==='monitor'
  if(chair)move.y=Math.max(-.24,move.y)
  else move.y=Math.max(.19,move.y+.32)
  move.normalize().multiplyScalar(o.mass*power*(chair?2.92:screen?(heavy?2.2:.83):6.91))
  if(chair){
   stats.chairHits++
   sound('chair',p,.53*power);sound('caster',p,.52*power)
   record('chair-struck',o,power)
  }else{
   if(screen&&power>.49||key==='keyboard'&&power>.6||key==='papers'||key==='tumbler'||key==='cup'&&power>.87){
    broke(o,p,direction.clone().multiplyScalar(power*3),power,'direct')
   }else sound(screen?'hard':'grip',p,.48)
  }
  if(!o.gone){
   rigid.kick(o,move,p)
   o.noise=time
  }
 }
 // The wave moves loose items without claiming a direct hammer blow.
 // Cast against the unbroken office before applying any of the impulses.
 function gust(){
  const eye=camera.position,w=kit[CANOPY]
  const group=[]
  camera.getWorldDirection(fwd)
  for(const o of movable){
   if(o===held||o.gone||!o.body||o.kind==='pane'||o.kind==='monitor')continue
   gustRay.subVectors(o.pos,eye)
   const r=gustRay.length()
   if(r<.12||r>w.reach||gustRay.dot(fwd)<r*.661)continue
   gustRay.divideScalar(r)
   const h=rigid.cast(eye,gustRay,r+.04)
   if(!h||h.obj!==o)continue
   group.push(h)
  }
  group.sort((a,b)=>a.distance-b.distance)
  const n=Math.min(group.length,8)
  for(let j=0;j<n;j++){
   const {point:p,obj:o,distance}=group[j],chair=o.kind==='chair'
   const force=d.power*(1-.51*distance/w.reach)*(chair?2.25:4.94)
   gustRay.subVectors(p,eye);gustRay.y=Math.max(chair?.04:.42,gustRay.y+.41)
   rigid.kick(o,gustRay.normalize().multiplyScalar(o.mass*force),p)
   o.touched=o.noise=time;o.gentleUntil=-1
   record('wind',o,force)
   if(j<2)sound(chair?'caster':o.kind==='papers'?'paperbag':'grip',p,.34)
  }
  if(n){stats.worldHits++;stats.objects+=n}
  return n>0
 }
 function swing(primary){
  if(d.weapon===CANOPY&&d.heavy)return gust()
  const bat=d.weapon===4,heavy=d.heavy
  const travel=stroke(d).edge
  const direction=new V(travel.x*(bat?.68:.48),travel.y*.38,-1).normalize().applyQuaternion(camera.quaternion)
  const chosen=new Set()
  const contact=primary&&hint?.inReach
  if(contact){
   chosen.add(hint.obj)
   smack(hint,direction)
  }
  if(bat){
   // Follow the horizontal barrel at the contact key, to either side. Cast
   // against physical hulls first; each collider gets one impulse per swing.
   for(const theta of [.19,-.19,.37,-.37,.57,-.57]){
    if(chosen.size>=(heavy?4:2))break
    right.set(Math.sin(theta),0,-Math.cos(theta)).applyQuaternion(camera.quaternion)
    const hit=rigid.cast(camera.position,right,kit[4].reach*(1-.17*Math.abs(theta)))
    const item=hit?.obj
    if(!item||item.fixed||chosen.has(item))continue
    if(!primary&&hit.distance>.98)continue
    if(item.kind==='pane'&&[...chosen].some(o=>o.kind==='pane'))continue
    if(contact&&hint.obj.kind==='pane'&&hit.distance>hint.distance+.18)continue
    chosen.add(item);smack(hit,direction,heavy?.86:.7)
   }
  }
  if(chosen.size)stats.worldHits++
  return chosen.size>0
 }
 function pickup(){
  if(d.carry||!hint?.grab||d.swing||d.swap||d.next||d.draw<.27)return false
  held=hint.obj;hint=null
  rigid.remove(held);held.flight=0
  d.carry=held.kind;d.pickup=d.throwPhase=d.drop=0
  stats.carried++
  sound('grip',held.pos,.37);record('pickup',held,1)
  return true
 }
 function launch(heavy,drop=false){
  if(!held||d.throwPhase||d.drop)return false
  shoot=heavy
  if(drop)d.drop=.001
  else d.throwPhase=.001
  return true
 }
 function release(){
  const o=held,hand=hands.heldPose,drop=d.drop>0
  o.carryMatrix=null
  const eye=camera.position
  camera.getWorldDirection(fwd)
  // Start at the hand. Clamp against nearby walls, including when the
  // rendered wrist has crossed the window at extremely close range.
  destination.copy(hand.position)
  if(!drop)destination.lerp(vec.copy(eye).addScaledVector(fwd,.555),.77)
  space.subVectors(destination,eye)
  const length=space.length()
  space.normalize()
  const obstruction=rigid.cast(eye,space,length+o.radius)
  if(obstruction)destination.copy(eye).addScaledVector(space,Math.max(.025,obstruction.distance-o.radius-.029))
  destination.y=Math.max(.16,destination.y)
  const place=drop&&rigid.setDown(o,eye,fwd)
  if(place)destination.copy(place.p)
  const speed=drop?(place?0:.36):shoot?14.35:9.45
  const velocity=fwd.clone().multiplyScalar(speed)
  velocity.y+=drop?-.11:shoot?1.68:2.16
  if(obstruction&&obstruction.distance<.43&&!drop)velocity.multiplyScalar(.69)
  const spin=new V(drop?1.1:shoot?11:6,1.3,drop?0:-4).applyQuaternion(camera.quaternion)
  o.flight=drop?0:1.56;o.fast=shoot;o.touched=time
  o.gentleUntil=drop?time+.78:-1
  rigid.release(o,destination,place?place.q:hand.quaternion,velocity,place?spin.set(0,0,0):spin)
  if(drop&&place)sound(o.kind==='papers'?'paperbag':'grip',destination,.19,.91)
  if(!drop){stats.tosses++;sound(shoot?'arc':'flick',hand.position,shoot?.33:.25)}
  record(drop?(place?'place':'drop'):'toss',o,speed);held=null
 }
 function advance(dt){
  time+=dt
  if(!d.carry)return
  d.pickup=Math.min(1,d.pickup+dt/.27)
  if(d.pickup<1)return
  if(d.drop)d.drop=Math.min(1,d.drop+dt/.28)
  if(d.throwPhase)d.throwPhase=Math.min(1,d.throwPhase+dt/(shoot?.54:.41))
  if(Math.max(d.drop,d.throwPhase)>=1){
   d.carry='';d.throwPhase=d.drop=0;d.draw=0
  }
 }
 function tick(dt){
  if(held){
   if(d.drop>=.39||d.throwPhase>=.44)release()
   else{
    carryPose.compose(hands.heldPose.position,hands.heldPose.quaternion,unit)
    if(d.pickup<1){
     const k=smoothstep(d.pickup,0,.94)
     destination.copy(held.pos).lerp(hands.heldPose.position,k)
     destination.y+=Math.sin(k*Math.PI)*.108
     tempQ.copy(held.rotation).slerp(hands.heldPose.quaternion,k)
     carryPose.compose(destination,tempQ,unit)
    }
    held.carryMatrix=carryPose;rigid.show(held,carryPose)
   }
  }
  transfer();rigid.tick(dt);effects.tick(dt)
 }
 function reset(){
  time=0;held=hint=null
  trace.length=0;pending.clear();thumped.clear()
  Object.assign(stats,neutral())
  for(const o of movable)Object.assign(o,{cracked:false,gone:false,broken:false,toppled:false,shock:-1,noise:-1,touched:-1,bump:-1,gentleUntil:-1,carryMatrix:null,mark:null})
  rigid.reset();effects.reset()
 }
 return {look,stats,advance,tick,reset,pickup,launch,swing,
  get target(){return hint},get held(){return held},names,
  diagnostics:()=>({...stats,...rigid.metrics(),...effects.stats(),trace:trace.slice()})}
}
