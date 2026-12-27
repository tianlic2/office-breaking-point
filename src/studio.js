import {box as B,face,flat,at,cyl,shade,rod,block} from './build.js'
import {books,plant,lamp} from './objects.js'
const pi=Math.PI
// Project libraries cap the rear and pin-up corridors.
export function pinup(x,z,yaw,variant){
 at(x,0,z,yaw,()=>{
  B('wood',0xa96742,0,1.58,0,3.25,1.28,.065)
  B('fabric',0xb4906a,0,1.58,.041,3.19,1.21,.028)
  for(let i=0;i<6;i++){
   const u=-1.04+(i%3)*1.037,v=i<3?1.847:1.314
   at(u,v,.062,0,()=>{
    B('paint',0xefe6dc,0,0,0,.886,.485,.003)
    face('print'+((i+variant*3)%6),0xe6e1db,0,0,.002,.821,.435)
    for(const s of [-1,1])rod('steel',0x693627,[s*.411,.212,0],[s*.411,.212,.018],.012)
   },0,.024*Math.sin(21*i))
  }
  B('wood',0x96603d,0,.406,.217,3.25,.792,.466)
  block(0,.217,3.25,.466)
  for(let i=0;i<6;i++){
   const u=(i-2.5)*.536
   B('wood',0xb17b52,u,.417,.454,.525,.73,.027)
   B('steel',0x443636,u,.714,.475,.149,.016,.027)
  }
  B('stone',0xc9b79c,0,.819,.234,3.28,.034,.51)
  plant(-1.325,.836,.196,.112)
  books(-.51,.836,.21,6)
  lamp(1.17,.836,.178)
  shade(0,0,.23,4.67,1.32)
 })
}
export function workDetails(){
 pinup(-5,24.849,pi,0)
 pinup(16.69,.16,0,1)
 for(const z of [2.41,-12.86,14.35,22.37]){
  const x=z<0?-3.74:-1.94
  at(x+.652,.76,z+.582,.103,()=>{
   B('fabric',0x41494c,0,.018,0,.265,.034,.238,.008)
   B('paint',0xe2ccab,-.004,.04,-.006,.244,.012,.211)
   flat('print0',0xe4d7bc,-.004,.047,-.006,.232,.193)
   rod('wood',0xf2ac52,[-.081,.051,-.033],[.089,.051,.063],.005)
  })
 }
}
