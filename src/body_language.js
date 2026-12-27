import * as T from 'three'
const {clamp,lerp,smoothstep}=T.MathUtils
const point=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler()
const inverse=new T.Quaternion(),socket=new T.Vector3(),knee=new T.Vector3()
function kneeling(f,s){return f.personality==='shy'||s===f.side}

// All poses use the same skeleton, lengths and local +Z axis as the
// contact solver. The hand & foot targets are sockets, not mesh scales.
export function braceFoot(f,leg,yaw,m){
 const s=leg.side,low=f.sink
 leg.pole.set(s*(.18+.22*low)+yaw,-.05*low,1)
 if(low<.22)return
 const k=smoothstep(low,.22,.983)
 // Plant the leading shoe; fold the other shin back and roll onto the toe.
 const plant=kneeling(f,s)?k:f.flat
 const i=s<0?10:31,b=m.body
 const stride=clamp(b[i+11]+.374,-.104,.11)*m.sustain
 const z=lerp(-.31,-.374+stride*.78,f.flat)
 leg.target.lerp(point.set(s*.211,.1,.236),k)
 leg.target.lerp(point.set(s*.174,.225,z),plant)
 leg.pole.lerp(point.set(.17*s,-1,.84),plant)
 // Lead foot pivots into the kneel before the trailing knee touches.
 const settle=k*(1-k)*3.7*m.motion*(1-f.flat)
 const step=clamp(b[i+11]-leg.target.z,-.115,.115)
 leg.target.z+=settle*.53*step
 leg.target.y+=settle*clamp(b[i+10]-.036,0,.105)*.46
 leg.pole.x+=settle*clamp(b[i+14]*.55,-.12,.12)
 leg.pitch=lerp(lerp(leg.pitch,0,k),1.11,plant)
 // The rounded toe is lower than a linear ankle blend half-way through
 // a kneel. Project the two visible sole rings onto the ground normal.
 const co=Math.cos(leg.pitch),sn=Math.sin(leg.pitch)
 const contactY=Math.max(.1*co+.19*sn,.095*co+.204*sn,.1*co-.098*sn)
 leg.target.y=Math.max(leg.target.y,leg.ground+contactY)
 leg.yaw=lerp(leg.yaw,s*.195,k)
}
export function protect(rig,f,cycle,t){
 const {spine,chest,neck,head}=rig
 const impact=f.flinch
 const c=f.sink,r=f.run
 const a=f.guard*(1-.76*impact),brace=f.burst,side=f.side
 const moving=Math.sin(cycle-.37)*(1-.85*rig.acting.step)
 const inhaling=f.tremor*(.48*a+.52*r+.15)
 const clutch=(1-smoothstep(f.hitLevel,.88,1.54))*f.hurt
 const push=f.mode==='rise'?.22*Math.sin(Math.min(1,f.age/.28)*Math.PI):0
 const lean=push+.183*r+.133*a+.082*brace+.165*clutch+(f.personality==='shy'?.257:.129)*c
 spine.rotation.x+=lean+.48*c
 spine.rotation.y+=.084*r*moving+side*(.106*a+.114*f.peek)
 spine.rotation.z+=-.035*rig.bank-.034*side*brace-.135*side*f.peek
 chest.rotation.x+=.024*inhaling+.104*c+.058*a
 chest.rotation.y+=.113*moving*r+.043*side*a
 chest.rotation.z+=.024*moving*r+.046*side*clutch
 neck.rotation.x+=-.092*r-.238*c+.128*brace
 head.rotation.x+=.073*a-.081*r-.313*c+.018*inhaling-.085*f.peek
 head.rotation.z+=.045*f.tremor*brace+.065*side*a
 head.rotation.y+=r*.071*Math.sin(t*3.6)
 head.rotation.z+=side*.119*c*(1-f.flat)
 if(f.flat){
  const k=f.flat,bob=Math.sin(f.move)
  // Chest parallel to the table. Do not lift the head through the joinery
  // when the flinch is layered on a crawl.
  spine.rotation.x=lerp(spine.rotation.x,1.57+.045*bob+.025*f.tremor,k)
  spine.rotation.z=lerp(spine.rotation.z,.046*bob,k)
  spine.rotation.y=lerp(spine.rotation.y,.052*bob,k)
  chest.rotation.x=lerp(chest.rotation.x,.058+.016*f.tremor,k)
  chest.rotation.y=lerp(chest.rotation.y,-.048*bob,k)
  neck.rotation.x=lerp(neck.rotation.x,-.15,k)
  head.rotation.x=lerp(head.rotation.x,-.31+.04*f.tremor,k)
  head.rotation.y*=1-.35*k;head.rotation.z*=1-.7*k
 }
}
export function protectHand(f,arm,cycle,t,rig){
 const s=arm.side,front=(s===f.side)
 const response=f.amount,shield=f.guard,reach=f.plead,flat=f.flat
 const r=f.run,phase=s*Math.cos(cycle-.14)
 const drive=.5+.5*phase,breath=f.tremor
 const release=f.dropped?Math.min(response,rig.acting.weight):0
 if(!release)return
 // Lead arm and trail arm differ at the turn. Recoil precedes the
 // defensive catch, and the free hand reaches to regain balance.
 const k=r*(1-.49*shield)
 const v=arm.target
 point.set(s*(.269-.068*k*drive),-.349+k*(.106+.351*drive),.132+k*(.086+.285*phase))
 point.y+=f.flinch*(front?.17:.09)
 point.x+=s*f.flinch*(front?.045:.192)
 v.lerp(point,release)
 let rx=-.54-k*(.55+.42*drive),ry=s*.48,rz=.05*s
 if(shield>.001){
  const high=f.hitLevel>1.29
  const sideGuard=front?.10:.185
  const covering=front&&f.hurt>.19
  const clutch=covering&&!high
  // Keep a hand near the struck side. The other forearm shields the face.
  const wristY=clutch?-.085:(covering?.333:.315)+(front?.027:-.028)+.019*breath
  const wristZ=clutch?.214:covering?.133:.264+.024*breath
  point.set(s*(clutch?.058:sideGuard+.022*f.tremor),wristY,wristZ)
  v.lerp(point,Math.min(1,shield*1.17))
  rx=lerp(rx,clutch?-1.07:-2.72,shield);ry=lerp(ry,s*.83,shield)
  rz=lerp(rz,s*(clutch?-1.33:.26),shield)
 }
 if(reach>.001){
  // Unequal palm height and extension prevent a symmetric T pose.
  const beat=Math.sin(t*6.5+.43*s)
  v.lerp(point.set(s*(.216+.033*beat),.104+.045*s+.027*beat,.461+.043*beat-.045*s),reach)
  rx=lerp(rx,-2.81,reach);ry=lerp(ry,.13*s,reach);rz=lerp(rz,-.16*s,reach)
 }
 arm.pole.set(s*(.59+.45*shield),-1,-.46-.48*k)
 q.setFromEuler(e.set(rx,ry,rz,'YXZ'))
 arm.rotation.slerp(q,clamp(release,0,1))
 const low=smoothstep(f.sink,.25,.83)
 if(!low)return
 const quiet=f.personality==='calm'||f.personality==='wary'
 const cover=f.personality==='shy'||front
 const shy=f.personality==='shy'
 const brace=!cover&&f.personality!=='slow'
 if(cover){
  // Near wrist cups the temple; in a tight huddle both elbows close in.
  // The head turns independently of the chest. Follow the ear at the
  // leading side and stay outside the cheek when the actor glances up.
  const face=rig.head,neck=rig.neck
  point.copy(face.position).applyQuaternion(neck.quaternion).add(neck.position)
  const cupped=quiet?.129:shy?.148:.132
  point.x+=s*cupped+.024*f.look
  point.y-=.078-.007*breath+(front?0:.022)
  point.z+=(quiet?.132:.076)+s*.014*breath
  v.lerp(point,low)
  arm.pole.lerp(point.set(.34*s,-1,.33),low)
  q.setFromEuler(e.set(quiet?-3.18:-4.007,-.03*s,s*(quiet?.61:.095),'YXZ'))
  arm.rotation.slerp(q,low)
 }else if(!brace){
  v.lerp(point.set(-s*.059,-.018,.209),low)
  arm.pole.lerp(point.set(.77*s,-1,-.05),low)
  arm.rotation.slerp(q.setFromEuler(e.set(-.82,.49*s,-s*1.24,'YXZ')),low)
 }
 // Keep elbows close during the turn into a crouch. A fully splayed
 // protective pose sweeps through a chair even if the final kneel fits.
 if(!flat&&low<1){
  const gather=Math.sin(low*Math.PI)
  v.x*=1-.29*gather
  arm.pole.lerp(point.set(.09*s,-1,-.19),.91*gather)
 }
 if(!brace&&!flat)return
 // Bring a world-level palm target back through the current spine rotations.
 // This lets the back move with breathing without dragging the planted hand.
 const {chest,pelvis,spine}=rig
 socket.copy(spine.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
 inverse.multiplyQuaternions(pelvis.quaternion,spine.quaternion)
 socket.add(point.copy(chest.position).applyQuaternion(inverse))
 inverse.multiply(chest.quaternion).invert()
 if(brace){
  const leg=s<0?rig.legR:rig.legL
  knee.copy(leg.knee.position).applyQuaternion(leg.hip.quaternion).add(leg.hip.position)
  knee.applyQuaternion(pelvis.quaternion).add(pelvis.position)
  knee.y+=.093;knee.z-=.038
  v.lerp(knee.sub(socket).applyQuaternion(inverse),low)
  arm.rotation.slerp(q.setFromEuler(e.set(-1.38,.28*s,.09*s,'YXZ')).premultiply(inverse),low)
 }
 if(flat){
  const m=rig.acting,i=s<0?10:31,p=m.body
  const moving=m.sustain
  const lift=clamp((p[i+18]+.327)*1.18,0,.093)*moving
  const reach=clamp(p[i+19],.193,.477)
  // Wrist height comes from the capture. Once weight is on the palm,
  // preserve a fixed contact point in world space until lift-off.
  const z=lerp(.331+s*.024,reach,moving)
  point.set(s*clamp(Math.abs(p[i+17])*.56+.091,.166,.246),.051+lift,z)
  if(flat>.92&&lift<.017){
   const pos=rig.root.position
   if(arm.contact){
    const dx=(arm.x-pos.x)/rig.root.scale.x,dz=(arm.z-pos.z)/rig.root.scale.z
    const sin=Math.sin(rig.root.rotation.y),cos=Math.cos(rig.root.rotation.y)
    point.z=clamp(dx*sin+dz*cos,.18,.49)
    point.x=s*clamp(s*(dx*cos-dz*sin),.15,.255)
   }else{
    const sin=Math.sin(rig.root.rotation.y),cos=Math.cos(rig.root.rotation.y)
    arm.contact=true
    arm.x=pos.x+(point.z*sin+point.x*cos)*rig.root.scale.x
    arm.z=pos.z+(point.z*cos-point.x*sin)*rig.root.scale.z
   }
  }else arm.contact=false
  v.lerp(point.sub(socket).applyQuaternion(inverse),flat)
  arm.pole.lerp(point.set(s*.67+.13*p[i+3],-1,-.2+.09*p[i+5]),flat)
  arm.rotation.slerp(q.setFromEuler(e.set(-1.37,.115*s,-.062*s,'YXZ')).premultiply(inverse),flat)
 }
}
