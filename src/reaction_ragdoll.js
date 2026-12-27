import {MathUtils,Vector3} from 'three'
import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
import {contract} from './tool_reaction.js'
const {clamp}=MathUtils
const axis=new Vector3(),impulse=new Vector3()

// The release starts on the actual animated joints. Change momentum only,
// never positions, constraints, solver budget or the support planes.
export function releaseTool(rag){
 const q=rag.rig.response?.reaction
 rag.discharge=null
 if(!q)return
 const {parts,limbs,chest,hips,head}=rag,h=rag.rig.impact
 const yaw=rag.rig.root.rotation.y,sn=Math.sin(yaw),cs=Math.cos(yaw)
 const r=q.flight,x=q.nx,z=q.nz
 if(q.id===GRID){
  // A remote electrical contact cannot inherit the racket's swing.
  for(const b of parts){
   b.vel.multiplyScalar(q.link?.086:.334)
   b.spin.multiplyScalar(q.link?.11:.36)
  }
  rag.discharge=q
  q.axisX=cs;q.axisZ=-sn;q.prevNeck=q.prevArm=q.prevPulse=0
 }else if(q.id===CANOPY&&q.heavy&&r){
  // All centres share the launch, with an angular component about the
  // pelvis. Arms and shoes trail the trunk, the leading knee flexes.
  const roll=2.63+.51*r.spread-.47*r.roll-.54*r.edge
  for(const b of parts){
   const level=clamp(b.p.y-hips.p.y,-.63,.66)
   b.vel.multiplyScalar(.136)
   b.vel.x+=r.vx+x*level*roll
   b.vel.z+=r.vz+z*level*roll
   b.vel.y+=r.vy+.29*level
   b.spin.multiplyScalar(.22)
   b.spin.x+=z*roll;b.spin.z-=x*roll
   b.spin.y+=(.62+1.05*r.edge)*r.side
  }
  for(const {side,hand,forearm,thigh,calf,boot} of limbs){
   const lead=side===r.side
   hand.vel.x+=cs*side*1.93;hand.vel.z-=sn*side*1.93
   hand.vel.y+=lead?2.99:1.23
   forearm.vel.y+=lead?1.54:.64
   const tuck=lead?1.21:.33
   thigh.vel.x+=sn*tuck;thigh.vel.z+=cs*tuck
   calf.vel.x+=sn*.39*tuck;calf.vel.z+=cs*.39*tuck
   calf.spin.x+=cs*3.46*tuck;calf.spin.z-=sn*3.46*tuck
   boot.vel.x-=sn*1.38*tuck;boot.vel.z-=cs*1.38*tuck
   thigh.spin.x-=cs*(lead?3.7:1.58)
   thigh.spin.z+=sn*(lead?3.7:1.58)
   boot.vel.y+=lead?.31:-.79
  }
  return
 }else if(q.id===SEAL){
  const k=q.heavy?1:.72
  for(const b of parts){
   b.vel.multiplyScalar(.42)
   b.spin.multiplyScalar(.51)
   b.vel.y-=k*(b===chest||b===head?2.1:b===hips?1.56:.81)
  }
  // Fold forward at the waist while the knees give way.
  axis.set(cs,0,-sn)
  chest.spin.addScaledVector(axis,3.84*k)
  head.spin.addScaledVector(axis,3.17*k)
  for(const {side,thigh,calf} of limbs){
   const bend=k*(side===q.side?5.1:3.45)
   thigh.spin.addScaledVector(axis,-bend)
   calf.spin.addScaledVector(axis,bend)
  }
 }else if(q.id===REEL){
  const sign=Math.sign(h.x)||q.side
  for(const b of parts){
   b.vel.multiplyScalar(.79)
   b.spin.multiplyScalar(.81)
  }
  // The caught shoulder leads, the opposing hip lags.
  axis.set(cs,0,-sn)
  chest.vel.addScaledVector(axis,.82*sign)
  head.vel.addScaledVector(axis,1.39*sign)
  chest.spin.y-=3.71*sign
  hips.spin.y+=1.34*sign
 }else if(q.id===CANOPY){
  for(const b of parts){
   b.vel.multiplyScalar(.38)
   const drive=clamp(1.8+2.32*(b.p.y-hips.p.y),.13,3.82)
   b.vel.x+=x*drive;b.vel.z+=z*drive
  }
 }
 if(r&&!r.landed)for(const b of parts){
  b.vel.x+=r.vx*.79;b.vel.y+=r.vy;b.vel.z+=r.vz*.79
 }
}

// Equal and opposite pairs. The brief contractions turn the joints but
// cannot repeatedly accelerate the whole body or levitate it off a desk.
function kick(b,base,x,y,z){
 impulse.set(x,y,z)
 b.vel.add(impulse)
 base.vel.addScaledVector(impulse,-base.w/b.w)
}
// Drive relative angular velocity for a few solver ticks per contraction.
 // The parent absorbs the reaction torque in proportion to its inertia.
function reflex(b,x,z,rate,k){
 const parent=b.parent
 const w=x*(b.spin.x-parent.spin.x)+z*(b.spin.z-parent.spin.z)
 const torque=clamp((rate-w)*k,-8,8)/(b.i+parent.i)
 b.spin.x+=x*torque*b.i;b.spin.z+=z*torque*b.i
 parent.spin.x-=x*torque*parent.i;parent.spin.z-=z*torque*parent.i
}
export function dischargeStep(rag,dt){
 const q=rag.discharge,t=rag.time
 contract(q,t)
 if(t>q.end+.1){rag.discharge=null;return}
 const x=q.axisX,z=q.axisZ
 const neck=(q.neck-q.prevNeck)/dt,arm=(q.lag-q.prevArm)/dt,flex=(q.pulse-q.prevPulse)/dt
 q.prevNeck=q.neck;q.prevArm=q.lag;q.prevPulse=q.pulse
 const response=rag.landed?.33:.82
 reflex(rag.head,x,z,-neck*.39,response)
 reflex(rag.chest,x,z,-flex*.28,response*.78)
 for(const b of rag.limbs){
  const lead=b.side===q.side,rate=lead?flex:arm
  reflex(b.forearm,x,z,-rate*.77,response)
  reflex(b.forearm.parent,x,z,-rate*.16,response*.55)
  reflex(b.hand,x,z,arm*.21,response*.54)
  reflex(b.thigh,x,z,-rate*(lead?.156:.086),response*.41)
 }
 while(q.beat<q.times.length&&t>=q.delay+q.times[q.beat]*q.tempo){
  const i=q.beat++,flip=(i%2?1:-1)*q.side
  const k=q.level*(i===0?1:i===2?.87:i===1?.74:.49)*(rag.landed?.63:1)
  const {head,chest,hips,limbs}=rag
  kick(head,chest,k*(z*1.17+flip*x*.43),.244*k,k*(-x*1.17+flip*z*.43))
  kick(chest,hips,z*.43*k,.257*k,-x*.43*k)
  for(const {side,hand,forearm,thigh,boot} of limbs){
   const n=side===flip?1:.66
   const pull=k*n
   kick(hand,forearm,(-x*side*.87-z*1.35)*pull,pull*2.66,(-z*side*.87+x*1.35)*pull)
   kick(forearm,chest,x*side*pull,pull*.68,z*side*pull)
   kick(boot,thigh,.6*z*pull,.83*pull,-.6*x*pull)
  }
  q.onPulse?.(i,k)
 }
}
