import * as T from 'three'
import {rings,reduced} from './portrait_detail.js'
import {mat,joint,loft,limb,batch,oval,pi,gold} from './rig.js'
const {sin,cos,max}=Math
const smooth=T.MathUtils.smoothstep
import {fibre,flyaways} from './fibre.js'
// Mark swept locks separately so the atlas repeats at hair scale on both
// the small strands and the entire scalp.
function lock(parent,m,points,n){
 const obj=limb(parent,m,points,n),uv=obj.geometry.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)-1.001)
}
const cuts=new Map()
export function groom(head,id){
 if(cuts.has(id)){
  const [fixed,hair]=cuts.get(id)
  const loose=hair.clone()
  head.add(fixed.clone(),loose)
  return sway(loose,id===2)
 }
 const female=id===0||id===2,short=id===1,bob=id===2
 const dark=fibre([0x2c211e,0x262323,0x402821,0x302722][id],id===3)
 const satin=fibre([0x362923,0x2a2625,0x4c3026,0x3b302c][id],false)
 const cap=joint(head),loose=joint(head)
 const part=[-.25,.12,-.49,.63][id],wave=[.23,.065,.4,-.39][id]
 // Vary both the cut and the root profile. The lowest ring beds inside the skull.
 function crown(a,t){
  const crest=sin(t*pi),side=Math.tanh((a-part)*6)*smooth(cos(a),-.84,-.18)
  const tilt=wave*sin(t*pi*.76)+side*crest*.058
  const theta=a+tilt+.013*sin(a*17+t*3)*crest
  const c=cos(theta),s=sin(theta),f=max(0,c)
  // A soft central peak, recession above the temples, and a directional
  // part. Let the painted roots emerge before the lifted fibre layer.
  const front=smooth(f,.35,.84)
  const parting=Math.exp(-(((a-part)*17)**2))
  const root=.108+(.087+(short?.002:0))*smooth(f,0,.87)-.054*max(0,-c)
    -.0038*Math.exp(-(((theta-part)*6)**2))+.0014*sin(12*theta)
    +front*(.0011*sin(31*a)+.00074*cos(61*a)+.0022*parting)
  const phi=t*1.5708,up=sin(phi),k=cos(phi)
  const vol=short?.004:.01+.005*s*k
  const y=root+(.241+vol-root)*up
  const ridge=.00084*cos(29*a+sin(a*15)+t*1.8)+.00034*sin(73*a)
    +front*(.0013*sin(13*a+t*4)-.0028*parting)*k
  // Keep the cap and the contour hairs behind the top of the helix.
  const temple=(1-smooth(y,.121,.138))*(1-smooth(Math.abs(c+.055),.15,.35))
  const rear=smooth(-c,-.24,.62)*crest
  const radius=(.086+vol*(.55+.8*up)+ridge+.003*rear)*k-.012*temple
  const z=(.099+vol*(.6+.34*up)+ridge+.009*rear)*k
  const fold=smooth(t,0,.094+.037*front)
  return [radius*s*(.83+.17*fold)-wave*up*.029,y+ridge*1.24*up*k,
    z*c*(.775+.225*fold)-.007-up*.006,(a+pi)/(2*pi),t]
 }
 // A fitted undercut follows the skull through the receding temple and rear hairline.
 const rows=n=>Array.from({length:n+1},(_,j)=>[j,0,0,1,1])
 const under=loft(cap,dark,rows(16),88,(x,y,z,a,i,u,t)=>{
  const start=.109+.092*smooth(cos(a),.03,.88)+.002*sin(10*a)-.032*max(0,-cos(a))
  const h=start+(.237-start)*t
  const radius=Math.sqrt(max(.001,1-Math.pow(max(0,(h-.169)/.069),2)))
  // Cover the widest occipital ring, even when the swept locks lift away.
  const rear=smooth(-cos(a),-.38,.26)
  const taper=.97+.03*smooth(t,0,.14)
  return [sin(a)*(.081+.0044*rear)*radius*taper,h,cos(a)*(.094+.009*rear)*radius*taper-.003-.003*rear,u,-1.-t]
 })
 rings(under,88,16)
 const hairline=loft(cap,dark,rows(34),168,(x,y,z,a,i,u,v)=>crown(a,v))
 rings(hairline,168,34)
 const roots=flyaways(cap,satin),ends=flyaways(loose,satin)
 let seed=317+id
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Tapered contour hairs, with a few longer flyaways across the part.
 for(let j=0;j<256;j++){
  const a=2*pi*(rng()-.5),drift=(rng()-.4)*.16
  const span=.27+rng()*.68,raise=(rng()**3)*(short?.0029:.0047)
  const pts=[]
  for(let i=0;i<=8;i++){
   const t=i/8,r=.04+t*span
   const [x,y,z]=crown(a+drift*t+.023*sin(t*4+j),r)
   const offset=.00058+raise*sin(pi*t)+.0019*t
   pts.push([x+sin(a)*offset,y+offset*(.18+t),z+cos(a)*offset])
  }
  roots.strand(pts,[sin(a),.46,cos(a)],.00011+rng()*.00024,rng())
 }
 // Fine, tapered hairs escape together in small arcs. Keep the root buried
 // in the crown, and graduate density towards the bare forehead.
 for(let bundle=0;bundle<59;bundle++){
  const a=(bundle+rng())/59*2.66-1.33
  const direction=Math.tanh(6*(a-part)),length=.004+.008*rng()**2
  const sweep=direction*(.03+.077*rng()),bend=.0012+.0023*rng()
  for(let j=0;j<3;j++){
   const path=[],base=a+(rng()-.5)*.032
   const curl=length*(.5+.59*rng()),root=.173+.12*rng()
   for(let i=0;i<6;i++){
    const t=i/5,angle=base+sweep*t
    const [x,y,z]=crown(angle,root+(.099-root)*t)
    const lift=bend*sin(pi*t)+.0005-.002*t*t
    path.push([x+sin(angle)*lift,y-curl*t*t,z+cos(angle)*lift])
   }
   roots.strand(path,[sin(a),.37,cos(a)],.000103+.000145*rng(),rng())
  }
 }
 if(female){
  for(const sign of [-1,1]){
   oval(cap,gold,sign*.09,.076,.001,.004,.006,.004)
   for(let j=0;j<34;j++){
    const f=rng(),z=.02+.023*f,tip=.042+rng()*.072
    roots.strand([[sign*.058,.195,.056],[sign*.078,.16,z+.014],
     [sign*(.079+.006*rng()),.123,z],[sign*(.076+.009*f),.09,z-.006],
     [sign*(.069+.02*rng()),tip,z-.004*rng()]], [sign,.2,.45],.00012+.00021*rng(),rng())
   }
   for(let j=0;j<6;j++){
    const q=j/5
    lock(cap,j%3?dark:satin,[
     [sign*.03,.207,.049,.0003],[sign*.065,.193,.058-q*.017,.003],
     [sign*.081,.154,.03+.012*q,.004],[sign*(.08+q*.002),.12,.017+q*.014,.0025],
     [sign*(.073+.005*q),.097+.017*sin(j*21),.02+.015*q,.00015]
    ],6)
   }
  }
 }
 if(bob){
  // Overlap the swept fringe and a graduated nape. The bob wraps continuously behind both ears.
  for(let j=0;j<=40;j++){
   const q=j/40,a=1.26+q*(2*pi-2.52),x=sin(a),z=cos(a)
   const h=.012+.016*sin(j*2.7)+.021*max(0,z+.7)
   lock(loose,j%6?dark:satin,[
    [.041*x,.228,.054*z-.012,.005],[.070*x,.202,.082*z-.01,.013],
    [.083*x,.162,.101*z-.008,.017],[.089*x,.119,.108*z-.007,.018],
    [.092*x+.003*sin(23*j),.068,.105*z-.011+.004*cos(19*j),.014],
    [.083*x,h+.012,.094*z-.018,.009],[.075*x,h,.089*z-.021,.00025]
   ],8)
  }
  for(let i=0;i<228;i++){
   const a=1.14+4.02*rng(),x=sin(a),z=cos(a),h=.008+rng()*.029-.014*rng()
   const r=.105+.009*rng()
   ends.strand([[.05*x,.221,.07*z-.012],[.092*x,.17,.115*z-.008],
     [r*x,.119,.128*z-.009],[r*x,.073,.119*z-.014],
     [(.083+.018*rng())*x,h+.016,.104*z-.02],[.076*x+.015*rng()-.008,h,.09*z-.02+.013*rng()]],
     [x,.08,z],.00013+.00037*rng(),rng())
  }
  // A few loose fibres bridge the stepped ends of the swept fringe.
  for(let j=0;j<70;j++){
   const f=rng(),rise=.018*f
   roots.strand([[-.042,.195+rise,.061-.016*f],[-.011,.201+rise,.087-.021*f],
    [.031,.186+rise,.096-.014*f],[.069,.159+rise,.072-.021*f],
    [.091,.116+.032*f,.041-.028*f],[.098,.055+.061*f,.021-.007*rng()]],
    [.62,.35,.7],.000096+.00019*rng(),rng())
  }
  for(let i=0;i<22;i++){
   const f=i/22
   lock(cap,i%4?dark:satin,[
    [-.04,.197+.017*f,.062-.019*f,.0004],
    [.008,.191+.04*f,.088-.03*f,.007],[.062,.172+.031*f,.066-.015*f,.008],
    [.088,.117+.036*f,.029-.019*f,.006],[.093,.076+.045*f,.019-.014*f,.002],
    [.092,.053+.047*f,.008-.008*f,.0001]
   ],7)
  }
 }else if(id===0){
  oval(cap,dark,0,.143,-.1,.048,.047,.05)
  oval(cap,mat(0x2c1a18),0,.131,-.144,.035,.03,.022)
  for(let j=0;j<92;j++){
   const a=2*pi*rng(),x=sin(a),z=cos(a)
   ends.strand([[.014*x,.14,-.135+.013*z],[.037*x,.097,-.15+.045*z],
    [.02+.044*x,.014,-.154+.046*z],[.023+.033*x,-.089,-.146+.031*z],
    [.043+.021*x+.017*rng(),-.132-rng()*.04,-.122+.022*z]], [x,.1,z],.00014+.00026*rng(),rng())
  }
  for(let j=0;j<20;j++){
   const a=j*2*pi/20,x=sin(a),z=cos(a)
   lock(loose,j%4?dark:satin,[
    [.011*x,.145,-.134+.012*z,.009],[.017*x,.104,-.148+.027*z,.017],
    [.022+.022*x,.014,-.154+.024*z,.017],[.025+.017*x,-.081,-.141+.017*z,.012],
    [.055+.012*x,-.148+.019*sin(22*j),-.13+.012*z,.0003]
   ],7)
  }
 }else{
  for(const sign of [-1,1]){
   for(let j=0;j<8;j++){
    const q=j/7
    lock(cap,dark,[[sign*.058,.196,.027-.045*q,.009],[sign*.075,.163,.032-.05*q,.012],
     [sign*.077,.132,.024-.048*q,.009],[sign*.079,.097+.03*q,.012-.032*q,.001]],8)
   }
  }
 }
 roots.finish();ends.finish()
 batch(cap,reduced);batch(loose,reduced)
 cuts.set(id,[cap,loose])
 return sway(loose,bob)
}
function sway(loose,bob){
 let yaw=0,pitch=0
 return (dt,t,look,speed,hit,fall)=>{
  const follow=1-Math.exp(-9*dt)
  yaw+=(look-yaw)*follow
  pitch+=(hit+Math.min(1,fall*4)-pitch)*follow
  const weight=bob?.46:1
  loose.rotation.y=weight*(T.MathUtils.clamp(yaw-look,-.32,.32)*.61+.038*sin(6*t)*speed)
  loose.rotation.x=weight*(.08*(pitch-hit)+.022*speed*cos(t*7)+.011*sin(t*2))
 }
}
