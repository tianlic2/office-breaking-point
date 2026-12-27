import {reflectedLight} from './reflections.js'
import {localShadows} from './local_shadows.js'
import * as T from 'three'
import {velocities} from './velocity.js'
import * as shaders from './film_shaders.js'

const uniform=value=>({value})
const vertexShader='varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const jitter=[[0,-1/6],[-.25,1/6],[.25,-7/18],[-.375,-1/18],[.125,5/18],[-.125,-5/18],[.375,1/18],[-.4375,7/18]]
function buffer(options={}){
 return new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,...options})
}
export function film(renderer,scene,camera,shell,sun,adaptive=true){
 const raw=buffer({count:2,depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 raw.textures[1].minFilter=raw.textures[1].magFilter=T.NearestFilter
 const history=[buffer(),buffer()],meter=[buffer(),buffer()]
 const bloom=[buffer(),buffer(),buffer()]
 const px=new T.Vector2(),size=new T.Vector2(),shift=new T.Vector2(),lastJitter=new T.Vector2()
 const reflect=reflectedLight(scene)
 const cast=localShadows(renderer,scene,shell,sun)
 const motion=velocities(scene,shell,px,shift)
 const stats={path:'hdr',...motion.stats,frames:0,cuts:0,scale:1,changes:0}
 const common={px:uniform(px),nearFar:uniform(new T.Vector2(camera.near,camera.far)),zBuffer:uniform(raw.depthTexture)}
 const pass=(shader,vars)=>new T.ShaderMaterial({
  uniforms:{...common,...vars},depthTest:false,depthWrite:false,
  vertexShader,fragmentShader:shaders.common+shader
 })
 const focus=pass(shaders.focus,{lastFocus:uniform(null),focusRate:uniform(1)})
 const airMap=buffer()
 const velocity=uniform(raw.textures[1])
 const resolve=pass(shaders.resolve,{airMap:uniform(airMap.texture),history:uniform(null),radiance:uniform(raw.texture),velocity,
   sunView:uniform(new T.Vector3()),proj:uniform(new T.Vector2()),keep:uniform(0),phase:uniform(0)})
 const air=pass(shaders.air,{buildingShadow:uniform(sun.shadow.map.depthTexture),
   sunSpace:uniform(sun.shadow.matrix),worldFromView:uniform(camera.matrixWorld),
   proj:resolve.uniforms.proj,sunView:resolve.uniforms.sunView,phase:uniform(0)})
 const blur=pass(shaders.diffuse,{source:uniform(null),spread:uniform(new T.Vector2()),threshold:uniform(0)})
 const lens=pass(shaders.output,{colorTex:uniform(null),velocity,focusTex:uniform(null),halo:uniform(bloom[0].texture),
   wide:uniform(bloom[2].texture),shutter:uniform(0),aperture:uniform(1)})
 const triangle=new T.BufferGeometry()
 triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const quad=new T.Mesh(triangle,resolve),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 quad.frustumCulled=false
 function blit(mat,target){
  quad.material=mat;renderer.setRenderTarget(target);renderer.render(quad,ortho)
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const position=new T.Vector3(),rotation=new T.Quaternion()
 let valid=false,idx=0,slow=0,fast=0,frames=0,level=0
 const scales=[1,.89,.78,.68]
 // Hysteresis avoids oscillation after shader compilation or isolated long frames.
 function budget(dt){
  if(!adaptive||dt<=0||dt>.15||stats.frames<90)return
  slow+=dt>.021?1:0;fast+=dt<.018?1:0
  if(++frames%60)return
  if(slow>=17&&level<scales.length-1){
   level++;fast=0;stats.changes++
  }else if(level>0&&fast>=330){
   level--;fast=0;stats.changes++
  }else if(slow>=4)fast=0
  slow=0
  stats.scale=scales[level]
 }
 function reset(){valid=false;frames=fast=slow=0}
 document.addEventListener('visibilitychange',reset)
 renderer.domElement.addEventListener('webglcontextrestored',reset)
 renderer.info.autoReset=false
 function draw(dt){
  budget(dt)
  renderer.info.reset()
  renderer.getDrawingBufferSize(size)
  const w=Math.max(1,Math.round(size.x*stats.scale)),h=Math.max(1,Math.round(size.y*stats.scale))
  if(raw.width!==w||raw.height!==h){
   raw.setSize(w,h);px.set(1/w,1/h)
   for(const target of history)target.setSize(w,h)
   airMap.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
   for(let i=0;i<3;i++)bloom[i].setSize(Math.max(1,w>>(2+i)),Math.max(1,h>>(2+i)))
   valid=false;stats.width=w;stats.height=h
  }
  const cut=!valid||dt>.12||camera.position.distanceToSquared(position)>.65||
    Math.abs(camera.quaternion.dot(rotation))<.987
  if(cut)stats.cuts++
  const [x,y]=jitter[stats.frames%8]
  const jx=(x+.0546875)*px.x,jy=y*px.y
  shift.set(jx-lastJitter.x,jy-lastJitter.y)
  const projection=camera.projectionMatrix,e=projection.elements,ox=e[8],oy=e[9]
  try{
   e[8]=ox-2*jx;e[9]=oy-2*jy
   camera.projectionMatrixInverse.copy(projection).invert()
   camera.updateMatrixWorld()
   reflect(camera,history[idx].texture,cut||level>=2?0:.66)
   cast(camera)
   stats.shadowCalls=renderer.info.render.calls
   renderer.setRenderTarget(raw);renderer.render(scene,camera)
   motion.save(camera)
  }finally{
   e[8]=ox;e[9]=oy
   camera.projectionMatrixInverse.copy(projection).invert()
   renderer.setRenderTarget(null)
  }
  const old=idx;idx=1-idx
  const f=focus.uniforms
  f.lastFocus.value=meter[old].texture;f.focusRate.value=cut?1:1-Math.exp(-dt*6)
  blit(focus,meter[idx])
  const u=resolve.uniforms
  u.proj.value.set(e[0],e[5])
  u.sunView.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
  u.history.value=history[old].texture;u.keep.value=cut?0:1;u.phase.value=(stats.frames%8)*2.39996
  air.uniforms.phase.value=(stats.frames%8)*.375
  blit(air,airMap)
  blit(resolve,history[idx])
  const b=blur.uniforms
  let src=history[idx]
  for(let i=0;i<bloom.length;i++){
   b.source.value=src.texture
   const radius=i===0?1:1.25
   b.spread.value.set(radius/src.width,radius/src.height);b.threshold.value=i===0?1:0
   blit(blur,bloom[i]);src=bloom[i]
  }
  const v=lens.uniforms
  v.colorTex.value=history[idx].texture;v.focusTex.value=meter[idx].texture
  v.shutter.value=(cut||reduced.matches)?0:Math.min(.6,.0048/Math.max(.004,dt))
  v.aperture.value=1.74*h/900
  blit(lens,null)
  valid=true;position.copy(camera.position);rotation.copy(camera.quaternion);lastJitter.set(jx,jy)
  stats.frames++
 }
 return {draw,reset,stats}
}
