// One immutable cause per impact. Never look at the weapon currently held
// to decide what should happen to somebody who was hit a moment earlier.
import {MathUtils,Vector3} from 'three'
import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
import {nearby} from './collision_field.js'
const {clamp,smoothstep:s}=MathUtils
const normal=new Vector3(),point=new Vector3()
const gravity=9.81
const single=[0,.129,.286],burst=[0,.113,.255,.36,.526],jump=[0,.141,.326,.469]
export const envelope=(t,a,b,c,d)=>s(t,a,b)*(1-s(t,c,d))

export function electricPulse(heavy,link,salt,delay){
 const times=link?jump:heavy?burst:single,tempo=.956+.009*salt
 return {times,tempo,delay,level:link?1-.103*link:heavy?1:.86,end:delay+times.at(-1)*tempo+.121}
}
export function beginReaction(a,source,eye,link=0,heading=0){
 const f=a.fear,old=f.reaction?.flight
 // A second strike can replace the upper-body motion in flight. It must
 // not cancel gravity or turn a thrown mug into an umbrella.
 const carry=old&&!old.landed?old:null
 f.reaction=null
 const id=source?.weapon||0
 if(id<REEL&&!carry)return
 const {p}=a,h=a.rig.impact,heavy=h.heavy,side=f.side
 const dx=p.x-eye.x,dz=p.z-eye.z,distance=Math.hypot(dx,dz)
 const nx=distance>.01?dx/distance:-Math.sin(a.root.rotation.y)
 const nz=distance>.01?dz/distance:-Math.cos(a.root.rotation.y)
 const q=f.reaction={id,side,heavy,link,nx,nz,flight:carry,low:!!(f.cave||f.tucked),
  duration:source?.duration||0,brace:.215,delay:0,level:1,phase:0,pulse:0,beat:0,catch:0,buckle:0,grip:0,blink:0,load:0}
 if(id===CANOPY&&heavy&&!q.low){
  // Pressure falls off at the edges of the canopy. The mastery upgrade
  // adds horizontal range and a little more lift, not extra damage.
  const push=clamp(h.power/1.47,.88,1.2),spread=clamp((3.18-distance)*.48,0,1)
  const roll=(a.id*7+Math.floor(29*distance))%13/12-.5
  const lateral=nx*Math.cos(a.root.rotation.y)-nz*Math.sin(a.root.rotation.y)
  // A glancing blow from one rib turns the outside shoulder. Store the
  // signed distance from the opening axis before the viewer can turn.
  const rim=clamp((nx*Math.cos(heading)-nz*Math.sin(heading))*1.58,-1,1)
  const edge=Math.abs(rim)
  const lift=(3.26+.72*spread)*Math.sqrt(push)*(1-.108*f.sink+.101*roll)*(1-.19*edge)
  const speed=(3.51+.99*spread)*push*(1-.17*roll)*(1-.065*edge)
  const lead=Math.abs(lateral)>.35?Math.sign(lateral):edge>.25?Math.sign(rim):a.id%2?1:-1
  q.flight={nx,nz,y0:carry?.y0??p.y,h:carry?.h||0,clock:0,vy:lift,vx:nx*speed,vz:nz*speed,
   duration:(lift+Math.sqrt(lift*lift+2*gravity*(carry?.h||0)))/gravity,
   landed:0,wall:false,block:0,settle:0,phase:0,side:lead,roll,spread,rim,edge}
 }else if(id===GRID){
  const salt=(a.id*7+link*5)%11
  q.brace=.101;q.delay=link*.024
  Object.assign(q,electricPulse(heavy,link,salt,q.delay))
  f.shock=q.end+.344
  // Electrical locking holds the feet, with a delayed stumbling step
  // as the knees release. Links have no force from the physical racket.
  f.hitX*=link?.12:.36;f.hitZ*=link?.12:.36
 }else if(id===SEAL){
  f.shock=heavy?.923:.62
  q.brace=heavy?.133:.092
  // Keep a follow-up in reach after a light stamp. The stamp presses
  // rather than launches. Do not move the victim past the edge of reach.
  const slide=heavy?.285:Math.min(.052,Math.max(0,(1.72-distance)*.42))
  f.hitX=nx*slide;f.hitZ=nz*slide
 }else if(id===REEL){
  f.shock=heavy?.78:.569
  f.hitX*=.67;f.hitZ*=.67
 }else if(id===CANOPY){
  f.hitX=nx*(heavy?.51:.419);f.hitZ=nz*(heavy?.51:.419)
 }
 if(q.flight)f.shock=Math.max(f.shock,q.flight.duration-q.flight.clock+.519)
}

