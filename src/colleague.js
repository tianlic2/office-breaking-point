import * as T from 'three'
import {m} from './build.js'
import {SentinelRagdoll} from './sentinel_ragdoll.js'
import {OfficeRig} from './biped.js'
import {tailoring,jackets} from './tailor.js'
import {dexterity} from './dexterity.js'
import {portrait} from './portrait.js'
import {joint,mat,oval,strip,wire,box,loft,canvas,sheet,shadow,batch,finishSurface,gold,black,pi} from './rig.js'

const ivory=mat(0xf7eddf),strap=mat(0x222737),wine=mat(0x78202e,.46)
const cloth=mat(0xffffff,.78,0,{vertexColors:true})
finishSurface(cloth,true)
const names=['小林','陈工','方经理','周总监']
const roles=['DESIGN','ENGINEER','PROJECT LEAD','DIRECTOR']
function details(parent,id,coat,name,role){
 const p=joint(parent),female=id===0||id===2
 const lapel=mat(coat),seam=mat(coat)
 seam.color.multiplyScalar(.57)
 const depth=id===3 ? .025:female?-.013:.006
 loft(p,ivory,[[.172,0,0,.114,.103],[.199,0,0,.102,.102],[.222,0,0,.077,.081],[.238,0,0,.071,.075],[.241,0,0,.068,.073],[.242,0,0,.058,.062]],40)
 // Fold of the jacket over the shirt stand, continuous at the nape.
 loft(p,lapel,[[.151,0,-.01,.135,.105],[.174,0,-.008,.132,.106],[.199,0,-.008,.117,.104],[.224,0,-.009,.085,.081],[.227,0,-.009,.084,.08]],36,
  (x,y,z,a)=>[x,y-.052*T.MathUtils.smoothstep(Math.cos(a),-.1,.62),z-.022*Math.max(0,Math.cos(a))])
 const line=[[.237,.038,.078],[.204,.063,.113],[.184,.071,.129],[.135,.078,.143],[.06,.069,.163],[.012,.058,.168],[-.05,.036,.163],[-.136,.002,.141]]
 strip(p,ivory,line.map(([y,w,z])=>[[-w,y,z+depth],[w,y,z+depth]]).reverse())
 for(const s of [-1,1]){
  const q=(x,y,z)=>[s*x,y,z+depth]
  if(id!==3){
   strip(p,lapel,[[q(0,-.158,.141),q(.01,-.149,.141)],[q(.054,.014,.17),q(.143,.06,.122)],[q(.079,.141,.133),q(.124,.134,.105)],[q(.054,.197,.093),q(.097,.18,.097)]])
   wire(p,seam,[q(.002,-.155,.15),q(.031,-.062,.169),q(.078,.129,.146),q(.055,.196,.103)],.0021)
   const satin=mat(coat,.53)
   satin.color.multiplyScalar(.79)
   strip(p,satin,[
    [q(.016,-.118,.157),q(.002,-.137,.148)],
    [q(.139,.063,.114),q(.068,.051,.165)],
    [q(.105,.092,.138),q(.075,.098,.156)]])
   strip(p,lapel,[
    [q(.139,.086,.117),q(.075,.076,.161)],
    [q(.103,.161,.116),q(.051,.202,.108)]])
   wire(p,seam,[q(.127,.079,.127),q(.097,.091,.144),q(.078,.095,.16)],.0025)
   if(s===1){
    wire(p,seam,[q(.079,-.009,.158),q(.116,.001,.14),q(.151,.014,.107)],.005)
    if(id===1){
     wire(p,strap,[q(.113,.002,.143),q(.12,.049,.143)],.005)
     wire(p,gold,[q(.111,.002,.151),q(.119,.047,.15)],.0012)
    }else{
     oval(p,gold,.109,.078,.146+depth,.007,.007,.003)
    }
   }
  }
  if(!female)strip(p,ivory,[[q(.038,.117,.165),q(.041,.119,.165)],[q(.021,.176,.148),q(.077,.174,.135)],[q(.019,.232,.092),q(.071,.204,.109)]])
  if(female){
   const piping=id===2?gold:seam
   wire(p,piping,[q(.047,.205,.104),q(.034,.165,.146),q(.002,.118,.16)],.00125)
  }
  if(id!==2)wire(p,strap,[q(.054,.226,.062),q(.081,.218,.078),q(.085,.194,.119),q(.079,.173,.137),q(.07,.087,.166),q(.065,.012,.179),q(.046,-.049,.172),q(.016,-.133,.157)],.0045)
 }
 if(female){
  // Rounded blouse placket and inset silk facing underneath the lapels.
  const silk=mat(0xe0d6c9,.59)
  for(const side of [-1,1]){
   strip(p,silk,[[.118,.002,.16],[.167,.032,.149],[.2,.049,.125],[.226,.055,.102]].map(([y,w,z])=>[[side*w,y,z+depth],[side*(w+.013),y+.003,z+depth-.005]]))
  }
  const button=mat(0xd8c2a4,.42)
  for(const [y,z] of [[.097,.158],[.053,.167],[.009,.172]])oval(p,button,0,y,z+depth,.0046,.0046,.002)
 }
 if(!female){
  const blades=[[-.13,.001,.155],[-.067,.027,.172],[.012,.023,.177],[.06,.019,.174],[.13,.013,.154],[.162,.013,.156],[.173,.02,.16],[.204,.024,.128],[.225,.019,.102]]
  strip(p,id===3?wine:strap,blades.map(([y,w,z])=>[[-w,y,z+depth],[w,y,z+depth]]))
  box(p,gold,0,.003,.182+depth,.057,.005,.004)
 }
 if(id===2){
  wire(p,gold,[[-.06,.19,.086],[0,.066,.159],[.06,.19,.086]],.0013)
  oval(p,gold,0,.067,.161,.009,.013,.004)
 }else{
  const badge=joint(p,.02,-.185,.157+depth);badge.rotation.z=-.09
  const tag=canvas(248,332,g=>{
   g.fillStyle='#f9ecd7';g.fillRect(0,0,248,332);g.fillStyle='#263541';g.fillRect(0,0,248,39)
   g.fillStyle='#ba6439';g.fillRect(0,40,248,7)
   g.fillStyle='#222836';g.textAlign='center';g.font='bold 51px sans-serif';g.fillText(name,124,151)
   g.font='24px monospace';g.fillText(role??roles[id],124,203)
   for(let j=0;j<41;j++)g.fillRect(21+j*5,252,j%3+1,50)
  })
  box(badge,strap,0,0,0,.077,.105,.008,.003)
  box(badge,gold,0,.052,0,.017,.019,.009,.002)
  sheet(badge,tag,0,0,.0042,.069,.097)
 }
 for(let j=0;j<3;j++)oval(p,id===2?gold:black,.009,-.156-j*.065,.143+depth+.003*j,.007,.007,.003)
 batch(p)
 return p
}
function folder(hand,id){
 const group=joint(hand),page=joint(group,0,-.205,-.012)
 const cover=mat([0x305e5e,0x323942,0x932f24,0x9f2920][id])
 box(page,cover,0,0,0,.327,.242,.022,.005)
 box(page,ivory,0,.004,0,.318,.244,.018,.004)
 for(let j=0;j<3;j++)box(page,j===1?gold:strap,-.167,.052-j*.046,0,.028,.031,.003)
 if(id<2){
  const panel=sheet(page,m.paper.map,0,0,.0116,.302,.213)
  const uv=panel.geometry.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setXY(j,(id+.004+.992*uv.getX(j))/2,(2.006+.988*uv.getY(j))/3)
 }else{
  box(page,wine,0,.065,.012,.323,.072,.004)
  for(let y of [.067,-.028]){
   oval(page,black,.066,y,.016,.017,.017,.003);oval(page,gold,.066,y,.02,.01,.01,.003)
  }
  for(let s of [-1,1])wire(page,ivory,[[.066+s*.01,.067,.02],[.066-s*.01,-.028,.02]],.0014)
  const tag=canvas(380,180,g=>{
   g.fillStyle='#f8dca9';g.fillRect(0,0,380,180);g.fillStyle='#842421';g.font='bold 63px sans-serif';g.fillText(id===2?'今晚交付':'加急修改',34,81)
   g.font='30px monospace';g.fillText('REV. 12   09:00',34,141)
  })
  sheet(page,tag,-.073,-.034,.0115,.149,.068)
 }
 batch(page)
 return {group,page}
}
// A coarse head still uses the original portrait atlas beyond talking distance.
const distanceHeads=new Map()
function distant(parent,id,map){
 if(distanceHeads.has(id)){
  const copy=distanceHeads.get(id).clone()
  parent.add(copy);return copy
 }
 const group=joint(parent)
 loft(group,mat(0xfff9f6,.68,0,{map}),[[.007,0,.032,.043,.048],[.07,0,.006,.077,.088],[.126,0,0,.081,.095],[.21,0,0,.075,.079]],24,
 (x,y,z,a)=>[x,y,z,id===3?.512+T.MathUtils.clamp(x/.247,-.288,.288):(id+.5+T.MathUtils.clamp(x/.25,-.28,.28))/3,[.051,.033,.046,.042][id]+y/[.232,.212,.226,.249][id]])
 const hair=mat([0x291f1b,0x242223,0x3b2822,0x302722][id])
 loft(group,hair,[[0,0,-.016,.083,.081],[.181,0,0,.095,.118],[.225,0,0,.073,.078],[.246,0,0,.008,.009]],24,
 (x,y,z,a,i)=>[x,i?y:(id===2?-.012:.043)+Math.max(0,Math.cos(a))*.128+Math.max(0,Math.cos(a))* (id===2?.065:0),z])
 if(id===0)oval(group,hair,0,.19,-.098,.052,.053,.048)
 distanceHeads.set(id,group)
 return group
}
export function colleague(scene,atlas,id,style=null){
 const rig=new OfficeRig(),root=rig.root,scale=style?.scale??[.923,1.012,.953,1.025][id]
 root.scale.setScalar(scale);scene.add(root)
 const name=style?.name??names[id],coat=style?.coat??jackets[id]
 const mesh=new T.SkinnedMesh(tailoring(id,coat),cloth)
 mesh.name='Sentinel / '+name;mesh.receiveShadow=true
 rig.fox.add(mesh);mesh.bind(rig.skeleton,new T.Matrix4())
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.97,0),1.85)
 const head=joint(rig.head,0,-.138,.013)
 const animate=portrait(head,atlas,id===3?-1:id,style?.frames)
 head.scale.set(id===3?1.13:1.035,id===3?1.035:1,1.02)
 const detail=details(rig.chest,id,coat,name,style?.role)
 const low=distant(rig.head,id,atlas)
 if(style)head.scale.x*=style.width
 low.position.copy(head.position);low.scale.copy(head.scale);low.visible=false
 const suitIndex=mesh.geometry.index
 let closeHands=true
 function lod(distance){
  const detailed=distance<(closeHands?4.83:4.27)
  if(detailed!==closeHands){gesture.lod(detailed);closeHands=detailed}
  animate.lod(distance)
  const near=distance<(style?(head.visible?8.6:7.5):(head.visible?10.4:9.3))
  if(near===head.visible)return
  mesh.geometry.setIndex(near?suitIndex:mesh.geometry.userData.farIndex)
  detail.visible=head.visible=near
  low.visible=!near
 }
 const {group:file,page}=folder(rig.armR.hd,id)
 rig.page=page
 const standing=[shadow(root,0,.004,0,.85,.59,.76)]
 for(const leg of rig.legs)standing.push(shadow(leg.ankle,0,-.098,.051,.34,.52,.75))
 // Project a broadening shadow onto the floor, not onto the airborne
 // root. Suppress the two ankle decals until the shoes actually land.
 function airShadow(height){
  const patch=standing[0],u=Math.min(1,height/.95)
  if(!u&&patch.position.y===.004)return
  patch.position.y=.004-height/scale
  patch.material.opacity=.76-.57*u
  patch.scale.setScalar(1+.49*u)
  for(let i=1;i<3;i++)standing[i].visible=height<.016
 }
 const contact=rig.contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({map:m.ao.map,transparent:true,depthWrite:false,opacity:.83}),3)
 contact.visible=contact.frustumCulled=false
 root.add(contact)
 const free=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-.097)
 const gesture=dexterity(rig,id,file)
 const actor={group:root,vel:new T.Vector3(),seed:style?.serial??id*1.67}
 let speaking=0,elapsed=0
 function reset(){
  rig.reset();speaking=elapsed=0;page.visible=true;airShadow(0)
  if(!rig.dying)return
  rig.dying=false
  actor.onBump=rig.ragdoll.onBump=rig.ragdoll.discharge=null
  root.visible=mesh.frustumCulled=true
  contact.visible=false
  for(const s of standing)s.visible=true
  file.add(page);page.position.set(0,-.205,-.012)
  page.quaternion.identity();page.scale.setScalar(1)
 }
 function knockdown(point,side,onBump){
  if(rig.dying)return
  const h=rig.impact
  const dir=new T.Vector3(h.x,h.y,h.z).applyQuaternion(root.quaternion)
  const length=Math.hypot(dir.x,dir.z)
  actor.deathPushX=length>.05?dir.x/length:-Math.sin(root.rotation.y)
  actor.deathPushZ=length>.05?dir.z/length:-Math.cos(root.rotation.y)
  actor.power=h.power;actor.hitTorque=h.torque;actor.onBump=onBump
  const rag=rig.ragdoll??=new SentinelRagdoll(rig)
  rag.start(actor,h.heavy?'heavy':side<0?'light':'thrust',point,dir)
  mesh.frustumCulled=false
  for(const s of standing)s.visible=false
 }
 function down(dt,t){
  if(!root.visible||!rig.dying)return
  elapsed+=dt
  rig.ragdoll.age=elapsed
  if(elapsed>rig.ragdoll.visibleUntil){root.visible=false;return}
  rig.ragdoll.advance(dt,actor)
  if(elapsed<.55){
   animate(dt,t,0,0,0,-1,0,elapsed+.1)
   gesture(t,0,0,0,elapsed)
  }
 }
 return {root,scale,rig,reset,knockdown,down,lod,pose(dt,t,speed,look,address,recoil,age=address?t:-1){
  const f=rig.response?.active?rig.response:null
  airShadow(f?.reaction?.flight?.h||0)
  if(f)actor.vel.set(f.vx,0,f.vz)
  else actor.vel.set(Math.sin(root.rotation.y)*speed,0,Math.cos(root.rotation.y)*speed)
  speaking+=(address-speaking)*(1-Math.exp(-dt*12))
  if(head.visible)animate(dt,t,look,speed,speaking,age,recoil,0,f||((rig.response?.speak||0)>0?rig.response:null))
  rig.pose(dt,t,speed/scale,look,speaking,recoil,id)
  file.quaternion.copy(rig.armR.rotation).invert()
  file.rotateY(-1.24*(1-speaking)+speaking*[.17,-.26,.19,.27][id])
  file.rotateZ(.12*Math.sin(t*1.8+id)+.06*speaking)
  file.rotateX(.012-.26*speaking)
  if(f?.dropped)file.quaternion.slerp(free,rig.acting.weight)
  gesture(t,speed,speaking,recoil,0)
 }}
}
