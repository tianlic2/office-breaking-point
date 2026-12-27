import {Vector3} from 'three'
import {locate} from './body_reach.js'
import {swingDirection} from './ruler_motion.js'
import {CANOPY,GRID,REEL,SEAL} from './weapons.js'
import {pulseSound,electricPulse} from './tool_reaction.js'

const arm=new Vector3(),moment=new Vector3(),push=new Vector3(),radial=new Vector3()

// Apply a bounded impulse at the contact point in world space. Let the
// existing joint constraints, friction and office colliders do the rest.
export function followUp(actor,point,d,camera,fx,incoming=null){
 const rig=actor.rig,rag=rig.ragdoll
 const {bone,zone,side}=locate(rig,point)
 const link=rag.parts.find(b=>b.bone===bone)
 const {heavy,weapon}=d
 const gust=heavy&&weapon===CANOPY
 radial.subVectors(point,camera.position).setY(0).normalize()
 push.copy(incoming||swingDirection(d,camera))
 if(!incoming)push.addScaledVector(radial,.34)
 if(weapon===REEL&&heavy)push.copy(radial).negate().setY(.24)
 else if(gust)push.copy(radial).setY(1.34)
 else if(weapon===SEAL)push.copy(radial).multiplyScalar(.38).setY(-1)
 else if(rag.landed)push.y=Math.max(-.47,push.y)+.24
 const strength=d.power*(heavy?32:19)*(weapon===GRID?.57:1)
 push.normalize()
 const impulse=Math.min(strength,5.1/link.w)
 link.vel.addScaledVector(push,impulse*link.w).clampLength(0,8)
 arm.subVectors(point,link.p).clampLength(0,.25)
 moment.crossVectors(arm,push).multiplyScalar(impulse*link.i).clampLength(0,12)
 link.spin.add(moment).clampLength(0,17)
 // A grounded ribcage shares the blow across the shoulder girdle and
 // pelvis. Add a short, tangential roll about the supported edge.
 if(rag.landed&&(link===rag.chest||link===rag.hips)&&!gust){
  const tilt=Math.min(4.8,strength*.132)
  moment.set(push.z,0,-push.x).multiplyScalar(tilt)
  link.spin.add(moment)
  for(const part of rag.parts){
   if(part===link)continue
   const local=part.parent===link
   part.vel.addScaledVector(push,(local?.034:.016)*strength)
   if(local)part.vel.y+=.022*strength
  }
 }
 const near=link.parent||rag.chest
 near.vel.addScaledVector(push,Math.min(2.36,.45*strength*near.w))
 if(gust)for(const b of rag.parts)b.vel.addScaledVector(push,2.77)
 if(weapon===GRID){
  const q=rag.discharge=electricPulse(heavy,0,0,rag.time)
  const yaw=rig.root.rotation.y
  Object.assign(q,{side:side||1,axisX:Math.cos(yaw),axisZ:-Math.sin(yaw),beat:0,prevArm:0,prevNeck:0,prevPulse:0})
  q.onPulse=(i,k)=>pulseSound(q,i,k,actor,fx)
 }
 rag.asleep=false;rag.sleepTime=0
 if(rag.landed)rag.firstContact=rag.time
 rag.afterHits++;rag.lastZone=zone;rag.lastSide=side
 rag.visibleUntil=Math.min(6.25,Math.max(rag.visibleUntil,rag.age+1.36))
 return zone
}
