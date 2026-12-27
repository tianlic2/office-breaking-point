// Tangent-space microrelief. Shared per finish, sampled in the original UVs
// (including the bat's length parameterisation). No per-frame baking or reads.
import * as T from 'three'
import {m} from './build.js'

const profiles={
 // Tile size, normal strength, mean roughness multiplier, local variation
 wood:    [512,.135,.79,.115], stone:  [256,.16,.82,.097],
 carpet:  [512,.32,.92,.065],  fabric: [256,.23,.88,.082],
 hide:    [256,.14,.84,.105],  leaf:   [128,.21,.93,.059],
 ash:     [256,.18,.91,.084],  lacquer:[256,.066,.91,.071],
 metal:   [128,.082,.87,.117], paint:  [128,.068,.92,.047],
 glass:   [64,.004,.98,.012],  paper:  [128,.075,.95,.039],
 skin:    [128,.116,.95,.042], hair:   [128,.066,.94,.048],
 twill:   [128,.165,.94,.053], rubber: [128,.124,.93,.054]
}

function texture(data,size,format,name,repeat){
 const tex=new T.DataTexture(data,size,size,format)
 tex.name=name
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.repeat.set(...repeat)
 tex.anisotropy=2
 tex.needsUpdate=true
 return tex
}

function microMaps(type,source){
 const [size,strength,base,contrast]=profiles[type],mask=size-1
 const count=size*size
 const height=new Float32Array(count),normals=new Uint8Array(count*4),rough=new Uint8Array(count*2)
 let seed=41389
 const grain=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
 const repeat=type==='metal'?[1,2]:type==='twill'?[2,2]:[1,1]
 const tau=2*Math.PI/size
 if(source){
  // Preserve grain, seams, embossed leather and veins without feeding an
  // sRGB colour directly into the linear roughness channel.
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.drawImage(source,0,0,size,size)
  const pixels=ctx.getImageData(0,0,size,size).data
  const tool=type==='ash'||type==='lacquer'
  const gain=type==='wood'?1/39:type==='fabric'?1/48:type==='leaf'?1/86:tool?1/64:1/53
  for(let i=0;i<count;i++)height[i]=pixels[4*i+1]*gain
  if(tool){
   // Long fibres run along V. A clear finish softens specular detail
   // over both the wood and the printed emblem.
   for(let x=0;x<size;x++){
    const fibre=grain()*.43
    for(let y=0;y<size;y++)height[x+y*size]+=fibre
   }
  }
 }else{
  // Periodic fields avoid UV seams. Keep the local seed independent from
  // the office layout and animation random streams.
  for(let y=0;y<size;y++){
   const brush=grain()*.72
   for(let x=0;x<size;x++){
    const i=x+y*size
    let v=grain()
    if(type==='metal')v=v*.24+brush+.084*Math.sin(17*y*tau+Math.sin(x*tau))
    if(type==='hair')v=v*.23+.25*Math.sin(x*49*tau)+.16*Math.cos(x*17*tau+y*tau)
    if(type==='twill')v=v*.36+.32*Math.sin((2*x+y)*16*tau)+.22*Math.cos((x-2*y)*16*tau)
    if(type==='skin')v=v<-.34?v*1.17:v*.35
    if(type==='paint'||type==='glass')v=v*.35+.12*Math.sin((x+2*y)*tau*4)
    if(type==='paper')v=v*.62+brush*.18
    height[i]=v
   }
  }
 }
 // DataTexture uses a bottom-left origin, while source canvases are top-left.
 const at=(x,y)=>height[(x&mask)+((y&mask)*size)]
 const byte=v=>Math.max(0,Math.min(255,Math.round(255*v)))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=x+(size-1-y)*size
  const dx=at(x-1,y)-at(x+1,y),dy=at(x,y+1)-at(x,y-1)
  const length=1/Math.sqrt(1+dx*dx+dy*dy)
  normals[i*4]=byte(.5+.5*dx*length)
  normals[i*4+1]=byte(.5+.5*dy*length)
  normals[i*4+2]=byte(.5+.5*length)
  normals[i*4+3]=255
  // Recesses are less polished. Compare with nearby fibres to ignore
  // changes in dye and printing, then add fine surface scatter.
  const pit=(at(x-3,y)+at(x+3,y)+at(x,y-3)+at(x,y+3))*.25-at(x,y)
  rough[2*i+1]=byte(base+contrast*(1.38*pit+.42*grain()))
 }
 return {
  normal:texture(normals,size,T.RGBAFormat,type+'/normal',repeat),
  rough:texture(rough,size,T.RGFormat,type+'/roughness',repeat),
  strength,bytes:count*6
 }
}

