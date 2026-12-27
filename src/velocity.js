// Velocity in the opaque HDR pass. No duplicate scene draw. Rows store the
// previous clip transform per rigid part or joint, even for shared materials.
import * as T from 'three'

const dynamicVertex=`
 attribute float motionSlot;
 uniform highp sampler2D clipTable;
 mat4 oldClip(int slot){
   ivec2 i=ivec2((slot%64)*4,slot/64);
   return mat4(texelFetch(clipTable,i,0),texelFetch(clipTable,i+ivec2(1,0),0),
               texelFetch(clipTable,i+ivec2(2,0),0),texelFetch(clipTable,i+ivec2(3,0),0));
 }
`
const motion=`
 #ifdef USE_SKINNING
  mat4 skinPrior=oldClip(int(motionSlot+skinIndex.x))*skinWeight.x
                +oldClip(int(motionSlot+skinIndex.y))*skinWeight.y
                +oldClip(int(motionSlot+skinIndex.z))*skinWeight.z
                +oldClip(int(motionSlot+skinIndex.w))*skinWeight.w;
  clipPrior=skinPrior*vec4(beforeSkin,1.);
 #elif defined(USE_INSTANCING)
  clipPrior=oldClip(int(motionSlot)+gl_InstanceID)*vec4(transformed,1.);
 #else
  clipPrior=oldClip(int(motionSlot))*vec4(transformed,1.);
 #endif
`
const velocity=`
 vec2 vel=gl_FragCoord.xy*pixelStep-(clipPrior.xy/max(.01,clipPrior.w)*.5+.5)-jitterShift;
 bool validMotion=clipPrior.w>.01&&all(lessThan(abs(vel),vec2(.32)));
 velocityOut=vec4(validMotion?vel:vec2(0.),validMotion?clipPrior.w:-1.,1.);
`

export function velocities(scene,shell,pixelStep,jitterShift){
 const materials=new Map(),geometries=new Set(),parts=[]
 let slots=0,skins=0
 scene.traverse(o=>{
  if(!o.layers.isEnabled(0)||(!o.isMesh&&!o.isPoints))return
  const mat=o.material
  const overlay=!mat.depthWrite||o.isPoints
  const dynamic=!overlay&&o.parent!==shell&&o.name!=='Huangpu'
  const kind=overlay?'overlay':dynamic?'dynamic':'fixed'
  if(materials.has(mat)&&materials.get(mat)!==kind)throw Error('Mixed motion material '+o.name)
  materials.set(mat,kind)
  if(!dynamic)return
  // The same distant LOD geometry can be instanced by several people.
  // Share all large attributes but keep a distinct table address.
  let g=o.geometry
  if(geometries.has(g)){
   const copy=new T.BufferGeometry()
   Object.assign(copy,{index:g.index,attributes:{...g.attributes},groups:g.groups,
    boundingBox:g.boundingBox,boundingSphere:g.boundingSphere,drawRange:g.drawRange,
    morphAttributes:g.morphAttributes,morphTargetsRelative:g.morphTargetsRelative})
   o.geometry=g=copy
  }
  geometries.add(g)
  const n=o.isSkinnedMesh?o.skeleton.bones.length:o.isInstancedMesh?o.instanceMatrix.count:1
  if(o.isSkinnedMesh)skins++
  g.setAttribute('motionSlot',new T.BufferAttribute(new Uint16Array(g.attributes.position.count).fill(slots),1))
  const item={o,start:slots,drawn:false}
  parts.push(item);slots+=n
  o.onAfterRender=(_r,_s,camera)=>{if(camera.isPerspectiveCamera)item.drawn=true}
 })
 const data=new Float32Array(256*4*Math.ceil(slots/64))
 const table=new T.DataTexture(data,256,data.length/1024,T.RGBAFormat,T.FloatType)
 table.needsUpdate=true
 const prevVP=new T.Matrix4()
 for(const [mat,kind] of materials){
  const key=mat.customProgramCacheKey(),compile=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>key+'-mrt-'+kind
  mat.onBeforeCompile=function(s,renderer){
   compile.call(this,s,renderer)
   let fragment='layout(location=1) out highp vec4 velocityOut;\n'
   if(kind!=='overlay'){
    const dynamic=kind==='dynamic'
    Object.assign(s.uniforms,{priorVP:{value:prevVP},clipTable:{value:table},
     pixelStep:{value:pixelStep},jitterShift:{value:jitterShift}})
    s.vertexShader='varying vec4 clipPrior;\n'+(dynamic?dynamicVertex:'uniform mat4 priorVP;\n')+
      s.vertexShader.replace('#include <skinning_vertex>','vec3 beforeSkin=transformed;\n#include <skinning_vertex>')
       .replace('#include <project_vertex>','#include <project_vertex>\n'+
        (dynamic?motion:'clipPrior=priorVP*modelMatrix*vec4(transformed,1.);'))
    fragment+='varying vec4 clipPrior; uniform vec2 pixelStep,jitterShift;\n'
   }
   const i=s.fragmentShader.lastIndexOf('}')
   // Alpha-zero on transparent overlays preserves the visible surface's motion.
   // Alpha marks static surfaces so subpixel silhouettes can accumulate
   // safely without retaining a departed actor. Transparent draws use alpha blending.
   const out=kind==='overlay'?(mat.userData.transient?'velocityOut=gl_FragColor.a>.014?vec4(0.,0.,-2.,1.):vec4(0.);':'velocityOut=vec4(0.);'):velocity+
    (kind!=='dynamic'?'':mat.transparent?
     // A blended object must write alpha one on the velocity attachment to
     // replace the background. Encode the dynamic flag in the depth channel
     // instead. -2 remains reserved for transient effects like glass chips.
     'velocityOut.z=-4.-max(velocityOut.z,0.);':'velocityOut.a=0.;')
   s.fragmentShader=fragment+s.fragmentShader.slice(0,i)+'\n'+out+'\n}'
  }
  mat.needsUpdate=true
 }
 const model=new T.Matrix4(),joint=new T.Matrix4()
 function save(camera){
  prevVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  // Zero w rejects any newly visible part for one frame.
  data.fill(0)
  for(const item of parts){
   if(!item.drawn)continue
   item.drawn=false
   const {o,start}=item
   model.multiplyMatrices(prevVP,o.matrixWorld)
   if(o.isSkinnedMesh){
    model.multiply(o.bindMatrixInverse)
    const {boneMatrices,bones}=o.skeleton
    for(let i=0;i<bones.length;i++)
     joint.fromArray(boneMatrices,16*i).premultiply(model).multiply(o.bindMatrix).toArray(data,(start+i)*16)
   }else if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,joint)
     joint.premultiply(model).toArray(data,(start+i)*16)
    }
   }else model.toArray(data,start*16)
  }
  table.needsUpdate=true
 }
 return {save,stats:{slots,skins,parts:parts.length,materials:materials.size}}
}
