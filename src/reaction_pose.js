// Weapon-specific poses layered after the captured protective motion. All
// distances are in unscaled skeleton metres. Every limb still uses the same
// length-preserving IK solve as a walking, running or sheltering colleague.
import {MathUtils,Vector3} from 'three'
import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
import {envelope} from './tool_reaction.js'
const {lerp,smoothstep:s}=MathUtils
const v=new Vector3()
function aim(b,k,x,y,z){
 const r=b.rotation
 r.set(lerp(r.x,x,k),lerp(r.y,y,k),lerp(r.z,z,k))
}
function hand(arm,k,w,y,z,side,lift,back){
 if(k<=0)return
 arm.target.lerp(v.set(arm.side*w,y,z),k)
 arm.pole.lerp(v.set(arm.side*side,lift,back),k)
}

// The shoes first trail the accelerated pelvis, then reach towards the
// incoming floor, staggered by one heel. Leave the contact coordinates in
// the gait solver so no foot has to pop to neutral after the catch.
export function flightFeet(g,r){
 const a=r.phase,u=Math.sin(Math.PI*a)
 const yaw=g.root.rotation.y,dx=Math.cos(yaw)*r.vx-Math.sin(yaw)*r.vz
 const dz=Math.cos(yaw)*r.vz+Math.sin(yaw)*r.vx
 const width=s(a,0,.23),lag=envelope(a,0,.284,.51+.06*r.roll,.903)
 const plant=s(a,.608,.972)
 for(const leg of g.legs){
  const side=leg.side,lead=side===r.side
  const lift=lag*(lead?.33+.113*r.roll-.06*r.edge:.084-.062*r.roll)+u*.047
  const flex=lead?-.184+.16*r.roll:.228+.14*r.roll,reach=lead?-.205:.132
  leg.x=lerp(leg.x,side*(.108+.053*width+lag*(lead?.095:.031))-dx*.032*lag,width)
  leg.z=lerp(leg.z,(flex-dz*.029)*lag+reach*plant,s(a,0,.13))
  leg.raise=lift+(lead?0:.092)*envelope(a,.68,.895,.939,1)
  leg.pitch=(lead?.949:-.28)*lag-(lead?.19:0)*envelope(a,.68,.828,.88,.985)
  leg.yaw=side*(.139+.157*u)
  leg.down=false
 }
}
export function catchFeet(g,r){
 if(r.planted)return
 r.planted=true
 g.replant=null
 for(const l of g.legs){
  l.down=true;l.swing=false;l.raise=l.pitch=0;l.liftAt=null
  l.z=l.side===r.side?-.19:.12
  l.x=l.side*.161
 }
}

