// Static two-stage lighting bake. The cylindrical city artwork is LDR. Build
// an original scene-linear HDR sky from it, then capture the actual lit studio.
// Never sample the local cubemap while it is attached to the framebuffer.
import * as T from 'three'
import {m} from './build.js'

const center=new T.Vector3(.7,1.52,4)
const azimuth=.57+(.5-.29)*2.56
const solar=new T.Vector3(-Math.sin(azimuth),(.565-.46)*520/(1.84*235),-Math.cos(azimuth)).normalize()

// Reconstruct the sky above the top of the artwork and terminate the lower
// hemisphere in dim urban ground bounce. The direct sun is sampled separately
// by the shadowed directional light. Limit its footprint here to the aureole.
function outdoor(generator,map){
 const world=new T.Scene()
 const globe=new T.SphereGeometry(2,32,16)
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthTest:false,depthWrite:false,
  uniforms:{city:{value:map},sunward:{value:solar}},
  vertexShader:`varying vec3 ray;
  void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`uniform sampler2D city;
  uniform vec3 sunward;
  varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   float a=atan(-d.x,-d.z);
   float v=.46+d.y*.83154/max(.001,length(d.xz));
   vec3 land=texture2D(city,vec2(.5+(.57-a)/2.56,clamp(v,.002,.997))).rgb;
   vec3 air=mix(vec3(1.47,1.09,.93),vec3(.33,.49,.82),smoothstep(.02,.97,d.y));
   float facing=smoothstep(-.04,.68,-d.x);
   vec3 light=mix(air,land*vec3(2.55,2.35,2.3),facing*(1.-smoothstep(.7,1.18,v)));
   light=mix(vec3(.084,.071,.064),light,smoothstep(-.6,-.14,d.y));
   float theta2=max(0.,2.-2.*dot(d,sunward));
   light+=vec3(1.,.51,.205)*(17.*exp(-theta2*1100.)+2.1*exp(-theta2*37.));
   gl_FragColor=vec4(light,1.);
  }`
 })
 world.add(new T.Mesh(globe,mat))
 try{return generator.fromScene(world,0,.1,4,{size:128})}
 finally{globe.dispose();mat.dispose()}
}

// Box projection only where the open-plan volume is a good proxy. Blend to
// the original ray through corridors and near the end walls instead of
// dragging the reflection from the middle of the office across every room.
const project=`
uniform vec3 studioProbe;
vec3 studioRay(vec3 r){
 vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec3 lo=vec3(-10.05,-.04,-19.), hi=vec3(3.57,3.24,24.9);
 vec3 denom=mix(vec3(-1.),vec3(1.),step(vec3(0.),r))*max(abs(r),vec3(.0001));
 vec3 dist=(mix(lo,hi,step(vec3(0.),r))-clamp(p,lo,hi))/denom;
 float t=max(.001,min(dist.x,min(dist.y,dist.z)));
 vec3 delta=p+t*r-studioProbe;
 float w=(1.-smoothstep(3.5,5.7,p.x))*smoothstep(-11.,-9.9,p.x)
        *(1.-smoothstep(4.,15.,abs(p.z-studioProbe.z)));
 vec3 local=delta*inversesqrt(max(.0001,dot(delta,delta)));
 return mix(r,local,.85*w*smoothstep(.02,.7,dot(r,local)));
}`

function correctSteel(){
 const steel=m.steel,base=steel.onBeforeCompile,key=steel.customProgramCacheKey()
 steel.onBeforeCompile=function(shader,renderer){
  base.call(this,shader,renderer)
  shader.uniforms.studioProbe={value:center}
  const chunk=T.ShaderChunk.envmap_physical_pars_fragment
  shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
   project+'\n'+chunk.replace('envMapRotation * reflectVec, roughness','envMapRotation * studioRay(reflectVec), roughness'))
 }
 steel.customProgramCacheKey=()=>key+'/studio-steel'
 steel.needsUpdate=true
}

function panes(texture){
 const pane=m.glass
 pane.metalness=0
 pane.onBeforeCompile=s=>{
  s.uniforms.glassView={value:texture}
  s.uniforms.studioProbe={value:center}
  s.fragmentShader='uniform samplerCube glassView;\n'+s.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>',project+'\n#include <envmap_physical_pars_fragment>')
    .replace('#include <opaque_fragment>',`
     vec3 eye=normalize(vViewPosition);
     vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
     float f=.042+.958*pow(clamp(1.-abs(dot(normal,eye)),0.,1.),5.);
     // Two interfaces in a thin air-glass-air pane. Use the sharp probe
     // instead of summing the PMREM's reflection a second time.
     vec3 image=textureCubeLodEXT(glassView,studioRay(ray),.48).rgb;
     outgoingLight=image*vec3(.94,.98,1.)+reflectedLight.directSpecular;
     diffuseColor.a=2.*f/(1.+f);
     #include <opaque_fragment>`)
 }
 pane.customProgramCacheKey=()=> 'studio-pane-v2'
 pane.needsUpdate=true
}

export function radiance(renderer,scene,sun,{alignSun=true,skyStrength=.32,intensity=.69,size=256}={}){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const generator=hdr?new T.PMREMGenerator(renderer):null
 const cube=new T.WebGLCubeRenderTarget(size,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 })
 cube.texture.name='Studio / local reflection'
 const lens=new T.CubeCamera(.08,600,cube)
 lens.position.copy(center)
 const sky=scene.getObjectByName('Huangpu').material
 const distance=sun.position.distanceTo(sun.target.position)
 if(alignSun)sun.position.copy(sun.target.position).addScaledVector(solar,distance)
 const visible=m.glass.visible,old=scene.environment,oldGain=scene.environmentIntensity
 let source,filtered
 try{
  if(hdr){
   source=outdoor(generator,sky.map)
   scene.environment=source.texture
   scene.environmentIntensity=skyStrength
  }
  // Thin glazing transmits the room on the first bounce. Its own reflection
  // shader is installed only after capture, so no recursion or feedback.
  m.glass.visible=false
  renderer.shadowMap.needsUpdate=true
  lens.update(renderer,scene)
  if(hdr)filtered=generator.fromCubemap(cube.texture)
 }finally{
  m.glass.visible=visible
  scene.environment=old
  scene.environmentIntensity=oldGain
  source?.dispose()
  generator?.dispose()
 }
 if(filtered){
  filtered.texture.name='Studio / GGX prefilter'
  scene.environment=filtered.texture
  scene.environmentIntensity=intensity
 }
 return {
  texture:cube.texture,
  info:{hdr,skySize:hdr?128:0,probeSize:size,center:center.toArray(),pmrem:!!filtered,
        skyStrength,intensity,sun:sun.position.toArray(),static:true},
  glazing(){panes(cube.texture);if(filtered)correctSteel()},
  dispose(){
   if(scene.environment===filtered?.texture){scene.environment=old;scene.environmentIntensity=oldGain}
   filtered?.dispose();cube.dispose()
  }
 }
}
