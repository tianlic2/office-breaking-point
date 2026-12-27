// The building shadow map stays cached. Only mobile silhouettes enter
// this small orthographic depth map. Snap its origin to the sun texel grid.
import * as T from 'three'
const shader=`
uniform highp sampler2DShadow movingDepth;
uniform mat4 toSun;
float movingVisibility(vec3 P, vec3 N){
 vec3 q=(toSun*vec4(P+N*.008,1.)).xyz*.5+.5;
 float fade=smoothstep(.41,.497,max(abs(q.x-.5),abs(q.y-.5)));
 if(fade>=1.)return 1.;
 q.z-=.00015;
 vec2 tap=vec2(.91,.39)/vec2(1536.,768.);
 vec2 across=vec2(-.39,.91)/vec2(1536.,768.);
 float shadow=.25*(texture(movingDepth,q+vec3(tap,0.))+texture(movingDepth,q-vec3(tap,0.))+
                   texture(movingDepth,q+vec3(across,0.))+texture(movingDepth,q-vec3(across,0.)));
 return mix(shadow,1.,.08+.92*fade);
}
`
export function localShadows(renderer,scene,root,sun){
 const width=1536,height=768,layer=2
 const depth=new T.DepthTexture(width,height,T.UnsignedIntType)
 depth.compareFunction=T.LessEqualCompare
 depth.magFilter=depth.minFilter=T.LinearFilter
 const target=new T.WebGLRenderTarget(width,height,{format:T.RedFormat,depthTexture:depth})
 const ortho=new T.OrthographicCamera(-10,10,5,-5,.1,66)
 const origin=new T.Vector3(),dir=sun.position.clone().sub(sun.target.position).normalize()
 const right=new T.Vector3().crossVectors(ortho.up,dir).normalize()
 const up=new T.Vector3().crossVectors(dir,right)
 ortho.layers.set(layer)
 const toSun=new T.Matrix4()
 const onlyDepth=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide})
 const materials=new Set(),heads=[]
 const skull=new T.SphereGeometry(1,12,8).scale(.099,.134,.108)

 scene.traverse(o=>{
  if(o.isBone&&o.name==='Bip01_Head')heads.push(o)
  if(!o.isMesh||!o.material.isMeshStandardMaterial)return
  const mat=o.material
  // Skip buttons, eyelashes, lenses and other sub-texel accessories.
  if(o.parent!==root&&!o.isInstancedMesh&&mat.depthWrite){
   const g=o.geometry
   if(!g.boundingSphere)g.computeBoundingSphere()
   let p=o.parent
   while(p!==scene&&!p.isBone)p=p.parent
   // One suit and one linked head per NPC. Detail meshes stay receivers
   // even when a distant face changes LOD or a ragdoll hits the floor.
   if(o.isSkinnedMesh||(!p.isBone&&g.boundingSphere.radius>.074))o.layers.enable(layer)
  }
  if(materials.has(mat))return
  materials.add(mat)
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'/mobile-casters'
  mat.onBeforeCompile=function(s,r){
   compile.call(this,s,r)
   s.uniforms.movingDepth={value:depth};s.uniforms.toSun={value:toSun}
   const info='getDirectionalLightInfo( directionalLight, directLight );'
   const chunk=T.ShaderChunk.lights_fragment_begin.replace(info,info+`
    #if UNROLLED_LOOP_INDEX == 0
     directLight.color*=movingVisibility(-vViewPosition,normal);
    #endif`)
   s.fragmentShader=shader+s.fragmentShader.replace('#include <lights_fragment_begin>',chunk)
  }
  mat.needsUpdate=true
 })
 for(const head of heads){
  const proxy=new T.Mesh(skull,onlyDepth)
  proxy.layers.set(layer);proxy.position.set(0,-.009,.011)
  head.add(proxy)
 }
 return camera=>{
  const pitch=20/width
  origin.copy(camera.position)
  origin.addScaledVector(right,Math.round(origin.dot(right)/pitch)*pitch-origin.dot(right))
  origin.addScaledVector(up,Math.round(origin.dot(up)/pitch)*pitch-origin.dot(up))
  ortho.position.copy(origin).addScaledVector(dir,32);ortho.lookAt(origin)
  const old=scene.overrideMaterial
  try{
   scene.overrideMaterial=onlyDepth
   renderer.setRenderTarget(target);renderer.render(scene,ortho)
   toSun.multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse).multiply(camera.matrixWorld)
  }finally{scene.overrideMaterial=old;renderer.setRenderTarget(null)}
 }
}
