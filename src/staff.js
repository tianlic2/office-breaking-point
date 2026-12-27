import {briefs} from './opening.js'
import {roster,floorTeam,seatBlocks} from './floor_team.js'
import * as T from 'three'
import {solids} from './build.js'
import {colleague} from './colleague.js'

// Waypoints sit on the two sides of the main aisle. Leave the centre free for the player.
const visits=[
 {start:0,speed:1.55,home:[-1.14,3.79],via:[[-.55,4.27]],at:[-.652,6.86],away:[[-.48,4.34]]},
 {start:0,speed:1.89,home:[-1.18,-3.7],via:[[.16,-2.78],[.31,5.14]],at:[-.626,6.57],away:[[-.41,5.2],[-.35,-2.97]]},
 {start:1.62,speed:1.66,home:[5.08,4.75],via:[[4.58,3],[2.72,3],[.99,5.98]],at:[.062,6.93],away:[[.8,6.07],[2.71,3],[4.57,3]]}
]
const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z)
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function staff(scene,texture){
 // Keep the bounds for furniture and glass separate from the live character bounds.
 const fixed=solids.slice()
 const lane=fixed.filter(a=>a.rolling||(a[0]<6&&a[2]>-2&&a[1]<9&&a[3]>-5))
 const people=[...visits,...roster].map((v,id)=>{
  const extra=id>=visits.length
  const name=extra?v.name:briefs[id].name
  const actor=colleague(scene,texture,extra?v.face:id,extra?v:null)
  actor.root.name=name
  const bounds=[0,0,0,0]
  solids.push(bounds)
  return {...actor,...v,name,id,extra,bounds,p:actor.root.position}
 })
 function occupy(a){
  const {bounds:b,p}=a
  if(!a.root.visible){b.fill(999);return}
  b[0]=p.x-.212;b[1]=p.z-.20;b[2]=p.x+.212;b[3]=p.z+.20
 }
 const crew=floorTeam(people,fixed,occupy)
 const scripted=people.slice(0,visits.length)
 function reset(){
  crew.reset()
  for(const a of scripted){
   a.p.set(a.home[0],0,a.home[1])
   a.reset();a.root.rotation.y=-1.45
   a.root.visible=true
   Object.assign(a,{status:'idle',route:a.outbound,arrived:false,hp:3,side:1,fall:0,recoil:0,talk:0,step:0,gesture:0,look:0,walked:0})
   occupy(a)
  }
 }
 reset()
 function open(a,x,z,player){
  if(dist(player,x,z)<.595)return false
  for(const b of people)if(b!==a&&!b.fall&&b.root.visible&&dist(b.p,x,z)<.676)return false
  for(const rect of lane){
   if(rect.rolling){if(seatBlocks(rect,x,z,a.p,.325))return false;continue}
   if(x>rect[0]-.325&&x<rect[2]+.325&&z>rect[1]-.325&&z<rect[3]+.325)return false
  }
  return true
 }
 function move(a,player,dt,route){
  const [x,z]=route[a.step],p=a.p,len=dist(p,x,z)
  if(len<.07){
   a.step++
   if(a.step===route.length){
    a.arrived=true;a.step=0;a.status=a.status==='visit'?'desk':'idle'
   }
   return 0
  }
  const heading=Math.atan2(x-p.x,z-p.z)
  const amount=Math.min(len,a.speed*dt,dt*(.39+len*3.9))
  // Turn before walking. If blocked, try a short sidestep instead of pushing the player.
  for(const offset of [0,.55,-.55,1.14,-1.14,1.64,-1.64]){
   const yaw=heading+offset
   const dx=Math.sin(yaw),dz=Math.cos(yaw)
   const ahead=Math.min(len,Math.max(.14,amount))
   if(!open(a,p.x+dx*ahead,p.z+dz*ahead,player)||!open(a,p.x+dx*amount,p.z+dz*amount,player))continue
   const turn=angle(yaw-a.root.rotation.y)
   a.root.rotation.y+=turn*(1-Math.exp(-10*dt))
   const travel=amount*Math.max(.08,Math.cos(turn))
   p.x+=dx*travel;p.z+=dz*travel;a.walked+=travel
   return travel/(dt||1)
  }
  return 0
 }
 for(const a of scripted){
  a.inbound=[...a.via,a.at];a.outbound=[...a.away,a.home]
  a.atPoint=new T.Vector3(a.at[0],0,a.at[1])
 }
 // In the short game, two staff are handing off work at the aisle.
 // Use ordinary walkable posts and normal patrols once the exchange ends.
 function handoff(){
  for(const [id,x,z,yaw,end] of [[5,-.43,-6.67,-.09,[-.43,-11.18]],[6,-3.84,-2.39,2.03,[-.52,-2.39]]]){
   const a=people[id]
   a.p.set(x,0,z);a.root.rotation.y=yaw;a.pause=4.45
   a.route=[[x,z],end];a.step=1;a.refresh=true
   occupy(a)
  }
 }
 // If a visitor sends the request by phone, turn back along the part
 // of the route already walked. Do not walk across desks to get home.
 function turnBack(a){
  a.route=a.status==='visit'?[...a.via.slice(0,a.step).reverse(),a.home]:a.outbound
  a.status='return';a.step=0;a.arrived=true
 }
 function tick(dt,time,camera,d){
  crew.tick(dt,time,camera,d)
  const player=camera.position
  for(const a of scripted){
   if(!a.root.visible)continue
   if(a.fall>0){
    a.fall+=dt
    a.bounds.fill(999);a.down(dt,time);continue
   }
   if(a.fear?.active)continue
   a.recoil=Math.max(0,a.recoil-3.4*dt)
   let speed=0
   const waiting=d.stage==='work'&&!d.departed&&d.count<=a.id
   if(a.status==='idle'&&!a.arrived&&waiting&&d.age>=a.start)a.status='visit'
   if(a.status==='visit'&&!waiting)turnBack(a)
   if(a.status==='desk'){
    if(d.speaker===a.name)a.talk+=dt
    else if(!waiting)turnBack(a)
   }
   if(!a.fall&&!a.recoil&&(a.status==='return'||a.status==='visit'))speed=move(a,player,dt,a.status==='visit'?a.inbound:a.route)
   const face=Math.atan2(player.x-a.p.x,player.z-a.p.z)
   const atDesk=a.status==='desk'
   const attention=dist(player,a.p.x,a.p.z)<3.5
   const bearing=atDesk&&!attention?Math.atan2(-1.94-a.p.x,7.644-a.p.z):face
   if(a.status==='idle'||atDesk){
    const yaw=atDesk||attention?bearing:a.id===2?1.43:-1.45
    a.root.rotation.y+=angle(yaw-a.root.rotation.y)*(1-Math.exp(-dt*6))
   }
   a.look+=((attention?T.MathUtils.clamp(angle(face-a.root.rotation.y),-.86,.86):0)-a.look)*(1-Math.exp(-dt*7))
   a.gesture+=((atDesk&&a.talk>0&&a.talk<briefs[a.id].hold-.22?1:0)-a.gesture)*(1-Math.exp(-dt*7))
   a.lod(dist(player,a.p.x,a.p.z))
   a.pose(dt,time+a.id*1.64,speed,a.look,a.gesture,a.recoil,atDesk&&a.talk>0?a.talk:-1)
   occupy(a)
  }
 }
 // Sweep the horizontal segment through wall, desk and glazing footprints.
 function blocked(a,b){
  for(const [l,z,r,u] of fixed){
   const dx=b.x-a.x,dz=b.z-a.z
   if(Math.max(a.x,b.x)<l||Math.min(a.x,b.x)>r||Math.max(a.z,b.z)<z||Math.min(a.z,b.z)>u)continue
   const x0=dx?(l-a.x)/dx:-Infinity,x1=dx?(r-a.x)/dx:Infinity
   const z0=dz?(z-a.z)/dz:-Infinity,z1=dz?(u-a.z)/dz:Infinity
   if(Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<=Math.min(1,Math.max(x0,x1),Math.max(z0,z1)))return true
  }
  return false
 }
 return {people,reset,tick,blocked,fixed,occupy,handoff}
}
