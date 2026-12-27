import * as T from 'three'
import {mat,box,joint,canvas,sheet,batch,V} from './rig.js'
import {papers} from './zhou.js'

export function paperwork(scene){
 const names=['顺手改下','再来一版','今晚交付']
 const targets=names.map((name,i)=>{
  const group=joint(scene)
  group.name=name
  const pad=joint(group);papers(pad);batch(pad);pad.scale.setScalar(1.85)
  const seal=canvas(512,195,g=>{
   g.fillStyle='#f6deaa';g.fillRect(0,0,512,195)
   g.strokeStyle='#a32d1f';g.lineWidth=6;g.strokeRect(9,9,494,177)
   g.fillStyle='#992e1e';g.font='bold 78px sans-serif';g.textAlign='center';g.fillText(name,256,103)
   g.font='bold 29px monospace';g.fillText('0'+(i+1)+'   /   URGENT',256,159)
  })
  sheet(pad,seal,-.06,-.033,.038,.189,.072).rotation.z=.09
  const flaps=[]
  for(let j=0;j<5;j++){
   const o=box(group,mat(j%2?0xe9d2ac:0xfff3db),0,0,0,.36,.27,.002)
   flaps.push(o)
  }
  group.visible=false
  return {group,flaps}
 })
 const pool=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat(0xffffff,.75),92)
 pool.frustumCulled=false;pool.count=0;scene.add(pool)
 const bits=Array.from({length:92},()=>({life:0,p:new V(),v:new V(),r:0}))
 const dummy=new T.Object3D(),color=new T.Color()
 function burst(at,big){
  let n=big?64:23
  for(const b of bits){
   if(b.life>0)continue
   b.life=.72+Math.random()*.85;b.p.copy(at);b.r=Math.random()
   b.v.set((Math.random()-.5)*4,Math.random()*(big?4:2.8)-.4,(Math.random()-.36)*2)
   if(!--n)break
  }
 }
 function tick(dt,t,d,camera){
  targets.forEach(({group,flaps},i)=>{
   group.visible=d.stage==='files'&&d.index===i
   if(!group.visible)return
   const shake=Math.sin(d.recoil*Math.PI)
   const appear=T.MathUtils.smoothstep(d.age,0,.37)
   group.scale.setScalar(.05+.95*appear)
   group.position.set([1.43,.74,2.12][i]+.15*Math.sin(t*2.1),1.4+.102*Math.sin(t*3.6)+.38*(1-appear),-20.5-.215*shake)
   group.lookAt(camera.position)
   group.rotateZ(.135*Math.sin(t*2.66)+d.side*shake*.63)
   flaps.forEach((o,j)=>{
    const a=t*2.1+j*1.25664
    o.position.set(.24*Math.cos(a),.18*Math.sin(a),-.13-.08*Math.sin(a))
    o.rotation.set(.48*Math.sin(a*2),.4*Math.cos(a),a)
   })
  })
  let n=0
  for(const b of bits){
   if(b.life<=0)continue
   b.life-=dt
   b.v.y-=dt*5;b.v.multiplyScalar(Math.exp(-1.9*dt));b.p.addScaledVector(b.v,dt)
   b.p.y=Math.max(.03,b.p.y)
   dummy.position.copy(b.p)
   dummy.rotation.set(b.r*7+t*6,t*3+b.r,t*8*b.r)
   const size=(.032+.078*b.r)*T.MathUtils.smoothstep(b.life,0,.48)
   dummy.scale.set(size,size*.68,.001);dummy.updateMatrix()
   pool.setMatrixAt(n,dummy.matrix);pool.setColorAt(n++,color.setHex(b.r<.24?0xbd2719:b.r<.48?0xffae38:0xffe6c5))
  }
  pool.count=n
  if(n){pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true}
 }
 return {tick,burst,point:i=>targets[i].group.position,reset(){for(const b of bits)b.life=0;pool.count=0}}
}
