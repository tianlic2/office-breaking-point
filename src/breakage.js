import {cleave} from './glass_cells.js'
// The visible pane is one sheet until it fails. Cracks live in local UVs,
// while the loose shards and caps have a finite, world-space pool.
import * as T from 'three'
import {scene,movable,m} from './build.js'
import {nearby} from './collision_field.js'
import {paint} from './materials.js'
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4
const TAU=2*Math.PI,unit=new V(1,1,1),down=new Q().setFromAxisAngle(new V(1,0,0),-Math.PI/2)
const scratch=new M(),plane=new M(),a=new V(),b=new V(),c=new V(),q=new Q(),tint=new T.Color()
const rand=(l,h)=>l+Math.random()*(h-l)
function instances(name,geo,mat,max){
 const mesh=new T.InstancedMesh(geo,mat,max)
 mesh.name=name;mesh.frustumCulled=false;mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 return mesh
}
function lines(g,w){
 // Fine secondary branches and intermittent curves across the main fissures.
 g.translate(w/2,w/2)
 const n=21,rays=[]
 function branch(x,y,angle,len,width,depth){
  g.beginPath();g.moveTo(x,y)
  for(let i=1;i<=7;i++){
   const dir=angle+rand(-.25,.25)
   x+=Math.cos(dir)*len/7;y+=Math.sin(dir)*len/7
   g.lineTo(x,y)
  }
  g.lineWidth=width;g.strokeStyle='rgba(240,253,255,'+rand(.42,.98)+')';g.stroke()
  if(depth>0){
   branch(x,y,angle+rand(-.22,.22),len*1.24,width*.89,depth-1)
   if(Math.random()<.68)branch(x,y,angle+(Math.random()<.5?-1:1)*rand(.35,.95),len*.83,width*.57,0)
  }
 }
 for(let i=0;i<n;i++){
  const angle=TAU*(i+Math.random()*.6)/n
  rays.push(angle)
  branch(0,0,angle,rand(17,50),rand(1.2,2.3),Math.floor(rand(2,7)))
 }
 for(let s=0;s<7;s++){
  let r=rand(11,31)*(s+1)
  g.lineWidth=.9;g.strokeStyle='rgba(195,231,255,.83)';g.beginPath()
  for(const angle of rays){
   r*=rand(.83,1.14)
   const x=Math.cos(angle)*r,y=Math.sin(angle)*r
   if(Math.random()>.19+s*.09)g.lineTo(x,y)
   else g.moveTo(x,y)
  }
  g.stroke()
 }
 for(let i=0;i<160;i++){
  const p=rand(0,TAU),r=rand(0,28)**1.28
  g.fillStyle='rgba(240,252,255,'+rand(.4,.99)+')'
  g.fillRect(Math.cos(p)*r,Math.sin(p)*r,rand(.5,5),rand(.6,3))
 }
}
function damageLayer(lcd,capacity){
 const texture=paint(768,768,lines)
 const mat=new T.MeshBasicMaterial({map:texture,transparent:true,side:lcd?T.FrontSide:T.DoubleSide,depthWrite:false})
 mat.userData.transient=true
 mat.forceSinglePass=true
 const offsets=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 const geometry=new T.PlaneGeometry(1,1)
 geometry.setAttribute('fracture',offsets)
 const layer=instances(lcd?'液晶断层':'玻璃裂纹',geometry,mat,capacity)
 layer.renderOrder=lcd?4:5
 const now={value:0}
 mat.customProgramCacheKey=()=>lcd?'panelFault':'laminate'
 mat.onBeforeCompile=s=>{
  s.uniforms.faultTime=now
  s.vertexShader='attribute vec4 fracture; varying vec4 sourceUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sourceUV=fracture;')
  s.fragmentShader='varying vec4 sourceUV; uniform float faultTime;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 d=vMapUv-sourceUV.xy;
   vec2 physical=d*vec2(sourceUV.z,1.);
   vec2 paperUV=physical*${lcd?'0.88':'1.64'}+.5;
   float opacity=texture2D(map,clamp(paperUV,0.,1.)).a;
   float r=length(physical);
   ${lcd?`
    float col=floor(vMapUv.x*480.);
    float noise=fract(sin(col*871.83)*253.19);
    float pulse=exp(-max(faultTime-sourceUV.w,0.)*7.);
    float bands=(1.-step(.032,abs(d.x-.075)))*.94+(1.-step(.065,abs(d.x+.125)))*.71;
    float dead=step(r,.115+.023*sin(atan(d.y,d.x)*8.)+.039*noise);
    vec3 rgb=.43+.47*cos(col+vec3(0.,2.1,4.2));
    float line=(1.-step(.0017,abs(d.y+.032)))+step(.97,noise);
    diffuseColor.a=.69+.31*max(max(line,bands),dead)+.22*opacity;
    diffuseColor.rgb=vec3(.006,.007,.012)+pulse*.17*(.6+.5*sin(vMapUv.y*57.+faultTime*122.));
    diffuseColor.rgb+=(.15+noise*.58)*rgb*(.74*line+bands)*(1.-dead)+opacity*vec3(.26,.38,.47);
    diffuseColor.rgb+=.39*vec3(.17,.5,.72)*(1.-smoothstep(.001,.008,abs(d.y)));
   `:`
    float burst=exp(-max(faultTime-sourceUV.w,0.)*8.);
    diffuseColor=vec4(vec3(.66,.83,.92)+burst*.35,(opacity+burst*.36*exp(-r*26.))*(1.-smoothstep(.11,.307,r)));
   `}
  `)
 }
 const marks=new Set()
 return {layer,mark(o,point,t){
  const local=point.clone().sub(o.pos).applyQuaternion(o.inverse)
  o.mark={x:lcd?T.MathUtils.clamp(.5+local.x/.554,.03,.97):.5+local.x/o.width,
   y:lcd?T.MathUtils.clamp(.5+(local.y-.307)/.322,.035,.96):.5+local.y/2.472,t}
  marks.add(o)
 },update(t){
  now.value=t
  let i=0
  for(const o of marks){
   if(o.gone){marks.delete(o);continue}
   const w=lcd?.554:o.width,h=lcd?.322:2.472
   const surface=o.carryMatrix||o.matrix
   plane.makeScale(w,h,1).setPosition(0,lcd?.307:0,lcd?.0188:.001).premultiply(surface)
   offsets.setXYZW(i,o.mark.x,o.mark.y,w/h,o.mark.t);layer.setMatrixAt(i++,plane)
  }
  layer.count=i
  if(i)offsets.needsUpdate=layer.instanceMatrix.needsUpdate=true
 },reset(){marks.clear();layer.count=0}}
}
function cutGlass(){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3))
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1],2))
 g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({roughness:.12,metalness:.34,transparent:true,opacity:.38,
  envMapIntensity:2.4,side:T.DoubleSide,depthWrite:false})
 mat.userData.transient=true
 mat.forceSinglePass=true
 mat.customProgramCacheKey=()=> 'fracturePrism'
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 facetUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n facetUV=vec3(uv,dot(instanceColor,vec3(1.-uv.x-uv.y,uv.x,uv.y)));')
  s.fragmentShader='varying vec3 facetUV;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= vec3(.63,.83,.9);').replace('#include <opaque_fragment>',`
    float edge=abs(1.-facetUV.x-facetUV.y);
    float rim=1.-smoothstep(0.,max(.001,min(.18,fwidth(edge)*1.46)),edge);
    float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    float sun=pow(max(0.,dot(reflect(-normalize(vViewPosition),normal),normalize((viewMatrix*vec4(-.78,.21,-.58,0.)).xyz))),31.);
    outgoingLight=outgoingLight*.46+rim*vec3(.47,.65,.78)+vec3(.23,.37,.42)*f+sun*vec3(4.5,3.3,1.9);
    float line=1.-smoothstep(.012,.015,abs(facetUV.z+.248));
    outgoingLight=mix(outgoingLight,vec3(.81,.32,.079),line*.75);
    diffuseColor.a=min(.91,.105+rim*.46+sun*.7+f*.36+line*.58);
    #include <opaque_fragment>`)
 }
 const mesh=instances('夹层玻璃 · 断口',g,mat,7150);mesh.renderOrder=6
 return mesh
}
function stainMap(g,w){
 g.translate(w*.5,w*.5)
 for(let i=0;i<180;i++){
  const t=rand(0,TAU),r=rand(0,1),s=i<25?rand(17,56):rand(.8,5.8)
  g.fillStyle='rgba(86,41,14,'+rand(.5,.93)+')'
  g.beginPath();g.arc(Math.cos(t)*r*(i<25?46:118),Math.sin(t)*r*(i<25?30:109),s,0,TAU);g.fill()
 }
}
// A slight lifted corner catches the window light. The front reuses the
// actual drawing sheets on the shelf, while the back shows thin paper.
function sheets(){
 const geo=new T.PlaneGeometry(1,1,5,4),v=geo.attributes.position,uv=geo.attributes.uv
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i)
  v.setZ(i,.078*(x*x+y*y*.3)+.003*Math.sin(x*9.+y*4.))
  uv.setXY(i,.012+uv.getX(i)*.475,.676+uv.getY(i)*.307)
 }
 geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:m.paper.map,roughness:.88,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   vec3 drawing=texture2D(map,vMapUv).rgb;
   diffuseColor.rgb*=mix(vec3(1.),drawing,gl_FrontFacing?.87:.092);`)
 }
 mat.customProgramCacheKey=()=> 'officeLoosePlans'
 return instances('散落的设计稿',geo,mat,112)
}
export function breakage(){
 const screens=damageLayer(true,movable.length),panes=damageLayer(false,movable.length)
 const spills=instances('咖啡渍',new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({map:paint(256,256,stainMap),transparent:true,depthWrite:false,roughness:.23,opacity:.87}),32)
 const chips=instances('键帽及碎片',new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.48}),340)
 const glass=cutGlass()
 const bins=[glass,chips].map(mesh=>({mesh,pool:[],next:0}))
 const material=new T.MeshBasicMaterial({color:0xfff4d2,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
 const sparks=instances('瞬时亮屑',new T.OctahedronGeometry(1),material,112)
 bins.push({mesh:sparks,pool:[],next:0})
 const pages=sheets()
 const drops=instances('溅出的咖啡',new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({roughness:.15}),164)
 const lids=instances('纸杯盖',new T.CylinderGeometry(.98,1,1,18),new T.MeshStandardMaterial({roughness:.45}),12)
 for(const mesh of [pages,drops,lids])bins.push({mesh,pool:[],next:0})
 let stamp=0,t=0
 const puddles=[]
 function add(i,p,vel,size,col,life,floor=0){
  const bin=bins[i],j=bin.next++%(i?bin.mesh.instanceMatrix.count:940)
  const k=bin.pool[j]??={p:new V(),v:new V(),q:new Q(),axis:new V(),size:new V(),x:new V(),y:new V(),color:new T.Color()}
  k.p.copy(p);k.v.copy(vel);k.q.identity();k.axis.randomDirection();k.size.copy(size)
  k.life=life;k.delay=0;k.rate=rand(3,14);k.floor=floor;k.rest=false;k.leaf=false
  k.color.set(col)
  return k
 }
 function flash(p,n=9){
  for(let j=0;j<n;j++){
   const speed=rand(.7,3)
   const part=add(2,p,a.randomDirection().multiplyScalar(speed),b.set(.002,.002,rand(.008,.039)),0xffebbb,rand(.06,.22))
   part.q.setFromUnitVectors(c.set(0,0,1),a.normalize())
   part.rate=.1
  }
 }
 function spill(p,floor){
  const i=stamp++%32
  q.setFromAxisAngle(a.set(0,1,0),rand(0,TAU)).multiply(down)
  spills.setMatrixAt(i,plane.compose(a.set(p.x,floor+.003,p.z),q,b.set(.47,.45,1)))
  spills.count=Math.min(stamp,32);spills.instanceMatrix.needsUpdate=true
 }
 function scatter(kind,p,velocity,surface=0){
  const sheet=kind==='papers',keys=kind==='keyboard',liquid=kind==='cup',clear=kind==='tumbler'
  const count=sheet?13:keys?26:liquid?46:18
  for(let j=0;j<count;j++){
   const speed=rand(.6,2.95)
   const vel=a.randomDirection().multiplyScalar(speed).addScaledVector(velocity,sheet?.21:.4)
   vel.y=Math.abs(vel.y)*.66+rand(.22,1.45)
   let color=0x35353b
   if(sheet){const w=rand(.145,.236);b.set(w,w*.707,w);color=j%3?0xfff6e6:0xf4d7bc}
   else if(keys){b.set(.017,.011,.018);color=j%4?0x444247:0x212125}
   else if(liquid){
    const v=rand(.002,.007)
    b.set(v,v*rand(1.18,2.3),v);color=j%3?0x6e3012:0x9b4e1a
    if(j===0){b.set(.048,.013,.048);color=0x2f2828}
   }else{b.set(rand(.005,.023),.005,rand(.011,.027));color=clear?0xc3e2f2:0x272527}
   const k=add(sheet?3:liquid?(j?4:5):1,p,vel,b,color,liquid&&j?rand(.4,1.12):rand(4.6,10.5),surface)
   if(sheet)k.q.setFromAxisAngle(c.set(0,1,0),rand(-.4,.4)).multiply(down)
   k.leaf=sheet;k.rate=sheet?rand(2,5):rand(7,19)
  }
  if(liquid)puddles.push({p:p.clone(),floor:surface,when:t+Math.sqrt(Math.max(0,2*(p.y-surface)/9.81))})
 }
 // Each rigid fragment is a convex fan. Only the outside edge picks up
 // the rim glint. The amber marking stays with its original sliver of glass.
 function rupture(o,p,velocity){
  const local=p.clone().sub(o.pos).applyQuaternion(o.inverse)
  const parts=cleave(o.width,2.472,local.x,local.y,o.id*67+Math.round(t*110))
  const centre=new V(),vec=new V(),forward=new V(0,0,1).applyQuaternion(o.rotation)
  const power=Math.min(6.3,velocity.length())
  forward.multiplyScalar(Math.sign(forward.dot(velocity))||1)
  for(const {x,y,poly} of parts){
   centre.set(x,y,0).applyMatrix4(o.matrix)
   const r=vec.subVectors(centre,p).length()
   const falloff=1/(.95+r*2.07)
   vec.multiplyScalar(1.11*falloff).addScaledVector(forward,power*falloff*rand(.32,.84))
   vec.add(a.randomDirection().multiplyScalar(rand(.35,1.88)*falloff));vec.y+=rand(-.18,.48)
   const part=add(0,centre,vec,unit,0xc9e2e6,rand(8,19))
   part.cell=poly;part.uvY=y
   part.q.copy(o.rotation)
   part.rate=rand(3.6,17)*(.45+falloff);part.delay=.004+r*rand(.019,.047)
  }
  flash(p,26)
 }
 function fan(k,shrink,n){
  const scale=shrink*(k.rest?.977:1)
  a.set(scale,0,0).applyQuaternion(k.q)
  b.set(0,scale,0).applyQuaternion(k.q)
  c.set(0,0,1).applyQuaternion(k.q)
  const ps=k.cell
  let prev=ps[ps.length-1]
  const origin=k.p
  for(const next of ps){
   const [x,y]=next
   if(n>=glass.instanceMatrix.count)break
   scratch.set(
    a.x*prev[0]+b.x*prev[1],a.x*x+b.x*y,c.x,origin.x,
    a.y*prev[0]+b.y*prev[1],a.y*x+b.y*y,c.y,origin.y,
    a.z*prev[0]+b.z*prev[1],a.z*x+b.z*y,c.z,origin.z,
    0,0,0,1)
   glass.setMatrixAt(n,scratch)
   glass.setColorAt(n++,tint.setRGB(k.uvY,k.uvY+prev[1],k.uvY+y))
   prev=next
  }
  return n
 }
 function advance(bin,i,dt){
  const mesh=bin.mesh
  if(!bin.pool.length)return
  let n=0
  for(const k of bin.pool){
   if(k.life<=0)continue
   if(k.delay>0)k.delay-=dt
   else if(!k.rest){
    const {p,v}=k
    v.y-=dt*(k.leaf?3.64:9.81)
    if(k.leaf){v.x+=Math.sin(7*t+k.rate)*dt*.6;v.z+=Math.cos(8*t+k.rate)*dt*.8}
    v.multiplyScalar(Math.exp(-dt*(k.leaf?1.6:i===0?.76:.89)))
    p.addScaledVector(v,dt)
    k.q.premultiply(q.setFromAxisAngle(k.axis,k.rate*dt))
    const top=k.floor
    if(top>0&&!nearby(p.x,p.z).some(o=>o.kind==='desk'&&Math.abs(o.x-p.x)<o.hx&&Math.abs(o.z-p.z)<o.hz))k.floor=0
    if(p.y<=k.floor+.01){
     p.y=k.floor+rand(.003,.011)
     if(v.y<-1.7&&!k.leaf&&i!==4){
      v.y=-v.y*rand(.11,.3);v.x*=.6;v.z*=.6;k.rate*=.74
     }else{
      k.rest=true
      k.q.setFromAxisAngle(a.set(0,1,0),rand(0,TAU))
      if(i!==5)k.q.multiply(down)
      if(i===4){k.size.y=.001;k.size.x*=2.3;k.size.z*=2.1;p.y=k.floor+.002}
     }
    }
   }
   k.life-=dt
   const shrink=Math.min(1,k.life/(i===2?.1:.55))
   if(shrink<=0)continue
   if(i===0){n=fan(k,shrink,n);continue}
   scratch.compose(k.p,k.q,a.copy(k.size).multiplyScalar(shrink))
   mesh.setMatrixAt(n,scratch)
   if(i!==2)mesh.setColorAt(n,k.color)
   n++
  }
  if(!n){bin.pool.length=bin.next=0}
  mesh.count=n
  if(n){
   mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,n*16)
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor){
    mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,n*3)
    mesh.instanceColor.needsUpdate=true
   }
  }
 }
 for(const [i,{mesh}] of bins.entries())if(i!==2)mesh.setColorAt(0,tint)
 return {rupture,scatter,flash,
  mark(o,p){(o.kind==='monitor'?screens:panes).mark(o,p,t)},
  tick(dt){
   t+=dt
   for(let i=puddles.length-1;i>=0;i--)if(puddles[i].when<=t){
    spill(puddles[i].p,puddles[i].floor);puddles.splice(i,1)
   }
   screens.update(t);panes.update(t)
   for(let i=0;i<bins.length;i++)advance(bins[i],i,dt)
  },
  stats(){return {cracks:panes.layer.count,screens:screens.layer.count,shards:bins[0].pool.length,facets:glass.count,chips:chips.count,pages:pages.count,drops:drops.count,spills:spills.count}},
  reset(){
   t=stamp=puddles.length=spills.count=0;screens.reset();panes.reset()
   for(const bin of bins){bin.next=bin.mesh.count=bin.pool.length=0}
  }}
}
