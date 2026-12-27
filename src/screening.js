import {at,box as B,slab as S,rod,cyl,face,block,collider,shade} from './build.js'
import {table,tier,art} from './furniture.js'
import {monitor,chair,plant} from './objects.js'
import {notebook,laptop} from './joinery.js'
import {pinup,linear,roll,proof,packet} from './project.js'
const pi=Math.PI,iron=0x353638,ivory=0xd8d3c7,grey=0x85847d,oak=0xb7875f

function plotter(){
 for(const s of [-1,1]){
  B('steel',iron,.647*s,.119,0,.088,.081,.725)
  B('steel',grey,.647*s,.47,0,.093,.716,.164)
  for(const z of [-.27,.27])rod('rubber',iron,[.647*s-.037,.053,z],[.647*s+.037,.053,z],.053)
  rod('steel',iron,[.636*s,.637,0],[.636*s,.691,.474],.021)
 }
 B('steel',iron,0,.34,-.061,1.39,.096,.091)
 B('paint',ivory,0,.958,0,1.677,.408,.736,.045)
 B('rubber',iron,0,1.127,-.039,1.363,.159,.539,.024)
 for(let j=0;j<4;j++)B('paint',0x535452,0,1.211,j*.041-.243,1.021,.012,.016)
 B('rubber',iron,0,.957,.365,1.374,.128,.047)
 for(let j=0;j<10;j++)rod('steel',grey,[j*.138-.63,.979,.373],[j*.138-.596,.979,.373],.022)
 face('redline',0xfefdf8,0,.729,.407,.953,.508,0,-.086)
 B('fabric',iron,0,.429,.411,1.325,.399,.088)
 rod('steel',grey,[-.68,.65,.453],[.68,.65,.453],.019)
 B('rubber',iron,.731,1.102,.334,.164,.135,.148,.013)
 face('display2',0xffffff,.733,1.104,.411,.125,.081)
 collider('cabinet',0,.95,0,1.68,.49,.771)
 collider('cabinet',0,.417,.095,1.33,.642,.74)
 shade(0,0,0,2.36,1.379)
}
export function printRoom(){
 B('stone',0xaaa9a7,15.95,3.345,31,8.1,.144,12)
 for(let x=12.5;x<20;x+=1.36){
  B('steel',grey,x,3.197,31,.043,.159,11.8)
  for(const z of [26.99,30.76,34.58]){
   B('steel',grey,x,3.121,z,.434,.106,1.71)
   B('led',0xdfefff,x,3.061,z,.369,.02,1.63)
  }
 }
 at(19.36,0,29.125,-pi/2,()=>{
  table(0,0,3.29,.918)
  monitor(-.124,-.151,.05,4);chair(.075,.916,.14)
  packet(-1.07,.049)
  for(let j=0;j<3;j++)roll(1.065,.807,-.19+j*.145)
 })
 pinup(19.87,29.15,-pi/2)
 at(19.301,0,33.728,-pi/2,()=>{plotter();block(0,.052,1.64,.837)})
 at(19.324,0,32.183,-pi/2,()=>{
  S('steel',grey,0,.279,0,.778,.558,.637,.019)
  for(let j=0;j<12;j++){
   const y=.81+(j%5)*.126,x=(j%4)*.157-.233,z=Math.floor(j/4)*.154-.143
   cyl('paint',j%4?ivory:oak,x,y/2,z,.071,y)
   cyl('rubber',iron,x,y+.001,z,.05,.004)
  }
  collider('cabinet',0,.801,0,.655,.473,.489)
 })
 // A0 plan drawers, guillotine rail and paper catch.
 at(15.548,0,31.684,0,()=>{
  S('paint',0x888982,0,.43,0,3.416,.86,1.422)
  B('wood',oak,0,.896,0,3.542,.072,1.51,.017)
  for(const side of [-1,1])for(const x of [-.843,.843])for(let i=0;i<6;i++){
   const y=.143+.128*i
   B('paint',ivory,x,y,.718*side,1.668,.12,.031)
   for(const s of [-1,1])B('steel',iron,x+.477*s,y+.015,side*.744,.236,.026,.036)
   B('paint',0xf3ede2,x,y,.739*side,.165,.052,.009)
  }
  B('rubber',0x275855,.775,.936,0,1.472,.008,1.13)
  proof(.672,-.072,.096,.94)
  for(let j=0;j<4;j++)roll(-.94,.981,-.365+j*.16,.95)
  B('steel',0xb4b7af,.78,.976,.547,1.736,.039,.068)
  B('paint',0xc4512a,1.194,1.009,.547,.122,.091,.092,.021)
  shade(0,0,0,4.41,2.34)
 })
 tier(14.273,36.852,pi,3.316,4,true)
 art(12.023,31.27,pi/2,2.91,1.527,5)
 pinup(15.83,25.124,0,true)
}
// The sliding acoustic partition stays parked against the wall.
// Keep the whole framed opening clear of both panel and pull.
function parkedDoor(x,z,yaw,side,w){
 at(x,0,z,yaw,()=>{
  B('steel',iron,side*w*.5,2.664,0,w*2+.19,.096,.133)
  const u=side*(w+.061)
  B('wood',0x896045,u,1.322,0,w,2.586,.065)
  for(const s of [-1,1])B('steel',grey,u+s*(w*.5-.012),1.322,.037,.024,2.582,.02)
  for(let j=0;j<3;j++)B('fabric',0x696c67,u,.521+j*.802,.037,w-.092,.77,.011)
  const h=u-side*(w*.5-.15)
  rod('steel',ivory,[h,.882,.084],[h,1.272,.084],.014)
  for(const y of [.896,1.261])rod('steel',grey,[h,y,.034],[h,y,.09],.014)
 })
}
export function review(){
 parkedDoor(11.763,39.175,-pi/2,-1,2.09)
 parkedDoor(11.763,47.19,-pi/2,1,2.02)
 parkedDoor(18.56,36.864,pi,1,1.92)
 face('room10',0xffffff,11.79,1.579,43.223,.749,.236,-pi/2)
 B('carpet',0x4c5256,15.98,.004,43.51,8,.008,12.94)
 B('paint',0xbcb6ae,15.96,3.326,43.5,8,.194,13)
 for(let j=0;j<9;j++){
  const z=37.85+j*1.397
  B('fabric',0x9b9993,15.956,3.18,z,8.01,.101,1.375)
  if(j%2===1)for(const x of [13.931,17.933]){
   B('steel',grey,x,3.104,z,2.481,.058,.241)
   B('led',0xffebce,x,3.067,z,2.413,.023,.209)
  }
 }
 for(const s of [-1,1]){
  const x=15.945+s*3.918
  for(let i=0;i<10;i++){
   const z=37.719+i*1.24
   if(s<0&&(z<40.68||z>45.49&&z<48.85))continue
   B('fabric',i%2?0x696963:0x767670,x,1.576,z,.143,3.131,1.208)
   B('wood',oak,x-s*.079,1.569,z+.605,.043,3.05,.024)
   if(i%2===1&&i<9){
    B('steel',iron,x-s*.106,1.9,z,.079,.724,.142,.013)
    cyl('led',0xffdea7,x-s*.164,1.9,z,.043,.626)
   }
  }
 }
 // Narrow training tables in pairs with an uninterrupted central aisle.
 for(let i=0;i<3;i++)for(const s of [-1,1]){
  const x=15.945+s*1.94,z=40.673+2.041*i
  table(x,z,2.238,.715,.76,0xbc885e)
  B('paint',0x4b5455,x,.525,z+.261,2.036,.342,.031)
  for(const k of [-1,1]){
   const u=x+k*.52
   chair(u,z-.723+Math.sin(i+k)*.064,pi+.092*k*s,false,2)
   if(i===1&&s===k)laptop(u,z,pi-.092)
   else if(i+k!==0&&s===1)packet(u,z,pi+.04)
   else if(i===0||k>0)notebook(u,z,-.041,0x824331)
  }
 }
 for(let j=0;j<32;j++)B('wood',j%2?oak:0xac794d,12.224+.24*j,1.612,49.844,.233,3.224,.13)
 B('rubber',iron,15.94,1.804,49.681,3.634,2.076,.133,.018)
 face('proposal',0xffffff,15.94,1.804,49.61,3.537,1.989,pi)
 B('steel',iron,15.94,2.902,49.672,.685,.078,.119)
 rod('rubber',0x131518,[15.94,2.902,49.646],[15.94,2.902,49.579],.033)
 S('wood',0x784730,15.94,.324,49.37,4.43,.648,.656,.018)
 for(let j=0;j<6;j++)B('wood',oak,14.109+j*.732,.362,49.034,.724,.549,.03)
 table(17.826,47.243,1.637,.835)
 laptop(17.719,47.233,0)
 packet(18.317,47.184,.133)
 plant(13.101,0,49.072,.283)
 pinup(14.837,37.124,0)
}
