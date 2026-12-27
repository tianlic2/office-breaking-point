import {prop} from './build.js'
import * as T from 'three'
import {at,box as B,cyl,rod,flat,face,shape,oval} from './build.js'
import {surface,basic,paint} from './materials.js'
const tau=Math.PI*2,I=new T.Matrix4()
const brass=0xdeb06b,graphite=0x454448
function polygon(points){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2))
 g.computeVertexNormals()
 return g
}
function edge(x,y,z,r,thick,material='steel',color=brass){
 at(x,y,z,0,()=>shape(new T.TorusGeometry(r,thick,6,28),material,color,I),Math.PI/2)
}
export function finishes(){
 let seed=97815
 const hash=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const grain=paint(512,512,(g,w,h)=>{
  g.fillStyle='#ebebeb';g.fillRect(0,0,w,h)
  for(let i=0;i<56000;i++){
   const v=150+hash()*102
   g.fillStyle='rgba('+v+','+v+','+v+',.56)'
   g.beginPath();g.ellipse(hash()*w,hash()*h,1.5+hash(),.48+hash(),hash()*3.14,0,tau);g.fill()
  }
 })
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 surface('hide',.56,.04,{map:grain,roughnessMap:grain,bumpMap:grain,bumpScale:.00021}).userData.tile=.215
 surface('gilt',.26,.56,{emissive:0x733808,emissiveIntensity:.17})
 surface('lip',.25,.02,{emissive:0xfb7002,emissiveIntensity:.9})
 surface('water',.19,.06,{transparent:true,depthWrite:false,opacity:.24,side:T.DoubleSide})
 surface('flap',.68,0,{side:T.DoubleSide,map:grain})
 const veins=paint(256,512,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,w,0)
  for(const [n,c] of [[0,'#e4edab'],[.33,'#f7f6de'],[.497,'#aabd82'],[.51,'#f7ffd0'],[.78,'#d0dba8'],[1,'#ffd381']])grad.addColorStop(n,c)
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  for(let i=0;i<16;i++)for(let s of [-1,1]){
    g.strokeStyle='#a5b077aa';g.lineWidth=1.8
    const y=h-i*31+hash()*8
    g.beginPath();g.moveTo(128,y);g.quadraticCurveTo(128+s*70,y-13,128+s*127,y-74);g.stroke()
  }
 })
 surface('leaf',.38,0,{map:veins,side:T.DoubleSide,bumpMap:veins,bumpScale:.0002,emissive:0x1e2608,emissiveIntensity:.36})
 basic('page',paint(960,128,g=>{
  g.fillStyle='#deceb2';g.fillRect(0,0,960,128)
  for(let i=0;i<120;i++){
   g.fillStyle='rgba(55,29,10,'+hash()*.36+')';g.fillRect(hash()*65,hash()*128,930,.9)
  }
 }))
 basic('note',paint(384,340,g=>{
  g.fillStyle='#f8d98d';g.fillRect(0,0,384,340)
  g.fillStyle='#3e4858';g.font='38px sans-serif';g.fillText('19:30   /   06 厅',46,132)
  g.font='italic 39px serif';g.fillText('记得准时！',61,214)
  g.strokeStyle='#b34024';g.lineWidth=5;g.beginPath();g.moveTo(43,154);g.lineTo(156,147);g.stroke()
 }))
 basic('phone',paint(288,588,g=>drawPhone(g,"17:57")))
 basic('pad',paint(512,512,g=>{
   g.strokeStyle='#deb484';g.lineWidth=1.8;g.setLineDash([6,5])
   g.strokeRect(11,12,490,488)
   g.font='20px serif';g.fillStyle='#c99860';g.fillText('F O R M     /     1 8',51,447)
 }),{transparent:true,depthWrite:false})
}
export function journal(){
 B('hide',0x874129,0,.005,0,.218,.009,.28,.004)
 B('paint',0xf2d4a8,0,.023,.001,.208,.029,.274,.005)
 face('page',0xc1aca0,0,.023,.1385,.203,.028)
 B('hide',0x73442d,0,.041,0,.217,.009,.28,.004)
 flat('pad',0xf7c284,0,.0457,0,.214,.274)
 B('fabric',0x3a211d,.084,.047,0,.01,.003,.281)
 B('hide',0x5b3428,-.106,.024,0,.012,.041,.277,.005)
 B('paint',0xeac05a,.112,.02,.067,.021,.001,.04)
 at(-.039,.02,.141,.16,()=>B('fabric',0x9f3728,0,0,0,.011,.001,.027))
}
export function invitation(){
 B('fabric',0x8a2822,0,.003,0,.196,.005,.111)
 // Folded corners and raised flap
 shape(polygon([[-.098,.005,-.055],[.098,.005,-.055],[0,.069,-.091]]),'flap',0xbd4237,I)
 shape(polygon([[-.098,.006,-.055],[-.098,.008,.055],[.038,.007,.055]]),'flap',0xba4238,I)
 shape(polygon([[.098,.006,-.055],[.098,.008,.055],[-.038,.007,.055]]),'flap',0xd15043,I)
 shape(polygon([[-.098,.009,.055],[.098,.009,.055],[0,.014,-.024]]),'flap',0xb4352d,I)
}
export function phone(x,z){
 at(x,.76,z,-.126,()=>{
  B('steel',0xb79970,0,.006,0,.078,.012,.156,.0059)
  B('rubber',0x202024,0,.012,0,.076,.003,.154,.0014)
  flat('phone',0xb9b7b3,0,.0137,0,.069,.143)
  B('rubber',0x0e1014,0,.014,-.066,.024,.001,.005)
 })
}
export function clipTray(){
 at(-.155,.76,.331,.056,()=>{
  B('hide',graphite,0,.003,0,.112,.006,.073,.002)
  for(let s of [-1,1]){
   B('paint',graphite,.054*s,.012,0,.005,.023,.073)
   B('paint',graphite,0,.012,.035*s,.109,.023,.005)
  }
  for(let i=0;i<6;i++)at((i%3-1)*.027,.016+i*.001,Math.floor(i/3)*.026-.014,i*1.28,()=>{
    B('steel',0x322b27,0,0,0,.014,.012,.011)
    for(let s of [-1,1]){
     rod('gilt',brass,[s*.006,.002,.005],[s*.004,.016,.008],.0007)
     rod('gilt',brass,[s*.004,.016,.008],[0,.017,.009],.0007)
    }
  })
 })
}
export function folder(){
 B('hide',0xb3422b,0,.047,.079,.323,.008,.218,.003)
 B('hide',0x86271a,.16,.027,.077,.006,.042,.218)
 flat('pad',0xdc8554,0,.0512,.079,.32,.214)
 for(let i=0;i<7;i++)B('paint',i%2?0xdbcbb1:0xe4dece,.001,.013+i*.004,.174+Math.sin(i)*.003,.296,.0035,.015)
 cyl('gilt',brass,-.032,.054,.021,.017,.005,.017,32)
 edge(-.032,.056,.021,.015,.001,'gilt',0xf5da9d)
 cyl('steel',0x472e25,-.032,.057,.021,.004,.002)
 rod('fabric',0xdeab77,[-.032,.056,.021],[-.124,.052,-.029],.00091)
 for(let i=0;i<3;i++)B('paint',[0xdb7432,0xebc46c,0x83a69a][i],.153,.02+i*.006,-.133+i*.048,.037,.001,.038)

}
export function glass(x,z){
 at(x,0,z,0,()=>{
  prop('tumbler',0,()=>{
   cyl('water',0xbacdda,0,.073,0,.035,.14,.038,20)
   cyl('water',0x8c9da4,0,.047,0,.034,.079,.036,20)
   edge(0,.143,0,.0376,.0013,'steel',0xe6dccc)
   cyl('steel',0x6b6760,0,.003,0,.035,.004,.035,20)
  })
 })
}
export function coffeeCap(){
 edge(0,.149,0,.044,.0015,'paint',0x564740)
 edge(0,.132,0,.049,.0011,'paint',0x685448)
 oval('rubber',0x120e10,.002,.15,.033,.008,.001,.003)
 for(let j=0;j<29;j++){
  const a=j/29*tau
  rod('fabric',0x99693f,[.041*Math.sin(a),.032,.041*Math.cos(a)],[.045*Math.sin(a),.093,.045*Math.cos(a)],.00071,4)
 }
}

export function drawPhone(g,label){
 g.save()

  const grd=g.createLinearGradient(0,0,200,588)
  grd.addColorStop(0,'#1e2834');grd.addColorStop(.65,'#46556a');grd.addColorStop(1,'#b37054')
  g.fillStyle=grd;g.fillRect(0,0,288,588)
  g.fillStyle='#e5e7e9';g.font='52px Helvetica';g.textAlign='center';g.fillText(label,144,136)
  g.fillStyle='#f8ebd622';g.fillRect(14,211,260,80)
  g.font='21px sans-serif';g.fillStyle='#eee';g.fillText('电影提醒    19:30',137,258)
  g.fillRect(113,568,62,4)
 g.restore()
}
