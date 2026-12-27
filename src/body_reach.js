import * as T from 'three'
import {obstruction,reach} from './office_senses.js'

const p=new T.Vector3(),v=new T.Vector3(),inv=new T.Quaternion()
export function clearReach(a,b){
 return !obstruction(a.x,a.y,a.z,b.x,b.y,b.z,reach)
}
// Same local sockets for aiming, reacting and waking a rigid link. Update
// the skeleton in parent order without walking clothing / face meshes.
function sites(rig,test){
 const {pelvis,spine,chest,neck,head}=rig
 pelvis.updateWorldMatrix(true,false)
 function probe(bone,y,z,r,zone,side=0){
  p.set(0,y,z).applyMatrix4(bone.matrixWorld)
  test(bone,r,zone,side)
 }
 probe(pelvis,.014,0,.146,'pelvis')
 spine?.updateWorldMatrix(false,false)
 chest.updateWorldMatrix(!spine,false)
 probe(chest,-.119,0,.14,'abdomen')
 probe(chest,.06,0,.174,'chest')
 probe(chest,.158,0,.14,'chest')
 neck?.updateWorldMatrix(false,false)
 head.updateWorldMatrix(!neck,false)
 probe(head,0,0,.13,'head')
 probe(head,-.105,0,.087,'head')
 for(const {hip,knee,ankle,side} of rig.legs||[]){
  hip.updateWorldMatrix(false,false)
  probe(hip,-.14,0,.104,'thigh',side)
  probe(hip,-.29,0,.1,'thigh',side)
  knee.updateWorldMatrix(false,false)
  probe(knee,0,.018,.09,'knee',side)
  probe(knee,-.149,0,.082,'shin',side)
  probe(knee,-.29,0,.075,'shin',side)
  ankle.updateWorldMatrix(false,false)
  probe(ankle,-.025,.065,.09,'foot',side)
 }
 for(const {sh,el,hd,side} of rig.arms||[]){
  sh.updateWorldMatrix(false,false)
  probe(sh,-.036,0,.095,'shoulder',side)
  probe(sh,-.187,0,.082,'arm',side)
  el.updateWorldMatrix(false,false)
  probe(el,-.015,0,.078,'forearm',side)
  probe(el,-.17,0,.067,'forearm',side)
  hd.updateWorldMatrix(false,false)
  probe(hd,-.061,0,.065,'hand',side)
 }
}
// Swept loose objects query the same joints, bounded by the actual
// segment and by the first occluder. No stationary chair contacts.
export function fallenContact(rig,from,axis,size,limit,clear){
 const len=axis.lengthSq()
 if(rig.ragdoll.hips.display.distanceToSquared(from)>(1.45+size+Math.sqrt(len))**2)return limit
 sites(rig,(_,radius)=>{
  v.subVectors(p,from)
  const u=Math.min(1,v.dot(axis)/len)
  if(u<0||u>=limit||v.addScaledVector(axis,-u).lengthSq()>(radius*rig.root.scale.y+size)**2)return
  if(clear(p))limit=u
 })
 return limit
}
export function locate(rig,point){
 let best=Infinity,site
 sites(rig,(bone,r,zone,side)=>{
  const d=p.distanceToSquared(point)/(r*r)
  if(d<best){best=d;site={bone,side,zone}}
 })
 return site
}
export function bodyReach(actor,camera,distance,out,spread=0){
 const {rig}=actor,eye=camera.position,down=rig.dying
 const root=down?rig.ragdoll?.hips.display:actor.p
 if(!root||(root.x-eye.x)**2+(root.z-eye.z)**2>(distance+(down?1.45:1.07))**2)return Infinity
 inv.copy(camera.quaternion).invert()
 const scale=rig.root?.scale.y||1
 let best=Infinity
 sites(rig,(bone,radius,zone,side)=>{
  v.subVectors(p,eye)
  const r=v.length()
  if(r>distance||r<.06)return
  v.applyQuaternion(inv)
  if(v.z>=0)return
  const dot=-v.z/r,miss=Math.hypot(v.x,v.y),edge=Math.max(0,miss-radius*scale)
  if(down){
   if(dot<.91||edge>.072+.052*r)return
  }else if(spread){
   if(Math.abs(Math.atan2(v.x,-v.z))>spread||Math.abs(v.y)>.416+r*.067)return
  }else if(dot<.716||Math.abs(v.y)>.32+r*.35)return
  // Favour the aimed joint. Retain the wider assist cone for a swing
  // passing the body, without distant hands stealing centred blows.
  const score=.19*r+1.4*edge+.64*miss+.35*Math.abs(v.y)+(side?.014:0)
  if(score>=best||!clearReach(eye,p))return
  best=score;out.copy(p)
 })
 return best
}
