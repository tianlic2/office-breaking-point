import {rules} from './rules.js'
import {palm,carpus} from './hand_detail.js'
import {tools} from './tool_models.js'
import {armGuide,animateStrike,gripPoint,batGrip,flexion} from './ruler_motion.js'
import * as T from 'three'
import {m} from './build.js'
import {joint,mat,mesh,box,limb,shadow,sheet,canvas,batch,finishSurface,gold,black,silver,V,pi,disk} from './rig.js'

const blue=mat(0x96b5cf,.89),stitch=mat(0x7390a4,.86),horn=mat(0xf4efe5,.28)
const hide=mat(0xffffff,.52),ink=mat(0x131b22,.28,.39)
const pearl=mat(0xe8e2d4,.32,.045)
function watchband(){
 // The seam follows the strap, including the underside visible in a two-hand grip.
 let seed=4761
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const grain=canvas(1024,100,(g,w,h)=>{
  g.fillStyle='#392522';g.fillRect(0,0,w,h)
  for(let i=0;i<18000;i++){
   g.fillStyle=rng()<.43?'#10070958':'#98735948'
   g.fillRect(w*rng(),h*rng(),.82+2*rng(),.8+rng())
  }
  for(let v of [8,92]){
   g.fillStyle='#170d0b';g.fillRect(0,v-2,w,4)
   for(let j=0;j<64;j++){
    g.fillStyle='#261611';g.fillRect(j*16,v-3,14,6)
    g.fillStyle='#bd9670';g.fillRect(j*16+1,v-1,11,2)
   }
  }
 })
 hide.map=grain
}
watchband()
finishSurface(blue)
function watch(p){
 const needles=[]
 const w=joint(p,0,0,.052)
 // The twelve o'clock marker points out over the knuckles' little-finger side.
 const cuff=mesh(w,new T.CylinderGeometry(1,1,.022,44,1,true),hide)
 cuff.rotation.x=pi/2;cuff.scale.set(.0387,1,.0286)
 for(let s of [-1,1]){
  const loop=mesh(w,new T.TorusGeometry(.0385,.00063,5,48),black,0,0,s*.0107)
  loop.scale.y=.75
  for(let i of [-1,1])box(w,silver,s*.021,.03,i*.011,.011,.007,.004,.0015)
 }
 const bezel=joint(w,0,.0295,0);bezel.rotation.y=pi/2
 for(let [r,y,h,m] of [[.022,0,.007,silver],[.021,.004,.002,ink],[.0205,.0055,.002,silver],[.019,.006,.002,black]])disk(bezel,m,0,y,0,r,h)
 const dial=canvas(640,640,g=>{
  const grad=g.createRadialGradient(200,122,10,290,320,395)
  grad.addColorStop(0,'#42556b');grad.addColorStop(1,'#10151b')
  g.fillStyle=grad;g.fillRect(0,0,640,640);g.translate(320,320)
  g.strokeStyle='#a6c3c92c';g.lineWidth=.7
  for(let j=0;j<720;j++){
   g.beginPath();g.moveTo(0,0);g.lineTo(293,0);g.stroke();g.rotate(Math.PI/360)
  }
  g.strokeStyle='#adbac1'
  for(const r of [242,248,305]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
  for(let i=0;i<60;i++){
   g.fillStyle=i%5?'#d9e3e8':'#f8d49f'
   g.fillRect(i%5?-2:-6,-300,i%5?4:12,i%5?20:46)
   if(i%5===0){g.save();g.translate(0,-216);g.rotate(-i*pi/30);g.fillStyle='#fff4df';g.font='bold 44px serif';g.textAlign='center';g.fillText(i/5||12,0,14);g.restore()}
   g.rotate(pi/30)
  }
  g.font='24px serif';g.textAlign='center';g.fillText('A T E L I E R',0,-90);g.font='16px serif';g.fillText('AUTOMATIC',0,105)
 })
 const face=mesh(bezel,new T.CircleGeometry(.01895,64),mat(0xffffff,.36,0,{map:dial}),0,.0071,0);face.rotation.x=-pi/2
 for(const [a,l,w,m] of [[5.95*pi/6,.011,.00155,horn],[57*pi/30,.016,.0012,horn],[22*pi/30,.017,.00046,wineRed]]){
  const pivot=joint(bezel,0,.00735+(m===horn?0:.00025),0);pivot.rotation.y=-a;needles.push(pivot)
  box(pivot,m,0,0,-l*.405,w,.00025,l*1.19)
 }

 disk(bezel,gold,0,.0082,0,.00145,.0009)
 disk(bezel,silver,.022,.001,0,.0027,.004).rotation.z=pi/2
 return needles
}
const wineRed=mat(0xed533c)
function forearm(p){
 const sleeve=joint(p,0,0,.119)
 const cloth=limb(sleeve,blue,[[0,0,-.007,.045,.037],[0,0,-.002,.056,.05],[0,0,.037,.058,.054],[0,0,.044,.056,.051],[0,0,.051,.064,.054],[0,0,.061,.063,.058],[0,-.003,.076,.061,.055],[0,0,.091,.072,.061],[0,0,.111,.067,.061],[0,-.003,.135,.075,.071],[0,0,.165,.077,.072],[0,0,.214,.079,.073],[0,0,.33,.083,.076],[0,0,.56,.089,.08]],44)
 // Ease the gathered fabric into the stiffened, stitched cuff.
 const g=cloth.geometry,pt=g.attributes.position
 for(let i=0;i<pt.count;i++){
  const x=pt.getX(i),y=pt.getY(i),z=pt.getZ(i),a=Math.atan2(y,x)
  const fade=ramp(z,.041,.074)*(1-ramp(z,.16,.3))
  const gathers=.0029*Math.sin(11*a+14*z)+.0016*Math.cos(23*a-9*z)
  const folds=.0035*Math.sin(69*z+.68*Math.cos(5*a+10*z))
  pt.setXYZ(i,x+Math.cos(a)*(gathers+folds)*fade,y+Math.sin(a)*(gathers+folds)*fade,z)
 }
 g.computeVertexNormals()
 for(const z of [.001,.037]){
  const o=mesh(sleeve,new T.TorusGeometry(z<.01?.0565:.0584,.00055,5,56),stitch,0,0,z);o.scale.y=z<.01?.9:.929
 }
 box(sleeve,blue,.006,.052,.02,.037,.004,.041,.002)
 for(const x of [-.0103,.022]){
  for(let i=0;i<11;i++)box(sleeve,stitch,x,.0542,.003+i*.0033,.00046,.00028,.0024)
 }
 disk(sleeve,pearl,.007,.055,.017,.0056,.0017)
 const rim=mesh(sleeve,new T.TorusGeometry(.00486,.00054,6,32),pearl,.007,.05595,.017)
 rim.rotation.x=pi/2
 for(const s of [-1,1])for(const t of [-1,1])disk(sleeve,stitch,.007+s*.00132,.05595,.017+t*.00132,.00056,.00025)
 for(const s of [-1,1])box(sleeve,stitch,.007,.05628,.017,.00394,.00046,.00041).rotation.y=s*pi/4
}
// The wrist sits at the grip. Solve a two-link arm back to a rotating
// shoulder, then bend just the upper sleeve around the resulting elbow.
const shoulder=new V(),toward=new V(),pole=new V(),elbow=new V(),upper=new V()
const inverse=new T.Quaternion(),axisZ=new V(0,0,1),bend=new T.Quaternion()
const nrm=new V(),vertex=new V()
function sleeveBend(arm){
 const geometry=arm.children.find(o=>o.material===blue).geometry
 const {position,normal}=geometry.attributes
 const base=position.array.slice(),normals=normal.array.slice(),rows=[]
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i)
  if(z>.212)rows.push([i,ramp(z,.212,.334)])
 }
 geometry.boundingSphere=new T.Sphere(new V(),.86)
 return dir=>{
  if(!dir){
   position.array.set(base);normal.array.set(normals)
  }else{
   bend.setFromUnitVectors(axisZ,dir)
   for(const [i,w] of rows){
    const j=i*3
    vertex.fromArray(base,j);vertex.z-=.277
    vertex.applyQuaternion(bend);vertex.z+=.277
    nrm.fromArray(normals,j).applyQuaternion(bend)
    position.setXYZ(i,base[j]+w*(vertex.x-base[j]),base[j+1]+w*(vertex.y-base[j+1]),base[j+2]+w*(vertex.z-base[j+2]))
    normal.setXYZ(i,normals[j]+w*(nrm.x-normals[j]),normals[j+1]+w*(nrm.y-normals[j+1]),normals[j+2]+w*(nrm.z-normals[j+2]))
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 }
}
function solveArm(hand,pose,sign,turn){
 const {position:wrist,quaternion:q}=pose
 shoulder.set(sign*.199*Math.cos(turn),-.224,.075+sign*.199*Math.sin(turn))
 toward.subVectors(shoulder,wrist)
 const distance=Math.max(.001,toward.length())
 toward.divideScalar(distance)
 // The front elbow opens first. The rear elbow tucks against the ribs.
 pole.set(sign*(sign<0?1.18:.74),-1,0).projectOnPlane(toward)
 pole.z+=.32
 pole.normalize()
 const along=T.MathUtils.clamp((distance*distance+.277**2-.337**2)/(2*distance),.06,.274)
 elbow.copy(toward).multiplyScalar(along).addScaledVector(pole,Math.sqrt(.277**2-along*along))
 // Bias the elbow towards the grip axis. Accelerated swings can otherwise
 // invert the pole or bend a wrist backwards near full extension.
 inverse.copy(q).invert()
 elbow.normalize()
 if(armGuide.weight)elbow.lerp(sign>0?armGuide.right:armGuide.left,armGuide.weight).normalize()
 elbow.applyQuaternion(inverse)
 const theta=Math.acos(T.MathUtils.clamp(elbow.z,-1,1))
 const limit=Math.min(.94,theta*.79)
 const s=Math.sin(limit)/Math.max(.00001,Math.sin(theta))
 elbow.set(elbow.x*s,elbow.y*s,Math.cos(limit))
 upper.copy(shoulder).sub(wrist).applyQuaternion(inverse).addScaledVector(elbow,-.277).normalize()
 elbow.x*=-sign;upper.x*=-sign
 hand.arm.quaternion.setFromUnitVectors(axisZ,elbow)
 upper.applyQuaternion(inverse.copy(hand.arm.quaternion).invert())
 hand.bend(upper)
}
// One identical topology per hand. Interpolate the individual knuckles and thumb into contact.
function hand(p,left){
 const root=joint(p),model=joint(root)
 if(!left)model.scale.x=-1
 const hand=palm(model,'rest'),base=hand.geometry
 const poses=left?['tickets','round']:['ruler','round','steel','hammer','cup','pinch']
 // Only deltas are submitted to the GPU. The wrist rows stay attached to
 // the dynamic base independently of the selected finger pose.
 base.morphTargetsRelative=true
 for(const pose of poses){
  const g=palm(new T.Group(),pose).geometry
  for(const key of ['position','normal']){
   const target=g.attributes[key],origin=base.attributes[key].array
   for(let i=0;i<origin.length;i++)target.array[i]-=origin[i]
   const channels=base.morphAttributes[key]??=[]
   channels.push(target)
  }
 }
 hand.updateMorphTargets()
 const skinBend=carpus(base)
 const arm=joint(model);arm.name=left?'左前臂':'右前臂';forearm(arm);batch(arm)
 const sleeve=sleeveBend(arm),needles=left?watch(arm):[]
 return {root,arm,needles,bend(dir){skinBend(arm.quaternion);sleeve(dir)},flex(f,id=1){
  const weights=hand.morphTargetInfluences
  weights.fill(0)
  weights[id===7?5:id===6?4:id===5?3:id===2?2:id>=3?1:0]=f
 }}
}
function props(scene){
 const tickets=joint(scene,-1.921,.76,6.87),ruler=joint(scene,-1.539,.812,6.991)
 ruler.rotation.y=.279
 for(let j=0;j<2;j++){
  const t=joint(tickets,j*.011,j*.0005,j*.071)
  t.rotation.y=.14-.19*j
  box(t,horn,0,.001,0,.137,.002,.056)
  sheet(t,m.ticket.map,0,.0023,0,.137,.056,0xffedda).rotation.x=-pi/2
 }
 const setBlade=rules(ruler)
 return {tickets,ruler,setBlade}
}

const pose=(x,y,z,a=0,b=0,c=0)=>({position:new V(x,y,z),quaternion:new T.Quaternion().setFromEuler(new T.Euler(a,b,c))})
function world(p,ref){
 return {position:p.position.clone().applyQuaternion(ref.quaternion).add(ref.position),quaternion:ref.quaternion.clone().multiply(p.quaternion)}
}
function copy(o,a){o.position.copy(a.position);o.quaternion.copy(a.quaternion)}
function blend(o,a,b,f){
 o.position.lerpVectors(a.position,b.position,f)
 o.quaternion.slerpQuaternions(a.quaternion,b.quaternion,f)
}
const ramp=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
export function worker(scene,camera,controls){
 const models=tools(scene),handle={position:gripPoint,quaternion:new T.Quaternion()}
 const {setBlade,...items}=props(scene),left=hand(scene,true),right=hand(scene,false)
 left.root.name='左手 · 表';right.root.name='右手 · 尺'
 const base=[pose(-2.583,.817,7.075,.016,.41,.019),pose(-2.308,.83,7.061,-.07,.28,-.03)]
 const rests=[shadow(scene,-2.622,.7904,6.97,.194,.18,.6),shadow(scene,-2.332,.762,6.937,.175,.294,.87)]
 const desk={},grips={
  tickets:pose(.083,.008,-.155,0,.06),ruler:pose(-.099,-.024,-.097,0,.03)
 }
 const reach={}
 for(const [name,o] of Object.entries(items)){
  desk[name]=pose(...o.position.toArray(),0,o.rotation.y)
  const grip=grips[name],q=grip.quaternion.clone().invert()
  reach[name]=world({position:grip.position.clone().negate().applyQuaternion(q),quaternion:q},o)
 }
 const view={
  watch:pose(-.009,-.066,-.28,1.13,-1.257,.083),
  tickets:pose(-.119,-.159,-.314,1.093,-.24,-.045),
  ruler:pose(.125,-.13,-.285,1.14,.12,-.939)
 }
 let active='',wanted='',phase=0,t=0,armed=false
 function reset(){
  active=wanted='';phase=0;armed=false
  for(const h of [right,left]){h.arm.quaternion.identity();h.bend(null)}
  setBlade(false,0);items.ruler.visible=true;models.forEach(o=>o.visible=false)
 }
 const strike=pose(0,0,0),support=pose(0,0,0)

 function attackPose(d){
  const turn=animateStrike(d,strike,support,t)
  const wrist=right.root,bat=d.weapon===4
  const sway=controls.motion.sway*(d.swing?.34:1)
  strike.position.y+=sway
  if(bat)support.position.y+=sway
  wrist.visible=true;left.root.visible=bat
  // Grip presets 6 and 7 belong to the cup and paper carry poses.
  right.flex(1,d.weapon>=6?3:d.weapon)
  solveArm(right,strike,1,turn)
  copy(wrist,world(strike,camera))
  if(bat){
   left.flex(1,4)
   solveArm(left,support,-1,turn)
   copy(left.root,world(support,camera))
  }
  const ruler=items.ruler
  ruler.visible=d.weapon<=2
  for(let i=0;i<models.length;i++){
   const model=models[i]
   model.visible=d.weapon===i+3
   if(model.visible){
    copy(model,world(handle,wrist))
    if(bat)model.translateX(batGrip.top)
    model.update?.(d,t,camera)
   }
  }
  if(ruler.visible){
   setBlade(d.weapon===2,flexion(d))
   copy(ruler,world(grips.ruler,wrist))
  }
 }
 // The wrist is driven first. A gripped prop and the release impulse are
 // both sampled from this same hand-space attachment.
 const heldPose={position:new V(),quaternion:new T.Quaternion()}
 const pickup={cup:pose(.073,-.054,-.102,0,0,pi/2),tumbler:pose(.071,-.054,-.102,0,0,pi/2),
  keyboard:pose(-.127,-.04,-.152),papers:pose(-.045,-.038,-.218)}
 const carry=pose(0,0,0)
 const wristTurn=new T.Euler()
 function carryPose(d){
  const cylindrical=d.carry==='cup'||d.carry==='tumbler'
  const lift=ramp(d.pickup,0,1),k=d.throwPhase
  const load=ramp(k,0,.29)*(1-ramp(k,.29,.5))
  const release=ramp(k,.28,.53),recover=ramp(k,.59,1)
  const drop=d.drop
  const swoop=1-lift
  const x=(cylindrical?.229:.221)+.048*load-release*.133
  const y=(cylindrical?-.131:-.171)-.247*swoop+.072*load+.058*release-.37*recover-.22*drop+.003*Math.sin(t*2.61)
  const z=-.328-.095*swoop+.053*load-.172*release+.187*recover
  carry.position.set(x,y,z)
  wristTurn.set((cylindrical?.04:.32)-.28*swoop+.43*load-.34*release,.38-.31*load+.12*release,
    (cylindrical?-1.47:-.18)+.16*load-.19*release)
  carry.quaternion.setFromEuler(wristTurn)
  armGuide.weight=0
  solveArm(right,carry,1,.28*load-.29*release)
  const wrist=right.root
  copy(wrist,world(carry,camera))
  right.flex((.9+.1*lift)*(1-ramp(k,.42,.56))*(1-drop),cylindrical?6:7)
  wrist.visible=true;left.root.visible=false
  items.ruler.visible=false
  for(const model of models)model.visible=false
  copy(heldPose,world(pickup[d.carry],wrist))
 }
 function clock(seconds){
  const [hour,minute,second]=left.needles
  hour.rotation.y=-seconds*pi/21600
  minute.rotation.y=-seconds*pi/1800
  second.rotation.y=-seconds*pi/30
 }
 const onKey=e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='KeyR'){reset();return}
  if(armed)return
  const action={KeyT:'watch',KeyE:'tickets',KeyF:'ruler'}[e.code]
  if(!action)return
  if(!controls.seated&&action!=='watch')return
  wanted=action===wanted?'':action
  document.querySelector('aside').classList.add('hide')
 }
 window.addEventListener('keydown',onKey)
 function tick(dt,d){
  clock(17*3600+57*60+d.seconds)
  armed=d.armed
  if(armed){active=wanted='';phase=0}
  t+=dt
  if(!controls.seated&&wanted!=='watch')wanted=''
  if(!active&&wanted)active=wanted
  phase=T.MathUtils.clamp(phase+dt*(active&&active===wanted?(active==='watch'?1.66:1.18):-1.98),0,1)
  if(phase===0)active=''
  const arm=active==='ruler'?right:left
  for(const [i,h] of [left,right].entries()){
   h.root.visible=controls.seated||(h===arm&&!!active)
   rests[i].visible=controls.seated
   rests[i].material.opacity=(i ? .87:.6)*(h===arm?1-ramp(phase,0,.167):1)
   copy(h.root,base[i]);h.flex(0)
   h.root.position.y+=.0014*Math.sin(t*2+i)
  }
  for(const [name,o] of Object.entries(items))copy(o,desk[name])
  const pair=items.tickets.children[1]
  pair.position.z=.071
  if(armed){if(d.carry)carryPose(d);else attackPose(d);return}
  for(const model of models)model.visible=false
  if(!active)return
  const o=arm.root,prop=items[active],lift=ramp(phase,prop ? .40 : 0,1)
  const held=world(view[active],camera)
  held.position.y+=.003*Math.sin(t*2.52)
  if(!prop){
   if(!controls.seated)blend(o,world(pose(-.32,-.52,-.23,.24,-.42),camera),held,lift)
   else blend(o,base[0],held,lift)
   o.position.y+=Math.sin(lift*pi)*.063
  }else{
   const r=reach[active],a=ramp(phase,0,.34)
   blend(o,base[arm===left?0:1],r,a)
   o.position.y+=.128*Math.sin(a*pi)
   // Raise the exposed corner while the fingertips close below the two stubs.
   const pinch=active==='tickets' ? .045 : .029
   o.position.y+=pinch*a
   prop.position.y+=pinch*ramp(phase,.29,.4)
   arm.flex(ramp(phase,.20,.406))
   if(phase>=.40){
    blend(o,r,held,lift)
    o.position.y+=.085*Math.sin(pi*lift)+pinch*(1-lift)
    const target=world(grips[active],o)
    copy(prop,target)
    if(active==='tickets')pair.position.z-=.046*lift
   }
  }
 }
 return {tick,reset,heldPose,models,tapeAim(point,max){models[3].aim(point,max,camera)},get action(){return active},get phase(){return phase},items}
}
