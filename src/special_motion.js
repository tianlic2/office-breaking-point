// A pose is the centre of the grip in camera metres, followed by the
// yaw/elevation of the shaft and pronation about it. Close-contact poses
// are registered to the striking surface. A ribbon and a fan have their
// own articulations; the grip alone never determines their hit volume.
import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
const {sin,PI}=Math
export const specialRest=[
 [.188,-.142,-.361, -17,55,19],
 [.196,-.159,-.379, -26,58,14],
 [.204,-.182,-.41, -4,44,43],
 [.215,-.171,-.384, -5,39,-15]
]
export function extraStrokes(arc,mark){
 function cast(heavy,inner){
  const h=heavy?.441:inner?.356:.372,side=inner?-1:1
  return arc(REEL,heavy?
   [[.145,.224,-.116,-.296,34,45,50],[.278,.245,.041,-.327,61,25,64],
    [.364,.189,.016,-.424,27,14,48]]:
   [[.153,.151+side*.097,-.112,-.345,inner?-63:47,37,inner?9:41],
    [h-.076,.115+side*.076,-.049,-.417,inner?-44:15,23,30]],
   [h,heavy?.247:.214,-.143,heavy?-.445:-.412,-16,14,16],
   [[h+.081,.039-side*.10,-.105,-.47,inner?12:-55,-12,inner?10:68],
    [h+.208,.091,-.216,-.42,-37,4,55],[.845,.214,-.134,-.351,12,41,23]],
   [[h+.056,.232,-.164,-.457,-20,9,17],
    [h+.169,.22,-.177,-.366,-22,18,29],[.822,.224,-.107,-.343,14,44,30]])
 }
 function stamp(heavy,left){
  const h=heavy?.535:left?.369:.397,tilt=left?-18:14
  return arc(SEAL,heavy?
   [[.16,.232,-.116,-.308,16,72,48],[.296,.226,.068,-.264,19,79,39],
    [.398,.161,.127,-.329,-2,55,32],[.476,.08,.055,-.45,-8,19,23]]:
   [[.144,left?.063:.24,-.078,-.297,left?-41:22,50,tilt],
    [h-.087,left?.044:.14,-.005,-.395,left?-21:3,24,tilt]],
   mark(SEAL,h,left?-5:-14,heavy?4:10,tilt,heavy?.769:.731),
   [[h+.085,left?.084:.026,-.157,-.546,-14,-20,41],[h+.216,.13,-.214,-.36,-32,8,54]],
   [[h+.033,.063,-.039,-.538,-11,3,tilt],[h+.093,.084,.007,-.455,-9,12,tilt+4],
    [h+.17,.104,-.083,-.436,-17,27,tilt+13],[.839,.221,-.11,-.317,1,51,24]])
 }
 function thrust(left){
  const c=left?.391:.414
  return arc(CANOPY,[[.18,left?.11:.267,-.147,-.287,left?-22:18,19,46],
     [c-.088,.152,-.104,-.399,-14,10,39]],mark(CANOPY,c,left?-11:-14,8,34,1.215),
   [[c+.084,.112,-.13,-.617,-10,3,34],[.712,.155,-.168,-.421,-12,16,48]],
   [[c+.059,.151,-.094,-.475,-12,6,33],[.686,.165,-.134,-.306,0,20,32]])
 }
 function flare(){
  const hit=[.421,.193,-.19,-.544,36,17,34]
  const sweep=[[.51,.063,-.179,-.506,10,4,47],[.628,-.054,-.261,-.447,-32,-24,66],[.80,.079,-.215,-.327,-51,21,80]]
  return arc(CANOPY,[[.155,.227,-.225,-.316,41,-10,41],[.27,.267,-.191,-.27,67,-8,19],
    [.35,.211,-.16,-.347,58,2,25]],hit,sweep,
    [[.487,.19,-.186,-.508,39,16,45],...sweep.slice(1)])
 }
 function slap(heavy,left){
  const c=heavy?.496:left?.403:.383
  const k=heavy?
   [[.148,.237,-.114,-.313,31,57,24],[.28,.254,-.018,-.26,91,47,24],
    [.382,.254,.044,-.351,64,35,30],[.443,.172,-.002,-.459,23,22,38]]:
   [[.163,left?.04:.26,-.106,-.294,left?-64:64,32,left?-9:37],
    [c-.079,left?.009:.189,-.033,-.423,left?-45:14,15,left?0:55]]
  return arc(GRID,k,mark(GRID,c,left?-8:-21,heavy?9:11,left?18:59,heavy?.891:.848),
   [[c+.095,left?.198:-.128,-.117,-.455,left?34:-74,-22,left?29:87],
    [c+.206,left?.245:-.058,-.207,-.397,left?42:-77,9,left?17:94],[.855,.142,-.188,-.377,-44,32,54]],
   [[c+.045,left?.119:.046,-.086,-.459,left?6:-35,6,left?26:72],
    [c+.124,left?.179:.027,-.165,-.396,left?18:-53,15,left?9:88],[.816,.18,-.163,-.329,-8,43,40]])
 }
 return [[cast(false,false),cast(false,true),cast(true)],[stamp(false,false),stamp(false,true),stamp(true)],
  [thrust(false),thrust(true),flare()],[slap(false,false),slap(false,true),slap(true,false)]]
}
// Match the compact draw with a wrist turn at the catch. The weapon
// never detaches. Lower it fully before swapping to a different part.
export function present(id,v,k){
 const a=sin(k*PI),b=sin(k*2*PI)
 if(id===REEL){v[0]-=a*.07;v[3]+=45*a;v[4]-=26*a;v[5]+=41*b}
 if(id===SEAL){v[0]+=a*.025;v[1]+=a*.04;v[3]-=36*a;v[5]+=64*a}
 if(id===CANOPY){v[0]-=.132*a;v[3]-=55*a;v[4]-=17*b;v[5]+=42*a}
 if(id===GRID){v[1]+=.044*a;v[3]+=21*b;v[4]+=17*a;v[5]+=95*a}
}
// The four mechanisms share a real-time inspection phase. On interruption
// only the additive pose fades, the attack starts on the very same frame.
function ease(t,a,b){
 const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
 return k*k*(3-2*k)
}
export function demoForce(d){
 const t=d.inspect
 if(!t)return 0
 const press=ease(t,.226,.39)*(1-ease(t,.526,.719))
 return d.inspectBlend*press
}
export function turnOver(d,v){
 const t=d.inspect,k=d.inspectBlend*ease(t,0,.32)*(1-ease(t,.654,1))
 const twist=sin((t-.27)*PI*2),lift=sin(t*PI)
 function aim(x,y,z,yaw,elev,roll){
  v[0]+=k*(x-v[0]);v[1]+=k*(y-v[1]);v[2]+=k*(z-v[2])
  v[3]+=k*(yaw-v[3]);v[4]+=k*(elev-v[4]);v[5]+=k*(roll-v[5])
 }
 if(d.weapon===REEL)aim(.132,-.087,-.346,-46+10*twist,25+lift*13,-28-13*twist)
 if(d.weapon===SEAL)aim(.126,-.119,-.395,-126-12*twist,39-8*twist,126+23*twist)
 if(d.weapon===CANOPY)aim(.191,-.166,-.46,12-17*twist,35-14*lift,32+76*twist)
 if(d.weapon===GRID)aim(.185,-.132,-.368,-52+12*twist,26+14*twist,-29-6*twist)
}
// Opposing force at the grip, in camera space. The compression starts
// from zero on the contact sample and settles before the next stroke.
export function recoilGrip(id,d,v,t){
 if(!d.contact||t<=0||t>.278)return
 const heavy=d.heavy,weight=heavy?1:.69
 const fall=Math.exp(-t*17)*(1-Math.max(0,(t-.204)/.074))
 const shove=weight*fall*(1-Math.exp(-t*60))*1.87
 const kick=weight*fall*sin(t*65)
 if(id===REEL){
  const side=heavy?1:d.side
  const pull=weight*sin(PI*Math.min(1,t/.224))**2
  v[0]-=.016*side*pull
  v[2]-=.032*pull;v[3]+=4.9*side*pull
  v[5]+=3.2*side*kick
 }else if(id===SEAL){
  v[1]+=.018*shove-.009*kick
  v[2]+=.042*shove
  v[4]+=5.2*shove;v[5]-=1.8*kick
 }else if(id===CANOPY){
  v[2]+=(heavy?.061:.053)*shove
  v[1]-=.021*shove;v[0]+=.014*kick
  v[3]+=2.8*kick;v[4]-=(heavy?6.9:3.2)*shove
  v[5]+=4.6*shove
 }else if(id===GRID){
  const side=heavy?1:d.side
  v[0]+=.024*side*shove;v[2]+=.027*shove
  v[3]+=4.5*side*shove;v[4]+=3.28*kick
  v[5]-=side*(5.7*kick+1.73*sin(137*t)*fall)
 }
}
