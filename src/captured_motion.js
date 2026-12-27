// Actor-space retargeting for the office skeleton. Each take is decoded once,
// never creates animation mixers, and never moves the navigation capsule.
// 120 Hz BVH -> smoothed contact-aligned curves (data layout in bake.py).
import * as T from 'three'
import {jointData} from './acting_tracks.js'
const {clamp,lerp,smoothstep}=T.MathUtils
const N=52,TAU=2*Math.PI
const samples=()=>new Float32Array(N)
const tracks={}
function read(t,u,out){
 const x=clamp(u,0,1)*t.last,i=Math.min(t.last-1,Math.floor(x)),a=i*N,k=x-i
 for(let j=0;j<N;j++)out[j]=lerp(t.frames[a+j],t.frames[a+N+j],k)
}
for(const [name,[source,lo,hi,b64]] of Object.entries(jointData)){
 const bytes=atob(b64),frames=new Float32Array(bytes.length/2)
 for(let i=0;i<frames.length;i++){
  const signed=(bytes.charCodeAt(2*i)|bytes.charCodeAt(2*i+1)<<8)<<16>>16
  frames[i]=signed/4096
 }
 const t=tracks[name]={source,lo,hi,frames,last:frames.length/N-1}
 if(['jog','run','rush'].includes(name)){
  // Subtract the captured chord only on the swing leg. Add the residual
  // curvature to the virtual actor's own toe-off and heel-strike positions.
  t.strike=samples();t.lift=samples()
  for(const a of [10,31]){
   const on=a===10?0:.5
   const lo=samples(),hi=samples()
   read(t,on,lo);read(t,on+.23,hi)
   t.strike.set(lo.subarray(a,a+21),a)
   t.lift.set(hi.subarray(a,a+21),a)
  }
 }
}
function mix(dst,other,u){
 for(let i=0;i<N;i++)dst[i]+=u*(other[i]-dst[i])
}
function mirror(p){
 for(let i=0;i<21;i++){
  const a=p[10+i];p[10+i]=p[31+i];p[31+i]=a
 }
 for(const i of reflected)p[i]=-p[i]
}
const reflected=[1,2,3,5,6,7,9,10,13,16,19,23,24,27,31,34,37,40,44,45,48]
const runTypes=['run','rush','jog','run','jog','rush','run']
export class Performance {
 constructor(){
  this.body=samples();this.clip=samples();this.other=samples()
  this.stride=samples();this.from=samples()
  this.reset()
 }
 reset(){
  this.mode='';this.source='';this.phase=0
  this.fade=this.weight=this.running=this.released=this.sustain=0
  this.runTake=null;this.step=0;this.pitch=0;this.strain=0;this.injury=0
  this.body.fill(0)
 }
}
function phase(p,stance){
 const half=p>=.5?.5:0
 const u=p-half
 return half+(u<stance?.23*u/stance:.23+.27*(u-stance)/(.5-stance))
}
export function prepare(rig,f,dt,speed){
 const m=rig.acting
 if(!f){
  if(m.mode)m.reset()
  return
 }
 m.released=clamp(m.released+(f.dropped?dt*7.4:-dt*13),0,1)
 m.weight=smoothstep(m.released,0,1)
 const retreat=f.mode==='flee'&&f.forward>.36&&speed>1
 m.running+=(Number(retreat)-m.running)*(-Math.expm1(-dt*(retreat?13:12)))
 if(!m.runTake||retreat&&m.running<.1){
  m.runTake=tracks[runTypes[(f.serial+f.escapes*3)%runTypes.length]]
 }
 const weight=m.running*smoothstep(speed,.9,2.17)*smoothstep(f.forward,.24,.86)
 m.step+=(weight-m.step)*(-Math.expm1(-dt*18))
 const crawling=f.mode==='crawl'||f.mode==='exitCover'
 m.sustain=clamp(m.sustain+(crawling?6.75:-5.5)*dt,0,1)
 m.dt=dt
 if(f.mode==='stagger'){
  m.strain=1
  m.injury=rig.impact?.leg||f.hitLevel<.7?1:rig.impact?.head||f.hitLevel>1.38?3:2
  m.side=f.side
 }else m.strain*=Math.exp(-dt*.59)
 m.catching=f.mode==='stagger'&&!f.tucked&&f.sink<.324&&f.age<.564
 return m
}
export function takeStep(rig,m){
 if(!m||m.step<.001)return
 const u=phase(rig.phase/TAU,Math.min(.45,rig.stance))
 read(m.runTake,u,m.stride)
 m.phase=u
}
export function swingArc(m,leg,t,reach,direction){
 const i=leg.side<0?10:31
 const p=m.stride,{strike,lift}=m.runTake
 const k=m.step
 const z=p[i+11]-lerp(lift[i+11],strike[i+11],t)
 const elevation=p[i+10]-lerp(lift[i+10],strike[i+10],t)
 const roll=p[i+12]-lerp(lift[i+12],strike[i+12],t)
 const beat=Math.sin(Math.PI*t)
 const lead=lerp(leg.fromZ,reach,t)+z*.84*direction
 leg.z=lerp(leg.z,lead,k)
 leg.x+=beat*k*clamp(p[i+9]-leg.side*.055,-.028,.028)
 leg.raise=lerp(leg.raise,Math.max(0,elevation)*.82+leg.fromY*(1-t),k)
 leg.pitch=lerp(leg.pitch,clamp(roll,-.47,1.21),k)
 leg.yaw+=beat*k*clamp(p[i+13]*.4,-.21,.21)
 // Favour the bruised leg on the first strides. Neither the landing
 // point nor any already-planted joint is moved by this adjustment.
 if(m.injury===1&&leg.side===m.side){
  const give=k*m.strain*beat
  leg.raise*=1-.37*give
  leg.pitch*=1-.26*give
  leg.x+=leg.side*.026*give
 }
}
function play(m,key,u,flip=false){
 m.source=key
 read(tracks[key],u,m.clip)
 if(flip)mirror(m.clip)
}
function layer(m,key,u,k,flip=false){
 if(k<.001)return
 read(tracks[key],u,m.other)
 if(flip)mirror(m.other)
 mix(m.clip,m.other,k)
}
// In-game cause controls which performance is used and what it can affect.
// Save the previous evaluated pose at interruptions, including a second hit.
export function act(rig,m,f,dt,t,speed){
 const hit=rig.impact
 const mirrorRight=f.side>0
 const state=f.mode
 const hiding=state==='fold'||state==='hide'||state==='peek'||state==='rise'
 const low=f.sink,cover=hiding||f.flat>.18
 const group=f.flat>.65?'floor':state==='stagger'?'stagger':cover?'shelter':
  state==='flee'?(m.step>.05?'flight':'brake'):state
 if(m.mode!==group||group==='stagger'&&hit!==m.lastHit){
  m.from.set(m.body)
  m.previous=m.mode
  m.fade=m.mode?0:1
  m.mode=group
  m.lastHit=hit
  m.clock=0
  m.leading=rig.phase>Math.PI
 }
 m.clock+=dt
 const u=clamp(f.age/Math.max(.3,f.shock),0,1)
 if(group==='floor'){
  // Crawl phase follows actual travel, and reverses on backing out.
  play(m,'creep',(f.entered/.514+.095)%1,mirrorRight)
  layer(m,'hunker',.5+.47*Math.sin(t*1.51+.3*f.tremor),.68*(1-m.sustain),mirrorRight)
 }else if(group==='shelter'){
  const fold=!!f.cave
  const shy=f.personality==='shy',kneel=!shy||fold
  const angle=clamp(.12+low*.87+f.tremor*.029,0,1)
  play(m,kneel?'kneel':'duck',angle,mirrorRight)
  // The leg leads on a kneel. The reach towards the floor only takes
  // over once the supporting thigh has absorbed the descent.
  if(fold)layer(m,'reach',.14+.47*low+.38*f.flat,smoothstep(low,.37,.99),mirrorRight)
  else layer(m,'guard',.3+.65*low+.046*f.tremor,shy?.45:.31,mirrorRight)
 }else if(group==='stagger'){
  const high=hit?.head||f.hitLevel>1.38
  const knee=hit?.leg||f.hitLevel<.7
  const main=high?'evade':knee?'leg':f.hitLevel<1.18?'gut':'brace'
  const heavy=hit?.heavy
  play(m,main,.025+.975*smoothstep(u,.03,.98),mirrorRight)
  // A hand catches balance after the short physical shock. It then folds
  // into the same-side protective action instead of snapping back to rest.
  layer(m,'stumble',smoothstep(u,0,.68),(heavy?.57:.34)*smoothstep(u,.045,.23)*(1-smoothstep(u,.3,.72)),!mirrorRight)
  if(knee||main==='gut')layer(m,'brace',u,.27+.3*smoothstep(u,.44,.96),mirrorRight)
 }else if(group==='flight'){
  m.source=m.runTake===tracks.run?'run':m.runTake===tracks.jog?'jog':'rush'
  m.clip.set(m.stride)
  if(f.injured)layer(m,'gut',.5+.48*Math.sin(rig.phase),.145,mirrorRight)
 }else if(group==='brake'){
  play(m,'check',clamp(m.clock/.45,0,1),m.leading)
 }else{
  const hint=f.personality==='wary'||f.brave
  play(m,hint?'fear':'brace',state==='shock'?u:.68+.21*f.tremor,mirrorRight)
  if(hint&&state==='shock')layer(m,'brace',u,.59*smoothstep(u,.1,.75),mirrorRight)
 }
 const transition=group==='stagger'?.082:group==='floor'?.182:group==='brake'?.156:.19
 m.fade=clamp(m.fade+dt/transition,0,1)
 m.body.set(m.clip)
 if(m.fade<1)mix(m.body,m.from,1-smoothstep(m.fade,0,1))
 m.motion=m.weight*(1-.88*f.plead)
}
// Correction layers preserve directional impulse, gaze and cover clearance.
export function carry(rig,m,f){
 const p=m.body,r=m.running,low=f.sink,k=m.motion
 const flight=m.mode==='flight'
 const head=m.mode==='stagger'&&rig.impact?.head
 const bent=m.mode==='shelter'
 const nearFloor=1-f.flat
 const s=rig.spine,c=rig.chest,n=rig.neck,h=rig.head
 const crouch=smoothstep(low,.26,.97)
 const own=nearFloor*k
 // Leave room for the head to clear the lip of a desk and preserve the
 // original hit impulse. No root-motion or additional yaw is integrated.
 const lean=clamp(p[4],-.3,.88)
 const pitch=flight?(.56*lean-.026)*r:m.mode==='brake'?.54*lean:
  bent?clamp(lean-.61,-.25,.15)*.51:lean*.41
 m.pitch+=(pitch-m.pitch)*(-Math.expm1(-m.dt*(flight?25:18)))
 const leanDelta=m.pitch
 s.rotation.x+=leanDelta*own
 s.rotation.z+=clamp(p[5]*.64,-.145,.145)*own
 s.rotation.y+=clamp(p[6],-.2,.2)*own*.45
 const twist=clamp(p[6]-p[2],-.42,.42)
 c.rotation.y+=twist*k*(.41+.19*r)
 c.rotation.z+=clamp(p[7],-.18,.18)*k*(.62-.35*f.flat)
 // Breathing has a quicker intake and a longer release. The glance starts
 // in the eyes, turns the neck, and finally pulls one shoulder back.
 const breath=f.chestAir
 c.rotation.x+=k*(.024*breath+.021*f.burst)*(1-f.flat*.83)
 s.rotation.y+=own*(f.look*.084*r+f.peek*.08*f.side)
 const cranial=clamp(p[8]-p[4],-.48,.69)
 const nod=own*(head?.34:.54)*cranial*(1-.38*crouch)
 n.rotation.x+=nod*.44
 h.rotation.x+=nod*.56-k*.47*leanDelta*nearFloor
 h.rotation.z+=clamp(p[9]-.4*p[5],-.17,.17)*own*.36
 // Inspect the floor ahead on the run and raise the chin as the eyes
 // pick up a turn. Under the desk this movement stays in the head joint.
 const glance=f.focus??f.look
 const tracking=clamp(1-Math.abs(glance)*.82,.28,1)
 h.rotation.x+=own*r*(.084*tracking+.021*m.strain)
 n.rotation.x+=own*r*.029*tracking
 c.rotation.y+=own*r*(.126*glance+.021*(f.glanceLead||0))
 h.rotation.z-=own*r*glance*.064
 if(m.injury===1){
  const catchStep=m.strain*m.step*own
  const land=.5+.5*m.side*Math.cos(rig.phase-.58)
  c.rotation.z-=.089*m.side*land*catchStep
  s.rotation.x+=.05*catchStep
 }
 h.rotation.x+=own*crouch*(f.gate||0)*.079*(1-f.peek)
 if(f.flat>.002){
  const a=f.flat*k
  s.rotation.x+=clamp(p[4]-1.225,-.09,.09)*.51*a
  s.rotation.z+=clamp(p[5],-.1,.1)*.6*a
  const alerted=(f.gate||0)*.124
  h.rotation.x+=(clamp(p[8]-1.07,-.3,.3)*.31-.069-alerted)*a
  h.rotation.y+=glance*.19*a
 }
}
const axis=new T.Vector3(),v=new T.Vector3(),elbow=new T.Vector3()
const euler=new T.Euler(),turn=new T.Quaternion()
export function armCapture(m,f,arm){
 const s=arm.side,i=s<0?10:31,p=m.body
 const flight=m.mode==='flight',k=m.motion
 if(k<.001||f.flat>.98)return
 const running=m.running
 const low=smoothstep(f.sink,.25,.88)
 const catching=m.mode==='stagger'
 const front=s===f.side
 const lead=catching&&front
 const guard=f.guard
 const a=1-f.flat
 const protectedArm=front||f.personality==='shy'
 const calm=f.personality==='calm'||f.personality==='wary'
 // Samples contain the elbow unit vector as well as the wrist endpoint.
 // Move in the shoulder's own space, using the rig's actual bone lengths.
 v.fromArray(p,i).add(arm.sh.position)
 elbow.fromArray(p,i+3)
 v.y+=p[i+20]*.34
 if(flight){
  v.x+=.013*s
  // Clear tailoring at the ribs and prevent the thumb clipping the pocket.
  v.x+=s*Math.max(0,.21-v.x*s)*(1-smoothstep(v.z,.064,.205))
  v.z+=.026
 }
 if(m.injury===2&&s===m.side){
  const hold=m.step*m.strain
  // The free arm still drives the sprint while this wrist guards the ribs.
  v.x=lerp(v.x,s*.107,.73*hold)
  v.y=lerp(v.y,-.121,.67*hold)
  v.z=lerp(v.z,.219,.81*hold)
 }
 const guardPull=(catching?(lead?.43:.28):m.mode==='shock'?.24:.09)*(1-low)
 if(catching||m.mode==='shock'){
  // Preserve a small gap over the vest, especially on a backward impulse.
  v.z+=.95*Math.max(0,.15-v.z)*(1-smoothstep(Math.abs(v.x),.137,.213))
  const jump=f.flinch*(front?.06:.16)
  v.x+=s*jump
  v.y+=.058*f.flinch
 }
 // The leading hand can stay over the temple while the other forearm
 // comes across a knee. Never overwrite a planted palm with a free swing.
 const shelter=protectedArm?(calm?.073:.087):.019
 const tuck=smoothstep(f.sink,.215,.42)*(1-smoothstep(f.sink,.59,.92))
 const mixAmount=k*a*lerp(flight?.946:.86-guardPull,shelter,low)*(1-.81*tuck)
 arm.target.lerp(v,mixAmount)
 // Bias a nearly straight elbow away from the ribs before normalising.
 elbow.x+=s*(.115+.077*guard)
 elbow.z-=.06
 arm.pole.lerp(elbow,clamp(mixAmount*1.07,0,.971))
 if(tuck>0){arm.target.x*=1-.12*tuck;arm.pole.lerp(elbow.set(.024*s,-1,-.28),tuck*.74)}
 axis.fromArray(p,i+6)
 // A forearm-led rotation contains both captured wrist lag and a small
 // amount of pronation. Use a stable arc when the fingers point upwards.
 const yp=axis.y*.56+(p[i+1]-.32*p[i+4])*(.44/.29)
 const zp=axis.z*.56+(p[i+2]-.32*p[i+5])*(.44/.29)
 const xp=axis.x*.56+(p[i]-.32*p[i+3])*(.44/.29)
 const pitch=clamp(Math.atan2(-zp,-yp),-3.21,.81)
 turn.setFromEuler(euler.set(pitch,.64*s+.28*s*running,clamp(xp,-.53,.53),'ZXY'))
 arm.rotation.slerp(turn,mixAmount*(flight?.96:.81))
 if(low>.01&&protectedArm){
  const grip=low*a
  // Offset one palm along the cheek. Fingers curl back around the skull.
  arm.target.x+=s*(front?.003:-.005)*grip
  arm.target.y+=grip*((front?.013:-.029)+.006*f.chestAir)
  arm.target.z+=grip*(front?.001:.014)
  arm.rotation.slerp(turn.setFromEuler(euler.set(calm?-2.94:-3.38,s*.49,s*(front?.33:-.15),'YXZ')),grip*.87)
 }
}
// Aim the hand axes *after* two-bone IK, so the wrist can follow the actual
// forearm and still turn the palm flat against a desk-side floor or knee.
const finger=new T.Vector3(),normal=new T.Vector3(),across=new T.Vector3()
const basis=new T.Matrix4(),desired=new T.Quaternion(),worldToBody=new T.Quaternion()
function facing(out,dir,palm){
 dir.normalize().negate()
 across.crossVectors(dir,palm).negate()
 if(across.lengthSq()<.00001)return out
 across.normalize();palm.crossVectors(across,dir).normalize()
 return out.setFromRotationMatrix(basis.makeBasis(across,dir,palm))
}
export function orientPalm(rig,arm,f,dt){
 const m=rig.acting,k=m.weight
 if(!k){arm.previous.copy(arm.rotation);arm.primed=true;return}
 const s=arm.side,i=s<0?10:31,p=m.body
 const near=s===f.side,protect=near||f.personality==='shy'
 const cupping=smoothstep(f.sink,.33,.884)
 // A straight wrist follows the actual forearm, with a small measured
 // distal lag. In a loose fist the knuckles are outside the ribcage.
 finger.set(0,-1,0).applyQuaternion(arm.el.quaternion).applyQuaternion(arm.sh.quaternion)
 finger.lerp(axis.fromArray(p,i+6),.21+.13*m.running)
 finger.y-=.09*m.running
 normal.set(-s,-.13,-.14)
 desired.copy(arm.rotation)
 facing(desired,finger,normal)
 const guarding=(m.mode==='stagger'||m.mode==='shock'||m.mode==='shelter')
 const raised=guarding?smoothstep(arm.target.y,.085,.27):0
 if(raised>.002){
  facing(turn,finger.set(-.31*s,.93,-.24),normal.set(-.61*s,-.18,-.82))
  desired.slerp(turn,raised*.81)
 }
 if(f.plead>.001){
  facing(turn,finger.set(.19*s,.94,.34),normal.set(.2*s,-.31,.9))
  desired.slerp(turn,f.plead)
 }
 if(cupping>.001||f.flat>.001){
  worldToBody.multiplyQuaternions(rig.pelvis.quaternion,rig.spine.quaternion).multiply(rig.chest.quaternion).invert()
  if(protect){
   facing(turn,finger.set(-.28*s,.92,-.29),normal.set(-.74*s,-.07,-.76))
  }else if(f.personality==='slow'){
   facing(turn,finger.set(-s*.89,-.17,-.25),normal.set(s*.19,.14,-1))
  }else{
   facing(turn,finger.set(.14*s,-.51,.86),normal.set(-s*.048,-.88,-.49))
   turn.premultiply(worldToBody)
  }
  desired.slerp(turn,cupping)
  if(f.flat>.001){
   facing(turn,finger.set(s*.138,-.207,.979),normal.set(.024*s,-.98,-.202))
   desired.slerp(turn.premultiply(worldToBody),smoothstep(f.flat,.18,.96))
  }
 }
 // Preserve a continuous twist across the transition from paper to guard.
 if(!arm.primed){arm.previous.copy(arm.rotation);arm.primed=true}
 const rate=f.flinch>.12?15.8:lerp(12,7.4,m.running)
 if(k<1)desired.slerp(arm.rotation,1-k)
 // Decay small variations in the capture rather than snapping to them.
 const span=arm.previous.angleTo(desired)
 if(span>.0001)arm.previous.slerp(desired,Math.min(rate*dt/span,-Math.expm1(-dt*(f.flinch>.12?38:21))))
 arm.rotation.copy(arm.previous)
}
// CMU 76_11, quick backward recovery. Map its two contacts onto the
// collision-limited retreat vector. The leading foot takes the load first,
// then the other foot gathers, even on a hit that interrupted a sprint.
export function recovery(rig,leg,m,dt){
 const f=rig.response,u=f.age,lead=leg.side===f.side
 const slow=rig.impact?.heavy
 const a=lead?.032:slow?.197:.18,b=lead?(slow?.268:.241):(slow?.525:.478)
 const p=clamp((u-a)/(b-a),0,1)
 const weight=smoothstep(p,0,1)
 const before=smoothstep(u-dt,a,b)
 const alpha=clamp((weight-before)/Math.max(.000001,1-before),0,1)
 const sin=Math.sin(rig.root.rotation.y),cos=Math.cos(rig.root.rotation.y)
 const x=(f.hitX*cos-f.hitZ*sin)/rig.root.scale.y
 const z=(f.hitZ*cos+f.hitX*sin)/rig.root.scale.y
 if(leg.plantedBefore!==rig.impact){
  leg.plantedBefore=rig.impact
  leg.recoverY=leg.raise
  leg.recoverPitch=leg.pitch
 }
 read(tracks.backstep,lead?lerp(.016,.307,p):lerp(.407,.964,p),m.other)
 const i=lead?31:10
 const lift=Math.sin(Math.PI*p)
 const lo=leg.side*(lead?.175:.119)
 const reach=(lead?.41:-.16)+(1-smoothstep(u,.055,.33))*.44
 const destinationX=leg.side*clamp(leg.side*(lo+reach*x),.085,.339)
 const destinationZ=clamp(z*reach+(lead?-.085:.107),-.316,.28)
 leg.swing=false
 leg.down=(p===0&&leg.recoverY<.009)||p===1
 leg.x=lerp(leg.x,destinationX,alpha)
 leg.z=lerp(leg.z,destinationZ,alpha)
 leg.yaw=lerp(leg.yaw,leg.side*(lead?.265:.132),alpha)
 const soft=1-smoothstep(u,0,b)
 leg.raise=leg.recoverY*soft+lift*clamp(m.other[i+10]*(slow?.94:.79),.034,.138)
 leg.pitch=soft*leg.recoverPitch+lift*clamp(m.other[i+12]*.43,-.25,.39)
}
