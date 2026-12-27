// First-person workshop effects. All positions are in world space and
// depth-tested. No full-screen flash or second camera on special attacks.
import * as T from 'three'
import {canvas} from './rig.js'
import {filaments} from './filaments.js'
import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
const V=T.Vector3,{sin,cos,PI}=Math,{smoothstep:s}=T.MathUtils,TAU=2*PI
const amber=[4.6,1.65,.21],warm=[6.2,3.91,1.4],cool=[.65,1.63,1.85],blue=[.86,1.53,5.6],white=[4.4,5.7,9.1]
function unlit(map){
 const m=new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 m.userData.transient=true
 return m
}
function stampArt(){
 return canvas(640,384,(g,w,h)=>{
  let seed=741
  function rand(){seed=Math.imul(seed,16807)>>>0;return seed/4294967296}
  g.translate(w/2,h/2);g.rotate(-.055)
  g.shadowColor='#4a2028';g.shadowBlur=6;g.shadowOffsetY=4
  g.fillStyle='#ffebc9'
  g.beginPath();g.moveTo(-274,-140)
  for(let i=0;i<=54;i++)g.lineTo(-270+10*i,-146+rand()*6)
  for(let i=0;i<=27;i++)g.lineTo(280-10*(i%2),-134+10*i)
  for(let i=0;i<=54;i++)g.lineTo(270-10*i,136+rand()*6)
  for(let i=0;i<=27;i++)g.lineTo(-280+11*(i%2),134-10*i)
  g.closePath();g.fill()
  g.shadowColor='transparent'
  g.rotate(-.043)
  g.lineJoin='round'
  g.lineWidth=11;g.strokeStyle='#ae1714';g.strokeRect(-245,-110,490,214)
  g.lineWidth=2;g.strokeRect(-232,-97,464,188)
  g.fillStyle='#bc1716';g.textAlign='center';g.textBaseline='middle'
  g.font='900 182px "STKaiti","Songti SC","PingFang SC",serif'
  g.lineWidth=5;g.strokeStyle='#bc1716'
  for(const k of [0,1]){g.strokeText('驳回'[k],k*208-104,-1);g.fillText('驳回'[k],k*208-104,-1)}
  for(let i=0;i<6000;i++){
   g.fillStyle=i%3?'#fff5db9e':'#5d241026';g.fillRect(rand()*502-251,rand()*231-117,rand()*3.6,rand()*2)
  }
  g.globalCompositeOperation='destination-out'
  for(let k=0;k<2;k++){
   g.beginPath();g.arc(0,k?140:-146,14,0,TAU);g.fillStyle='#000';g.fill()
  }
 })
}
function formArt(){
 return canvas(96,136,(g,w,h)=>{
  g.fillStyle='#f9f4de';g.fillRect(0,0,w,h)
  g.fillStyle='#9a3f26';g.fillRect(10,14,28,6)
  g.fillStyle='#808889';g.fillRect(10,26,76,2)
  for(let i=0;i<11;i++)g.fillRect(10,38+i*8,60+14*cos(i*52),1.5)
  g.strokeStyle='#c93216';g.lineWidth=2;g.beginPath();g.arc(63,104,13,0,TAU);g.stroke()
 })
}
export function signatureFX(scene,camera,reduced,marks){
 const rays=filaments(scene,820,'工坊 / 接触光迹')
 const art=stampArt(),eye=camera.position
 const seals=[0,1].map(()=>{
  const o=new T.Mesh(new T.PlaneGeometry(1,.6),unlit(art))
  o.name='退件章 / 驳回存根';o.visible=false;scene.add(o)
  return {o,age:2,p:new V(),v:new V(),q:new T.Quaternion(),scale:1}
 })
 // Small matching physical paper clipped to the lapel, lost as soon as
 // the mark expires. Only the outer face is printed, never through walls.
 const tickets=new T.InstancedMesh(new T.PlaneGeometry(.134,.0804),unlit(art),18)
 tickets.material.side=T.FrontSide;tickets.name='退件章 / 四秒签条'
 tickets.frustumCulled=false;tickets.visible=false;scene.add(tickets)
 tickets.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const slips=new T.InstancedMesh(new T.PlaneGeometry(.093,.133),unlit(formArt()),36)
 slips.frustumCulled=false;slips.name='工坊 / 气流单据';slips.visible=false
 slips.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(slips)
 const paper=Array.from({length:36},()=>({age:2,p:new V(),v:new V(),spin:0,life:.7,size:1}))
 const waves=[0,1].map(()=>({age:2,p:new V(),f:new V(),x:new V(),y:new V()}))
 const sparks=Array.from({length:68},()=>({age:2,p:new V(),v:new V(),life:.215}))
 const chain=Array.from({length:4},()=>({a:new V(),b:new V(),anchor:new V(),bone:null}))
 const charged=new Set()
 const stats={events:0,last:0,heavy:false,hits:0,links:0,mark:false,active:0,serial:0}
 const a=new V(),b=new V(),c=new V(),e=new V(),f=new V(),x=new V(),y=new V(),o=new T.Object3D()
 let sc=0,pc=0,wc=0,spark=0,count=0,zap=0,seed=9835
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function reset(){
  count=0;sc=pc=wc=spark=zap=0;charged.clear()
  for(const link of chain)link.bone=null
  for(const group of [seals,waves,paper,sparks])for(const item of group)item.age=2
  for(const {o} of seals)o.visible=false
  tickets.visible=slips.visible=false;rays.flush()
  stats.events=stats.last=stats.links=stats.hits=stats.active=0;stats.mark=stats.heavy=false
 }
 function scatter(at,n,air){
  for(let j=0;j<(reduced.matches?Math.ceil(n*.4):n);j++){
   const q=paper[pc++%paper.length]
   const angle=rand()*TAU,side=cos(angle),height=sin(angle)
   q.age=0;q.life=.41+.32*rand();q.spin=9*rand()+5
   q.size=air?.58+.52*rand():.39+.51*rand()
   q.p.copy(at).addScaledVector(x,side*(air?.32:.1)).addScaledVector(y,height*(air?.23:.07))
   q.v.copy(x).multiplyScalar(side*(1+rand()*1.93)).addScaledVector(y,height*1.11+1.06)
    .addScaledVector(f,air?1.73+rand()*3:rand()-.68)
  }
 }
 function burst(at,n,electric){
  for(let j=0;j<(reduced.matches?n/3:n);j++){
   const q=sparks[spark++%sparks.length],angle=(j+rand())/n*TAU
   q.p.copy(at).addScaledVector(f,-.16);q.age=0;q.life=.104+rand()*.188
   q.v.copy(x).multiplyScalar(cos(angle)).addScaledVector(y,sin(angle))
    .multiplyScalar(.91+rand()*2.05).addScaledVector(f,rand()*1.29-.96)
   q.electric=electric
  }
 }
 // Bind the attachment to the actual contacted body, never to a point
 // at standing height. The final static bleeds along a moving sleeve.
 function charge(link,actor){
  link.bone=null
  if(!actor)return
  charged.add(actor)
  const g=actor.rig
  let near=Infinity
  for(const bone of [g.chest,g.head,g.pelvis,g.legL.knee,g.legR.knee]){
   const d=bone.getWorldPosition(a).distanceToSquared(link.b)
   if(d<near){near=d;link.bone=bone}
  }
  link.bone.worldToLocal(link.anchor.copy(link.b))
 }
 function bleed(){
  for(const actor of charged){
   const q=actor.fear.reaction,g=actor.rig
   if(q?.id!==GRID||!actor.root.visible||q.phase>q.end||g.dying&&(!g.ragdoll.discharge||g.ragdoll.asleep||g.ragdoll.time>q.end)){
    charged.delete(actor);continue
   }
   if(reduced.matches||q.pulse<.17)continue
   const arm=q.side*(q.beat%2===0?-1:1)>0?g.armL:g.armR
   const seed=(q.beat*97+actor.id*139)>>>0
   const amp=q.pulse*(q.link?.64:.88)
   // Lift the conductor only to the surface of the jacket. All strokes
   // keep normal world depth testing and use the shared filament buffer.
   arm.sh.getWorldPosition(b)
   a.set(arm.side*.05,.087,.162).applyMatrix4(g.chest.matrixWorld)
   b.addScaledVector(c.subVectors(eye,b).normalize(),.094)
   arm.el.getWorldPosition(e);e.addScaledVector(c.subVectors(eye,e).normalize(),.069)
   rays.arc(a,b,eye,.00283,7,seed,amp,.097)
   rays.arc(b,e,eye,.00216,7,seed+1,amp*.76,.089)
   if(q.beat>1){
    arm.hd.getWorldPosition(b);b.addScaledVector(c.subVectors(eye,b).normalize(),.05)
    rays.arc(e,b,eye,.00182,7,seed+2,amp*.74,.059)
   }
  }
  return charged.size
 }
 function fire(d,point,others,direct){
  camera.getWorldDirection(f)
  x.set(1,0,0).applyQuaternion(camera.quaternion);y.set(0,1,0).applyQuaternion(camera.quaternion)
  stats.active=1;stats.serial++;stats.events++;stats.last=d.weapon;stats.heavy=d.heavy
  stats.links=0;stats.hits=others.length+Number(!!direct);stats.mark=false
  if(d.weapon===CANOPY&&d.heavy){
   const q=waves[wc++%waves.length]
   q.p.copy(eye);q.f.copy(f);q.x.copy(x);q.y.copy(y);q.age=0
   a.copy(eye).addScaledVector(f,.86).addScaledVector(y,-.27)
   scatter(a,14,true)
  }
  if(!point)return
  if(d.weapon===GRID){
   chain[0].b.copy(point);count=1;zap=0;charge(chain[0],direct)
   for(const target of others){
    const link=chain[count++]
    link.a.copy(target.from);link.b.copy(target.point);charge(link,target.a)
   }
   for(let j=0;j<count;j++)burst(chain[j].b,j?10:17,true)
   stats.links=count-1
  }
  if(d.weapon===REEL||d.weapon===CANOPY&&!d.heavy)burst(point,d.heavy?23:11,false)
  if(d.weapon!==SEAL)return
  const q=seals[sc++%seals.length]
  const distance=eye.distanceTo(point)
  q.age=0;q.scale=Math.min(d.heavy?.576:.461,distance*.33)
  q.p.copy(point).lerp(eye,.16).addScaledVector(x,-.219*distance).addScaledVector(y,.094*distance)
  q.q.copy(camera.quaternion);q.v.copy(x).multiplyScalar(-.16).addScaledVector(y,.43)
  scatter(q.p,d.heavy?11:6,false);stats.mark=true
 }
 function lightning(dt,hands){
  if(!count)return
  const power=(stats.heavy?1:.69)*(reduced.matches?.42:1)
  zap+=dt
  if(zap>.278||!hands.models[6].visible){count=0;return}
  const grid=hands.models[6],frame=Math.floor(zap*24)
  chain[0].a.set(-.382,-.007,0).applyQuaternion(grid.quaternion).add(grid.position)
  for(let j=0;j<count;j++){
   const {a:p,b:q,bone,anchor}=chain[j],k=zap-j*.024
   if(bone)bone.localToWorld(q.copy(anchor))
   if(j)p.copy(chain[j-1].b)
   if(k<0)continue
   const energy=power*(1-s(k,.065,.212))
   if(energy<=0)continue
   const r=j?.0053:.0039,id=frame*779+503*j+219
   b.copy(q).lerp(eye,.065);a.copy(p)
   if(j)a.lerp(eye,.065)
   c.lerpVectors(a,b,.48)
   e.copy(c).addScaledVector(x,.152*sin(id)).addScaledVector(y,.185*cos(id))
   rays.arc(a,b,eye,r,18,id,energy,.128)
   rays.arc(a,b,eye,r*.38,14,id+7,energy*.63,.233)
   rays.arc(c,e,eye,r*.42,8,id+31,energy*.87,.07)
   for(let l=0;l<6;l++){
    c.copy(b).addScaledVector(x,.11*cos(l*1.047)).addScaledVector(y,.11*sin(l*1.047))
    rays.line(b,c,eye,.0032,white,blue,energy,0)
   }
  }
 }
 function curl(q,p,r,k,i){
  const angle=.84*k+.7*r+1.257*i
  const range=.87+q.age*6.2-.61*(1-k)
  p.copy(q.p).addScaledVector(q.f,range).addScaledVector(q.y,-.285)
   .addScaledVector(q.x,r*1.42*cos(angle)).addScaledVector(q.y,r*.88*sin(angle))
 }
 function lapels(t){
  let n=0
  for(const [actor,end] of marks){
   if(!actor.root.visible||actor.rig.dying||actor.fall||end<=t)continue
   const chest=actor.rig.chest
   chest.updateWorldMatrix(true,false)
   o.position.set(-.083,.065,.159)
   o.rotation.set(-.185+.085*sin(t*14),-.426,.17)
   o.scale.setScalar(s(end-t,0,.23))
   o.updateMatrix();o.matrix.premultiply(chest.matrixWorld)
   tickets.setMatrixAt(n++,o.matrix)
  }
  tickets.visible=n>0
  if(n){tickets.count=n;tickets.instanceMatrix.needsUpdate=true}
 }
 function tick(dt,armed,hands,t){
  if(!armed){if(stats.events)reset();return}
  if(marks.size||tickets.visible)lapels(t)
  if(!stats.active)return
  lightning(dt,hands)
  let alive=count+bleed()
  for(const q of seals){
   if(q.age>=.68)continue
   const u=q.age+=dt
   q.o.visible=u<.68
   q.o.material.opacity=1-s(u,.37,.68)
   q.o.scale.setScalar(q.scale*(.69+.31*s(u,0,.044)+.14*sin(44*u)*Math.exp(-u*15)))
   q.o.position.copy(q.p).addScaledVector(q.v,u).addScaledVector(y,-u*u*.39)
   q.o.quaternion.copy(q.q);q.o.rotateZ(.212-u*.51);q.o.rotateY(.14*sin(u*9));alive++
  }
  for(const q of waves){
   if(q.age>=.396)continue
   const u=q.age+=dt,alpha=(1-s(u,.058,.391))*(reduced.matches?.35:.8)
   for(let i=0;i<5;i++){
    const r=.331+u*3.45
    for(let j=0;j<14;j++){
     const v=j/14,w=(j+1)/14
     curl(q,a,r,v,i);curl(q,b,r,w,i)
     rays.line(a,b,eye,.00179+u*.004,cool,cool,alpha*sin(v*PI),alpha*sin(w*PI))
     if(i%2===0){
      curl(q,a,r*.872,v,i);curl(q,b,r*.872,w,i)
      rays.line(a,b,eye,.00141,cool,null,.56*alpha*sin(v*PI),.56*alpha*sin(w*PI))
     }
    }
   }
   alive++
  }
  let n=0
  for(const q of paper){
   if(q.age>=q.life)continue
   const u=q.age+=dt,phase=u*q.spin
   o.position.copy(q.p).addScaledVector(q.v,u/(1+u*.55));o.position.y-=2.27*u*u
   o.rotation.set(phase,phase*1.39,phase*.72+q.spin)
   o.scale.setScalar(q.size*(1-s(u/q.life,.69,1)))
   o.updateMatrix();slips.setMatrixAt(n++,o.matrix)
  }
  slips.visible=n>0
  if(n){slips.count=n;slips.instanceMatrix.needsUpdate=true;alive+=n}
  for(const q of sparks){
   if(q.age>=q.life)continue
   const u=q.age+=dt,intensity=(1-u/q.life)*(reduced.matches?.36:.82)
   b.copy(q.p).addScaledVector(q.v,u);b.y-=2.1*u*u
   a.copy(b).addScaledVector(q.v,-.033);a.y+=.127*u
   rays.line(a,b,eye,.0019,q.electric?white:warm,q.electric?blue:amber,0,intensity)
   alive++
  }
  rays.flush();stats.active=alive
 }
 return {fire,reset,tick,stats}
}