// Impulses share onset times with the live arc, discharge and the
// articulated body. They are not a sine wave applied to the actor root.
export function twitch(q,t){
 const u=(t-q.delay)/q.tempo
 let amount=0
 for(let i=0;i<q.times.length;i++){
  const v=u-q.times[i]
  if(v<0)break
  if(v>.132)continue
  const amp=i===0?1:i===2?.94:i===1?.82:i===3?.71:.58
  amount=Math.max(amount,amp*envelope(v,0,.031,.046,.122))
 }
 return amount*q.level
}
export function pulseSound(q,i,strength,a,fx){
 // The free-running audio clock advances at full speed during hit-stop.
 // Let the first actual muscle contraction trigger a linked snap instead
 // of scheduling the sound in advance on that unrelated clock.
 if(q.link){
  if(i===0)fx.response('relay',a,q.link)
 }else if(i>0)fx.response('discharge',a,strength)
}
export function contract(q,t){
 q.pulse=twitch(q,t)
 q.neck=twitch(q,t-.018)
 q.lag=twitch(q,t-.032)
 q.hold=envelope(t,q.delay,q.delay+.083,q.end-.075,q.end+.119)
 q.buckle=envelope(t,q.end-.124,q.end+.037,q.end+.088,q.end+.327)
 q.grip=clamp(.48*q.hold+.71*q.lag,0,1)
 q.blink=Math.max(.64*q.hold,.98*q.neck)
}

// Stay on the walkable side of the prop even on low refresh rate devices.
// Select a struck surface at that side for a physical nudge and material cue.
function obstacle(a,q,fx,x,z,speed){
 const r=q.flight,{p}=a
 const bx=p.x+.277*x,bz=p.z+.277*z
 let found=null,near=.34**2
 for(const c of nearby(bx,bz)){
  if(c.disabled||c.h<p.y+.04||c.y0>p.y+1.81||c.kind==='floor')continue
  const d=Math.max(0,Math.abs(c.x-bx)-c.hx)**2+Math.max(0,Math.abs(c.z-bz)-c.hz)**2
  if(d<near){found=c;near=d}
 }
 r.wall=true;r.block=r.clock
 if(r.hitAt!==undefined&&r.clock-r.hitAt<.19)return
 r.hitAt=r.clock
 if(!found)return
 point.set(bx,clamp(p.y+.94,found.y0,found.h),bz)
 normal.set(-x,0,-z)
 found.kick?.(normal,speed,Math.min(11,speed*2.05),point)
 fx.fall(found.kind,speed,point,'Bip01_Spine2')
}

