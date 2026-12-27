import {MathUtils,Vector3} from 'three'
import {locate} from './body_reach.js'

const {smoothstep:s,clamp}=MathUtils,goal=new Vector3()
const legLoad={thigh:.78,knee:1,shin:.87,foot:.72}
const armLoad={shoulder:1,arm:.95,forearm:.87,hand:.79}
const pulse=(t,a,b,c)=>s(t,a,b)*(1-s(t,b,c))

// Track both sides independently. Simulation advances even if pose sampling
// is throttled. No displacement is added to the nav/collision root.
export function resetInjury(rig){
 rig.injury={limp:0,shift:0,dip:0,roll:0,guard:0,age:10,pace:1}
 for(const joint of [...rig.legs,...rig.arms])joint.pain=joint.load=joint.flex=0
}
export function registerHit(rig,h,point){
 const {zone,side}=locate(rig,point)
 const k=clamp(h.power*(h.heavy?1.12:.91),.55,1.3)
 h.zone=zone;h.side=side;h.head=zone==='head';h.leg=!!legLoad[zone]
 const i=rig.injury
 i.age=0;i.zone=zone;i.side=side||Math.sign(h.x)||1;i.force=k
 i.x=h.x;i.z=h.z;i.arm=!!armLoad[zone];i.leg=h.leg
 const pair=h.leg?rig.legs:i.arm?rig.arms:null
 if(pair){
  const limb=pair[side<0?0:1]
  limb.pain=Math.min(1.25,.72*limb.pain+k*(legLoad[zone]||armLoad[zone]))
 }
}
export function advanceInjury(rig,dt){
 const i=rig.injury
 if(!i||i.age>=7)return
 i.age=Math.min(7,i.age+dt)
 const decay=i.age===7?10:dt
 let load=0,limp=0
 for(const leg of rig.legs){
  leg.pain=Math.max(0,leg.pain-.238*decay)
  leg.load+=((leg.down?leg.pain:0)-leg.load)*(1-Math.exp(-dt*18))
  load=Math.max(load,leg.load)
  limp=Math.max(limp,leg.pain)
 }
 for(const arm of rig.arms)arm.pain=Math.max(0,arm.pain-.39*decay)
 i.limp=limp
 // Check speed as the hurt foot accepts weight, catch up on the good one.
 i.pace=clamp(1-.16*limp-.37*load-.14*(1-s(i.age,.42,2.25)),.43,1)
}
export function loadPose(rig,f,flight){
 const i=rig.injury,t=i.age
 const weight=flight?0:(1-s(f?.sink||0,.06,.86))*(f?.reaction?.times?.24:1)
 i.shift=i.dip=i.roll=0
 i.guard=weight*i.force*s(t,.105,.365)*(1-s(t,.63,1.96))||0
 for(const leg of rig.legs){
  const hit=leg.side===i.side&&i.leg
  const snap=hit?pulse(t,.01,.135,.395)*leg.pain:0
  const catchStep=hit?pulse(t,.23,.353,.71)*leg.pain:0
  const swing=s(leg.raise,0,.093)*leg.pain
  leg.flex=weight*(snap+.46*swing)
  const transfer=weight*(.061*snap+.032*catchStep+.031*leg.load+.012*leg.pain)
  i.shift-=leg.side*transfer
  i.roll-=leg.side*transfer*1.18
  i.dip=Math.max(i.dip,weight*(.074*snap+.053*catchStep+.066*leg.load*rig.move))
 }
}
export function spareFoot(rig,leg){
 if(!leg.flex)return
 const i=rig.injury,k=leg.flex
 // Lift before retracting. Preserve the planted shoe on subsequent steps.
 leg.target.y+=k*(i.zone==='foot'?.172:.112)
 leg.target.z-=k*(i.zone==='thigh'?.043:.099)
 leg.target.x+=leg.side*k*.03
 leg.pitch+=.36*k
 leg.pole.x+=leg.side*k*.34
}
export function recoilTorso(rig){
 const i=rig.injury
 if(!i.zone)return
 const {zone,side,age:t,guard:g}=i
 const k=i.force*(1-s(rig.response?.sink||0,.44,1))
 const snap=k*(pulse(t,0,.078,.245)-.29*pulse(t,.139,.265,.482))
 rig.spine.rotation.z+=1.24*i.shift
 rig.chest.rotation.z-=.61*i.roll
 if(zone==='head'){
  rig.head.rotation.y-=.31*i.x*snap
  rig.neck.rotation.x+=.2*i.z*snap+.13*g
  rig.head.rotation.z-=.17*i.x*snap
 }else if(zone==='abdomen'||zone==='chest'){
  const fold=zone==='abdomen'
  rig.spine.rotation.x+=(fold?.29:-.12)*snap+(fold?.21:.055)*g
  rig.chest.rotation.x+=(fold?.16:-.12)*snap
  rig.neck.rotation.x+=.13*pulse(t,.056,.181,.39)*k
 }else if(i.arm){
  rig.chest.rotation.y+=side*(.27*snap+.1*g)
  rig.chest.rotation.z+=side*(.16*snap-.09*g)
 }else{
  rig.spine.rotation.x+=i.dip*.91+.08*g
  rig.chest.rotation.y+=side*(.091*snap+.084*g)
 }
}
export function guardLimb(rig,arm){
 const i=rig.injury
 if(!i.zone)return
 const {zone,side,age:t,guard:g}=i,a=arm.side
 if(arm.pain>0){
  // Elbow leads, wrist trails. Keep the sore arm tucked on the run.
  const flick=pulse(t,.012,.087,.28)*arm.pain
  arm.target.x+=a*.109*flick
  arm.target.y+=.088*flick
  arm.pole.x+=a*.5*flick
  const hold=s(t,.056,.28)*arm.pain
  arm.target.lerp(goal.set(.07*a,zone==='shoulder'?.108:-.068,.226),Math.min(.94,hold))
 }
 if(!g)return
 if(i.arm&&side!==a)goal.set(.11*side,zone==='shoulder'?.144:-.014,.28)
 else if(zone==='head')goal.set(a*.137,.29,.21)
 else if(zone==='abdomen'||zone==='chest')goal.set(a*.035,zone==='chest'?.072:-.104+.048*a,.225)
 else if(i.leg||zone==='pelvis')goal.set(a*.227,side===a?-.322:.076,side===a?.195:.297)
 else return
 arm.target.lerp(goal,Math.min(.91,g*(a===side?.92:.64)))
}
