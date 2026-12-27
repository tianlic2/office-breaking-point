// The floor is quiet until there is an incident. Observers get a snapshot of
// what they saw / heard, never a reference to the moving player's position.
import * as T from 'three'
import {advanceInjury} from './injury.js'
import {beginReaction,react,pulseSound} from './tool_reaction.js'
import {movable} from './build.js'
import {nearby} from './collision_field.js'
import {room,obstruction,sound} from './office_senses.js'
import {escapeRoutes,restAngle} from './escape_routes.js'

const {clamp,smoothstep}=T.MathUtils
const random=(a,b)=>a+Math.random()*(b-a)
const flatDist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const angle=t=>Math.atan2(Math.sin(t),Math.cos(t))
const blend=(v,target,k,dt)=>v+(target-v)*(-Math.expm1(-dt*k))
const origin=()=>({x:0,z:0})
function copy(p,q){p.x=q.x;p.z=q.z}
const types=['shy','wary','calm','shy','slow','brave','wary','slow','shy','calm','brave','wary','brave','shy','slow','wary','calm','brave']
const offsets=[0,.42,-.42,.86,-.86,1.27,-1.27,1.6,-1.6]
function response(a){
 const f={serial:a.id,personality:types[a.id],source:origin(),threat:origin(),clear(){
  Object.assign(f,{mode:'busy',reaction:null,age:0,active:false,scheduled:false,convinced:false,wait:0,shock:0,
   pace:random(2.72,3.44)-(f.personality==='slow'?.38:0),accum:0,watch:random(.01,.2),
   side:a.id%2?1:-1,brave:f.personality==='brave',calls:0,escapes:0,warned:false,injured:false,
   path:null,goal:null,last:null,node:0,delay:0,still:0,stuck:0,halt:0,speed:0,dist:0,
   run:0,sink:0,downSpeed:0,foldSpeed:0,chestAir:0,exhale:0,airPhase:a.id*1.352,guard:0,plead:0,flat:0,amount:0,flinch:0,hurt:0,peek:0,tucked:false,
   glance:0,look:0,sign:0,routeLook:0,glanceLead:0,focus:0,gate:0,speak:0,lip:0,speech:0,lastVocal:-8,tremor:0,peekTime:0,clue:0,exposed:0,burst:0,move:0,
   vx:0,vz:0,forward:1,lateral:0,loud:0,lean:0,hitX:0,hitZ:0,hitLevel:0,
   cave:null,entered:0,back:false,step:0,dropped:false,noticed:0,know:0,repick:0,plan:0})
 }}
 f.clear()
 return f
}
function state(a,mode){
 const f=a.fear
 f.mode=mode;f.age=0;f.stuck=f.still=f.halt=0;f.watch=Math.min(f.watch,.1)
 a.status=mode
}
// A separate, short-lived copy allows the fingers to open independently.
// The character's original folder remains attached to its rig for resets.
function folders(scene,fx,people){
 // Allocate each duplicate before velocity slots are assigned. Sharing the
 // wrist's previous transform left long streaks across a dropped document.
 const loose=[],pool=new Map()
 for(const a of people){
  const o=a.rig.page.clone();o.visible=false;scene.add(o)
  pool.set(a,{o})
 }
 const rest=new T.Quaternion(),yaw=new T.Euler()
 function drop(a){
  const page=a.rig.page
  if(!page.visible||a.fear.dropped)return
  const slot=pool.get(a),o=slot.o
  if(!o.visible)loose.push(slot)
  o.visible=true
  page.updateWorldMatrix(true,false);page.matrixWorld.decompose(o.position,o.quaternion,o.scale)
  const {x,y,z}=o.position
  let ground=.024
  for(const c of nearby(x,z)){
   if(c.disabled||c.h>y+.03||Math.abs(c.x-x)>c.hx+.03||Math.abs(c.z-z)>c.hz+.03)continue
   if(c.kind==='desk'||c.kind==='sofa'||c.kind==='cabinet')ground=Math.max(ground,c.h+.017)
  }
  const angle=a.root.rotation.y+random(-1,1)
  Object.assign(slot,{ground,angle,v:.35,t:0,settled:false})
  page.visible=false;a.fear.dropped=true
 }
 function tick(dt){
  for(let i=loose.length-1;i>=0;i--){
   const f=loose[i],o=f.o
   f.t+=dt
   if(f.t>8){o.visible=false;loose.splice(i,1);continue}
   if(f.t>7.52){o.position.y-=.28*dt;continue}
   if(f.settled)continue
   f.v-=9.81*dt
   o.position.y+=f.v*dt
   o.position.x+=Math.sin(f.angle)*dt*.18;o.position.z+=Math.cos(f.angle)*dt*.18
   rest.setFromEuler(yaw.set(-Math.PI*.5,f.angle,0,'YXZ'))
   o.quaternion.slerp(rest,1-Math.exp(-dt*(o.position.y<f.ground+.27?21:6)))
   if(o.position.y<=f.ground){
    o.position.y=f.ground;o.quaternion.copy(rest);f.settled=true
    fx.prop('paperbag',o.position,.29)
   }
  }
 }
 return {drop,tick,reset(){for(const f of loose)f.o.visible=false;loose.length=0}}
}