// Semi-analytic gravity with short horizontal sweeps. If the shoulder
// catches a partition, keep the tangential velocity and lose the normal one.
function launch(a,q,step,fx,dt){
 const r=q.flight,{p}=a
 for(let left=dt;left>1e-8;){
  const h=Math.min(left,1/100);left-=h;r.clock+=h
  if(!r.landed){
   r.h+=h*(r.vy-gravity*h*.5)
   r.vy-=gravity*h
   const top=3.18-1.91*a.scale-r.y0
   if(r.h>top){r.h=top;r.vy=Math.min(r.vy,0)}
   if(r.h<=0&&r.vy<0){
    r.landed=r.clock;r.h=0
    p.y=r.y0
    fx.response('touchdown',a,-r.vy)
    r.vy=0;r.vx*=.49;r.vz*=.49
   }
   p.y=r.y0+r.h
  }
  const drag=Math.exp(-h*(r.landed?10.5:.39))
  const x=r.vx*=drag,z=r.vz*=drag
  const speed=Math.hypot(x,z)
  if(speed<.07||step(a,Math.atan2(x,z),speed*h,false))continue
  const hitX=Math.abs(x)>.013&&!step(a,Math.sign(x)*Math.PI*.5,Math.abs(x)*h,false)
  const hitZ=Math.abs(z)>.013&&!step(a,z<0?Math.PI:0,Math.abs(z)*h,false)
  if(!hitX&&!hitZ)continue
  const nx=hitX?x:0,nz=hitZ?z:0,n=Math.hypot(nx,nz)
  if(n>.91)obstacle(a,q,fx,nx/n,nz/n,n)
  if(hitX)r.vx=-x*.103
  if(hitZ)r.vz=-z*.103
 }
 r.phase=clamp(r.clock/r.duration,0,1)
 r.settle=r.landed?envelope(r.clock-r.landed,0,.108,.157,.455):0
 if(r.landed&&!r.scuffed&&r.clock-r.landed>.105){
  r.scuffed=true
  fx.response('brace',a,.91)
 }
 q.blink=Math.max(q.blink,r.settle*.91)
}

export function react(a,dt,fx,step){
 const f=a.fear,q=f.reaction,t=f.age
 q.phase=t;q.blink=q.load=q.grip=0
 if(q.id===GRID){
  contract(q,t)
  // Only the powered racket makes a sustained sound. A secondary
  // discharge is a single, spatially resolved snap on that body.
  while(q.beat<q.times.length&&t>=q.delay+q.times[q.beat]*q.tempo){
   pulseSound(q,q.beat,(1-q.beat*.118)*q.level,a,fx)
   q.beat++
  }
  q.load=.045*(1-q.pulse)*q.hold+.123*q.buckle
 }else if(q.id===SEAL){
  q.press=envelope(t,.012,.141,.174,q.heavy?.489:.343)
  q.spring=envelope(t,.153,.257,.284,.513)
  q.load=(q.heavy?.152:.075)*q.press
  q.blink=q.press;q.grip=.48*q.press
 }else if(q.id===REEL){
  q.snap=envelope(t,0,.083,.103,q.heavy?.272:.192)
  q.catch=envelope(t,.103*q.duration,.29*q.duration,.358*q.duration,.574*q.duration)
  q.blink=q.snap;q.grip=.55*q.catch
  q.load=.051*q.catch
 }else if(q.id===CANOPY){
  q.jab=envelope(t,.003,.082,.141,.386)
  q.clutch=envelope(t,.066,.205,.267,.546)
  q.blink=.96*q.jab;q.grip=.49*q.clutch
  q.load=.079*q.clutch
 }
 if(q.flight){
  launch(a,q,step,fx,dt)
  q.load=(.185-.041*q.flight.edge)*q.flight.settle
  return
 }
 if(q.low)return
 const length=Math.hypot(f.hitX,f.hitZ),angle=Math.atan2(f.hitX,f.hitZ)
 let u=0
 if(q.id===GRID)u=s(t,q.end-.075,q.end+.175)-s(t-dt,q.end-.075,q.end+.175)
 else if(q.id===REEL)u=s(t,.033,.22)-s(t-dt,.033,.22)-.25*(s(t,.224,.436)-s(t-dt,.224,.436))
 else u=s(t,.033,.318)-s(t-dt,.033,.318)
 if(u)step(a,u<0?angle+Math.PI:angle,length*Math.abs(u))
}
