// Reusable moulded chair parts. Local +Z is the back of the seat.
import * as T from 'three'
import {flexibleBack,at,shape,fixture,collider,box as B,cyl,flat,rod,face,shade} from './build.js'
const I=new T.Matrix4(), pi=Math.PI
function upholstery(u,v){
 const h=.534*(v-.5),edge=Math.max(0,(Math.abs(h)-.224)/.043)
 const half=.202+.021*v-.019*(1-Math.sqrt(Math.max(0,1-edge*edge)))
 const z=.244+h*.143-.067*u*u-.04*Math.exp(-((h+.107)**2)/.006)
 return new T.Vector3(half*u,.80+h,z)
}
function net(){
 const xyz=[],uv=[],indices=[]
 for(let i=0;i<13;i++)for(let j=0;j<9;j++){
  xyz.push(...upholstery(j/4-1,i/12).toArray());uv.push(j/8,i/12)
  const k=i*9+j
  if(i&&j)indices.push(k-10,k-9,k,k-10,k,k-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals();return g
}
const fabric=net(),contour=[]
for(let i=0;i<16;i++)contour.push(upholstery(-1+i/8,0))
for(let i=0;i<20;i++)contour.push(upholstery(1,i/20))
for(let i=0;i<16;i++)contour.push(upholstery(1-i/8,1))
for(let i=0;i<20;i++)contour.push(upholstery(-1,1-i/20))
const rim=new T.TubeGeometry(new T.CatmullRomCurve3(contour,true),48,.014,6,true)
const fit=new T.TubeGeometry(new T.CatmullRomCurve3([-1,-.5,0,.5,1].map(u=>upholstery(u,.323).add(new T.Vector3(0,0,.023)))),8,.016,6,false)
export function chairBack(executive,variant){
 const edge=executive?0x523122:variant===1?0x989184:0x454448
 flexibleBack(()=>{
  if(executive){
   for(let j=0;j<4;j++)collider('chair-back',0,.55+j*.18,.166+.024*j,.47,.183,.141)
   at(0,.82,.224,0,()=>{
    B('fabric',0x683e2c,0,0,0,.471,.731,.097,.045)
    for(let j=0;j<5;j++)B('fabric',0xa16c49,0,.133*j-.257,-.048,.439,.137,.094,.036)
   },.134)
  }else{
   // Sample the same curved mesh as the seat, including the lumbar bend.
   for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
    const p=upholstery(i*.67,(j+.5)/3)
    collider('chair-back',p.x,p.y,p.z,.147,.18,.049)
   }
   shape(fabric,'weave',variant===2?0x736050:0x514e49,I)
   shape(rim,'paint',edge,I)
   shape(fit,'paint',edge,I)
  }
  // Lumbar yoke, pivot and recline linkage
  for(let s of [-1,1]){
   rod('paint',edge,[0,.521,.264],[s*.15,.7,.226],.014)
   rod('steel',0x82756a,[s*.14,.702,.232],[s*.149,.7,.184],.021)
  }
  rod('paint',edge,[0,.4,.089],[0,.457,.251],.035)
  rod('paint',edge,[0,.452,.253],[0,.596,.262],.032)
  rod('steel',0x938a83,[-.041,.544,.271],[.041,.544,.271],.019)
  if(!executive&&variant===3){
   B('paint',edge,0,1.06,.308,.059,.189,.032)
   B('fabric',0x474747,0,1.176,.25,.271,.122,.108,.038)
   collider('chair-back',0,1.176,.25,.271,.122,.108)
  }
 })
 for(let s of [-1,1])fixture('chair-arm','rubber',0x525254,s*.247,.664,0,.061,.031,.244,.013)
}
export function pocket(x,z,angle){
 at(x,.76,z,angle,()=>{
  // Open-top folded steel paper file and three folios
  B('steel',0x59504a,0,.005,0,.218,.01,.25)
  for(const s of [-1,1])B('steel',0x5d5550,s*.106,.076,0,.005,.142,.25)
  for(let i=0;i<3;i++){
   const h=.202+.018*i
   B('fabric',[0xe4ceb0,0x994637,0x465057][i],.063*(i-1),h/2+.01,0,.055,h,.232)
   B('paint',0xffeed6,.063*(i-1),h/2+.032,0,.04,h-.027,.219)
  }
 })
}
export function fan(x,z){
 at(x,.76,z,-.14,()=>{
  // Fan of finish samples with a common binding post
  for(let i=0;i<6;i++)at(0,.002+i*.004,0,-.68+i*.27,()=>{
    B(i%2?'fabric':'wood',[0xc19060,0x668081,0x683428,0xcab997,0xb88041,0x953a2b][i],0,0,.084,.058,.004,.212)
    B('paint',0xdac8ae,0,.0023,.13,.057,.0005,.012)
  })
  cyl('steel',0xd0a05d,0,.026,0,.008,.006)
 })
}
export function notebook(x,z,angle,color){
 at(x,.76,z,angle,()=>{
  B('fabric',color,0,.018,0,.196,.036,.263,.006)
  B('paint',0xedd6b1,0,.018,.006,.188,.026,.255)
  B('rubber',0x373235,.071,.037,0,.008,.002,.26)
  rod('steel',0xc09461,[-.062,.042,-.086],[.044,.042,.081],.005)
 })
}
export function deskLamp(x,z){
 at(x,.76,z,.48,()=>{
   const col=0x656158
   cyl('steel',col,0,.009,0,.088,.018,.085,18)
   rod('steel',col,[0,.018,0],[-.098,.246,-.016],.01)
   rod('steel',col,[-.098,.246,-.016],[.105,.39,.018],.009)
   rod('paint',0x504e4b,[-.098,.246,-.033],[-.098,.246,.003],.021,12)
   at(.12,.369,.047,.1,()=>{
    cyl('paint',0x455456,0,0,0,.074,.091,.029,18)
    cyl('led',0xf7cf97,0,-.046,0,.066,.003,.066,18)
   },-.44,.38)
 })
}
export function laptop(x,z,a,desk=true){
 at(x,.76,z,a,()=>{
  if(desk)shade(0,0,0,.47,.34)
  B('steel',0xaaa59e,0,.007,0,.321,.014,.221,.006)
  B('rubber',0x433e3b,0,.015,-.033,.286,.003,.107)
  flat('keys',0xefedee,0,.017,-.033,.277,.1)
  B('steel',0x857d70,0,.014,.064,.117,.001,.072)
  at(0,.014,-.108,0,()=>{
   B('steel',0x878180,0,.104,0,.321,.208,.011,.004)
   face('display3',0xcdc0be,0,.106,.006,.303,.182)
  },-.308)
 })
}
export function briefing(x,z,i){
 at(x,.761,z,.037*Math.sin(i*7),()=>{
  for(let s=0;s<3;s++){
   const px=s*.042-.051
   B('paint',0xedd7b6,px,.013,0,.034,.026,.193)
   B('wood',[0x754431,0xbb9066,0x3e3029][s],px,.028,0,.032,.006,.19)
  }
 })
}
