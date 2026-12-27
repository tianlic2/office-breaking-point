// World-space OBBs for falling bodies. Independent from the walkable footprints.
// Expand buckets once by the largest contact radius, so a probe only reads
// one bucket and never builds a candidate list inside the constraint solver.
const cell=.8,pad=.25
const key=(i,j)=>i*4096+j
const buckets=new Map(),empty=[]
export const fixtures=[]
export function register(frame,kind,x,y,z,w,h,d){
 const e=frame.elements
 const yaw=Math.atan2(e[8],e[10]),cos=Math.cos(yaw),sin=Math.sin(yaw)
 const a=Math.abs(cos),b=Math.abs(sin)
 const cy=e[1]*x+e[5]*y+e[9]*z+e[13]
 const c={kind,x:e[0]*x+e[4]*y+e[8]*z+e[12],z:e[2]*x+e[6]*y+e[10]*z+e[14],
  y0:cy-h*.5,h:cy+h*.5,hx:(w*a+d*b)*.5,hz:(w*b+d*a)*.5,localHx:w*.5,localHz:d*.5,yaw,cos,sin}
 fixtures.push(c)
 index(c)
 return c
}
// Only moving proxies change buckets. A knocked-over chair cannot leave
// behind an invisible collider at the desk where it used to be.
function index(c){
 const l=Math.floor((c.x-c.hx-pad)/cell),r=Math.floor((c.x+c.hx+pad)/cell)
 const b=Math.floor((c.z-c.hz-pad)/cell),t=Math.floor((c.z+c.hz+pad)/cell)
 if(c.l===l&&c.r===r&&c.b===b&&c.t===t)return
 if(c.l!==undefined)for(let i=c.l;i<=c.r;i++)for(let j=c.b;j<=c.t;j++){
  const k=key(i,j),list=buckets.get(k)
  list.splice(list.indexOf(c),1)
  if(!list.length)buckets.delete(k)
 }
 c.l=l;c.r=r;c.b=b;c.t=t
 for(let i=l;i<=r;i++)for(let j=b;j<=t;j++){
  const k=key(i,j)
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(c)
 }
}
export function positionProxy(c,m){
 const e=m.elements,{local:p,half:h}=c
 c.x=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12]
 c.y=e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13]
 c.z=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14]
 c.hx=Math.abs(e[0])*h.x+Math.abs(e[4])*h.y+Math.abs(e[8])*h.z
 c.hz=Math.abs(e[2])*h.x+Math.abs(e[6])*h.y+Math.abs(e[10])*h.z
 const dy=Math.abs(e[1])*h.x+Math.abs(e[5])*h.y+Math.abs(e[9])*h.z
 c.y0=c.y-dy;c.h=c.y+dy
 index(c)
}
export function nearby(x,z){
 return buckets.get(key(Math.floor(x/cell),Math.floor(z/cell)))||empty
}
