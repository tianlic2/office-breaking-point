// Evaluate extras once at the contact key, before breaking any glazing.
// Extra targets share the ordinary hit, XP, panic and ragdoll path.
import * as T from 'three'
import {bodyReach,clearReach} from './body_reach.js'
import {CANOPY,GRID,SEAL,reachFor} from './weapons.js'

export function specialContacts(camera,people,chief,d){
 const seals=new Map(),probe=new T.Vector3(),ray=new T.Vector3()
 const eye=camera.position
 const active=a=>a.root.visible&&!a.rig.dying&&(a===chief?d.stage==='boss'&&!d.out:!a.fall&&a.hp>0)
 function reset(){
  seals.clear()
  d.marked=false
 }
 function check(t,a){
  if(seals.size)for(const [person,end] of seals)if(end<=t||!active(person))seals.delete(person)
  d.marked=!!a&&seals.has(a)
 }
 function stamp(t,a,survived){
  if(!a)return
  if(d.marked)seals.delete(a)
  else if(d.weapon===SEAL&&!d.heavy&&survived)seals.set(a,t+4)
 }
 function collect(list,primary,origin){
  // Free play continues in the office after opening the lift. A direct
  // file interaction itself stays a single, ordered objective.
  const roaming=d.free&&!d.hunt
  if(!d.heavy||(d.stage!=='boss'&&!roaming)||(d.canHit&&!primary))return
  if(d.weapon===CANOPY){
   for(const a of people){
    if(a===primary||!active(a))continue
    const score=bodyReach(a,camera,reachFor(d),probe,.832)
    if(Number.isFinite(score))list.push({a,point:probe.clone(),score})
   }
   list.sort((a,b)=>a.score-b.score)
   list.length=Math.min(list.length,5-Number(!!primary))
  }
  if(d.weapon!==GRID||!primary)return
  // A discharge starts on an actual body. Each successive link must
  // clear both the previous contact and the player's line of sight.
  let from=origin
  const visited=new Set([primary])
  camera.getWorldDirection(ray)
  for(let i=0;i<(d.mastered?3:2);i++){
   let limit=3.2**2+1e-8,best
   for(const a of people){
    if(!active(a)||visited.has(a)||a.p.distanceToSquared(from)>20)continue
    a.rig.chest.updateWorldMatrix(true,false)
    probe.set(0,.074,0).applyMatrix4(a.rig.chest.matrixWorld)
    const dist=probe.distanceToSquared(from)
    if(dist>=limit||ray.dot(probe)-ray.dot(eye)<.1)continue
    if(!clearReach(from,probe)||!clearReach(eye,probe))continue
    best={a,point:probe.clone(),from};limit=dist
   }
   if(!best)break
   list.push(best);visited.add(best.a);from=best.point
  }
 }
 return {reset,check,stamp,collect,seals}
}
