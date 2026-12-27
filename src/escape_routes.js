// Local floor navigation. Static clearance is rasterised once. Rolling seats,
// shattered lights and temporary traffic are updated independently.
import {obstruction,room} from './office_senses.js'
import {nearby} from './collision_field.js'
import {depth,south} from './floorplan.js'
const NX=150,NZ=depth*5,COUNT=NX*NZ,STEP=.2,HALF=.1
const ix=x=>Math.floor((x+10)/STEP),iz=z=>Math.floor((z+25)/STEP)
const cx=i=>(i%NX)*STEP-10+HALF,cz=i=>Math.floor(i/NX)*STEP-25+HALF
const pt=(x,z)=>({x,z})
const sq=(x,z)=>x*x+z*z
const offsets=[1,-1,NX,-NX,1+NX,1-NX,-1+NX,-1-NX]
const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const intersect=(x,z,b,r)=>sq(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]))<r*r
const extent=(x,z,b)=>Math.min(x-b[0],z-b[1],b[2]-x,b[3]-z)
function fill(mask,b,pad,n=1){
 const [l,d,r,u]=b
 const x0=Math.max(0,ix(l-pad)),x1=Math.min(NX-1,ix(r+pad))
 const z0=Math.max(0,iz(d-pad)),z1=Math.min(NZ-1,iz(u+pad))
 for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
  const k=i+j*NX
  if(intersect(cx(k),cz(k),b,pad))mask[k]=n
 }
}
// The physical mouth and the covered end are distinct. Only enter after
// folding to floor level. Leave through the same mouth before standing up.
function alcoves(){
 const caves=[]
 function slot(x,z,dx,dz,len,label){
  caves.push({x,z,type:'under',label,dx,dz,depth:len})
 }
 slot(6.74,-17.62,0,1,1.13,'大会议室')
 slot(6.74,-9.06,0,1,1.13,'小会议室')
 for(const z of [2.27,6.42])for(const sign of [-1,1]){
  slot(16.3+sign*.64,z-1.64,0,1,1.15,'模型室')
  slot(16.3-sign*.64,z+1.64,0,-1,1.15,'模型室')
 }
 slot(13.97,-14.72,1,0,1.12,'茶水间')
 slot(18.87,-14.72,-1,0,1.12,'茶水间')
 return caves
}
// Test a kneeling silhouette, not just a standing capsule. The head and
// arms project well past the root. Re-sample on arrival after a chair moves.
function vacant(x,z,y0,y1,r){
 for(const c of nearby(x,z)){
  if(c.disabled||c.h<y0||c.y0>y1||c.kind==='floor'||c.kind==='chair-base')continue
  if(sq(Math.max(0,Math.abs(c.x-x)-c.hx),Math.max(0,Math.abs(c.z-z)-c.hz))<r*r)return false
 }
 return true
}
function fits(p,yaw){
 const x=Math.sin(yaw),z=Math.cos(yaw)
 if(!vacant(p.x+.422*x,p.z+.422*z,.738,1.20,.179))return false
 for(const s of [-1,1]){
  const a=z*s,b=-x*s
  if(!vacant(p.x+.308*x+.248*a,p.z+.308*z+.248*b,.19,.79,.136))return false
  if(!vacant(p.x-.246*x+.161*a,p.z-.246*z+.161*b,.072,.322,.122))return false
  // A propped elbow sits wider than a knee. Both guarding forearms can
  // project forward even on the side opposite the supporting hand.
  if(!vacant(p.x+.406*a,p.z+.406*b,.612,.895,.096))return false
  if(!vacant(p.x+.461*x+.217*a,p.z+.461*z+.217*b,.48,.87,.101))return false
 }
 return true
}
export function restAngle(p,yaw){
 for(let i=0;i<24;i++){
  const test=yaw+(i%2===0?1:-1)*Math.ceil(i*.5)*Math.PI/12
  if(fits(p,test))return test
 }
 return null
}
export function escapeRoutes(fixed,props){
 const staticMap=new Uint8Array(COUNT),grid=new Uint8Array(COUNT)
 const moving=new Set(props.filter(o=>o.rect).map(o=>o.rect))
 const objects=Array.from(moving)
 const cache=new Map()
 const meter={searches:0,visits:0,skipped:0,routes:0,updates:0}
 function key(x,z){return Math.floor(x)+Math.floor(z)*64}
 for(let i=0;i<COUNT;i++)if(i%NX<2||i%NX>=NX-2||i<NX*2||i>=COUNT-2*NX)staticMap[i]=1
 for(const b of fixed){
  if(moving.has(b))continue
  fill(staticMap,b,.278)
  for(let i=Math.floor(b[0]-.49);i<=b[2]+.49;i++)for(let j=Math.floor(b[1]-.49);j<=b[3]+.49;j++){
   const id=key(i,j)
   if(!cache.has(id))cache.set(id,[])
   cache.get(id).push(b)
  }
 }
 const empty=[]
 function open(x,z,prev=null,r=.237){
  if(x>20-r||x< -10+r||z>south-r||z< -25+r)return false
  for(const b of cache.get(key(x,z))||empty)if(intersect(x,z,b,r)){
   if(!prev||!intersect(prev.x,prev.z,b,r)||extent(x,z,b)>=extent(prev.x,prev.z,b))return false
  }
  for(const b of objects)if(intersect(x,z,b,r)){
   if(!prev||!b.rolling||!intersect(prev.x,prev.z,b,r)||extent(x,z,b)>=extent(prev.x,prev.z,b))return false
  }
  return true
 }
 function refresh(){
  grid.set(staticMap)
  for(const b of objects)fill(grid,b,b.rolling?.263:.279)
  meter.updates++
 }
 refresh()
 function cell(x,z,limit=5){
  const midX=ix(x),midZ=iz(z)
  let best=-1,s=Infinity
  for(let rad=0;rad<=limit;rad++){
   for(let j=midZ-rad;j<=midZ+rad;j++)for(let i=midX-rad;i<=midX+rad;i++){
    if(Math.max(Math.abs(j-midZ),Math.abs(i-midX))!==rad)continue
    if(i<0||i>=NX||j<0||j>=NZ)continue
    const k=i+NX*j
    if(grid[k]!==0)continue
    const cost=sq(cx(k)-x,cz(k)-z)
    if(cost<s){s=cost;best=k}
   }
   if(best>=0)return best
  }
  return -1
 }
 // Densities are chosen by furniture, not by a room-wide random point.
 const shelters=[]
 // Discard isolated slivers, even if the target itself has enough room.
 const connected=new Uint8Array(COUNT),queue=new Int32Array(COUNT)
 const main=cell(.3,-9.8)
 let read=0,write=0
 if(main!==-1){queue[write++]=main;connected[main]=1}
 while(read<write){
  const v=queue[read++]
  for(let j=0;j<4;j++){
   const n=v+offsets[j]
   if(!grid[n]&&!connected[n]){queue[write++]=n;connected[n]=1}
  }
 }
 function add(x,z,type,weight=0,extra={}){
  if(!open(x,z,null,.296)||!connected[cell(x,z,2)])return
  if(type!=='under'&&restAngle({x,z},0)===null)return
  if(shelters.some(v=>sq(v.x-x,v.z-z)<.93**2))return
  shelters.push({x,z,type,weight,label:room(x,z),...extra,id:shelters.length})
 }
 for(const c of alcoves())add(c.x,c.z,c.type,3,c)
 for(const z of [-16.74,-12.86,-9,-5.08,2.41,6.36,14.35,18.38,22.37]){
  for(const x of [-1.94,-3.74,-5.54,-7.34])for(const s of [-1,1]){
   add(x+.78*s,z+s*1.32,'desk',1.6)
   add(x-.7*s,z+s*1.49,'desk',1.55)
  }
  for(const x of [-8.76,-.57])add(x,z,'end',.4)
 }
 // Selected service corners and recesses, tested against this room's furniture.
 for(const [x,z] of [[-5.4,-22.07],[-3.17,-22.1],[-6.67,-21.97],[18.67,-23.9],[14.74,-23.45],[18.44,-22.48],[1.95,-9.05],[2.32,8.03],[2,21.91],[3.01,-17.5],[4.34,-18.27],[9.31,-18.29],[4.15,-11.38],[9.32,-11.29],[4.31,-3.68],[4.3,8.14],[8.96,8.06],[4.42,6.11],[9.04,5.94],[4.13,13.47],[4.17,23.75],[9.33,24.1],[9.19,20.32],[13.21,-18.12],[18.25,-17.57],[19.33,-13.14],[13.23,-11.25],[17.99,-10.77],[19.33,-7.24],[19.33,-9.56],[13.25,-3.78],[19.24,-3.67],[13.12,.63],[19.24,.78],[19.25,8.16],[14.31,8.05],[19.29,13.13],[13.11,12.61],[19.36,16.19],[19.43,19.76],[13.28,23.89],[17.29,23.15],[14.33,14.51],[16.7,18.91],[17.58,21.2]])add(x,z,'corner',1.35)
 // Desk flanks and blind corners by the plan drawers and review tables.
 for(const z of [31.93,36.35])for(const x of [3.56,5.36,7.16,8.96])
  for(const s of [-1,1])add(x+.78*s,z+s*1.34,'desk',1.6)
 for(const [x,z] of [[-7.9,32],[-2.46,36.3],[-6.25,28],[-8.65,38.7],
  [-4.4,47.7],[-.28,43.8],[-7.82,44.25],[2.2,35.37],[10.23,32.18],
  [2.08,37.13],[18.94,26.33],[12.78,35.71],[17.85,31.22],[3.36,43.23],
  [7.78,42.45],[9.32,48.59],[2.03,47.69],[18.95,41.27],[12.88,39.74],
  [13.21,45.43],[18.71,47.72]])add(x,z,'corner',1.75)
 // The two ends of a storage run give different sight lines.
 for(const b of fixed){
  if(moving.has(b))continue
  const [x,z,X,Z]=b,w=X-x,h=Z-z
  if(w>6||h>6||w<.46&&h<.46)continue
  for(const [dx,dz] of dirs){
   const a=(x+X)*.5+dx*(.485+w*.5),c=(z+Z)*.5+dz*(.485+h*.5)
   if(a<-.84||a>3.66||c< -19)add(a,c,'edge',.35)
  }
 }
 // Reuse search buffers across all 18 people. Heap decrease-key, no duplicate entries.
 const stamp=new Uint32Array(COUNT),done=new Uint32Array(COUNT)
 const parent=new Int32Array(COUNT),heap=new Int32Array(COUNT+1),indices=new Int32Array(COUNT)
 const g=new Float32Array(COUNT),f=new Float32Array(COUNT),traffic=new Float32Array(COUNT)
 let num=0,epoch=0
 function push(v,k){
  while(k>1&&f[heap[k>>1]]>f[v]){
   const a=heap[k>>1];indices[a]=k;heap[k]=a;k>>=1
  }
  heap[k]=v;indices[v]=k
 }
 function pop(){
  const v=heap[1],tail=heap[num--]
  let k=1
  while(k*2<=num){
   let j=k*2
   if(j<num&&f[heap[j+1]]<f[heap[j]])j++
   if(f[tail]<=f[heap[j]])break
   heap[k]=heap[j];indices[heap[k]]=k;k=j
  }
  if(num){heap[k]=tail;indices[tail]=k}
  return v
 }
 function straight(start,end){
  const dx=cx(end)-cx(start),dz=cz(end)-cz(start)
  const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.09)
  for(let i=1;i<n;i++){
   const k=ix(cx(start)+dx*i/n)+NX*iz(cz(start)+dz*i/n)
   if(grid[k]||traffic[k]>.7)return false
  }
  return true
 }
 // Reserve the approach as well as the destination. A crouching colleague
 // is not a low-cost waypoint. Others may leave an occupied cell, never
 // enter it. Running crossing traffic is a soft cost, sampled just ahead.
 function reserve(p,locked,weight,footprint=.321){
  const u=ix(p.x),v=iz(p.z)
  for(let j=v-4;j<=v+4;j++)for(let i=u-4;i<=u+4;i++){
   const id=i+j*NX
   const r=sq(cx(id)-p.x,cz(id)-p.z)
   if(r>.76)continue
   const cost=locked&&r<footprint?1000:weight*(r<.286?1:(.76-r)*2.1)
   if(traffic[id]<cost)traffic[id]=cost
  }
 }
 function search(a,target,avoid,others,cap=5600){
  const from=cell(a.x,a.z),goal=cell(target.x,target.z,2)
  if(from<0||goal<0)return null
  epoch++;num=0;meter.searches++
  const gx=cx(goal),gz=cz(goal),tx=avoid?.x??-500,tz=avoid?.z??-500
  traffic.fill(0)
  // The last seen obstruction must survive both graph search and path
  // straightening. Otherwise the shortcut can run straight through a player
  // blocking the only gap between two rows, even on successive replans.
  if(avoid)reserve(avoid,true,6,.44)
  if(others)for(const actor of others)if(actor.p!==a&&!actor.fall&&actor.root.visible){
   const state=actor.fear
   reserve(actor.p,!!state?.cave||state?.mode==='hide'||state?.mode==='peek',3.8)
   if(state?.goal&&state.goal!==target){
    const d2=sq(actor.p.x-state.goal.x,actor.p.z-state.goal.z)
    if(d2>1||state.cave)reserve(state.goal,state.goal.type==='under',2.3)
   }
   if(state?.mode==='flee')reserve(pt(actor.p.x+state.vx*.26,actor.p.z+state.vz*.26),false,2)
  }
  g[from]=f[from]=0;stamp[from]=epoch;parent[from]=-1;push(from,++num)
  let iterations=0
  while(num&&iterations++<cap){
   const v=pop()
   meter.visits++
   if(v===goal){
    const nodes=[]
    for(let k=v;k!==-1;k=parent[k])nodes.push(k)
    const route=[]
    let j=nodes.length-1
    if(dist(a,pt(cx(from),cz(from)))>.155)route.push(pt(cx(from),cz(from)))
    while(j>0){
     let h=Math.max(0,j-18)
     while(h<j-1&&!straight(nodes[j],nodes[h]))h++
     route.push(pt(cx(nodes[h]),cz(nodes[h])));j=h
    }
    if(!route.length||dist(route[route.length-1],target)>.025)route.push(pt(target.x,target.z))
    meter.routes++
    return route
   }
   done[v]=epoch
   for(let i=0;i<8;i++){
    const n=v+offsets[i]
    if(done[n]===epoch||grid[n]||traffic[n]>=1000&&traffic[v]<1000)continue
    if(i>=4&&(grid[v+(offsets[i]>0?NX:-NX)]||grid[v+(i>=6?-1:1)]))continue
    const dx=cx(n)-tx,dz=cz(n)-tz,danger=dx*dx+dz*dz
    const cost=g[v]+(i<4?1:1.4142)+Math.min(traffic[n],6)+(danger<.94?17:danger<10?(10-danger)*.37:0)
    if(stamp[n]===epoch&&cost>=g[n])continue
    const x=Math.abs(cx(n)-gx),z=Math.abs(cz(n)-gz)
    g[n]=cost;f[n]=cost+(Math.max(x,z)+.415*Math.min(x,z))*5.48
    parent[n]=v;push(n,stamp[n]===epoch?indices[n]:++num);stamp[n]=epoch
   }
  }
  meter.skipped++;return null
 }
 function conceal(a,threat,people,personality){
  const selected=a.fear
  let best=-Infinity,next=null
  const choices=[]
  for(const spot of shelters){
   const length=dist(spot,a.p)
   if(length<1.65||length>19.6||!open(spot.x,spot.z,null,.26))continue
   if(selected.last===spot)continue
   if(spot.type==='under'&&a.scale>1.016)continue
   const distance=dist(spot,threat)
   if(distance<Math.min(6,dist(a.p,threat)+1.35))continue
   let score=spot.weight+.85*Math.min(10,distance)-.86*length+Math.random()*2.35
   if(spot.type==='under'&&personality==='shy')score+=2.45
   if(spot.type==='corner'&&personality==='calm')score+=.8
   if(spot.type==='desk')score+=.25
   for(const b of people){
    if(b===a||b.fall)continue
    if(sq(spot.x-b.p.x,spot.z-b.p.z)<.76){score=-999;break}
    const occupied=b.fear.goal||b.p
    const r=sq(spot.x-occupied.x,spot.z-occupied.z)
    if(r<1.8){score=-999;break}
    if(r<10)score-=1.68
   }
   if(score< -90)continue
   choices.push({spot,score})
  }
  choices.sort((a,b)=>b.score-a.score)
  for(let i=0;i<Math.min(15,choices.length);i++){
   const {spot,score}=choices[i]
   const top=spot.type==='under'?.49:1.035*a.scale
   const yaw=spot.type==='under'?Math.atan2(spot.dx,spot.dz):restAngle(spot,Math.atan2(threat.x-spot.x,threat.z-spot.z))
   if(yaw===null)continue
   const depth=spot.type==='under'?spot.depth+.41:.364
   const shield=obstruction(threat.x,1.57,threat.z,spot.x+Math.sin(yaw)*depth,top,spot.z+Math.cos(yaw)*depth)
   const safe=score+shield*5.6+(spot.type==='under'?1:0)
   if(safe>best){best=safe;next=spot}
  }
  if(!next)return null
  for(let i=-1;i<Math.min(choices.length,4);i++){
   const goal=i<0?next:choices[i].spot
   if(i>=0&&goal===next)continue
   const path=search(a.p,goal,threat,people,i===-1?5200:1900)
   if(path)return {path,goal}
  }
  return null
 }
 return {refresh,search,open,cell,conceal,shelters,meter}
}
