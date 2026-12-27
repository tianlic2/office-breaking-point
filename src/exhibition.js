import {at,box as B,slab as S,shade,face,collider,pick,rand} from './build.js'
import {table,art,maquette} from './furniture.js'
import {chair,plant,bench} from './objects.js'
import {notebook,laptop} from './joinery.js'
import {linear,proof,pinup,roll,packet} from './project.js'

const pi=Math.PI,oak=0xc68a53,walnut=0x754128,gold=0xdfab61,iron=0x2e3235,
 paper=0xf1e0c6,ink=0x1e4646,clay=0xb24425


export function studio(){
 B('carpet',0x575553,6.44,.003,32,10.89,.006,13.84)
 B('stone',0xccc4b7,6.44,3.35,32,10.88,.14,13.93)
 for(let j=0;j<9;j++){
  const x=1.53+j*1.216
  B('paint',0xbeb6ac,x,3.261,32,1.204,.043,13.86)
  if(j===1||j===7)for(const z of [28.2,34.18]){
   B('steel',0x847f77,x,3.219,z,.48,.043,1.68)
   for(let k=0;k<14;k++)B('paint',0xd6cec1,x,3.193,z-.757+k*.116,.433,.023,.071)
  }
 }
 pinup(5.03,25.119,0)
 art(8.79,25.125,0,2.74,1.52,3)
 pinup(6.31,38.876,pi,true)
 // One model and an active drawing set on the team's standing review bench.
 table(6.13,26.855,4.13,1.19,.914,0xb89167)
 maquette(5.27,26.855,0,.914)
 collider('cabinet',5.27,1.125,26.855,1.635,.42,.866)
 proof(6.874,26.81,.057,.914)
 for(let j=0;j<3;j++)at(7.58+j*.126,0,26.91,pi/2,()=>roll(0,.96,0))
 linear(6.13,26.86,3.42)
 for(const z of [31.93,36.35]){
  for(const x of [3.56,5.36,7.16,8.96])bench(x,z)
  for(const x of [4.46,8.06])linear(x,z,3.33)
 }
 for(const z of [31,32.89])art(11.77,z,-pi/2,1.44,1.02,z>32?4:2)
 for(const x of [3.064,9.73])plant(x,0,25.8,.278)
}

function swatch(x,y,z,j){
 at(x,y,z,0,()=>{
  const layer=['wood','stone','fabric'][j%3]
  B('paint',0x42413b,0,.006,0,.41,.012,.313)
  for(let k=0;k<3;k++)B(layer,[[oak,walnut,0x593d32],[0xd5d0c5,0x999897,0x4e544d],[ink,0x99523c,0xc4b59a]][j%3][k],k*.13-.13,.027,-.028,.121,.031,.227)
  B('paint',paper,0,.014,.119,.34,.004,.033)
 })
}
const covers=[0xb05b36,0x14373c,0x44635e,0x202e46,0xc8bbaa,0xdfac65,0x77514e,0x938873,paper]
function collection(x,n){
 let cursor=x
 for(let i=0;i<n;){
  const count=Math.min(n-i,1+Math.floor(rand()*4)),col=pick(covers)
  const h=.207+.123*rand(),w=.038+.02*rand(),z=.503+.045*rand()
  const foil=covers.indexOf(col)%4===0?ink:0xeddcb2
  for(let k=0;k<count;k++,i++){
   const u=cursor+w/2
   B('fabric',col,u,h/2,z-.12,w-.002,h,.24)
   B('paint',foil,u,h*.773,z+.001,w*.68,.007,.003)
   if(k===0||count>2)B('paint',foil,u,h*.155,z+.001,w*.45,.018,.003)
   cursor+=w
  }
 }
}
function stack(x,z,yaw,rows){
 at(x,0,z,yaw,()=>{
  const w=2.66,h=rows*.383+.205
  S('wood',ink,0,h/2,0,w,h,.489)
  for(const s of [-1,1]){
   for(let j=-1;j<=1;j++)B('wood',walnut,j*1.312,h/2,s*.271,.045,h,.594)
   for(let j=0;j<=rows;j++){
    const y=.142+.383*j
    B('wood',oak,0,y,s*.405,w,.038,.332)
    B('steel',gold,0,y,s*.575,w,.017,.012)
    if(j===rows)continue
    at(0,y+.02,0,s===1?0:pi,()=>{
     for(const x of [-1.278,.037]){
      let n=9+Math.floor(rand()*7)
      collection(x,n)
      for(let k=0;k<2+j%3;k++)B('fabric',pick([walnut,0xb66b47,ink,paper]),x+1.041,.026+k*.05,.432,.296,.045,.233)
     }
    })
   }
  }
  for(const side of [-1,1]){
   collider('cabinet',0,h/2,side*.41,w,h,.33);at(0,0,side*.41,0,()=>S('wood',walnut,0,.059,0,w,.118,.33))
   if(rows===6)B('led',0xffcc71,0,h-.107,.517*side,w-.06,.016,.016)
  }
  shade(0,0,0,4,2.05)
 })
}
export function samples(){
 face('room11',0xffffff,4.083,1.567,38.898,.716,.227,pi)
 B('stone',0xb59a80,6.45,3.314,44.5,10.9,.221,11)
 for(let i=0;i<6;i++){
  B('wood',walnut,6.4,3.156,39.42+i*2,10.87,.144,.25)
  B('led',0xfff1d6,6.4,3.078,39.42+i*2,9.82,.017,.038)
 }
 // Supplier binders opposite the full-size finish panels.
 for(const x of [3.42,8.77])stack(x,42.27,pi/2,5)
 stack(6.18,40.02,0,3)
 for(let j=0;j<3;j++)at(3.13+j*3.19,0,49.485,pi,()=>{
  S('wood',walnut,0,.406,0,3.131,.812,.708)
  S('fabric',0x57544f,0,1.665,-.201,3.131,1.702,.173)
  for(let k=0;k<5;k++){
   const x=(k-2)*.611
   B('wood',oak,x,.444,.361,.602,.703,.034)
   B('steel',iron,x,.698,.388,.197,.019,.03)
   const mat=['wood','stone','fabric'][j]
   const col=[[0x805138,0xc59c6e,0xdfbe90,0x5c3428,0xaa7343],[0xc6baa8,0x9b9994,0x5f6669,0xe8d5bd,0x7e6d60],[0x566673,0x806245,0xb36046,0xcbb889,ink]][j][k]
   B(mat,col,x,1.779,-.075,.542,1.216,.065)
   B('paint',paper,x,1.039,-.085,.198,.075,.026)
   if(j===0)for(let n=0;n<5;n++)B('wood',col,x-.207+n*.104,1.781,-.04,.096,1.209,.022)
  }
  B('steel',iron,0,2.537,-.055,3.16,.048,.485)
  B('led',0xfff1da,0,2.503,.146,3.11,.022,.038)
 })
 table(6.14,46.11,5.78,1.23,.76,0xb88052)
 for(let i=0;i<4;i++){
  const x=4.13+i*1.36
  chair(x,45.11,pi+.059*i,false,0);chair(x,47.128,-.058*i,false,1)
  swatch(x+.08,.76,46.31,i)
  if(i===1)proof(x,45.84,.02)
  else if(i===2)laptop(x,45.77,pi)
  else packet(x,45.77,.048)
  if(i!==2)notebook(x-.441,46.391,-.091,ink)
 }
 linear(6.14,46.11,4.8)
 plant(1.64,0,44.4,.273);plant(11.08,0,49.31,.262)
}