export function reactionBody(g,f,q){
 const t=q.phase,side=q.side
 const low=1-.93*f.flat
 const {spine,chest,neck,head}=g
 const r=q.flight
 if(r){
  const a=r.phase,k=low*envelope(r.clock,0,.081,r.duration+.183,r.duration+.474)
  const brace=r.settle,launch=envelope(a,0,.232+.09*r.roll,.516+.146*r.roll,.943)
  // Fall away from the player, even on a hit from behind or the side.
  const yaw=g.root.rotation.y,sn=Math.sin(yaw),cs=Math.cos(yaw)
  const lean=launch*(.996+.363*r.roll)*(1-.88*s(r.clock-r.block,0,.091)*Number(r.wall))
  const bend=(r.nx*sn+r.nz*cs)*lean
  const bank=(r.nz*sn-r.nx*cs-.431*r.rim)*lean
  const recoil=r.wall?envelope(r.clock-r.block,0,.07,.095,.262):0
  aim(spine,k,.05+.592*bend+.447*brace+.29*recoil,r.side*(.082+(.218+.274*r.edge)*launch-.179*brace),.455*bank+.093*r.side*brace)
  aim(chest,k,.173*bend+.082*brace+.081*recoil,-r.side*.098*launch,.182*bank+.081*r.side*launch)
  aim(neck,k,.087*bend-.075*brace,0,.071*bank)
  aim(head,k,.217*bend+.226*s(a,.36,.77)-.349*brace+.152*recoil,-.073*r.side*launch,.14*bank)
  if(q.id===CANOPY)return
 }
 if(q.id===GRID){
  const a=q.pulse,b=q.neck,c=q.lag,dip=q.buckle
  const k=low*envelope(t,q.delay,q.delay+.044,q.end+.091,q.end+.303)
  // The thorax locks first, cervical extension and hands arrive a few
  // frames later. Release into flexion, then let the actor regain balance.
  const flip=side*(q.beat%2?1:-1)
  aim(spine,k,.126-.473*a+.335*dip,.081*side+.128*flip*a,.145*flip*a-.068*side*dip)
  aim(chest,k,.034-.184*a+.106*c,.079*side*c,-.066*flip*c)
  aim(neck,k,.033-.154*b,-.079*side*a,.063*side*c)
  aim(head,k,.086-.328*b+.164*dip,-.091*side-.096*flip*b,.176*flip*b)
 }else if(q.id===SEAL){
  const k=low*envelope(t,0,.059,.246,q.heavy?.591:.419)
  const body=(q.heavy?.482:.321)*q.press
  aim(spine,k,.109+body-.352*q.spring,.125*side*q.press,-.145*side*q.press)
  aim(chest,k,.18*q.press-.145*q.spring,-.096*side*q.spring,.077*side*q.spring)
  aim(neck,k,.15*q.press-.17*q.spring,.047*side,0)
  aim(head,k,.115+.205*q.press-.416*q.spring,-.149*side*q.press,-.102*side*q.press)
 }else if(q.id===REEL){
  const k=low*envelope(t,0,.058,.388*q.duration,.69*q.duration)
  const j=side*(q.snap-.694*q.catch)*(q.heavy?1:.77)
  aim(spine,k,.132-.119*q.snap+.316*q.catch,-.415*j,-.303*j)
  aim(chest,k,-.087*q.snap+.07*q.catch,-.281*j,-.096*j)
  aim(neck,k,.079*q.catch,.103*j,-.088*j)
  aim(head,k,.04-.131*q.snap+.144*q.catch,.234*j,-.139*j)
 }else if(q.id===CANOPY){
  const k=low*envelope(t,0,.043,.232,.533)
  aim(spine,k,.083-.454*q.jab+.479*q.clutch,-.168*side*q.jab,.072*side)
  aim(chest,k,-.125*q.jab+.13*q.clutch,0,0)
  aim(head,k,.043-.243*q.jab+.18*q.clutch,.122*side,0)
 }
}

export function reactionHand(arm,f,q){
 const t=q.phase,lead=q.side===arm.side,low=1-.978*f.flat
 const r=q.flight
 if(r){
  const a=r.phase,open=envelope(a,0,.237+.163*r.roll,.542+.226*r.roll,.951)
  const high=arm.side===r.side,brace=r.settle
  const k=low*envelope(r.clock,0,.122,r.duration+.186,r.duration+.479)
  const trail=envelope(a,0,.13,.21,.41)
  const reach=envelope(a,.394,.682,.739,.985)
  hand(arm,k,.254+(.321-.131*r.roll-(high?.166:-.063)*r.edge)*open+.063*brace,
   -.138+(high?.58-.193*r.roll+.133*r.edge:.17+.473*r.roll-.248*r.edge)*open-.104*brace,
   .317-(high?.099:.166+r.roll*.196)*open-.31*trail+.073*brace+reach*(high?.208:.076),
   1,-.69-.24*brace,-.46)
  if(q.id===CANOPY)return
 }
 if(q.id===GRID){
  const a=lead?q.pulse:q.lag
  const k=low*envelope(t,q.delay+(lead?0:.019),q.delay+.111,q.end+.08,q.end+.278)
  hand(arm,k,(lead?.246:.325)-.086*a+.085*q.buckle,
    (lead?.031:-.091)+.218*a-.17*q.buckle,.313+.092*(1-a),
    1,-.79,-.12)
 }else if(q.id===SEAL){
  const k=low*envelope(t,0,.11,.265,q.heavy?.59:.47)
  hand(arm,k,(lead?.154:.271)+.192*q.spring,
    -.222+.317*q.press-.209*q.spring+(lead?.107:0),
    .269+.122*q.spring,1,-.54,-.099)
 }else if(q.id===REEL){
  const k=low*envelope(t,0,.093,.385*q.duration,.82*q.duration)
  hand(arm,k,lead?.228-.166*q.catch:.359+.118*q.snap,
   lead?.06+.117*q.snap+.048*q.catch:-.169-.091*q.catch,
   lead?.325-.093*q.catch:.127+.196*q.catch,1,-.93,-.51)
 }else if(q.id===CANOPY){
  const k=low*envelope(t,0,.082,.321,.547)
  hand(arm,k,.12+.198*q.jab+(lead?0:.051),-.13+.16*q.jab+(lead?.061:0),
   .231+.073*q.jab,1,-.644,-.58)
 }
}
