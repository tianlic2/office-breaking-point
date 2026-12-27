// Camera-space choreography, in metres and degrees. Keys drive the handle,
// not the wrist: both hands are solved from the same rigid tool every frame.
import {extraStrokes,specialRest,present,turnOver,recoilGrip} from './special_motion.js'
import {tracks} from './mocap_tracks.js'
import * as T from 'three'
const V=T.Vector3,Q=T.Quaternion
const {clamp,smoothstep,degToRad}=T.MathUtils
export const gripPoint=new V(0,-.027,-.095)
export const batGrip={top:.078,bottom:-.013}
const reach=[0,.247,.249,.46,.566,.32,.192,.236,.706,.382]
const rest=[
 null,
 [.184,-.151,-.39, -10,38,12],
 [.199,-.157,-.41, -18,31,6],
 [.208,-.182,-.406, 7,34,47],
 [.168,-.17,-.427, 18,43,42,136,0],
 [.203,-.174,-.413,-12,51,37],
 ...specialRest
]
// Keys: time, grip x/y/z, shaft yaw/elevation, right hand roll,
// and (for the bat) left hand roll and shoulder turn. The contact key
// is solved from the actual sweet spot, including the hammer's striking face.
const shaft=new V(),side=new V(),down=new V(),normal=new V(),back=new V()
const localX=new V()
function axes(yaw,elevation){
 const h=degToRad(yaw),v=degToRad(elevation)
 const x=Math.sin(h),z=Math.cos(h),a=Math.cos(v),b=Math.sin(v)
 shaft.set(a*x,b,-a*z)
 side.set(z,0,x)
 down.set(b*x,-a,-b*z)
}
function face(roll){
 const angle=degToRad(roll)
 back.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(down,Math.sin(angle))
 normal.crossVectors(shaft,back)
}
function mark(id,time,yaw,elevation,roll,depth,...extra){
 axes(yaw,elevation);face(roll)
 const centre=new V(0,0,-depth).addScaledVector(shaft,-reach[id])
 if(id===5)centre.addScaledVector(normal,-.088)
 return [time,...centre.toArray(),yaw,elevation,roll,...extra]
}
function point(id,k){
 axes(k[4],k[5]);face(k[6])
 const p=new V(k[1],k[2],k[3]).addScaledVector(shaft,reach[id])
 if(id===5)p.addScaledVector(normal,.088)
 return p
}
function arc(id,before,hit,after,checked){
 const first=[0,...rest[id]],last=[1,...rest[id]]
 const keys=[first,...before,hit,...after,last]
 const checkedKeys=[first,...before,hit,...checked,last]
 return {contact:hit[0],keys,checkedKeys,depth:-point(id,hit).z}
}
// Plastic flexes and recoils off a target. Steel cuts across a much flatter
// plane and finishes its heavy stroke from below the line of sight.
function ruler(steel,sign){
 const id=steel?2:1,fore=sign<0
 const at=steel?.36:.38
 return arc(id,[
  [.18,fore?.279:.017,steel?-.102:.012,-.329,fore?47:-51,steel?26:51,fore?48:91],
  [at-.082,fore?.147:-.008,steel?-.03:.038,-.441,fore?23:-39,steel?15:34,fore?30:87]
 ],mark(id,at,fore?-23:-11,steel?8:17,fore?40:76,.701),[
  [at+.108,fore?-.115:.25,steel?-.057:-.145,-.451,fore?-73:41,steel?-4:-24,fore?78:35],
  [.72,fore?-.057:.302,-.193,-.365,fore?-62:60,7,fore?103:51]
 ],[
  [at+.054,fore?.047:.109,steel?-.039:-.097,-.455,fore?-35:3,steel?7:10,fore?56:62],
  [.65,fore?.077:.203,-.139,-.362,fore?-48:16,steel?16:35,fore?81:45]
 ])
}
const plasticHeavy=arc(1,[
 [.2,.262,.072,-.294,38,68,50],
 [.337,.174,.108,-.422,12,55,43]
],mark(1,.433,-18,24,16,.721),[
 [.568,.025,-.208,-.47,-41,-44,23],[.72,.098,-.245,-.345,-20,-40,41]
],[
 [.481,.052,-.152,-.469,-25,4,17],[.61,.108,-.111,-.389,-22,34,35]
])
const steelHeavy=arc(2,[
 [.247,.278,-.241,-.309,25,-54,6],[.375,.202,-.124,-.418,12,-42,5]
],mark(2,.47,-25,-11,23,.689),[
 [.592,-.038,.099,-.446,-51,54,58],[.716,-.056,.02,-.383,-59,72,88]
],[
 [.523,.054,.116,-.452,-41,6,36],[.668,.06,-.003,-.399,-45,15,52]
])
// Short thrusts lead with the shoulder; the arm keeps extending past the
// contact plane only on a miss. Second thrust starts lower and farther inside.
function jab(sign){
 const fore=sign<0,at=fore?.4:.42
 return arc(3,[
  [.19,fore?.273:.128,fore?-.132:-.214,-.292,fore?-7:-23,fore?19:25,fore?53:73],
  [at-.078,fore?.177:.081,-.095,-.386,fore?-13:-7,12,58]
 ],mark(3,at,fore?-15:-9,9,fore?49:62,.965),[
  [at+.113,.066,-.066,-.613,-9,7,63],[.714,.139,-.146,-.475,1,8,44]
 ],[
  [at+.046,.08,-.079,-.535,-9,10,55],[.631,.15,-.146,-.341,3,16,50]
 ])
}
const club=arc(3,[
 [.205,.284,.007,-.325,63,56,39],[.367,.203,.067,-.437,29,34,42]
],mark(3,.47,-17,14,26,.922),[
 [.59,-.146,-.139,-.48,-66,-28,40],[.734,-.089,-.24,-.371,-78,-34,78]
],[
 [.528,.035,-.144,-.457,-31,-2,33],[.65,.05,-.184,-.408,-44,9,65]
])
// A right-handed swing always loads at the right shoulder. The lead elbow
// and knob travel first, then the barrel catches up. Roll after extension.
function baseball(heavy,inside=false){
 const c=heavy?.515:inside?.446:.425
 const impact=mark(4,c,inside?22:27,inside?-9:-5,17,inside?.992:1.028,65,-18)
 const load=heavy?
  [[.165,.241,-.087,-.338,57,58,40,141,18],
   [.296,.255,-.071,-.319,108,51,32,138,34]]:
  [[.165,.246,-.094,-.332,inside?94:80,48,38,137,24]]
 const pre=[...load,
  [c-.132,.156,-.078,-.369,heavy?110:94,22,16,115,18],
  [c-.063,-.068,-.022,-.476,67,1,13,77,-2]]
 const across=heavy?-.344:-.305
 const wrap=[c+.247,across,heavy?.058:-.041,-.293,heavy?-101:-86,heavy?38:21,123,174,-52]
 const recover=[.866,-.071,-.193,-.401,-41,61,67,137,-14]
 return arc(4,pre,impact,[
  [c+.059,-.307,.035,-.524,-9,2,33,72,-32],
  [c+.146,-.346,0,-.415,-65,heavy?18:10,83,127,-47],
  wrap,recover
 ],[
  [c+.049,-.286,.029,-.489,7,-3,24,71,-29],
  [c+.151,-.329,-.011,-.426,-41,heavy?14:4,72,111,-44],
  [c+.249,across,heavy?.037:-.036,-.342,heavy?-81:-65,heavy?29:15,108,159,-47],
  recover
 ])
}
// Compact hammer punches and a longer vertical drop. The face seats,
// rebounds a few centimetres, then the elbow pulls the weight back up.
function hammer(heavy,inside=false){
 const at=heavy?.548:inside?.43:.41
 const roll=heavy?5:inside?-27:34
 return arc(5,heavy?[
  [.20,.256,-.006,-.274,14,77,22],[.33,.211,.111,-.246,8,114,8],
  [.447,.16,.051,-.389,3,74,8]
 ]:[
  [.18,inside?.078:.285,.007,-.313,inside?-57:45,60,roll],
  [at-.089,inside?.064:.218,.044,-.391,inside?-34:25,48,roll]
 ],mark(5,at,inside?-14:-13,heavy?31:23,roll,heavy?.813:.78),[
  [at+.122,inside?.197:-.003,-.189,-.476,heavy?-16:inside?21:-48,-32,roll],
  [at+.226,.109,-.251,-.39,-11,-38,14]
 ],[
  [at+.039,inside?.078:.068,heavy?-.106:-.058,-.471,inside?-8:-16,heavy?26:18,roll],
  [at+.096,inside?.108:.133,-.073,-.413,-8,heavy?39:32,roll],
  [at+.212,.157,-.182,-.357,-5,18,21]
 ])
}
const motions=[null,[ruler(false,-1),ruler(false,1),plasticHeavy],
 [ruler(true,-1),ruler(true,1),steelHeavy],[jab(-1),jab(1),club],
 [baseball(false),baseball(false,true),baseball(true)],[hammer(false),hammer(false,true),hammer(true)],
 ...extraStrokes(arc,mark)]
