import * as T from 'three'
import {obstruction,reach} from './office_senses.js'

const p=new T.Vector3(),v=new T.Vector3(),inv=new T.Quaternion()
export function clearReach(a,b){
 return !obstruction(a.x,a.y,a.z,b.x,b.y,b.z,reach)
}
// Use the live sockets, not a point floating at standing chest height. At
// floor level the shins are sometimes the only part in front of the desk.
export function bodyReach(actor,camera,distance,out,spread=0){
 const {rig,fear:f}=actor,eye=camera.position,root=actor.p
 if((root.x-eye.x)**2+(root.z-eye.z)**2>(distance+.875)**2)return Infinity
 inv.copy(camera.quaternion).invert()
 let best=Infinity
 function test(bone,y,penalty){
  bone.updateWorldMatrix(true,false)
  p.set(0,y,0).applyMatrix4(bone.matrixWorld)
  v.subVectors(p,eye)
  const r=v.length()
  if(r>distance||r<.06)return
  v.applyQuaternion(inv)
  if(v.z>=0)return
  const dot=-v.z/r
  if(spread){
   if(Math.abs(Math.atan2(v.x,-v.z))>spread||Math.abs(v.y)>.416+r*.067)return
  }else if(dot<.716||Math.abs(v.y)>.32+r*.35)return
  const score=r*(.24+1.9*(1-dot))+penalty+.34*Math.abs(v.y)
  if(score>=best||!clearReach(eye,p))return
  best=score;out.copy(p)
 }
 test(rig.chest,.104,0)
 test(rig.head,0,.033)
 test(rig.pelvis,.014,.064)
 if(f?.sink>.38){
  test(rig.legR.knee,0,.1);test(rig.legL.knee,0,.1)
  if(f.flat>.48){
   test(rig.legR.ankle,.03,.15);test(rig.legL.ankle,.03,.15)
  }
 }
 return best
}
