import {at,box as B,face,flat,rod,collider,prop} from './build.js'
import {paint,surface} from './materials.js'

// One set of drawings follows the job from redlines to the review screen.
export function drawings(atlas){
 const w=atlas.width/2,h=atlas.height/2
 for(const [i,key] of ['redline','proposal'].entries()){
  const map=paint(1536,864,g=>{
   const ink='#233431',accent='#9e442e'
   function write(str,x,y,size,color=ink){
    g.font='500 '+size+'px Helvetica, sans-serif';g.fillStyle=color;g.fillText(str,x,y)
   }
   function view(id,x,y,W,H){g.drawImage(atlas,(id%2)*w+4,Math.floor(id/2)*h+4,w-8,h-8,x,y,W,H)}
   g.fillStyle='#f6f3e9';g.fillRect(0,0,1536,864)
   write('FORM   /   18',54,70,28)
   write('滨江文化中心    /    '+(i?'方案评审':'图纸会签'),357,73,38)
   write(i?'SD     03   /   12':'A — 204      R03',1232,69,26)
   g.fillRect(54,103,1428,3)
   view(i?3:1,54,141,987,609)
   view(i?0:2,1077,141,405,251)
   if(i)view(1,1077,458,405,253)
   else{
    write('校审意见',1077,465,29,accent)
    for(const [j,t] of ['核对入口标高','补充雨棚节点','复核幕墙分格'].entries()){
     const y=531+68*j
     g.fillStyle='#b8b6ac';g.fillRect(1077,y+19,405,1)
     write('0'+(j+1)+'    '+t,1081,y,27)
    }
    for(const [x,y,r] of [[300,530,76],[802,334,99]]){
     g.beginPath();g.ellipse(x,y,r,r*.52,-.3,0,Math.PI*2)
     g.moveTo(x+r*.93,y-r*.3);g.lineTo(x+r+57,y-85)
     g.lineWidth=5;g.strokeStyle='#b13b29';g.stroke()
    }
   }
   g.fillStyle=ink;g.fillRect(54,778,1428,2)
   write(i?'03    空间组织    /    公共界面':'建筑组    /    内部校对稿',55,829,24)
   write('R I V E R S I D E      •      S T U D I O    0 2',956,829,22)
  })
  surface(key,.76,0,{map}).userData.noCast=true
 }
}
export function pinup(x,z,yaw,review=false){
 at(x,1.62,z,yaw,()=>{
  B('steel',0x494541,0,0,0,3.46,1.51,.056)
  B('fabric',0x6e746b,0,0,.03,3.415,1.462,.024)
  face(review?'proposal':'redline',0xffffff,-.53,.008,.045,2.06,1.159)
  for(let j=0;j<2;j++)face('print'+(review?j:j+3),0xf2ead6,1.089,.318-j*.616,.046,.929,.553)
  for(const x of [-1.48,.419,.695,1.462])rod('paint',0x98351e,[x,.536,.044],[x,.536,.061],.017,10)
  for(let j=0;j<3;j++)B('paint',j===1?0xe7956a:0xfac964,.476+j*.153,-.521,.054,.13,.111,.004)
  B('steel',0x918b80,0,-.74,.071,3.46,.027,.13)
 })
}
export function proof(x,z,a=0,y=.76){
 at(x,y+.004,z,a,()=>{
  B('paint',0xece6d4,0,0,0,.886,.007,.541)
  flat('redline',0xffffff,0,.0048,0,.849,.48)
  rod('paint',0xb53829,[.217,.013,-.201],[.351,.013,-.125],.006)
 })
}
export function roll(x,y,z,l=.68){
 rod('paint',0xf0ece2,[x-l/2,y,z],[x+l/2,y,z],.045,16)
 rod('wood',0x655243,[x-l/2-.001,y,z],[x+l/2+.001,y,z],.029,16)
 for(const s of [-1,1])rod('rubber',0xa7854c,[x+s*l*.28,y,z],[x+s*l*.28+.016,y,z],.047,16)
}
export function packet(x,z,a=0){
 at(x,.761,z,a,()=>prop('papers','archive',()=>{
  B('paint',0xf1e0c6,0,.008,0,.327,.016,.25)
  flat('print1',0xf1e0c6,0,.017,0,.323,.246)
 }))
}
export function linear(x,z,w){
 for(const side of [-1,1])rod('steel',0x66635c,[x+side*w*.39,2.64,z],[x+side*w*.39,3.43,z],.006)
 B('steel',0x514b46,x,2.64,z,w,.079,.172,.008)
 B('led',0xffefd6,x,2.596,z,w-.06,.012,.139)
 collider('lamp',x,2.64,z,w,.08,.17)
}
