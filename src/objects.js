import {journal,invitation,folder,phone,clipTray,coffeeCap} from './stationery.js'
import {chairBack,pocket,fan,notebook,deskLamp,laptop,briefing} from './joinery.js'
import * as T from 'three'
import {prop,at,fixture,collider,box as B,slab as S,cyl,block,face,flat,glow,shade,rand,pick,oval,rod,shape} from './build.js'
const pi=Math.PI,ink=0x39383b,cream=0xe2dbcd,oak=0xd0a173,iron=0x474143
// Folded, arching blade with a midrib, tapered tip and two-sided normals.
const blade=(()=>{
 const p=[],idx=[],uv=[]
 for(let i=0;i<=6;i++){
  const v=i/6,w=.275*Math.pow(Math.sin(v*pi),.6)
  for(let side=-1;side<=1;side++){p.push(side*w,v*.34+Math.sin(pi*v)*.37+Math.abs(side)*w*.38,v);uv.push((side+1)*.5,v)}
  if(i)for(let j=0;j<2;j++){const k=i*3+j;idx.push(k-3,k,k+1,k-3,k+1,k-2)}
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo
})()
export function plant(x,y,z,r){
 at(x,y,z,0,()=>{
  if(y<.1){block(0,0,r*2,r*2);collider('planter',0,r,0,r*1.87,r*2,r*1.87)}
  shade(0,0,0,r*3.6,r*3.6)
  const c=pick([0xd6cab5,0xada49a,0xe7e3d9,0x847975])
  cyl('stone',c,0,r,0,r*.79,r*2,r,22);cyl('stone',c,0,2*r,0,r*1.025,r*.13,r*1.02,22)
  cyl('rubber',0x30231c,0,2.07*r,0,r*.948,.007)
  for(let i=0;i<(r>.15?6:3);i++){
   const dx=(rand()-.5)*r*1.42,dz=(rand()-.5)*r*1.42,h=r*(3.35+rand()*2.75)
   rod('wood',0x58442d,[0,1.95*r,0],[dx,h,dz],.047*r)
   for(let j=0;j<6;j++){
    const k=.5+.09*j,size=r*(1.15+rand()*.81),a=j*2.4+i*3.7
    at(dx*k,2*r+(h-2*r)*k,dz*k,a,()=>{
      const matrix=new T.Matrix4().makeScale(size*(.76+.32*Math.sin(h*9+i)),size,size)
      shape(blade,'leaf',pick([0x637630,0x485521,0x8c9242,0x9eac59,0x4e642c]),matrix)
    },rand()*.85-.45)
   }
  }
 })
}
export function chair(x,z,theta,executive=false,style=0){
 at(x,0,z,theta,()=>{
  prop('chair',executive?'director':style,()=>{
   const black=executive?0x543830:ink
   shade(0,0,0,1.1,.99);block(0,.02,.51,.51)
   for(let i=0;i<5;i++)at(0,0,0,i*2*pi/5,()=>{
    rod('steel',iron,[0,.148,0],[0,.083,.289],.021)
    rod('rubber',ink,[-.027,.04,.295],[.027,.04,.295],.039,9)
   })
   collider('chair-base',0,.24,0,.091,.4,.091)
   collider('chair-base',0,.084,0,.42,.098,.42)
   cyl('steel',0x8f8883,0,.28,0,.033,.328)
   cyl('paint',black,0,.18,0,.052,.16)
   B('rubber',black,0,.417,0,.4,.075,.38)
   fixture('chair-seat','fabric',executive?0x7f5137:0x524e4b,0,.471,0,.488,.083,.456,.038)
   for(const s of [-1,1]){
    fixture('chair-arm','paint',black,s*.254,.54,0,.027,.223,.054)
    B('steel',0x968478,s*.254,.605,0,.022,.078,.05)
   }
   chairBack(executive,style)
  })
 })
}
export function books(x,y,z,n){
 let u=0
 for(let i=0;i<n;i++){
  const w=.035+rand()*.035,h=.272+rand()*.06,c=pick([0x444952,0xb4906a,0x934b35,0xa7b3af,0xf6e8d3,0x5e7476])
  const v=rand()*.026
  B('paint',c,x+u+w/2,y+h/2,z+v,w-.003,h,.21)
  face('spine',0xdacfc0,x+u+w/2,y+h/2,z+v+.106,w*.84,h*.93)
  u+=w
 }
}
export function lamp(x,y,z){
 at(x,y,z,0,()=>{
  cyl('steel',0x96724e,0,.015,0,.12,.03)
  cyl('steel',0xaa8758,0,.226,0,.014,.435)
  cyl('led',0xffdda5,0,.507,0,.217,.25,.152,28)
  glow(0,.49,.176,1.36,1.18,0xffa054);shade(0,0,0,.48,.48)
 })
}
export function monitor(x,z,a,id,hero=false){
 at(x,.76,z,a,()=>{
  prop('monitor',hero?'special'+id:id,()=>{
   shade(0,0,0,.55,.37)
   B('steel',iron,0,.012,0,.244,.021,.182,.006)
   fixture('monitor','steel',iron,0,.145,-.035,.048,.265,.042)
   fixture('monitor','rubber',ink,0,.303,-.007,.573,.352,.046,hero?.012:0)
   B('paint',0x474340,0,.302,-.036,.37,.234,.03,.011)
   B('steel',0x605955,0,.306,-.058,.118,.124,.017)
   for(const s of [-1,1])B('rubber',0x272424,s*.13,.365,-.052,.089,.024,.004)
   B('steel',0x746459,0,.136,.016,.553,.01,.002)
   if(id!==-1)face('display'+id,hero?0xe6e0e2:0xc2bfd3,0,.307,.017,.554,.322)
   else face('glass',0x8f97a5,0,.307,.017,.554,.322)
   B('led',0xacfff4,.25,.14,.017,.006,.002,.002)
   rod('rubber',ink,[.092,.237,-.053],[.12,.035,-.12],.004)
   rod('rubber',ink,[.12,.035,-.12],[.19,0,-.16],.004)
  })
 })
}
function keyboard(x,z,hero){
 at(x,.76,z,-.055,()=>{
  prop('keyboard',hero?1:0,()=>{
   B('rubber',ink,0,.01,0,.376,.016,.134,hero?.005:0)
   shade(0,0,0,.61,.217)
   for(let j=0;j<5;j++){
    for(let i=0;i<17;i++){
     if(j===4&&i>4&&i<11)continue
     // Only the central bank comes loose. The surviving outer keys and
     // space bar stay on the keyboard if the damaged case is picked up.
     const loose=j<4&&i>=5&&i<=(j%2?11:10)
     B(loose?'paint':'rubber',0x555251,i*.021-.168+(i===4&&j===4?.063:0),.023,j*.024-.05,i===4&&j===4?.144:.018,.012,.02,hero?.002:0)
    }

   }
   flat('keys',0xffffff,0,.0294,0,.357,.12)

  })
  oval('rubber',0x28282a,.254,.019,0,.032,.023,.052)
  B('paint',0x625e5c,.254,.041,-.014,.006,.006,.016)
  if(hero)rod('rubber',0x201e1c,[.254,.043,-.008],[.254,.031,-.041],.001)
 })
}
function drink(x,z,hero=false){
 at(x,.76,z,0,()=>{
  prop('cup',hero?1:0,()=>{
   shade(0,0,0,.158,.16)
   cyl('paint',0xf2e6cd,0,.065,0,.034,.13,.047,32)
   cyl('fabric',0xaa7244,0,.062,0,.041,.068,.045,32)
   cyl('rubber',ink,0,.133,0,.052,.008,.052,32)
   cyl('paint',0x392b28,0,.142,0,.05,.012,.045,32)
   cyl('rubber',ink,0,.148,0,.041,.003,.041,32)
   if(hero)coffeeCap()
  })
 })
}
function heroDesk(){
 monitor(-.728,.232,.33,0,true);keyboard(-.643,.547,true)
 at(-.41,.76,.297,.05,()=>{
   shade(0,0,0,.27,.139)
   B('rubber',0x413b39,0,.047,0,.19,.096,.069,.016)
   face('clock',0xffffff,0,.048,.035,.161,.065)
 })
 plant(-.236,.76,.123,.074)
 drink(.06,.302,true)
 clipTray();phone(.166,.527)
 at(-.118,.899,.027,0,()=>{
  face('note',0xdfc898,0,0,0,.077,.068)
  rod('gilt',0xbd603d,[0,.028,0],[0,.028,.006],.004,9)
 },-.06,-.073)
 cyl('steel',ink,-.06,.812,.235,.036,.103)
 for(let j=0;j<32;j++)at(-.06,.76,.235,j*pi/16,()=>rod('steel',0x716556,[0,0,.036],[0,.104,.036],.001,5))
 at(-.712,.76,.39,.114,()=>{
  B('paint',0xf5cd65,0,.011,0,.092,.021,.087)
  B('paint',0xffeb97,-.003,.022,.004,.092,.002,.087)
 })
 for(let i=0;i<10;i++){
  const x=-.06+rand()*.048-.024,z=.217+rand()*.036
  const body=pick([ink,0x806857,0x4e5050]),end=x+(x+.06)*.81,h=.904+.04*rand()
  rod('paint',body,[x,.782,z],[end,h,z+.016],.005)
  rod('gilt',i%3?0xc3b7ac:0xa07955,[end,h,z+.016],[end,h+.005,z+.016],.0052)
 }
 at(-.194,.76,.595,-.07,()=>{
  shade(0,0,0,.39,.44)
  journal()
 })

 at(.228,.76,.25,-.17,invitation)
 at(.394,.76,.537,.108,()=>{
  shade(0,0,0,.57,.59)
  B('fabric',0xa33021,0,.005,0,.324,.008,.378,.003)
  for(let j=0;j<8;j++)at(0,.011+.004*j,-rand()*.013,rand()*.065-.025,()=>{
   B('paint',j%2?cream:0xcbbfac,0,0,0,.303,.004,.362)
  })
  flat('print1',0xe7dacf,0,.042,-.009,.296,.346)
  flat('print0',0xeadfd9,.041,.0429,-.087,.152,.088)
  folder()
 })
}
export function bench(x,z,hero=false){
 const station=Math.abs(Math.round(x*10)+Math.round(z*100)*13)
 at(x,0,z,0,()=>{
  S('wood',oak,0,.737,0,1.79,.046,1.55,.006,'desk')
  for(const s of [-1,1])B('wood',0x92644a,0,.719,.772*s,1.781,.006,.005)
  for(const s of [-1,1]){
   for(let k of [-1,1])fixture('desk-leg','steel',0x9b9486,.849*s,.36,k*.635,.061,.714,.067)
   fixture('desk-leg','steel',0x968d80,.849*s,.684,0,.063,.061,1.392)
   fixture('desk-leg','steel',0x796e63,.849*s,.355,0,.035,.604,.525)
   for(let i=0;i<5;i++)B('rubber',0x514b44,.868*s,.467+i*.022,0,.004,.008,.369)
   fixture('desk-leg','steel',iron,.849*s,.035,0,.071,.068,1.424)
  }
  fixture('desk-leg','steel',iron,0,.655,0,1.76,.118,.197)
  fixture('divider','fabric',pick([0x4b5e68,0x48585a,0x58636d]),hero?-.226:0,hero?.858:.91,0,hero?1.31:1.77,hero?.196:.304,.041)
  B('steel',0x736a62,hero?-.226:0,hero?.956:1.069,0,hero?1.31:1.78,.012,.047)
  shade(0,0,0,2.4,2.44)
  for(let s of [-1,1])at(0,0,0,s===1?0:pi,()=>{
   fixture('drawer','paint',0xccc5b9,.57,.326,.453,.39,.623,.531,.009)
   B('rubber',0x534d48,.57,.026,.453,.341,.052,.456)
   for(let j=0;j<3;j++){
    B('paint',cream,.57,.14+j*.197,.725,.381,.19,.021)
    B('steel',iron,.57,.197+j*.197,.741,.126,.013,.015)
   }
   if(hero&&s===1){heroDesk();return}
   const offset=hero?.517:rand()*.31-.23
   const style=(station+(s===1?0:5))%7
   const yaw=rand()*.28-.14,screen=pick([0,1,0,-1])
   if(style===3&&!hero)laptop(offset,.27,yaw)
   else monitor(offset,.215,yaw,hero?screen:[3,1,2,0,-1,0,4][style])
   keyboard(offset,.559,false)
   chair(hero?-.55:.12-rand()*.32,1.085+rand()*.21,rand()*.7-.35,false,style%4)
   const hasBooks=!hero&&rand()>.34
   if(hasBooks)books(.423,.76,.167,3+Math.floor(rand()*3))
   else if(!hero&&style===1)pocket(.623,.173,-.05)
   else if(!hero&&style===2)deskLamp(.562,.162)
   if(!hero&&rand()>.35)plant(-.669,.76,.198,.048+rand()*.03)
   else if(!hero&&style===0)deskLamp(-.681,.163)
   if(!hero&&rand()>.47)drink(.381+.022*(style%3),.403+.029*style)
   const angle=rand()*.46-.23
   if(hero)return
   if(style===1)fan(-.62,.41)
   else if(style===2)notebook(-.654,.514,angle,0x904330)
   else if(style===3)briefing(-.63,.528,station)
   else if(style!==5)at(-.631,.765,.523,angle,()=>{
  prop('papers',style%4,()=>{
     B('paint',0xe2d7c5,0,.01,0,.21,.018,.29)
     flat('print'+(style%4),cream,0,.02,0,.209,.288)
  })
   })
  })
 })
}
