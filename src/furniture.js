import {glass} from './stationery.js'
import {laptop,briefing} from './joinery.js'
import {workDetails} from './studio.js'
import {prop,at,fixture,collider,box as B,slab as S,cyl,block,face,flat,glow,shade,rand,pick,oval,rod} from './build.js'
import {bench,plant,chair,lamp,books,monitor} from './objects.js'
const pi=Math.PI,oak=0xc98d5f,walnut=0x955c41,iron=0x494443,ink=0x242127,cream=0xe5dfd2
export function furnish(){
 for(const z of [-16.74,-12.86,-9,-5.08,2.41,6.36,14.35,18.38,22.37]){
   for(let i=0;i<4;i++)bench(-1.94-i*1.8,z,!i&&z===6.36)
 }
 for(let z=-18;z<=24;z+=8)plant(-9.15,0,z+1.36,.264)
 rooms();reception();workDetails()
 for(const x of [.018,2.99])plant(x,.015,-23.49,.181)
}
export function table(x,z,w,d,h=.76,col=oak){
 S('wood',col,x,h-.035,z,w,.07,d,.015,'desk')
 for(let i of [-1,1])for(let j of [-1,1]){
  fixture('desk-leg','steel',iron,x+i*(w/2-.122),h*.46,z+j*(d/2-.111),.068,h*.92,.073)
 }
 shade(x,0,z,w*1.48,d*1.55)
}
export function tier(x,z,dir,w,n=4,archive=false){
 at(x,0,z,dir,()=>{
  const h=.436*n+.09
  S('wood',walnut,0,h/2,0,w,h,.08)
  for(const s of [-1,1])B('wood',walnut,s*(w/2-.025),h/2,.205,.054,h,.49)
  for(let j=0;j<=n;j++){
   const y=.067+j*.436
   B('wood',oak,0,y,.212,w,.044,.471)
   if(j===n)continue
   for(let k=0;k<Math.floor(w/.67);k++){
    const a=-w/2+.085+k*.663
    if(!archive&&rand()>.33)books(a,y+.023,.23,5+Math.floor(rand()*4))
    else{
     const col=pick([0xb19269,0xae8259,0xaba495])
     B('fabric',col,a+.28,y+.188,.231,.548,.331,.388)
     B('paint',col,a+.28,y+.347,.231,.569,.049,.404)
     B('rubber',iron,a+.28,y+.202,.429,.123,.026,.008)
     B('paint',cream,a+.128,y+.204,.43,.095,.067,.005)
    }
   }
  }
  collider('cabinet',0,h/2,.213,w,h,.42)
  block(0,.213,w,.467);shade(0,0,.2,w*1.5,1.32)
 })
}
export function art(x,z,dir,w,h,i=0){
 at(x,1.6,z,dir,()=>{
  B('steel',ink,0,0,0,w+.08,h+.08,.065)
  B('paint',cream,0,0,.037,w,h,.013)
  face('print'+i,0xe6dacc,0,0,.045,w*.9,h*.86)
 })
}
function pendant(x,z,w){
 for(const s of [-1,1])rod('steel',iron,[x+s*w*.32,3.16,z],[x+s*w*.32,2.25,z],.006)
 B('steel',0x755138,x,2.226,z,w,.082,.112,.017)
 collider('lamp',x,2.209,z,w,.085,.112)
 B('led',0xffd995,x,2.179,z,w-.047,.018,.076)
 glow(x,2.176,z,.92,.47,0xff9854)
}
function conference(z,n,back){
 table(6.74,z,1.52,n*.81,.76,walnut)
 for(let i=0;i<n;i++){
  const pos=z+(i-(n-1)/2)*.82
  for(const s of [-1,1]){
   chair(6.74+s*1.11,pos,-s*pi/2+rand()*.18-.09)
   at(6.74+s*.486,.761,pos,-s*pi/2+.118*Math.sin(i*4.25+s),()=>{
    if(i===1&&s<0){
     at(0,-.76,0,0,()=>laptop(0,0,.08,false))
    }else{
    if(i===0&&s===1)at(0,-.76,0,0,()=>briefing(0,0,4))
    else{
  prop('papers','meeting'+(i+(s<0?1:0))%4,()=>{
     B('paint',cream,0,.006,0,.21,.011,.297)
     flat('print'+(i+(s<0?1:0))%4,cream,0,.012,0,.208,.296)
     rod('paint',s<0?0x763820:iron,[-.074,.017,-.096],[.037,.017,.071],.005)
  })
    }
    }
    if((i+s+4)%3!==0){
      glass(.225,.057)
      rand() // shadow now follows the tumbler
    }else{
      // Clear some place settings without shifting the seeded chair layout.
      rand()
    }
   })
  }
  if(i%2===0)B('steel',iron,6.74,.765,pos,.13,.01,.315)
 }
 chair(6.74,z+n*.405+.36,0,true)
 art(6.73,back+(n===4?6.89:8.89),pi,3.37,1.48,n===4?3:2)
 for(const s of [-1,1]){
  B('steel',iron,6.74+s*.724,.663,z,.03,.07,n*.81-.23)
 }

 B('paint',ink,6.74,1.51,back+.136,2.86,1.66,.089,.026)
 face(n===4?'display4':'display3',0xe0dcce,6.74,1.51,back+.182,2.797,1.594)
 B('wood',walnut,6.74,.307,back+.325,3.21,.531,.444)
 collider('cabinet',6.74,.307,back+.325,3.21,.531,.444)
 block(6.74,back+.325,3.21,.444,.573)
 for(const s of [-1,1]){
  plant(6.74+s*2.31,0,back+.71,.269)
  pendant(6.74,z+s*.84,1.37)
 }
}
export function sofa(x,z,dir){
 at(x,0,z,dir,()=>{
  S('fabric',0x704d37,0,.251,0,2.25,.318,.845,.064,'sofa')
  for(let s of [-1,1]){
   fixture('sofa','fabric',0xb78052,s*.492,.421,.08,.978,.169,.694,.067)
   fixture('sofa','fabric',0x98613b,s*.486,.67,-.284,.962,.55,.25,.09)
   fixture('sofa','fabric',0x99603c,s*1.047,.46,0,.162,.39,.862,.058)
   for(let k of [-1,1])cyl('steel',ink,s*.968,.09,k*.29,.035,.18)
  }
  shade(0,0,0,3.37,1.57)
 })
}
function boss(z,large){
 const x=6.79
 table(x,z,2.38,.918,.76,walnut)
 B('wood',walnut,x,.412,z-.354,2.09,.465,.064)
 chair(x,z+.951,.19,true)
 chair(x-.6,z-.934,pi+.24);chair(x+.55,z-.989,pi-.22)
 lamp(x+.815,.76,z-.083)
 monitor(x-.466,z-.184,.17,1,true)
 B('fabric',0x573423,x,.768,z+.134,.598,.017,.397,.006)
 flat('print1',cream,x,.778,z+.133,.295,.206)
 tier(x,z+2.16,pi,4.73,5)
 plant(x-2.4,0,z+1.41,.245)
 plant(x+2.31,0,z-1.57,.281)
 if(large){
  art(x,12.11,0,3.3,1.73,2)
  sofa(x,13.32,0);table(x,14.68,1.5,.65,.43)
  sofa(x,16.07,pi);pendant(x,14.7,2.04)
  B('fabric',0x493c37,x,.005,14.68,4,.01,4)
  lamp(5.01,.57,13.47);table(5.01,13.47,.54,.55,.57)
 }else art(x,.11,0,2.81,1.51,1)
}
function copier(x,z,a){
 at(x,0,z,a,()=>{
  S('paint',0xcfc9ba,0,.482,0,.792,.898,.724,.028)
  for(let j=0;j<3;j++){
   B('paint',cream,0,.19+j*.192,.365,.757,.185,.033)
   B('paint',iron,0,.22+j*.192,.382,.272,.036,.014)
  }
  B('rubber',ink,0,.826,.213,.756,.188,.318)
  B('paint',cream,0,1,0,.854,.148,.78,.03)
  B('paint',cream,0,1.128,-.039,.71,.113,.556,.032)
  B('paint',ink,0,1.19,-.04,.409,.017,.418)
  B('paint',cream,-.19,1.213,-.039,.281,.098,.472,.025)
  at(.231,1.06,.415,0,()=>{
   B('paint',ink,0,0,0,.254,.167,.054)
   face('display1',0x8ebfc9,0,0,.028,.224,.142)
  },-.61)
  at(0,.715,.439,0,()=>{
   B('paint',cream,0,0,0,.225,.003,.277)
   flat('print1',cream,0,.002,0,.225,.277)
  },.333)
  shade(0,0,0,1.64,1.35)
 })
}
function kitchen(){
 // Fitted counter, coffee equipment, wall cupboards and a communal high table.
 S('paint',0x436063,16.23,.46,-18.46,5.78,.92,.733)
 B('stone',0xe4dbcb,16.23,.946,-18.46,5.88,.052,.78)
 for(let j=0;j<8;j++){
   const x=13.71+j*.72
   B('wood',oak,x,2.2,-18.69,.713,.885,.389)
   B('steel',iron,x,1.818,-18.48,.2,.016,.022)
   B('paint',0x476465,x,.487,-18.079,.703,.803,.043)
   B('steel',0xc19766,x,.815,-18.042,.31,.018,.029)
 }
 B('led',0xffdead,16.23,1.74,-18.61,5.69,.016,.025)
 S('steel',0x8e918d,19.28,1.028,-17.3,.95,2.056,.862,.033)
 for(const s of [-1,1]){
  B('steel',0xb5b6ae,19.28+s*.233,1.048,-16.86,.456,1.966,.14,.02)
  B('steel',iron,19.28+s*.056,1.13,-16.774,.028,.614,.046)
 }
 B('steel',iron,14.4,1.249,-18.43,.647,.546,.411,.043)
 B('paint',ink,14.4,1.197,-18.224,.506,.332,.091)
 for(const s of [-1,1]){
   cyl('paint',cream,14.4+s*.123,1.033,-18.145,.049,.117,.058)
   cyl('steel',iron,14.4+s*.123,1.298,-18.145,.025,.128)
 }
 B('steel',iron,16.5,.976,-18.43,.806,.016,.465)
 rod('steel',iron,[16.5,.982,-18.712],[16.5,1.31,-18.712],.018)
 rod('steel',iron,[16.5,1.305,-18.712],[16.5,1.305,-18.43],.018)
 table(16.42,-14.72,3.2,1.046,1.027)
 plant(16.42,1.027,-14.72,.104)
 for(let i=0;i<3;i++){
  const x=15.31+i*1.1
  pendant(x,-14.72,.71)
  for(let s of [-1,1]){
   cyl('steel',iron,x,.351,-14.72+s*.87,.05,.702)
   cyl('steel',iron,x,.019,-14.72+s*.87,.245,.033)
   cyl('wood',oak,x,.711,-14.72+s*.87,.226,.067)
   collider('chair-seat',x,.711,-14.72+s*.87,.408,.067,.408)
   collider('chair-base',x,.35,-14.72+s*.87,.098,.7,.098)
   block(x,-14.72+s*.87,.4,.4)
  }
 }
}
export function maquette(x,z,k,h){
 at(x,h,z,0,()=>{
   B('wood',0xe4ca9c,0,.023,0,1.68,.046,.898)
   for(let j=0;j<3;j++)at(j*.49-.52,.046,j===1?.09:-.07,.106*j,()=>{
     const levels=k?3+(j+k)%3*2:2+j
     B('paint',0x756955,0,.043*levels,0,.355,.086*levels,.366)
     if(!k){
      for(let a=0;a<11;a++)B('wood',0xcca873,-.18+a*.036,.086*levels+.024,0,.01,.035,.396)
      B('paint',cream,.03,.086*levels+.033,0,.168,.054,.145)
     }
     for(let s of [-1,1])for(let a=0;a<8;a++)B('wood',0xffebc9,.19*s,.043*levels,-.18+.049*a,.016,.086*levels,.009)
     for(let i=0;i<=levels;i++)B('paint',cream,0,.086*i,0,.412,.02,.422)
     for(let i=0;i<7;i++)B('wood',0xf0d3aa,-.17+i*.056,.043*levels,.199,.01,.086*levels,.016)
   })
   for(let i=0;i<10;i++){
    cyl('wood',walnut,i*.142-.729,.109,.36,.007,.142)
    const q=i*.142-.729,v=.173+.02*Math.sin(4.67*i)
    for(let j=0;j<4;j++)oval('fabric',j===2?0x6d744c:0x909764,q+.028*Math.sin(j*1.9),v+.02*Math.cos(i*j),.36+Math.cos(j*1.9)*.021,.034,.041+.008*j,.038)
   }
 })
}
function rooms(){
 conference(-15.18,4,-19);conference(-7.05,3,-12)
 boss(5.72,false);boss(20.74,true)
 kitchen()
 for(const z of [-10.67,-8.46,-6.25])copier(19.24,z,-pi/2)
 tier(16.41,-11.84,0,5.77,4,true);tier(16.42,-3.15,pi,5.91,3,true)
 table(16.21,-7.78,1.528,2.31,.906)
 for(let j=0;j<9;j++)at(16+rand()*.6,.91,-8.52+j*.21,rand()*.5,()=>{
  prop('papers','archive',()=>{B('paint',cream,0,.008,0,.327,.016,.25);flat('print1',cream,0,.017,0,.323,.246)})
 })
 for(const z of [2.27,6.42]){
  art(19.89,z,-pi/2,2.65,1.58,z>5?3:0)
  table(16.3,z,3.55,1.55,.885);maquette(16.3,z,z>5?1:0,.885)
  flat('print1',cream,17.53,.889,z,.689,.523)
  for(let i=0;i<4;i++){
   const v=z+i*.128
   rod('paint',cream,[14.94,.944,v],[15.39,.944,v],.058,20)
   rod('rubber',0x695b4a,[14.939,.944,v],[15.391,.944,v],.042,20)
   rod('wood',0xac7045,[15.13,.944,v],[15.146,.944,v],.059,20)
   shade(15.16,.885,v,.72,.162)
  }
  pendant(16.29,z,2.334)
 }
 tier(16.09,8.86,pi,4.88,3)
 for(const z of [12.21,17.46,22.2])tier(16.93,z,0,5.28,5,true)
 for(const z of [16.92,21.69,24.81])tier(16.93,z,pi,5.28,5,true)
}
function reception(){
 // Curved corners, inset skirting and raised check-in counter
 S('wood',walnut,-4,.51,-21.195,4.39,.972,.93,.052)
 B('stone',0xd4cbbc,-4,1.019,-21.195,4.51,.083,.992,.029)
 B('steel',iron,-4,.111,-20.727,4.27,.118,.016)
 for(let i=0;i<53;i++)B('wood',oak,-6.1+.08*i,.55,-20.701,.043,.73,.064)
 B('led',0xffcb80,-4,.969,-20.691,4.25,.017,.016)
 lamp(-5.57,1.061,-21.203);plant(-2.43,1.061,-21.22,.123)
 B('wood',walnut,-5,1.644,-24.81,9.689,3.261,.205)
 art(-5,-24.65,0,3.81,2.08,2)
 for(const x of [-7.39,-1.648])plant(x,.015,-22.464,.262)
 sofa(16.5,-23.724,0);table(16.5,-22.37,1.527,.679,.435)
 plant(18.45,.015,-23.65,.261)
 for(const z of [-9.92,7.19,22.71])copier(2.94,z,-pi/2)
 for(const z of [-18.36,-11.42,-3.84,.68,8.46,12.77,19.35,24.23])plant(2.94,0,z,.226)
 for(const z of [-1.61,10.43]){art(19.886,z,-pi/2,1.95,1.13);plant(19.37,0,z-.905,.197)}
}
