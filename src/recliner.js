// One damped recline axis per chair. Keep the pedestal, armrests and
// navigation footprint fixed. Only ranges of a struck back are uploaded.
const active=new Set()
const clamp=(v,m)=>Math.min(m,Math.max(-m,v))
const lever=y=>Math.max(0,y-.488)
export class Recliner{
 constructor(frame){
  this.x=frame.elements[8];this.z=frame.elements[10]
  this.ranges=[];this.probes=[]
  this.angle=this.speed=0
 }
 track(c){
  c.back=this
  this.probes.push({c,x:c.x,z:c.z,h:lever((c.h+c.y0)*.5)})
 }
 range(geo,start,count){
  const last=this.ranges.at(-1)
  if(last?.geo===geo&&last.start+last.count===start)last.count+=count
  else this.ranges.push({geo,start,count})
 }
 kick(n,speed,impulse){
  const dir=-(this.x*n.x+this.z*n.z)
  if(Math.abs(dir)<.16)return
  this.speed=clamp(this.speed+dir*Math.min(impulse*.11,speed*.68),3.7)
  active.add(this)
 }
 apply(a){
  this.angle=a
  for(const {c,x,z,h} of this.probes){
   c.x=x+this.x*h*a;c.z=z+this.z*h*a
  }
  for(const r of this.ranges){
   const p=r.geo.attributes.position,buf=p.array
   const {start,count}=r
   // Cache the rest pose only on first impact. Absolute positions avoid drift.
   r.rest??=buf.slice(start,start+count)
   for(let i=0;i<count;i+=3){
    const d=lever(r.rest[i+1])*a
    buf[start+i]=r.rest[i]+this.x*d
    buf[start+i+2]=r.rest[i+2]+this.z*d
   }
   p.addUpdateRange(start,count);p.needsUpdate=true
  }
 }
}
export function advanceBacks(dt){
 if(!active.size||!dt)return
 const steps=Math.ceil(dt*120),h=dt/steps
 for(const b of active){
  let a=b.angle
  for(let i=0;i<steps;i++){
   b.speed-=h*(361*a+21*b.speed)
   a=clamp(a+h*b.speed,.101)
  }
  if(Math.abs(a)<.0004&&Math.abs(b.speed)<.015){
   b.speed=a=0;active.delete(b)
  }
  b.apply(a)
 }
}
export function resetBacks(){
 for(const b of active){b.apply(0);b.speed=0}
 active.clear()
}
