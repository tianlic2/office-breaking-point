import {south,wingPlaces} from './floorplan.js'
import {solids} from './build.js'
export const radius=.24, home=[-1.94,7.644,.18,-.405]
export const places=[
 ...wingPlaces,
 ['工位 A',-1.94,7.48],['临窗',-9,4],['工位 B',-2.9,16.36],['会客厅',16.5,-21.28],['前台',-4,-20.12],['电梯厅',1.5,-24],
 ['大会议室',5,-15],['小会议室',5,-7],['主管室',5,3],['总经理室',5,15],['茶水间',13.5,-14],['打印室',13.5,-7],['模型制作间',13.5,3],['储物间',13.5,15]
]
import {nearby} from './collision_field.js'

function inside(x,z,l,b,r,t){
 if(x<l-radius||x>r+radius||z<b-radius||z>t+radius)return false
 return Math.max(l-x,0,x-r)**2+Math.max(b-z,0,z-t)**2<radius**2
}
function overlaps(c,x,z){return inside(x,z,c.x-c.hx,c.z-c.hz,c.x+c.hx,c.z+c.hz)}
function roof(x,z){
 let ceiling=3.12
 for(const c of nearby(x,z)){
  if((c.kind==='header'||c.kind==='lamp')&&c.y0<ceiling&&overlaps(c,x,z))ceiling=c.y0
 }
 return ceiling
}
// Same radius as the ground controller. An edge must already be below
// the feet; there is no step-up assist onto desks or moving chairs.
export function clear(x,z,fromX,fromZ,y=0){
 if(x< -10+radius||x>20-radius||z< -25+radius||z>south-radius)return false
 for(const a of solids){
  if(a.top<=y+.001||!inside(x,z,a[0],a[1],a[2],a[3]))continue
  if(a.rolling&&fromX!==undefined&&inside(fromX,fromZ,a[0],a[1],a[2],a[3])&&
    ((x!==fromX&&(x-fromX)*(fromX-(a[0]+a[2])*.5)>=0)||
     (z!==fromZ&&(z-fromZ)*(fromZ-(a[1]+a[3])*.5)>=0)))continue
  return false
 }
 if(y>.01){
  if(y+1.755>roof(x,z)+.001)return false
  for(const c of nearby(x,z)){
   if((c.kind==='sofa'||c.kind==='divider'||c.kind==='monitor')&&!c.disabled&&c.h>y+.001&&c.y0<y+1.755&&overlaps(c,x,z))return false
  }
 }
 return true
}
function support(x,z){
 let top=0
 for(const c of nearby(x,z)){
  if((c.kind==='desk'||c.kind==='sofa'||c.kind==='cabinet'&&c.h<.6)&&c.h>top&&overlaps(c,x,z))top=c.h
 }
 return top
}
const walkSpeed=2.15*1.3,fastSpeed=4.4*1.3,gravity=13.6,launch=4.08
export function player(camera,canvas){
 const keys=new Set(),hud=document.querySelector('aside')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let glance=null,manual=false,rising=false
 let x,z,yaw,pitch,h,seated,dx,dz,phase=0,drag=false
 let y,vy,ground,buffer,grace,crouch,settle,settleV,foot
 const motion={}
 function pose(a,b,c,d,s=false){
   if(!clear(a,b))throw Error('Blocked '+[a,b])
   x=a;z=b;yaw=c;pitch=d;seated=s;rising=false;h=s?1.216:1.63;dx=dz=0
   y=vy=buffer=grace=crouch=settle=settleV=foot=0;ground=true
   Object.assign(motion,{feet:0,vy:0,ground:true,takeoff:false,land:0,step:0,weight:0,crouch:0,sway:0})
   camera.position.set(x,h,z);camera.rotation.set(pitch,yaw,0,'YXZ')
 }
 function reset(){glance=null;manual=false;keys.clear();pose(...home,true)}
 reset()
 function stop(){keys.clear();drag=false;dx=dz=buffer=0}
 window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop)
 document.addEventListener('pointerlockchange',()=>{stop();hud.classList.toggle('hide',!!document.pointerLockElement||document.getElementById('story').dataset.stage!=='ready')})
 canvas.addEventListener('pointerdown',e=>{if(document.getElementById("story").dataset.stage==="end")return;drag=true;if(!document.pointerLockElement&&e.pointerType==='mouse')canvas.requestPointerLock?.()?.catch(()=>{})})
 window.addEventListener('pointerup',()=>drag=false)
 window.addEventListener('mousemove',e=>{
   if(document.pointerLockElement!==canvas&&!drag)return
   if(Math.abs(e.movementX)+Math.abs(e.movementY)>1)manual=true
   yaw-=e.movementX*.002;pitch=Math.max(-1.48,Math.min(1.48,pitch-e.movementY*.002))
 })
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.target?.tagName==='BUTTON'&&e.code==='Space')return
  if(document.getElementById('story').dataset.stage==='end')return
  if(e.code==='Space'){
   e.preventDefault()
   if(e.repeat||keys.has('Space'))return
   if(!seated)buffer=.105
  }
  keys.add(e.code)
  if(e.code==='KeyH'&&!e.repeat&&document.getElementById('story').dataset.stage==='ready')hud.classList.toggle('hide')
  if(seated&&e.code==='KeyD'&&!manual&&!reduced.matches)rising=true
  if(['KeyW','KeyS','KeyA','KeyD','Space'].includes(e.code)){seated=false;hud.classList.add('hide')}
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 function tick(dt){
  motion.takeoff=false;motion.land=motion.step=0
  if(seated&&!manual&&!reduced.matches){
   const k=1-Math.exp(-dt*5)
   yaw+=((glance?Math.atan2(x-glance.x,z-glance.z):home[2])-yaw)*k
   pitch+=((glance ? .058 : home[3])-pitch)*k
  }
  // The automatic glance at a visitor is cosmetic. D still moves along
  // the desk, even mid-sentence. The mouse always takes precedence.
  if(manual||reduced.matches)rising=false
  if(rising){
   const k=1-Math.exp(-dt*8)
   yaw-=yaw*k;pitch+=(-.096-pitch)*k
   if(Math.abs(yaw)+Math.abs(pitch+.096)<.002)rising=false
  }
  const low=keys.has('KeyC')&&!seated&&ground&&!buffer
  crouch+=(+low-crouch)*(1-Math.exp(-dt*11))
  const forward=keys.has('KeyW')-keys.has('KeyS'),right=keys.has('KeyD')-keys.has('KeyA')
  const fast=keys.has('ShiftLeft')||keys.has('ShiftRight')
  const speed=(low?1.46:fast?fastSpeed:walkSpeed)/Math.max(1,Math.hypot(forward,right))
  const k=1-Math.exp(-(ground?18:forward||right?4.15:.84)*dt),s=rising?0:Math.sin(yaw),c=rising?1:Math.cos(yaw)
  dx+=(speed*(right*c-forward*s)-dx)*k;dz+=(speed*(-forward*c-right*s)-dz)*k
  const steps=Math.max(1,Math.ceil(dt*116)),step=dt/steps,a=x,b=z
  for(let i=0;i<steps;i++){
    if(buffer>0&&(ground||grace>0)&&!seated){
     buffer=grace=0;ground=false;vy=launch
     motion.takeoff=true;foot=0
    }
    buffer=Math.max(0,buffer-step)
    grace=Math.max(0,grace-step)
    if(!ground){
     y+=vy*step-.5*gravity*step*step;vy-=gravity*step
     const cap=roof(x,z)-1.755
     if(y>cap){y=cap;vy=Math.min(vy,0)}
    }
    if(dx&&clear(x+dx*step,z,x,z,y))x+=dx*step
    if(dz&&clear(x,z+dz*step,x,z,y))z+=dz*step
    const floor=support(x,z)
    if(y>floor+.001){
     if(ground)grace=.069
     ground=false
    }else if(vy<=0&&floor<=y+.13){
     if(!ground&&vy<-.82){
      motion.land=Math.min(1.3,-vy/launch)
      settleV=-1.88*motion.land
     }
     y=floor;vy=0;ground=true
    }
    settleV+=(-238*settle-19*settleV)*step;settle+=settleV*step
  }
  const distance=Math.hypot(x-a,z-b)
  if(ground&&!motion.land){
   phase+=distance*4.3;foot+=distance
   if(foot>(low?.525:fast?.99:Math.PI/4.3)){foot=0;motion.step=low?.36:fast?1.32:1}
  }else foot=0
  h+=((seated?1.216:1.63)-h)*(1-Math.exp(-7*dt))
  const bob=ground?Math.sin(phase*2)*Math.min(.012,distance*.25):0
  camera.position.set(x,h+y-crouch*1.05+(reduced.matches?0:settle+bob),z)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  motion.feet=y;motion.vy=vy;motion.ground=ground;motion.crouch=crouch
  motion.weight+=((ground?0:vy/launch)-motion.weight)*(1-Math.exp(-dt*18))
  motion.sway=reduced.matches?0:-.038*motion.weight+.62*settle
 }
 return {tick,pose,reset,motion,glance(point){glance=point},get seated(){return seated}}
}