export function officePanic(scene,team,chief,camera,d,fx){
 const people=[...team.people,chief],nav=escapeRoutes(team.fixed,movable)
 const papers=folders(scene,fx,people),eye=camera.position
 const alive=a=>a.root.visible&&!a.fall&&!a.rig.dying&&(a!==chief||!d.out)
 for(const a of people)a.rig.response=a.fear=response(a)
 let now=0,nextRefresh=0,nextCrash=0,nextClue=0,lastFind=0,paused=0,partitions=0
 let helper=null,budget=0,whisper=0
 const reported=origin(),eyePoint=new T.Vector3()
 let dispatchAt=Infinity,sent=false
 const counts={alarmed:0,intervened:0,ducked:0,hid:0,dived:0,spotted:0,relocated:0,impacts:0,stalled:0,relays:0,messages:0}
 function reset(){
  papers.reset();now=nextRefresh=nextCrash=nextClue=lastFind=paused=partitions=whisper=0;helper=null
  sent=false;dispatchAt=Infinity
  for(const a of people)a.fear.clear()
  for(const name in counts)counts[name]=0
  nav.refresh()
 }
 function tell(a,code){
  const f=a.fear
  if(f.speak>0&&code!=='hurt')return
  f.speak=fx.tell?.(a,code)||0
  f.lip=f.speak
 }
 function sees(a,p,y=1.45,around=false){
  const delta=angle(bearing(a.p,p)-a.root.rotation.y-a.fear.look*.7)
  if(!around&&Math.abs(delta)>1.71&&flatDist(a.p,p)>1.7)return false
  if(a.fear.sink>.36){
   // Crawling displaces the face horizontally by over half a metre.
   a.rig.head.getWorldPosition(eyePoint)
   return !obstruction(eyePoint.x,eyePoint.y,eyePoint.z,p.x,y,p.z)
  }
  return !obstruction(a.p.x,headY(a),a.p.z,p.x,y,p.z)
 }
 function headY(a){
  const f=a.fear
  return a.p.y+(1.635-.64*f.sink-.485*f.flat)*a.scale
 }
 function schedule(a,p,known,wait){
  const f=a.fear
  if(f.active&&f.mode!=='listen'||f.scheduled&&(!known||f.convinced&&f.wait<wait))return
  f.scheduled=true;f.wait=wait;f.convinced=known
  copy(f.source,p)
 }
 // Voice propagation is local and one-off. Closed walls muffle a shout.
 function alarm(source,radius,relay=false){
  if(relay)counts.relays++
  for(const a of people){
   const f=a.fear
   if(!alive(a)||f.active&&f.mode!=='listen')continue
   const dist=flatDist(a.p,source)
   if(dist>Math.max(radius,relay?11:19))continue
   const visual=dist<(relay?11:19)&&sees(a,source,1.27)
   const damp=visual?0:obstruction(source.x,1.25,source.z,a.p.x,1.52,a.p.z,sound)
   if(!visual&&dist>radius*(1-damp*.85))continue
   const certain=visual||dist<radius*.62*(1-damp*.88)
   const lag=random(.095,.31)+.019*dist+(f.personality==='slow'?.24:0)+(visual?0:.16)
   schedule(a,source,certain,lag)
  }
 }
 function startle(a){
  const f=a.fear
  f.active=true;f.scheduled=false
  copy(f.threat,f.source);f.know=now
  if(!f.convinced){
   state(a,'listen');f.delay=random(.44,.86)
   tell(a,'hear')
   return
  }
  counts.alarmed++
  if(!sent&&dispatchAt===Infinity&&d.hunt)dispatchAt=now+random(3.6,4.9)
  state(a,'shock')
  f.shock=random(.38,.69)+(f.personality==='slow'?.32:0)
  const gap=flatDist(a.p,eye)
  if(gap<9&&sees(a,eye,eye.y,true)){copy(f.threat,eye);f.know=now}
  f.burst=1
  if(!helper&&(f.brave||f.personality==='calm')&&gap>1.75&&gap<8.8&&sees(a,eye,eye.y,true)){
   helper=a;f.shock=.48
  }
  if(!f.warned&&a!==helper){
   tell(a,'warn')
   f.warned=true
  }
 }
 function noise(p,loud){
  if(!d.armed)return
  if(loud>6.5&&now>=nextCrash){
   nextCrash=now+.48
   if(d.alerted)alarm(p,loud*.94)
   else for(const a of people){
    const f=a.fear
    if(!alive(a)||f.active||flatDist(p,a.p)>loud*.77)continue
    if(obstruction(p.x,1,p.z,a.p.x,headY(a),a.p.z,sound)<.8)schedule(a,p,false,random(.16,.5))
   }
  }
  if(!d.alerted)return
  for(const a of people){
   const f=a.fear
   if(!alive(a)||!f.active)continue
   const r=flatDist(p,a.p)
   if(r>loud||r>10)continue
   const occlusion=obstruction(p.x,.92,p.z,a.p.x,headY(a),a.p.z,sound)
   if(r>=loud*(1-.82*occlusion))continue
   f.loud=Math.max(f.loud,1-r/loud)
   if(f.mode==='hide'||f.mode==='peek'){
    copy(f.threat,p);f.know=now
    if(f.mode==='peek'&&r<3.1)state(a,'hide')
   }
  }
 }
 function contact(a,point,heavy,finish,source=null,link=0){
  if(!d.alerted){d.alerted=true;d.huntTime=0;copy(reported,a.p)}
  counts.impacts++;lastFind=now;d.clue=''
  const f=a.fear,h=a.rig.impact,p=a.p
  f.active=true;f.scheduled=false;f.injured=true
  if(helper===a)helper=null
  f.shock=heavy?.91:.625;f.burst=1;f.hurt=1;f.flinch=1
  f.side=(Math.abs(h.x)>.14?Math.sign(h.x):f.side)||1
  f.hitLevel=h.head?1.61:h.leg?.39:point.y/Math.max(.7,a.scale)
  const yaw=a.root.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw)
  const dx=h.x*c+h.z*s,dz=h.z*c-h.x*s
  const d0=Math.max(.2,flatDist(eye,p))
  const awayX=(p.x-eye.x)/d0,awayZ=(p.z-eye.z)/d0
  const x=.63*dx+.54*awayX,z=.63*dz+.54*awayZ
  const stride=(heavy?.54:.28)*clamp(h.power,.78,1.28)/Math.max(.34,Math.hypot(x,z))
  f.hitX=x*stride;f.hitZ=z*stride
  beginReaction(a,source,eye,link,camera.rotation.y)
  f.goal=null;f.path=null;f.speed=0;f.know=now
  copy(f.threat,eye)
  tell(a,'hurt')
  alarm(p,heavy?14:11)
  if(finish){
   const q=f.reaction
   if(q?.times)q.onPulse=(i,k)=>pulseSound(q,i,k,a,fx)
   state(a,'down');a.bounds.fill(999)
   return
  }
  state(a,'stagger')
  if(!f.dropped)papers.drop(a)
 }
 function retreat(a){
  const f=a.fear
  if(helper===a)helper=null
  if(f.cave){
   state(a,'exitCover');f.back=true
   return
  }
  f.path=null;f.goal=null;f.plan=0
  if(f.sink>.48&&f.mode!=='rise'){state(a,'rise');return}
  state(a,'seek')
 }
 function hide(a){
  const f=a.fear
  const yaw=bearing(a.p,f.threat)
  const fit=f.cave?null:restAngle(a.p,yaw)
  if(!f.cave&&fit===null&&f.noticed<3){
   f.last=f.goal;f.noticed++;retreat(a);return
  }
  f.rest=fit??yaw
  state(a,'hide');counts.hid++
  // An unwitnessed incident can leave all other desks idle indefinitely.
  // Only a surviving colleague who made it to safety can raise this alert.
  // Use the original incident snapshot. No live player coordinates are sent.
  if(f.injured&&d.hunt&&!sent&&dispatchAt===Infinity)dispatchAt=now+3.8
  f.clue=now+random(3.6,8.7)
  f.peekTime=now+random(2.7,6.5)
  f.exposed=0;f.path=null;f.speed=0
 }
 function plan(a){
  if(!budget)return
  budget--
  const f=a.fear
  const route=nav.conceal(a,f.threat,people,f.personality)
  if(!route){
   if(++f.plan<3){f.repick=now+.18;return}
   hide(a);return
  }
  f.halt=0;f.path=route.path;f.goal=route.goal;f.node=0;f.dist=0;f.repick=0
  f.glance=now+random(.56,1.3);f.watch=.15
  state(a,'flee')
 }
 function crowded(a,x,z){
  for(const b of people){
   if(a===b||!alive(b))continue
   const dx=b.p.x-x,dz=b.p.z-z
   if(dx*dx+dz*dz<.495**2&&dx*dx+dz*dz<(b.p.x-a.p.x)**2+(b.p.z-a.p.z)**2)return true
  }
  return false
 }
 function step(a,yaw,length,slide=true){
  if(length<=0)return 0
  const {p,fear:f}=a
  const range=flatDist(p,eye)
  for(let i=0;i<(slide?offsets.length:1);i++){
   const offset=offsets[i]*f.side
   const amt=length*(1-Math.abs(offset)*.25)
   const x=p.x+Math.sin(yaw+offset)*amt,z=p.z+Math.cos(yaw+offset)*amt
   if((x-eye.x)**2+(z-eye.z)**2<Math.min(.56,range)**2)continue
   if(!nav.open(x,z,p)||crowded(a,x,z))continue
   p.x=x;p.z=z
   return amt
  }
  return 0
 }
 function face(a,yaw,dt,rate){
  const turn=angle(yaw-a.root.rotation.y)
  const delta=clamp(turn*(1-Math.exp(-dt*rate*1.55)),-rate*dt,rate*dt)
  a.root.rotation.y+=delta
  return turn-delta
 }
 function follow(a,dt){
  const f=a.fear,p=a.p,path=f.path,goal=f.goal
  let wp=path[f.node]
  while(f.node<path.length-1&&flatDist(p,wp)<.123){
   wp=path[++f.node];f.halt=f.still=f.stuck=0
  }
  const dist=flatDist(p,wp),remaining=flatDist(p,goal)
  if(remaining<(goal.type==='under'?.048:.066)){
   f.last=goal;f.still=0
   if(goal.type==='under'){
    f.cave=goal;f.back=false;f.entered=0
    state(a,'fold');counts.ducked++
   }else hide(a)
   return
  }
  const travel=bearing(p,wp)
  const turn=face(a,travel,dt,5.5+1.1*f.run)
  // Look a fraction of a stride past the next corner. Only the pose reads
  // this heading. Neither perception nor navigation gains a target.
  const next=path[f.node+1]
  const bend=next?clamp(angle(bearing(wp,next)-travel),-1.24,1.24):0
  const preview=1-smoothstep(dist,.06,.26+f.speed*.32)
  f.routeLook=clamp(.66*turn+.57*bend*preview,-.84,.84)
  const pace=f.pace*(a.rig.injury?.pace??1)
  const speed=Math.min(pace,.36+remaining*3.8)*Math.max(.015,Math.cos(turn*.91))
  f.speed=blend(f.speed,speed,10,dt)
  const amount=step(a,travel,Math.min(dist,dt*f.speed))
  f.dist+=amount
  if(amount<dt*.19&&Math.abs(turn)<.66)f.stuck+=dt
  else f.stuck=Math.max(0,f.stuck-2*dt)
  // Detect circling at chair legs and congestion at narrow openings.
  if(!f.still||dist<f.still-.047){f.still=dist;f.halt=0}
  else f.halt+=dt
  // Re-evaluate a closing gap while decelerating. Retain the chosen
  // cover if it can be reached from the other side of the obstruction.
  if((f.stuck>.17||f.halt>.37)&&budget&&now>f.repick){
   budget--;f.repick=now+.67
   const alt=nav.search(p,goal,f.threat,people,1850)
   if(alt&&(alt[0].x!==wp.x||alt[0].z!==wp.z)){
    f.node=0;f.path=alt;f.speed*=.35;f.halt=f.still=f.stuck=0
    return
   }
  }
  if(f.stuck>.42||f.halt>.74||f.age>14){
   counts.stalled++;f.halt=0;f.last=f.goal
   if(++f.noticed>=3||remaining<.9){f.goal=null;hide(a)}
   else retreat(a)
  }
 }
 function intervene(a,dt){
  const f=a.fear,gap=flatDist(a.p,f.threat)
  face(a,bearing(a.p,f.threat),dt,4.45)
  if(gap>2.2&&f.age<1.3)step(a,a.root.rotation.y,Math.min(dt*1.62,gap-2.2))
  if(gap<1.68)step(a,a.root.rotation.y+Math.PI,dt*.88)
  if(f.age>2.46||gap<1.3||d.swing&&gap<3.14||now-f.know>1.34)retreat(a)
 }
 function shelter(a,dt){
  const f=a.fear,s=f.cave
  const yaw=Math.atan2(s.dx,s.dz)
  const delta=face(a,yaw,dt,4.6)
  if(f.mode==='fold'){
   if(Math.abs(delta)<.14)f.tucked=true
   if(f.flat>.97){state(a,'crawl');counts.dived++}
   return
  }
  const sign=f.back?-1:1
  if(!f.back&&f.entered>=s.depth-.01){hide(a);return}
  if(f.back&&f.entered<=.008){
   f.cave=null;f.tucked=false;state(a,'rise');return
  }
  const t=clamp(f.entered+sign*dt*(.86+.21*Math.sin(f.move*2)),0,s.depth)
  const x=s.x+s.dx*t,z=s.z+s.dz*t
  // Move continuously from the actual ankle position at entry. A player in
  // the opening stops a crawl; they can look down and reach the occupant.
  if(((eye.x-x)**2+(eye.z-z)**2)<Math.min(.49,flatDist(eye,a.p))**2||crowded(a,x,z))return
  const length=Math.min(dt*1.24,Math.hypot(x-a.p.x,z-a.p.z))
  const heading=Math.atan2(x-a.p.x,z-a.p.z)
  a.p.x+=Math.sin(heading)*length;a.p.z+=Math.cos(heading)*length
  f.entered=t;f.move+=sign*length*7.15
 }
 function sense(a,range,dt){
  const f=a.fear
  f.watch-=dt
  if(f.watch>0)return
  f.watch=range<4.7?.089:range<11?.163:.37
  if(range>12.5)return
  const hidden=f.mode==='hide'||f.mode==='peek'
  const visible=sees(a,eye,eye.y,range<2.65||f.loud>.1||f.mode==='intervene')
  if(visible){copy(f.threat,eye);f.know=now}
  if(f.mode==='listen'&&d.alerted&&visible&&range<8){
   f.convinced=true;copy(f.source,eye);startle(a)
  }
  if(!hidden)return
  if(range>5.3){f.exposed=0;return}
  const toward=angle(bearing(eye,a.p)-camera.rotation.y-Math.PI)
  const pitch=Math.atan2(headY(a)-eye.y,range)
  const facing=Math.abs(toward)<.76&&Math.abs(pitch-camera.rotation.x)<.68&&visible
  const seen=range<1.68&&(visible||f.loud>.15)||facing&&range<4.6
  if(!seen){f.exposed=Math.max(0,f.exposed-.17);return}
  f.exposed+=f.watch
  if(f.exposed>.18&&f.clue>now+.8){f.clue=now+.17;f.burst=.85}
  const delay=(f.personality==='shy'?1.03:.57)+Math.min(2,f.escapes)*.35
  if(f.exposed>delay&&f.escapes<3){
   counts.spotted++;f.escapes++;f.noticed=0;f.exposed=0
   tell(a,'found')
   if(range>1.33||f.cave){counts.relocated++;retreat(a)}
   else{state(a,'shock');f.shock=.51}
  }
 }
 function update(a,dt,t,range){
  const {p,fear:f}=a
  const x=p.x,z=p.z
  advanceInjury(a.rig,dt)
  f.age+=dt
  f.speak=Math.max(0,f.speak-dt);f.loud*=Math.exp(-dt*2.95)
  f.burst*=Math.exp(-dt*2.87)
  f.hurt*=Math.exp(-dt*1.59);f.flinch*=Math.exp(-dt*7.8)
  a.recoil=Math.max(0,(a.recoil||0)-dt*3.28)
  sense(a,range,dt)
  const threat=bearing(p,f.threat)
  switch(f.mode){
   case 'listen':
    face(a,threat,dt,3.36)
    if(!f.scheduled&&f.age>f.delay){
     if(d.alerted){f.convinced=true;startle(a)}
     else if(f.age>2.2){f.active=false;a.status=a.extra?'rounds':'idle';return}
    }
    break
   case 'shock':
    face(a,threat,dt,4.8)
    if(f.age<.26&&range<3.7&&f.sink<.42)step(a,threat+Math.PI,dt*.82)
    if(f.age>f.shock){
     if(a===helper){state(a,'intervene');tell(a,'calm');counts.intervened++}
     else retreat(a)
    }
    break
   case 'intervene':intervene(a,dt);break
   case 'stagger':{
    if(f.reaction){
     const q=f.reaction
     react(a,dt,fx,step)
     if(!f.cave&&f.age>f.shock-.268)face(a,threat,dt,3.8)
     if(f.age>f.shock&&(!q.flight||q.flight.landed)){f.reaction=null;retreat(a)}
     break
    }
    const weight=t=>smoothstep(t,.052,.325)+.21*smoothstep(t,.31,.55)
    const dist=Math.hypot(f.hitX,f.hitZ)*(weight(f.age)-weight(f.age-dt))
    if(!f.cave){
     step(a,Math.atan2(f.hitX,f.hitZ),dist)
     if(f.age>.18)face(a,threat,dt,3.8)
    }
    if(f.age>f.shock)retreat(a)
    break
   }
   case 'seek':if(now>=f.repick)plan(a);break
   case 'flee':follow(a,dt);break
   case 'fold':case 'crawl':case 'exitCover':shelter(a,dt);break
   case 'rise':
    // Transfer the trunk over the front foot before the first full stride.
    face(a,threat,dt,2.47)
    if(f.flat<.04&&f.sink<.138&&f.age>.225)retreat(a)
    break
   case 'hide':case 'peek':{
    if(!f.cave)face(a,f.rest+f.side*(f.mode==='peek'?.097:0),dt,3.54)
    if(now>=f.peekTime){
     if(!f.cave&&f.mode==='hide'&&range>2.7&&f.loud<.12){state(a,'peek');f.peekTime=now+random(.56,1.26)}
     else{state(a,'hide');f.peekTime=now+random(3.7,8.2)}
    }
    if(now>f.clue&&range<9.5&&whisper<now){
     if(f.loud>.42||f.exposed>.1||Math.random()<.27)tell(a,'hush')
     else fx.breath?.(a,true)
     whisper=now+1.12;f.clue=now+random(3.15,7.55)
    }
    break
   }
  }
  if(f.mode!=='listen'&&!f.dropped&&f.age>.125)papers.drop(a)
  if(f.mode!=='listen'&&!f.calls&&(f.age>.295||f.mode==='seek')){
   f.calls++;alarm(p,10.4,true)
  }
  team.occupy(a)
  const moved=Math.hypot(p.x-x,p.z-z),vel=moved/dt||0
  const yaw=a.root.rotation.y
  f.vx=(p.x-x)/dt||0;f.vz=(p.z-z)/dt||0
  if(moved>.0001){
   f.forward=(Math.sin(yaw)*f.vx+Math.cos(yaw)*f.vz)/vel
   f.lateral=(Math.cos(yaw)*f.vx-Math.sin(yaw)*f.vz)/vel
  }
  if(f.mode==='flee'&&now>=f.glance){
   f.glance=now+random(1.5,2.8);f.lean=f.side
   f.sign=angle(threat-yaw)<0?-1:1
  }
  f.lean*=Math.exp(-dt*3.2)
  const hidden=f.mode==='hide'||f.mode==='peek'
  const peeking=f.mode==='peek',hurt=f.mode==='stagger',defend=f.mode==='shock'||hurt
  const sprint=f.mode==='flee',crouch=hidden||f.mode==='fold'||f.tucked
  const sight=clamp(angle(threat-yaw),-1.05,1.05)
  const focus=sprint?f.lean*(sight<0?-.96:.96)*f.side:f.cave?clamp(sight,-.45,.45):sight
  f.look=blend(f.look,focus,11,dt)
  // Commit to one side for the duration of a shoulder check. Crossing
  // the +/- pi seam must not flip the neck from side to side.
  const behind=Math.abs(f.lean)
  const aim=sprint?f.sign*behind*1.12+f.routeLook*(1-behind):focus
  const sample=hidden&&peeking?clamp(aim+f.side*.13,-1.09,1.09):aim
  f.glanceLead=blend(f.glanceLead,clamp(sample-f.focus,-.91,.91),31,dt)
  f.focus=blend(f.focus,sample,sprint?9.3:11.1,dt)
  f.gate=blend(f.gate,Math.max(f.loud,f.exposed>.035?.87:0),12,dt)
  f.amount=blend(f.amount,f.mode==='listen'?.28:1,12,dt)
  f.run=blend(f.run,sprint?smoothstep(vel,.55,2.7):0,10,dt)
  f.plead=blend(f.plead,Number(f.mode==='intervene'),9,dt)
  f.guard=blend(f.guard,defend?.96:hidden?.79:f.mode==='seek'?.65:sprint?.13:0,hurt?18:10,dt)
  f.peek=blend(f.peek,Number(peeking),7,dt)
  const turning=hidden&&!f.cave&&Math.abs(angle(f.rest-a.root.rotation.y))>.4
  // Follow the cover height with a critically damped pelvis. This preserves
  // its incoming velocity when the player interrupts a kneel or a peek.
  const launch=f.reaction?.flight
  const guardHeight=launch?(launch.landed?.24:.038):(f.reaction?.brace??.215)
  const target=crouch?(turning?.36:peeking?.755:1):defend?guardHeight:0
  const omega=crouch?(f.personality==='slow'?9.4:11.35):14.3
  const gap=f.sink-target,accel=f.downSpeed+omega*gap,atten=Math.exp(-omega*dt)
  f.downSpeed=(f.downSpeed-omega*accel*dt)*atten
  f.sink=clamp(target+(gap+accel*dt)*atten,0,1)
  const floorTarget=Number(f.tucked&&f.sink>.54)
  const fold=f.flat-floorTarget,change=f.foldSpeed+10.4*fold,retention=Math.exp(-10.4*dt)
  f.foldSpeed=(f.foldSpeed-10.4*change*dt)*retention
  f.flat=clamp(floorTarget+(fold+change*dt)*retention,0,1)
  f.airPhase+=dt*(3.33+.19*(a.id%6)+.47*Math.sin(.81*t+a.id)+3.07*f.run+f.burst)
  f.chestAir=Math.sin(f.airPhase+.32*Math.sin(f.airPhase))*(.53+.38*f.run+.31*f.hurt)
  f.chestAir-=.49*f.exhale
  f.tremor=.58*f.chestAir+.195*Math.sin(t*7.62+a.id)+.08*Math.sin(t*2.17+a.id)
  if(!launch||launch.landed)a.walked+=moved
  f.accum+=dt
  if(range>9.4&&f.accum<(range>18?.094:.046)&&!hurt)return
  const delta=f.accum;f.accum=0
  a.lod(range)
  a.pose(delta,t+a.id*1.64,f.tucked||launch&&!launch.landed?0:vel,f.focus,0,a.recoil,-1)
 }
 function tick(dt,t,office){
  if(!dt||!d.armed)return
  now+=dt;budget=1
  if(d.alerted)d.huntTime+=dt
  if(now>=nextRefresh||partitions!==office.stats.partitions){
   partitions=office.stats.partitions;nextRefresh=now+.35;nav.refresh()
  }
  papers.tick(dt)
  if(!sent&&now>=dispatchAt){
   sent=true
   // Staff out of earshot receive a delayed group warning, not updated
   // player coordinates. Allow for the time taken to read and respond.
   for(const b of people){
    if(!alive(b)||b.fear.active||b.fear.scheduled)continue
    counts.messages++
    schedule(b,reported,true,random(.52,2.85))
   }
   if(counts.messages){d.broadcast=2.95;fx.play?.('ping')}
  }
  d.broadcast=Math.max(0,(d.broadcast||0)-dt)
  let left=0,nearest=null,min=Infinity
  for(const a of people){
   if(!alive(a))continue
   left++
   const f=a.fear,r=flatDist(a.p,eye)
   if(min>r){nearest=a;min=r}
   if(f.scheduled&&(f.wait-=dt)<=0)startle(a)
   if(f.active)update(a,dt,t,r)
   else if(d.alerted&&!f.scheduled&&(f.watch-=dt)<=0){
    f.watch=random(.16,.31)
    if(r<6.6&&sees(a,eye,eye.y))schedule(a,eye,true,random(.12,.31))
    else for(const b of people){
     if(!b.fear.active||b.fear.mode!=='flee'||flatDist(a.p,b.p)>6||!sees(a,b.p))continue
     schedule(a,b.p,true,random(.22,.49));break
    }
   }
  }
  d.leftPeople=left
  if(!d.hunt||!d.alerted||!left)return
  if(now-lastFind>(left<=3?9:21)&&now>=nextClue){
   nextClue=now+8;paused=now+4
   d.clue=room(nearest.p.x,nearest.p.z)
   if(min<14&&nearest.fear.active)tell(nearest,'hush')
  }
  if(d.clue&&now>paused)d.clue=''
 }
 return {tick,noise,contact,reset,counts,nav,people}
}
