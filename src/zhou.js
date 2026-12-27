import {taunt} from './opening.js'
import * as T from 'three'
import {solids} from './build.js'
import {colleague} from './colleague.js'
import {joint,mat,wire,box,oval,sheet,canvas,gold,black,batch} from './rig.js'
const seam=mat(0xbdb5ab),wine=mat(0x731d2d,.39),navy=mat(0x192944)
export function papers(p){
 const red=mat(0x9b241a,.58),cord=mat(0xf7c487),cream=mat(0xf4e6d2)
 box(p,red,0,0,0,.337,.246,.038,.005)
 for(let i=0;i<7;i++){
  const o=box(p,i%2?cream:seam,-.019,.019+i*.001,.017-i*.005,.335,.24,.004,.0014)
  o.rotation.z=.084*Math.sin(2*i)
  if(i<3)box(p,[wine,gold,navy][i],-.199,.08-i*.04,.017-i*.005,.045,.03,.002)
 }
 box(p,red,0,-.008,.023,.34,.227,.006,.003)
 box(p,wine,0,.068,.029,.339,.074,.003,.001)
 for(const y of [.064,-.026]){
  oval(p,black,.04,y,.031,.017,.017,.003)
  oval(p,gold,.04,y,.034,.011,.011,.003)
 }
 for(const s of [-1,1])wire(p,cord,[[.04+s*.01,.064,.034],[.04-s*.011,-.026,.035]],.0015)
 wire(p,cord,[[.05,-.026,.035],[.055,-.054,.037],[.033,-.109,.034]],.0012)
 const tag=canvas(384,180,g=>{
  g.fillStyle='#f0d4ab';g.fillRect(0,0,384,180);g.fillStyle='#78231a';g.font='700 54px sans-serif';g.fillText('加急修改',24,78)
  g.font='33px monospace';g.fillText('REV. 12   09:00',24,145)
 })
 sheet(p,tag,-.088,-.032,.027,.119,.055)
}
export function director(scene,map){
 const actor=colleague(scene,map,3)
 const p=actor.root
 p.name='周总监';p.position.set(2.88,.014,-20.4)
 const torso=[0,0,0,0]
 solids.push(torso)
 let stride=0,heading=0
 return {...actor,id:17,name:'周总监',face:3,p:p.position,position:p.position,bounds:torso,
  reset(){
   actor.reset();p.position.set(2.88,.014,-20.4);p.visible=true
   heading=stride=0;p.rotation.y=0
   Object.assign(this,{look:0,gesture:0,walked:0,fall:0,recoil:0})
   torso.splice(0,4,2.576,-20.71,3.184,-20.09)
  },tick(camera,dt,t,d){
  if(d.out){torso.fill(999);actor.down(dt,t);return}
  if(this.fear?.active)return
  p.visible=true
  if(!d.seconds){stride=0;heading=0}
  const from=camera.position,prev=p.position.x
  if((d.seconds>=180||d.stage==='work'&&from.z< -8.8)&&Math.abs(from.z+20.4)>.91)stride=Math.min(1,stride+dt*.56)
  const x=2.88-1.38*T.MathUtils.smoothstep(stride,0,1)
  p.position.x=x
  const dx=from.x-x,dz=from.z+20.4,dist=Math.hypot(dx,dz)
  const focus=d.seconds>=180&&dist<5.8&&from.x>-.68&&from.x<3.65
  const direction=Math.atan2(dx,dz)
  const yaw=stride>.04&&stride<.85?-1.34:focus?direction:-.48
  heading+=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading))*(1-Math.exp(-dt*6))
  p.rotation.y=heading
  const look=focus?T.MathUtils.clamp(Math.atan2(Math.sin(direction-heading),Math.cos(direction-heading)),-1,1):0
  actor.lod(dist)
  actor.pose(dt,t,dt&&d.seconds?Math.abs(x-prev)/dt:0,look,focus&&stride>.84?1:0,d.recoil,d.stage==='talk'&&d.age<taunt.hold?d.age:-1)
  torso[0]=x-.304;torso[1]=-20.71;torso[2]=x+.304;torso[3]=-20.09
 }}
}