export const stroke=d=>motions[d.weapon][d.heavy?2:d.side<0?0:1]
const relative=new V(),inv=new Q()
export function track(d,camera,target,dt){
 if(!d.canHit)return
 const follow=1-Math.exp(-dt*31)
 relative.copy(target).sub(camera.position).applyQuaternion(inv.copy(camera.quaternion).invert())
 d.aimX+=(clamp(relative.x/-relative.z,-.29,.29)-d.aimX)*follow
 d.aimY+=(clamp(relative.y/-relative.z,-.25,.2)-d.aimY)*follow
}
export function swingDirection(d,camera){
 const dir=relative.copy(stroke(d).edge)
 dir.z-=d.heavy?.47:.27
 dir.applyEuler(new T.Euler(clamp(camera.rotation.x,-.52,.52)*.55,camera.rotation.y,0,'YXZ')).normalize()
 return dir
}
export function connect(d,camera,rig,point){
 if(!rig)return
 const dir=swingDirection(d,camera)
 dir.applyQuaternion(inv.copy(rig.root.quaternion).invert())
 rig.strike(dir,d.heavy,clamp(d.aimX*2,-.55,.55),d.power,point)
}
// Non-uniform Hermite keys. Shared slopes avoid a stop at every pose.
// Clamp reversing slopes to keep the fingers and tool out of the near plane.
function tangent(a,b,c,i){
 if(!a||!c)return 0
 const l=(b[i]-a[i])/(b[0]-a[0]),r=(c[i]-b[i])/(c[0]-b[0])
 return l*r>0?2*l*r/(l+r):0
}
const values=new Float64Array(8)
function sample(keys,p,out=values){
 let k=1
 while(k<keys.length-1&&keys[k][0]<p)k++
 const a=keys[k-1],b=keys[k],length=b[0]-a[0],u=(p-a[0])/length
 for(let i=1;i<a.length;i++){
  const m=tangent(keys[k-2],a,b,i),n=tangent(a,b,keys[k+1],i)
  out[i-1]=a[i]+(b[i]-a[i])*u*u*(3-2*u)+length*u*(1-u)*((1-u)*m-u*n)
 }
}
// Capture is in shoulder-centred camera space, registered to the sweet spot.
// Keep the game's ready pose, tool contact and checked follow-through. The
// heading, wrist and elbow motion between them comes from the CMU frames.
export const armGuide={right:new V(),left:new V(),weight:0}
const captured=new Float64Array(14)
function transfer(m,id,p,checked){
 const {frames,hit,contact}=m
 const elapsed=p-contact
 const bat=id===4
 // Short handles need a compact gather and a late release. Map time around
 // the contact sample, never moving the hit window or changing the cooldown.
 const windup=-frames[0][0],span=frames.at(-1)[0]
 const speed=m.release
 const remap=1+speed*(1-Math.min(1,Math.abs(elapsed)/(elapsed<0?windup:span)))**2
 const t=elapsed*remap*(elapsed>0&&checked?(bat?.72:.61):1)
 const entry=smoothstep(elapsed,-windup*(bat?.98:.74),-windup*(bat?.43:.19))
 const end=checked?(bat?.244:id===3&&!m.heavy?.165:.124):span
 const w=entry*(1-smoothstep(elapsed,end*(checked?.08:.41),end))
 armGuide.weight=0
 if(!w)return
 sample(frames,t,captured)
 const a=captured // dx,dy,dz, yaw, pitch, roll R/L, shoulder turn, forearm R xyz, L xyz
 const amount=w*(bat?.98:id>5?[.28,.31,m.heavy?.1:.34,.32][id-6]:id===5&&!m.heavy?.68:.88)
 function mix(i,delta,low,high,gain=amount){
  values[i]+=gain*(clamp(hit[i+1]+delta,low,high)-values[i])
 }
 mix(0,a[0]*.0001,-.366,bat?.269:.309)
 mix(1,a[1]*.0001,-.26,bat?.061:.114)
 mix(2,a[2]*.0001,-.614,-.28)
 mix(3,a[3]*.1,-109,bat?116:131)
 mix(4,a[4]*.1,-65,id===5?111:74,amount*(bat?.71:1))
 // Retain palm contact while permitting independent measured pronation.
 mix(5,clamp(a[5]*.075,-52,85),-28,144,w*(id===5?.1:.34))
 if(bat)mix(6,clamp(a[6]*.075,-48,96),42,175,w*.31)
 const base=bat?hit[8]:0
 values[7]+=w*((clamp(base+a[7]*.1,-61,51))-values[7])*(bat?.86:.64)
 armGuide.right.fromArray(a,8).normalize()
 if(bat)armGuide.left.fromArray(a,11).normalize()
 armGuide.weight=w*(bat?.48:.4)
}
for(let id=1;id<motions.length;id++){
 motions[id].forEach((m,i)=>{
  // New tools borrow elbow and shoulder residuals from the registered
  // ruler, club and mallet clips, not the complete strike trajectories.
  const base=id<6?id:[1,5,3,2][id-6]
  m.frames=tracks[base][i]
  m.hit=m.keys.find(k=>k[0]===m.contact)
  m.heavy=i===2
  m.release=m.heavy?[0,.46,.78,0,.23,0][base]:[0,.46,.78,.41,0,.26][base]
  // Take the impulse direction from the final tool path, before hit-stop.
  function at(offset){
   const p=m.contact+offset
   sample(m.keys,p)
   transfer(m,id,p,false)
   return point(id,[p,...values])
  }
  m.edge=at(.015).sub(at(-.024)).normalize()
 })
}
armGuide.weight=0
const rotation=new T.Matrix4(),centre=new V(),swingAdjust=new V()
function bind(pose,offset,roll,left=false){
 face(roll)
 localX.copy(shaft).multiplyScalar(left?1:-1)
 if(left)normal.negate()
 pose.quaternion.setFromRotationMatrix(rotation.makeBasis(localX,normal,back)).normalize()
 pose.position.copy(centre).addScaledVector(shaft,offset)
 pose.position.sub(swingAdjust.copy(gripPoint).applyQuaternion(pose.quaternion))
}
export function flexion(d){
 if(!d.swing)return 0
 const t=(d.swing-stroke(d).contact)*d.duration
 const steel=d.weapon===2
 const direction=d.heavy?(steel?-1:1):-d.side
 const lag=t<0?-smoothstep(t,-.12,-.03)*(1-smoothstep(t,-.03,0)):0
 const spring=t>0?Math.sin(t*(steel?132:79))*Math.exp(-t*(steel?36:21)):0
 return direction*(steel?.21:1)*(lag*.33+spring*(d.contact?1.03:.35))
}
export function animateStrike(d,right,left,time){
 const id=d.weapon,p=d.swing,m=stroke(d),{keys,checkedKeys,contact,depth}=m
 sample(d.contact?checkedKeys:keys,p)
 // One-handed strikes lead from the shoulder, the hand turns later.
 const amount=id===3?14:id===5?10:6
 const load=smoothstep(p,0,contact*.56)*(1-smoothstep(p,contact*.62,contact))
 const follow=smoothstep(p,contact*.7,contact+.038)*(1-smoothstep(p,contact+.1,1))
 if(id!==4)values[7]=amount*(.52*load-follow)
 transfer(m,id,p,d.contact)
 if(id>=6&&!p&&(d.swap>.5||d.draw<.32))present(id,values,d.swap>.5?(d.swap-.5)*2:d.draw/.32)
 if(d.inspect)turnOver(d,values)
 const age=Math.max(0,(p-contact)*d.duration)
 if(id>=6)recoilGrip(id,d,values,age)
 const [x,y,z,yaw,elevation,roll,lead,turn]=values
 const lock=smoothstep(p,contact*.37,contact)*(1-smoothstep(p,contact+.025,contact+.214))
 const breath=(1-smoothstep(p,0,.16)+smoothstep(p,.87,1))*Math.sin(time*2.6)
 const lower=1-smoothstep(d.draw,0,.32)+Math.sin(Math.PI*d.swap)**2
 const shock=d.contact&&id<6?Math.sin(age*87)*Math.exp(-age*24):0
 const ax=d.aimX*depth*lock,ay=d.aimY*depth*lock
 const bat=id===4
 centre.set(x+ax*(bat?.34:.63)+lower*.145,y+ay*.5+.003*breath-lower*.98,z+.012*shock)
 axes(yaw+ax*(bat?71:53),elevation+ay*(id<3?107:59)+breath*.62+shock*2.7-34*lower)
 if(bat)bind(left,batGrip.bottom,lead,true)
 bind(right,bat?batGrip.top:0,roll+.63*breath)
 return degToRad(turn)
}