function finish(key,material,mesh){
 if(profiles[key])return key
 if(key==='steel'||key==='gilt')return 'metal'
 if(key==='water')return 'glass'
 if(key==='flap')return 'hide'
 if(key==='note'||key==='page')return 'paper'
 const program=material.customProgramCacheKey()
 if(program==='twill'||material.roughness>=.85)return 'twill'
 if(program==='pores'||material.name==='耳廓')return 'skin'
 if(program==='silk'||program==='salt-pepper')return 'hair'
 if(material.bumpMap&&material.map===material.bumpMap)return material.roughness<.4?'lacquer':'ash'
 if(material.metalness>=.4)return material.transparent?'glass':'metal'
 if(mesh.isInstancedMesh||mesh.geometry.parameters?.depth<=.002&&material.roughness>.6)return 'paper'
 if(material.map&&material.roughness>.6)return 'paper'
 // The jacket facing, ears and folder are rigid meshes attached to bones,
 // separate from the skinned suit. Classify by the nearest skeletal joint.
 for(let parent=mesh.parent;parent;parent=parent.parent){
  if(!parent.isBone)continue
  if(parent.name==='Bip01_Spine2'&&material.roughness>.44)return 'twill'
  if(parent.name==='Bip01_Head')return material.color.r>.18?'skin':'hair'
  if(parent.name.endsWith('Hand'))return 'paper'
  break
 }
 if(material.roughness>=.7)return 'rubber'
 return 'paint'
}

const prepared=new WeakMap()
export function enhanceSurfaces(scene){
 if(prepared.has(scene))return prepared.get(scene)
 const keys=new Map(Object.entries(m).map(([name,mat])=>[mat,name]))
 const maps=new Map(),processed=new Set()
 const stats={meshes:0,mapped:0,epidermis:0,ocular:0,unlit:0,generatedUV:0,materials:0,baseBytes:0,finishes:{}}
 scene.traverse(o=>{
  if(!o.isMesh)return
  stats.meshes++
  const mat=o.material,g=o.geometry
  if(!mat.isMeshStandardMaterial){stats.unlit++;return}
  // The facial rig samples its own packed pore normal and roughness map.
  // The cornea has a moving analytic surface with a dedicated orbit channel.
  if(o.name.startsWith('面部 /')){stats.epidermis++;return}
  if(g.attributes.orbit){stats.ocular++;return}
  if(!g.attributes.uv){
   // NPC hands share a morph mesh with no UVs. Anchor to the rest palm
   // instead of projecting from the camera or stretching while curling.
   const p=g.attributes.position,uv=new Float32Array(2*p.count)
   for(let i=0;i<p.count;i++){
    uv[2*i]=(p.getX(i)+p.getZ(i)*.37)*9
    uv[2*i+1]=(p.getY(i)-p.getZ(i)*.54)*9
   }
   g.setAttribute('uv',new T.BufferAttribute(uv,2));stats.generatedUV++
  }
  if(!processed.has(mat)){
   // Workshop maps are authored together. Preserve their UVs, relief and
   // packed metallic channel instead of deriving height from printed ink.
   const authored=mat.userData.workshop&&mat.normalMap&&mat.roughnessMap
   const type=authored?'workshop':finish(mat.userData.finishName||keys.get(mat),mat,o)
   if(authored){
    for(const t of new Set([mat.map,mat.normalMap,mat.roughnessMap,mat.metalnessMap])){
     if(t?.image)stats.baseBytes+=t.image.data?.byteLength??t.image.width*t.image.height*4
    }
   }else{
    if(!maps.has(type)){
     const material=type==='hide'?m.hide:mat
     const src=material.bumpMap?.image
     const pair=microMaps(type,src)
     maps.set(type,pair)
     stats.baseBytes+=pair.bytes
    }
    const pair=maps.get(type)
    mat.bumpMap=null
    mat.normalMap=pair.normal
    mat.normalScale.setScalar(pair.strength)
    mat.roughnessMap=pair.rough
   }
   mat.needsUpdate=true
   processed.add(mat)
   stats.materials++
   stats.finishes[type]=(stats.finishes[type]||0)+1
  }
  stats.mapped++
 })
 prepared.set(scene,stats)
 return stats
}
