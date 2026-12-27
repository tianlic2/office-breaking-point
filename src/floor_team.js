// Distinct pairs of stops keep traffic off the central escape line, doors and
// the three scripted approaches. Metres in the same coordinates as furnish().
const posts=[
 ['前台 · 小许',0,.941,0x436259,-4.8,-20.12,-1.74,-20.12],
 ['采购 · 唐工',1,1.036,0x615144,-.17,-17.8,-.17,-13.65],
 ['法务 · 顾律师',2,.979,0x31495d,2.17,-15.75,2.17,-9.65],
 ['策划 · 小夏',0,.905,0x985349,.05,-10.7,.05,-6.65],
 ['合约 · 郑经理',1,.988,0x353948,4.72,-16.98,4.72,-13.57],
 ['项目 · 施姐',2,.948,0x826c55,8.91,-9.83,8.91,-4.66],
 ['行政 · 小陆',0,.966,0x4e687b,11.62,-16,11.62,-8],
 ['文印 · 梁工',1,1.008,0x42655b,14.24,-5.3,14.24,-10.63],
 ['商务 · 任经理',2,.917,0xb88d74,8.47,29.17,2.79,29.17],
 ['设计 · 高工',1,1.046,0x5a4557,2.15,7.94,2.15,1.94],
 ['财务 · 小程',0,.951,0x746378,-4.7,10.02,.16,10.02],
 ['运营 · 沈主管',1,.986,0x82776a,-1.21,41.36,-1.21,33.7],
 ['模型 · 林工',2,.96,0x327074,13.24,4.25,18.43,4.25],
 ['总务 · 黄工',1,1.017,0x71423b,15.63,38.56,15.63,46.91]
]
export const roster=posts.map(([label,face,scale,coat,x,z,u,v],i)=>{
 const [role,name]=label.split(' · ')
 return {name,role,face,scale,coat,frames:i%4===2||i%4===3,width:.95+(i%5)*.027,
  serial:3.04+i*2.41,home:[x,z],away:[u,v],speed:.81+(i%5)*.088}
})
const distance=(p,q)=>Math.hypot(p.x-q[0],p.z-q[1])
const stops=roster.flatMap(r=>[[r.home,r.away],[r.away,r.home]])
// A seat may roll across a foot after the NPC already moved this frame.
// Permit only escape steps. Never allow a new entry or a spawn in a seat.
export function seatBlocks(rect,x,z,from=null,pad=.32){
 const l=rect[0]-pad,r=rect[2]+pad,b=rect[1]-pad,t=rect[3]+pad
 if(x<=l||x>=r||z<=b||z>=t)return false
 if(!from)return true
 const before=Math.min(from.x-l,r-from.x,from.z-b,t-from.z)
 if(before<=0)return true
 return Math.min(x-l,r-x,z-b,t-z)>before
}
export function floorTeam(people,fixed,occupy){
 const rolling=fixed.filter(b=>b.rolling)
 let cooldown=0
 // Local broad phase for desks, chairs and partitions. Never step through a wall.
 const cache=new Map()
 function open(a,x,z,eye,spawn=false){
  if(Math.hypot(x-eye.x,z-eye.z)<.76)return false
  const i=Math.floor(x),j=Math.floor(z),key=i*128+j
  let near=cache.get(key)
  if(!near){
   near=fixed.filter(a=>!a.rolling&&a[0]<i+1.4&&a[2]>i-.4&&a[1]<j+1.4&&a[3]>j-.4)
   cache.set(key,near)
  }
  for(const b of rolling)if(seatBlocks(b,x,z,spawn?null:a.p))return false
  for(const [l,b,r,t] of near)if(x>l-.32&&x<r+.32&&z>b-.32&&z<t+.32)return false
  for(const other of people)if(a!==other&&other.root.visible&&Math.hypot(x-other.p.x,z-other.p.z)<(spawn?1.6:.77))return false
  return true
 }
 function place(a,route){
  a.reset();a.fear?.clear();a.root.visible=true
  const [[x,z],[u,v]]=route
  a.p.set(x,0,z)
  a.root.rotation.y=Math.atan2(u-x,v-z)
  Object.assign(a,{route,hp:3,fall:0,recoil:0,gesture:0,look:0,step:1,pause:.28*(a.id%6),stall:0,
   status:'rounds',walked:0,advance:0,accum:0,refresh:true})
  occupy(a)
 }
 function reset(){
  cache.clear()
  cooldown=0
  for(const a of people)if(a.extra){
   a.cycle=0;place(a,[a.home,a.away])
  }
 }
 function refill(a,eye,forward){
  let best=Infinity,choice=null
  for(const route of stops){
   const [p,q]=route,d=distance(eye,p)
   if(d<4.8||!open(a,...p,eye,true))continue
   // An unseen entrance, even with wide aspect ratios or the camera pitched down.
   if((p[0]-eye.x)*forward.x+(p[1]-eye.z)*forward.z>-.9)continue
   // Prefer a different beat so returning staff spread through the office.
   const busy=people.some(b=>b.extra&&b.root.visible&&b!==a&&b.route.includes(p))
   const score=d*.65+distance(eye,q)*.35+(a.route.includes(p)?3:0)+(busy?4:0)
   if(score<best){choice=route;best=score}
  }
  if(!choice)return
  place(a,choice);a.cycle++
  a.pause=.15;cooldown=1.1
 }
 const forward={x:0,z:0}
 function tick(dt,time,camera,d){
  if(d.stage==='ready')dt=0
  const eye=camera.position
  forward.x=-Math.sin(camera.rotation.y);forward.z=-Math.cos(camera.rotation.y)
  cooldown-=dt
  for(const a of people){
   if(!a.extra)continue
   if(a.fall){
    a.fall+=dt
    if(a.root.visible){a.bounds.fill(999);a.down(dt,time)}
    else if(!d.hunt&&d.armed&&a.fall>6.5&&cooldown<=0)refill(a,eye,forward)
    if(a.fall)continue
   }
   if(a.fear?.active)continue
   const p=a.p,range=Math.hypot(eye.x-p.x,eye.z-p.z)
   const goal=a.route[a.step],len=distance(p,goal)
   const face=Math.atan2(eye.x-p.x,eye.z-p.z)
   // Close a short gap on this aisle when challenged. Keep both the
   // director and the elevator interaction clear, and never chase through glass.
   const attention=d.armed&&range<2.05
   const approach=!d.alerted&&attention&&range>1.29&&p.z>-18&&a.advance<.72

   let speed=0
   a.recoil=Math.max(0,a.recoil-3.4*dt)
   a.pause-=dt
   const yaw=attention?face:Math.atan2(goal[0]-p.x,goal[1]-p.z)
   const turn=Math.atan2(Math.sin(yaw-a.root.rotation.y),Math.cos(yaw-a.root.rotation.y))
   if(!a.recoil&&(a.pause<.6||attention))a.root.rotation.y+=turn*(1-Math.exp(-dt*7))
   if(range>3)a.advance=0
   if(approach&&dt&&!a.recoil&&Math.abs(turn)<.59){
    const travel=Math.min(range-1.29,dt*a.speed*.75)
    const x=p.x+Math.sin(face)*travel,z=p.z+Math.cos(face)*travel
    if(open(a,x,z,eye)){
     p.set(x,0,z);a.walked+=travel;speed=travel/dt;a.advance+=travel
    }
   }
   if(dt&&!a.recoil&&!attention&&a.pause<=0){
    const travel=Math.min(a.speed*dt*Math.max(0,Math.cos(turn)),len)
    const x=p.x+Math.sin(yaw)*travel,z=p.z+Math.cos(yaw)*travel
    if(open(a,x,z,eye)){
     p.set(x,0,z);a.walked+=travel;speed=travel/dt;a.stall=0
    }else a.stall+=dt
    if(len<.06||a.stall>.7){
     a.step^=1;a.stall=0;a.pause=.82+.68*(1+Math.sin(a.id+time))
    }
   }
   occupy(a)
   a.accum+=dt
   if(!a.refresh&&range>10&&a.accum<(range>18?.097:.047))continue
   a.refresh=false
   const delta=a.accum
   a.accum=0
   a.lod(range)
   a.gesture+=((a.pause>.6&&!attention?.58:0)-a.gesture)*(1-Math.exp(-delta*6))
   a.pose(delta,time+a.id*1.64,speed,0,a.gesture,a.recoil,-1)
  }
 }
 return {tick,reset}
}
