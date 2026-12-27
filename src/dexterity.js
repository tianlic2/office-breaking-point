import * as T from 'three'
import {limb,mat,finishSurface,mesh,loft,joint} from './rig.js'

// Bake the same topology at several joint angles, including nail beds.
// One animated draw per hand. Right palm and folder share the wrist frame.
const materials=[0xd69c80,0xc08665,0xd29a79,0xba815f].map(color=>{
 const m=mat(color,.57,0,{vertexColors:true})
 finishSurface(m)
 return m
})
function handForm(grip,mode,slender,raised){
 const base=new T.Group(),parts=[]
 const d=grip?1:-1
 const add=(object,tint=1,nail=false)=>{
  parts.push({object,tint,nail})
  return object
 }
 const finger=(pts,tint)=>add(limb(base,null,pts,12),tint)
 const palm=loft(base,null,[
  [-.091,.001,.008*d,.013,.008],[-.082,0,.008*d,.034,.014],
  [-.072,0,.008*d,.038,.016],[-.062,-.001,.006*d,.039,.018],
  [-.045,-.003,.005*d,.038,.0185],[-.031,-.003,.003*d,.034,.021],
  [-.012,0,0,.028,.023],[0,0,0,.026,.024],[.012,0,0,.023,.018],[.021,0,0,.001,.001]
 ],32)
 add(palm)
 const flex=mode===1,gesture=mode===2,open=mode===3,loose=grip&&mode>=3
 const tipNail=(x,y,z,r,angle,tilt=0)=>{
  const nail=add(new T.Mesh(new T.SphereGeometry(1,12,8)),1,true)
  nail.rotation.set(-angle*d,tilt,0,'YXZ')
  nail.scale.set(r*.612,r*.727,r*.18)
  nail.position.set(x,y,z).add(new T.Vector3(0,0,r*.736*d).applyQuaternion(nail.quaternion))
 }
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.0186
  const size=[.98,1,.94,.81][i]*(slender?.945:1)
  const r=.0094*size,length=[.074,.081,.075,.061][i]
  const root=-.078+[.002,0,.002,.009][i]
  const spread=(i-1.42)*(open?.0086:grip?(gesture?.004:.0026):gesture?.005:.003)
  const points=[[x*.83,root+.021,d*(grip?.012:.007),r*1.21],[x,root,d*(grip?.016:.011),r*1.09]]
  let px=x,py=root,pz=grip?.016:.011
  // The grip crosses the top edge at -79 mm. Pads compress against the cover.
  const curl=open?.066+.011*i:flex?.7+i*.033:gesture?(i?.59:.01):.2+.048*i
  const bend=mode===4?.83-.033*i:mode===5?.24+.01*(3-i):curl
  const angles=grip&&!loose?[-.055,.072,flex?.164:.127]:[.42*bend,1.25*bend,2.04*bend]
  for(let j=0;j<3;j++){
   const a=angles[j],step=length*[.455,.305,.24][j]
   px+=spread/3;py-=Math.cos(a)*step;pz-=Math.sin(a)*step
   if(grip&&!open)pz=(.0006+r*.92)+(flex?0:.0006)*(j===2?1:.45)+(gesture?.001*(i===0?2:.6):0)+[.0058,.0026,0][j]*(1+.37*Math.cos(i*2))
   const width=r*[1,.92,.836][j]
   points.push([px,py,d*pz,width,width*.98])
   if(j<2)points.push([px,py-.003*Math.cos(a),d*(pz-.003*Math.sin(a)),width*.935])
  }
  const a=angles[2]
  points.push([px,py-.004*Math.cos(a),d*(pz-.004*Math.sin(a)),r*.59,r*.56],
   [px,py-.006*Math.cos(a),d*(pz-.006*Math.sin(a)),.0003])
  finger(points,.99-i*.018)
  tipNail(px,py+.004*Math.cos(a),d*(pz+.004*Math.sin(a)),r,a)
 }
 // Opposed thumb with an integrated thenar mound, set behind the spine.
 const thumbStart=parts.length
 const tx=open?-.062:loose?(mode===4?-.026:-.047):grip?(flex?-.023:-.029):flex?-.018:gesture?-.058:-.045
 const tz=grip?-.036:.038
 const thumbPath=[[-.012,-.018,-.006*d,.017],[-.023,-.039,-.009*d,.021],
  [-.035,-.053,grip?-.022:.018,.016],[(tx-.049)/2,-.073,tz*(grip?1.04:.87),.013],
  [tx,-.103,tz,.0108],[tx+.001,-.11,tz,.008],[tx+.002,-.113,tz,.001]]
 if(loose)for(const v of thumbPath)v[0]*=-1
 finger(thumbPath,.975)
 tipNail(loose?-tx:tx,-.103,tz,.011,.1,loose?2.64:grip?-2.64:2.55)
 // Reference surfaces in the folder frame. Leave a little room for the paper
 // print or the thicker red band's lip. Correct each baked pose, never per frame.
 const contact=raised?.00213:-.00022
 const pos=[],normal=[],colour=[],index=[],far=[]
 for(const [part,{object:o,tint,nail}] of parts.entries()){
  o.updateMatrix()
  const g=o.geometry.applyMatrix4(o.matrix),p=g.attributes.position,n=g.attributes.normal
  if(grip&&!loose){
   const thumb=part>=thumbStart
   for(let i=0;i<p.count;i++){
    const y=-p.getY(i)
    if(y<.05)continue
    const k=T.MathUtils.smoothstep(y,.05,.078)
    let z=p.getZ(i)
    if(thumb){
     z=Math.min(z,-.02315+.016*(1-k))
    }else{
     const seat=T.MathUtils.smoothstep(y,.103,.145)
     z+=seat*(contact-.00157)
     z=Math.max(z,contact-.014*(1-k))
    }
    p.setZ(i,z)
   }
   g.computeVertexNormals()
  }
  const start=pos.length/3
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),z=p.getZ(i)
   const t=g.attributes.uv.getY(i)
   const jointShade=!nail&&o!==palm?Math.exp(-(((t-.36)*31)**2))+Math.exp(-(((t-.59)*33)**2)):0
   const pad=1-.092*Math.pow(1-Math.abs(n.getZ(i)),2)
   const ao=tint*(.75+.25*T.MathUtils.smoothstep(-y,0,.07))*(1-.235*jointShade)*pad
   const warmth=T.MathUtils.smoothstep(-y,.07,.143)
   pos.push(p.getX(i),y,z)
   normal.push(n.getX(i),n.getY(i),n.getZ(i))
   if(nail)colour.push(1.07,1.18,1.29)
   else colour.push(ao,ao*(1-.145*warmth),ao*(1-.106*warmth))
  }
  for(const k of g.index.array)index.push(start+k)
  if(!nail&&mode===0){
   // Keep the grip/guard shapes and the four original knuckle segments.
   const width=o===palm?33:13,stride=o===palm?4:3
   const step=width*(o===palm?1:3)
   for(let row=0;row+step<p.count;row+=step){
    for(let j=0;j<width-1;j+=stride){
     const a=start+row+j,b=a+step
     far.push(a,a+stride,b,b,a+stride,b+stride)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(index)
 if(!mode)g.userData.farIndex=new T.Uint16BufferAttribute(far,1)
 for(const [key,data] of [['position',pos],['normal',normal],['color',colour]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 return g
}
const shapes=new Map()
function hand(parent,grip,id){
 const slender=id===0||id===2,raised=grip&&id>=2,key=+grip+2*slender+4*raised
 if(!shapes.has(key)){
  const g=handForm(grip,0,slender,raised)
  for(const k of grip?[1,2,3,4,5]:[1,2,3]){
   const alt=handForm(grip,k,slender,raised)
   for(const name of ['position','normal'])(g.morphAttributes[name]??=[]).push(alt.attributes[name])
  }
  shapes.set(key,g)
 }
 const shared=shapes.get(key),g=new T.BufferGeometry()
 // Per-instance buffer binding, shared immutable data including morphs.
 Object.assign(g,{attributes:{...shared.attributes},index:shared.index,morphAttributes:shared.morphAttributes})
 const skin=mesh(parent,g,materials[id])
 skin.userData.lod=near=>g.setIndex(near?shared.index:shared.userData.farIndex)
 skin.name=grip?'持件 / 对握':'示意 / 指节'
 return skin.morphTargetInfluences
}
export function dexterity(rig,id,folder){
 const right=hand(folder,true,id)
 const palm=joint(rig.armL.hd),left=hand(palm,false,id)
 // Free-hand flexion lives on the original mesh, keeping the same motion
 // table slot through release and the same two draws per character.
 const hands=[...folder.children,...palm.children].filter(o=>o.userData.lod)
 function pose(t,speed,talk,hit,fall){
  const stress=Math.min(1,hit+fall*9)*Math.exp(-Math.max(0,fall-.13)*6)
  const beat=.5+.5*Math.cos(t*5+id)
  const show=talk*(1-stress)
  right[0]=Math.min(1,.13+stress*.76+show*.37*beat)
  right[1]=(1-right[0])*show*(1-beat)
  left[0]=Math.min(1,stress+.15*Math.min(1,speed)+.05*beat)
  left[1]=(1-left[0])*show*(id===1?.82+.18*beat:.15+.27*beat)
  palm.rotation.set(.09*beat-.22*stress+.38*show*(id===1),-1.31+show*(id===1?.26:1.37),.1-.15*show*beat)
  const f=rig.response
  left[2]=right[2]=0
  const loose=f?.dropped&&rig.acting.released>.12
  right[3]=right[4]=0
  palm.scale.z=loose?-1:1
  if(loose){
   // Cancel the office presentation gesture, including during ragdoll handoff.
   const w=1-rig.acting.weight
   palm.rotation.set(palm.rotation.x*w,palm.rotation.y*w,palm.rotation.z*w)
  }
  if(f?.active&&f.dropped){
   // Stagger the release and re-grip. The hand that catches a fall opens
   // fully; curled fingers stay close to the temple on the sheltered side.
   const k=rig.acting.weight
   for(let i=0;i<2;i++){
    const s=i*2-1,h=i?left:right,lead=s===f.side
    let spread=Math.max(f.plead*(lead?.91:.76),f.flat,
       f.sink*(lead?.24:.41),f.burst*(lead?.43:.94))
    let grip=(.22+.49*f.run+.19*f.guard+.07*beat+.08*s*Math.sin(rig.phase-.27)+
       (lead?.25:.08)*f.hurt)*(1-spread)
    const reaction=f.reaction
    if(reaction){
     if(reaction.flight&&!reaction.flight.landed)spread=Math.max(spread,.91)
     grip+=(1-grip)*reaction.grip
     spread*=1-reaction.grip
    }
    if(i===0){
     h[0]*=1-k;h[3]=grip*k;h[4]=Math.max(0,1-grip-spread)*k
    }else h[0]+=(grip-h[0])*k
    h[1]=0;h[2]=spread*k
   }
   if(!loose)palm.rotation.y+=f.amount*(1.38+f.plead*.13)
  }
 }
 pose.lod=near=>{for(const h of hands)h.userData.lod(near)}
 return pose
}
