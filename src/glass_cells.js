// Clip a sheet into nearest-site cells. Work in metres with nonuniform seed
// density; use tighter cells around the pressure point and the perimeter.
const clamp=(x,l,r)=>Math.max(l,Math.min(x,r))
export function cleave(width,height,hitX,hitY,seed){
 let state=(seed|0)+17337
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const sites=[],shards=[]
 const l=-width*.5,r=-l,t=height*.5,b=-t
 for(let i=0;i<width*118;i++)sites.push([random()*width+l,random()*height+b])
 for(let i=0;i<75;i++){
  const angle=random()*6.283185,radius=.003+random()**1.45*.36
  const x=hitX+Math.sin(angle)*radius,y=hitY+Math.cos(angle)*radius
  if(x>l&&x<r&&y>b&&y<t)sites.push([x,y])
 }
 for(let i=0;i<44;i++){
  const x=(i%2?1:-1)*(r-.08*random())
  sites.push([x,random()*height+b])
 }
 for(const [x,y] of sites){
  let poly=[[l,b],[r,b],[r,t],[l,t]]
  for(let s=0;s<sites.length;s++){
   const node=sites[s],dx=node[0]-x,dy=node[1]-y
   if(dx===0&&dy===0)continue
   const offset=(dx*(node[0]+x)+dy*(node[1]+y))*.5
   let cut=false
   for(let i=0;i<poly.length;i++)if(poly[i][0]*dx+poly[i][1]*dy>offset){cut=true;break}
   if(!cut)continue
   const next=[]
   let A=poly[poly.length-1],fa=A[0]*dx+A[1]*dy-offset
   for(const B of poly){
    const fb=B[0]*dx+B[1]*dy-offset
    if((fa<=0)!==(fb<=0)){
     const k=clamp(fa/(fa-fb),0,1)
     next.push([A[0]+k*(B[0]-A[0]),A[1]+k*(B[1]-A[1])])
    }
    if(fb<=0)next.push(B)
    A=B;fa=fb
   }
   poly=next
  }
  let cx=0,cy=0
  for(const p of poly){cx+=p[0]/poly.length;cy+=p[1]/poly.length}
  for(const p of poly){p[0]-=cx;p[1]-=cy}
  shards.push({x:cx,y:cy,poly})
 }
 return shards
}
