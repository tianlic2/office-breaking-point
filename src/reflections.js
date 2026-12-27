// Short, screen-visible paths complement the room capture. March in the
// previous camera's homogeneous clip space against the depth in resolved HDR.
// A miss, camera cut or rough surface falls back to filtered environment light.
import * as T from 'three'
import {m} from './build.js'

const trace=`
 uniform mat4 previousLens;
 uniform sampler2D reflectedFrame;
 uniform float traceWeight;
 vec3 roomReflection(vec3 base,vec3 direction,float rough){
  float weight=traceWeight*(1.-smoothstep(.16,.39,rough));
  if(weight<.02||vViewPosition.z>14.)return base;
  vec4 start=previousLens*vec4(-vViewPosition,1.);
  vec4 ray=previousLens*vec4(direction,0.);
  float last=.025;
  float separation=.01;
  for(int i=1;i<=12;i++){
   float distanceAlong=.035+.045*float(i*i);
   vec4 q=start+ray*distanceAlong;
   if(q.w<.15)break;
   vec2 coord=.5+.5*q.xy/q.w;
   float edge=max(abs(coord.x-.5),abs(coord.y-.5));
   if(edge>.495)break;
   ivec2 dim=textureSize(reflectedFrame,0);
   float depth=abs(texelFetch(reflectedFrame,ivec2(coord*vec2(dim)),0).a);
   float dz=depth-q.w;
   if(dz<0.&&separation>0.){
    // Refine the front crossing. Reject an unrelated foreground silhouette.
    float left=last,right=distanceAlong;
    for(int j=0;j<3;j++){
     float t=.5*(left+right);
     q=start+ray*t;
     coord=.5+.5*q.xy/q.w;
     float z=abs(texelFetch(reflectedFrame,clamp(ivec2(coord*vec2(dim)),ivec2(0),dim-1),0).a);
     if(z>q.w)left=t;else right=t;
    }
    q=start+ray*right;coord=.5+.5*q.xy/q.w;
    vec4 hit=texelFetch(reflectedFrame,clamp(ivec2(coord*vec2(dim)),ivec2(0),dim-1),0);
    float gap=abs(abs(hit.a)-q.w);
    float match=1.-smoothstep(.035,.12+.015*right,gap);
    float coverage=smoothstep(.04,.24,right)*(1.-smoothstep(3.8,6.5,right))*(1.-smoothstep(.36,.49,edge));
    vec3 image=textureLod(reflectedFrame,coord,0.).rgb;
    return mix(base,min(image,vec3(8.)),match*coverage*weight);
   }
   separation=dz;last=distanceAlong;
  }
  return base;
 }
`
export function reflectedLight(scene){
 const lens=new T.Matrix4(),prior=new T.Matrix4()
 const uniforms={previousLens:{value:lens},reflectedFrame:{value:null},traceWeight:{value:0}}
 const seen=new Set()
 scene.traverse(o=>{
  const mat=o.material
  if(!mat?.isMeshStandardMaterial||seen.has(mat))return
  if(mat!==m.glass&&(mat.metalness<.38||mat.roughness>.4))return
  seen.add(mat)
  const key=mat.customProgramCacheKey(),compile=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>key+'/screen-ray'
  mat.onBeforeCompile=function(s,r){
   compile.call(this,s,r)
   Object.assign(s.uniforms,uniforms)
   let src=s.fragmentShader
   if(mat===m.glass){
    src=src.replace('outgoingLight=image*','image=roomReflection(image,reflect(-eye,normal),roughnessFactor);\n     outgoingLight=image*')
   }else{
    const chunk=T.ShaderChunk.envmap_physical_pars_fragment
    src=src.replace('#include <envmap_physical_pars_fragment>',chunk)
     .replace('return envMapColor.rgb * envMapIntensity;',
              'return roomReflection(envMapColor.rgb * envMapIntensity,reflect(-viewDir,normal),roughness);')
   }
   s.fragmentShader=src.replace('varying vec3 vViewPosition;','varying vec3 vViewPosition;\n'+trace)
  }
  mat.needsUpdate=true
 })
 return (camera,frame,strength)=>{
  lens.multiplyMatrices(prior,camera.matrixWorld)
  prior.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  uniforms.reflectedFrame.value=frame
  uniforms.traceWeight.value=strength
 }
}
