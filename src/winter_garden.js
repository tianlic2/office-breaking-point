import * as T from 'three'
import {at,box as B,slab as S,collider,rod,cyl,shade,shape,prop,pick,rand,block} from './build.js'
import {sofa,table} from './furniture.js'
import {proof,packet,linear} from './project.js'
import {plant,chair} from './objects.js'
import {glass,coffeeCap} from './stationery.js'
import {notebook,laptop} from './joinery.js'

const pi=Math.PI,black=0x302926,cream=0xefdabb,brass=0xc88f54,walnut=0x814631,oak=0xb57849,moss=0x254744
const leaf=new T.BufferGeometry()
leaf.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.21,.11,.33,0,.046,.36,.21,.11,.33,-.18,.1,.65,0,.034,.68,.18,.1,.65,0,-.11,1],3))
leaf.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,.33,.5,.33,1,.33,0,.66,.5,.66,1,.66,.5,1],2))
leaf.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);leaf.computeVertexNormals()
const tint=[0x4e6731,0x365332,0x8f9844,0x698236,0x889946]
function spray(x,y,z,k){
 for(let i=0;i<11;i++){
  const s=k*(.52+.58*rand())
  at(x,y,z,2.4*i+rand()*.28,()=>shape(leaf,'leaf',pick(tint),new T.Matrix4().makeScale(s,s,s)),.42-rand()*1.29,rand()-.5)
 }
}
function grove(x,z,turn){
 at(x,0,z,turn,()=>{
  S('stone',0xc6af95,0,.259,0,3.58,.518,1.22,.064)
  B('rubber',0x33251d,0,.521,0,3.38,.015,1.06,.007)
  for(const s of [-1,1]){
   S('wood',0x764934,0,.22,s*.814,3.46,.429,.397,.033,'sofa')
   for(let j=0;j<6;j++)B('wood',j%2?0xc18249:0xb17643,0,.449,s*(.622+j*.074),3.591,.048,.066,.008)
   B('led',0xffad59,0,.378,s*1.015,3.375,.017,.011)
  }
  shade(0,0,0,5.32,3.73)
  for(let i=0;i<17;i++)spray(-1.49+3*rand(),.561,rand()*.8-.4,.21+.19*rand())
  for(const s of [-1,1]){
   const x=s*.817
   rod('wood',0x5a4736,[x,.52,0],[x+.097,1.34,.08],.066,10)
   for(let j=0;j<7;j++){
    const t=j*2.398+s
    const end=[x+.58*Math.sin(t),1.83+.72*rand(),.73*Math.cos(t)]
    const mid=[x+.09+.22*Math.sin(t),1.53+j*.079,.29*Math.cos(t)]
    rod('wood',0x60442f,[x+.08,1.214,.067],mid,.029)
    rod('wood',0x72523d,mid,end,.016)
    for(let n=0;n<4;n++){
     const a=n*1.57+t,tip=[end[0]+.306*Math.cos(a),end[1]+rand()*.31,end[2]+.278*Math.sin(a)]
     rod('wood',0x604632,end,tip,.007,5)
     spray(...tip,.221+rand()*.099)
    }
   }
  }
 })
}
function pendant(x,z,h,r){
 rod('rubber',black,[x,3.38,z],[x,h,z],.008)
 cyl('steel',brass,x,h+.14,z,.045,.272)
 cyl('steel',0xa5572f,x,h,z,r,.227,r*.37,28)
 cyl('led',0xffce84,x,h-.117,z,r*.945,.014,r*.92,28)
 cyl('steel',brass,x,h-.108,z,r*1.01,.022,r,28)
 collider('lamp',x,h,z,1.85*r,.245,1.85*r)
}
export function garden(){
 for(let i=0;i<33;i++){
  const x=-9.769+i*.326
  B('wood',i%3?0x94603f:0xb3825c,x,3.293,37.52,.069,.198,24.875)
  if(i%6===2)for(const z of [27.81,32.96,38.11,43.26,48.41])B('led',0xffdda2,x,3.184,z,.043,.02,2.37)
 }
 grove(-4.87,30.29,0)
 // Small stand-up huddle and laptop touchdown positions by the window.
 table(-4.994,27.115,3.73,.954)
 for(let i=0;i<3;i++)chair(-6.21+1.21*i,27.98,.062*i)
 laptop(-5.91,27.064,.042)
 proof(-4.934,27.11,-.024)
 packet(-3.966,27.131)
 table(-3.188,35.019,1.181,3.118)
 for(const s of [-1,1])for(let j=0;j<2;j++)chair(-3.188+s*.94,34.38+j*1.3,s*pi/2+.048*j)
 proof(-3.168,35.074,pi/2);laptop(-3.283,34.011,-pi/2)
 notebook(-3.21,36.087,.119,moss)
 at(-3.188,0,35,pi/2,()=>linear(0,0,2.35))
 for(let i=0;i<4;i++)plant(-9.14,0,28.75+i*2.34,.259+i*.034)
 sofa(-6.824,35.774,pi/2);sofa(-6.824,33.296,pi/2)
 for(const z of [33.39,35.61]){
  table(-5.44,z,.778,1.136,.429)
  plant(-5.43,.429,z,.107)
  pendant(-6.21,z,2.384,.241)
 }
 plant(-8.56,0,26.18,.323)
}
function machine(){
 for(const x of [-.39,.39])for(const z of [-.19,.19])cyl('rubber',black,x,.033,z,.042,.065)
 B('steel',0xa5937a,0,.287,-.253,.855,.36,.028,.013)
 B('steel',black,0,.287,-.269,.804,.315,.012)
 for(let j=-5;j<=5;j++)B('steel',0x746b5d,0,.287+j*.026,-.278,.778,.009,.009)
 rod('steel',brass,[0,.282,-.276],[0,.282,-.301],.114,28)
 rod('paint',moss,[0,.282,-.302],[0,.282,-.307],.101,28)

 rod('steel',brass,[-.04,.315,-.311],[.04,.315,-.311],.006)
 rod('steel',brass,[-.04,.275,-.311],[.014,.275,-.311],.006)
 rod('steel',brass,[.04,.319,-.311],[.04,.222,-.311],.006)
 B('paint',0xb45233,0,.303,0,.941,.507,.509,.049)
 B('steel',black,0,.238,.161,.842,.337,.341,.027)
 B('steel',0xaca59b,0,.427,.281,.958,.141,.227,.032)
 B('steel',brass,0,.543,0,.931,.032,.547)
 for(let i=-1;i<2;i++){
  const x=i*.276
  cyl('steel',0xc5bab1,x,.322,.315,.066,.073)
  rod('rubber',black,[x,.308,.339],[x-.161,.299,.495],.018)
  cyl('paint',cream,x,.153,.359,.054,.078,.063)
  B('led',0x85a996,x,.433,.397,.069,.017,.007)
  for(let j=0;j<2;j++)cyl('paint',cream,x+j*.122,.604,.046,.055,.106,.042)
 }
 B('steel',0x938270,0,.086,.303,.916,.061,.32)
 for(let i=0;i<30;i++)B('steel',black,i*.028-.409,.119,.319,.009,.003,.262)
 collider('cabinet',0,.294,.089,.951,.584,.67)
}
// Oak-backed, non-rolling chairs. Render, collision and contact shadows
// share the same local origin as the desk chairs.
function lunchChair(x,z,yaw){
 at(x,0,z,yaw,()=>prop('chair','canteen',()=>{
  block(0,0,.49,.49)
  B('wood',oak,0,.418,0,.468,.047,.46,.023)
  B('fabric',moss,0,.458,-.018,.455,.066,.414,.032)
  for(const s of [-1,1]){
   for(const k of [-1,1]){
    rod('steel',black,[s*.214,.014,k*.208],[s*.173,.419,k*.156],.016,10)
    cyl('rubber',black,s*.214,.012,k*.208,.021,.024)
   }
   rod('steel',black,[s*.178,.381,.156],[s*.178,.807,.247],.015)
  }
  at(0,.755,.219,0,()=>{
   B('wood',oak,0,0,0,.468,.217,.04,.02)
   B('fabric',moss,0,-.004,-.026,.423,.171,.031,.015)
  },.173)
 }))
}
function lunchBox(x,z,a){
 at(x,.76,z,a,()=>{
  B('paint',0xddd5be,0,.034,0,.22,.068,.154,.019)
  B('paint',moss,0,.074,0,.226,.021,.166,.01)
  B('rubber',0xc7aa79,0,.086,0,.039,.006,.168)
  for(const d of [-1,1])rod('wood',walnut,[-.109,.008,.112+.006*d],[.09,.008,.112+.006*d],.004,8)
 })
}
export function coffee(){
 // Sink and appliances share the service wall. The two passages remain open.
 at(.548,0,44.468,-pi/2,()=>{
  S('wood',walnut,0,.447,0,3.825,.894,.653)
  B('stone',cream,0,.919,0,3.924,.05,.715)
  for(let i=0;i<6;i++){
   const x=i*.632-1.58
   B('paint',moss,x,.465,.333,.624,.783,.033,.008)
   B('steel',brass,x,.813,.357,.254,.021,.023)
   B('wood',oak,x,2,-.106,.624,.728,.395)
   B('steel',black,x,1.696,.096,.129,.017,.016)
  }
  collider('cabinet',0,2,-.11,3.79,.75,.42)
  B('led',0xffdeb1,0,1.619,.042,3.768,.014,.044)
  at(-1.25,.944,-.096,0,machine)
  B('steel',0x908779,-.075,.951,.027,.676,.014,.414,.006)
  B('steel',0x484849,-.075,.96,.027,.596,.006,.33)
  rod('steel',0xbfb5a6,[-.074,.945,-.225],[-.074,1.314,-.225],.021)
  rod('steel',0xbfb5a6,[-.074,1.296,-.225],[-.074,1.296,.027],.021)
  rod('steel',0xbfb5a6,[-.074,1.296,.019],[-.074,1.24,.019],.022)
  B('paint',0xe1d5c5,1.341,1.128,-.048,.578,.368,.447,.024)
  B('rubber',black,1.278,1.13,.181,.418,.295,.023,.01)
  B('steel',0x747b74,1.263,1.13,.195,.327,.186,.009)
  for(const y of [1.072,1.21])rod('steel',black,[1.552,y,.175],[1.552,y,.21],.046,16)
  for(let j=0;j<3;j++)at(.439+j*.164,.945,.079,0,()=>prop('cup','roast',()=>{
   cyl('paint',cream,0,.068,0,.036,.136,.047);cyl('rubber',black,0,.14,0,.049,.018);coffeeCap()
  }))
 })
 // Communal table replaces the staffed bar. Leave a clear path around both ends.
 table(-4.177,44.69,1.36,4.38,.76,0xbc865c)
 for(let i=0;i<4;i++){
  for(const s of [-1,1])lunchChair(-4.177+1.04*s,43.116+i*1.056,s*pi/2+.133*Math.sin(i+s))
  if(i!==1)at(-4.177,.761,43.116+i*1.056,0,()=>glass(i%2?.37:-.31,.263))
  if(i!==3)pendant(-4.177,43.287+i*1.391,2.326,.193)
 }
 lunchBox(-4.577,44.38,.158)
 lunchBox(-3.801,45.519,-1.47)
 plant(-4.18,.76,44.924,.126)
 // A few window seats for lunch breaks.
 at(-9.19,0,43.72,pi/2,()=>{
  table(0,0,5.77,.713)
  for(let i=0;i<4;i++)lunchChair(-2.095+i*1.357,.772,.073*i)
  at(.42,.76,0,0,()=>glass(-.072,.031))
  laptop(-1.88,-.041,.06)
  lunchBox(1.87,.023,-.036)
 })
 for(let i=0;i<3;i++)plant(-7.95+i*3.06,0,49.132,.292+.022*i)
}
