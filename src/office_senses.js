// Eye, ear and hand rays use the world heights, including moving furniture.
// A transparent pane can transmit a warning or a glance, not a swing.
import {nearby} from './collision_field.js'
const abs=Math.abs
let stamp=0
export const sight=0,reach=1,sound=2
export function obstruction(x,y,z,X,Y,Z,mode=sight){
 const dx=X-x,dy=Y-y,dz=Z-z
 const rx=dx?1/dx:0,ry=dy?1/dy:0,rz=dz?1/dz:0
 const samples=Math.ceil(Math.max(abs(dx),abs(dz))/.47)||1,id=++stamp
 let muffled=0
 for(let i=0;i<=samples;i++){
  const q=i/samples
  for(const c of nearby(x+dx*q,z+dz*q)){
   if(c.probe===id||c.disabled)continue
   c.probe=id
   const k=c.kind
   if(k==='floor'||k==='cup'||k==='papers'||k==='keyboard'||k==='tumbler'||k==='chair-base')continue
   if(mode===sight&&k==='glass')continue
   if(mode===sound&&k!=='wall'&&k!=='glass'&&k!=='cabinet'&&k!=='jamb'&&k!=='divider')continue
   const a=c.x-c.hx,b=c.x+c.hx,l=c.z-c.hz,r=c.z+c.hz
   if(!rx&&(x<a||x>b)||!ry&&(y<c.y0||y>c.h)||!rz&&(z<l||z>r))continue
   let lo=.001,hi=.996
   if(rx){lo=Math.max(lo,((rx>0?a:b)-x)*rx);hi=Math.min(hi,((rx>0?b:a)-x)*rx)}
   if(rz){lo=Math.max(lo,((rz>0?l:r)-z)*rz);hi=Math.min(hi,((rz>0?r:l)-z)*rz)}
   if(ry){lo=Math.max(lo,((ry>0?c.y0:c.h)-y)*ry);hi=Math.min(hi,((ry>0?c.h:c.y0)-y)*ry)}
   if(hi<lo)continue
   if(mode!==sound)return 1
   if(k==='wall'||k==='cabinet'&&c.h>1.5)return 1
   muffled=Math.max(muffled,k==='glass'?.49:.25)
  }
 }
 return muffled
}
import {wingRoom} from './floorplan.js'
export function room(x,z){
 if(z>=25)return wingRoom(x,z)
 if(z<-19)return x<0?'前台':x<4?'电梯厅':'会客区'
 if(x<-.84)return z<-10?'北侧工位':z<9?'靠窗工位':'南侧工位'
 if(x<=3.5)return z<0?'主过道北段':'主过道南段'
 if(x>10&&x<12.5||z>=-3&&z<0||z>=9&&z<12)return '内走廊'
 const row=z<-12?0:z<0?1:z<9?2:3
 return (x<=10?['大会议室','小会议室','主管室','总经理室']:['茶水间','打印室','模型室','档案室'])[row]
}
