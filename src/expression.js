import {ocular,eyelids,lidSkin} from './ocular.js'
import {epidermis} from './epidermis.js'
import * as T from 'three'

// Local landmarks in metres. Each portrait has its own asymmetry and projection.
export const landmarks=[
 // L/R pupil X, eye height, mouth centre X/Y, half span, corner lift, UV scales
 [-.0318,.0318,.116,.0007,.0452,.027,.003, .247*3,.232],
 [-.0318,.0325,.117,.001,.0487,.026,-.002,.232*3,.212],
 [-.0313,.034,.116,.002,.044,.026,.0004,.247*3,.226],
 [-.0316,.032,.117,.001,.0514,.031,.003,.247,.249]
]
const shader= /* glsl */ `
 #include <map_fragment>
 vec2 p=rest.xy;
 float ax=abs(p.x);
 float front=smoothstep(.011,.052,rest.z);
 vec3 pigment=diffuseColor.rgb;
 if(front>.01 && ax<.063){
   if(p.y>.097 && p.y<.134){
     ${lidSkin}
   }else if(abs(p.y-mouth.y)<.023){
     float x=(p.x-mouth.x)/mouth.z;
     float arc=max(0.,1.-x*x);
     float y=p.y-mouth.y-mouth.w*x*x;
     float gap=.00412*expression.w*arc;
     float edge=abs(y)-gap;
     float pull=sign(y)*min(gap,abs(y))*(1.-smoothstep(.006,.021,abs(y)));
     vec3 lip=texture2D(map,vMapUv-vec2(0.,pull)/scaleUV).rgb*diffuse;
     float inside=(1.-smoothstep(-.0004,.00042,edge))*smoothstep(0.,.0007,gap);
     vec3 cavity=vec3(.036,.005,.006)*(.57+.72*arc)+vec3(.066,.015,.014)*arc*smoothstep(.0005,.0037,-y);
     // Curved upper dental arch recedes into shadow at the corners.
     float tooth=abs(fract(x*3.36)-.5)*2.;
     float incisor=.00014+.00029*tooth*tooth+.00095*x*x;
     float teeth=smoothstep(incisor-.00032,incisor+.00032,y)*smoothstep(.23,.77,expression.w);
     float scallop=1.-.22*smoothstep(.68,1.,tooth);
     cavity+=vec3(.425,.359,.303)*teeth*scallop*arc*arc*(1.-.74*smoothstep(.001,.0048,y));
     pigment=mix(lip,cavity,inside);
   }
 }
 // Match the unprojected temple to each portrait instead of drawing
 // the same flat orange patch all the way to the ears.
 float sideSkin=smoothstep(-.011,.056,rest.z);
 vec3 temple=mix(vec3(.416,.193,.108),vec3(.574,.283,.179),complexion);
 diffuseColor.rgb=mix(temple,pigment,sideSkin);
`
function sculpt(o,mouth){
 const g=o.geometry,base=g.attributes.position
 g.morphTargetsRelative=true
 const positions=[],normals=[]
 // Blendshape normals are derived from the same surface as the neutral mesh.
 for(let k=0;k<4;k++){
  const p=base.clone()
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x)
   const weight=T.MathUtils.smoothstep(z,.008,.065)
   if(!weight)continue
   const bell=(u,v,w,h)=>Math.exp(-(((a-u)/w)**2+((y-v)/h)**2))*weight
   const jaw=weight*(1-T.MathUtils.smoothstep(y,mouth.y-.01,mouth.y+.021))
   const lip=bell(0,mouth.y,.026,.012),corner=bell(mouth.z,mouth.y,.013,.012)
   const brow=bell(.028,.136,.03,.012),cheek=bell(.039,.094,.022,.015)
   const s=Math.sign(x)
   const [dx,dy,dz]=[
    [-s*.002*lip,-.0084*jaw+.0018*lip,-.003*jaw+.0035*lip],
    [s*.0022*corner,.0048*corner+.0024*cheek,.002*cheek-.0016*corner],
    [-s*.0017*brow,(.0054+.002*s)*brow,.001*brow],
    [-s*.003*brow,.005*cheek-.0045*brow-.004*corner,.002*cheek+.002*brow]
   ][k]
   p.setXYZ(i,x+dx,y+dy,z+dz)
  }
  const temp=new T.BufferGeometry().setIndex(g.index).setAttribute('position',p)
  temp.computeVertexNormals()
  const n=temp.attributes.normal
  for(let i=0;i<p.array.length;i++){
   p.array[i]-=base.array[i];n.array[i]-=g.attributes.normal.array[i]
  }
  positions.push(p);normals.push(n)
 }
 g.morphAttributes.position=positions;g.morphAttributes.normal=normals
 o.updateMorphTargets()
 o.name='面部 / 下颌、颊肌、眉弓、紧缩'
}
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
const phrases=[
 [0,.27,.53,.81,1.12,1.61,1.85,2.09,2.36,2.66,3.06,3.31,3.61],
 [0,.21,.4,.68,.91,1.12,1.56,1.77,2.05,2.31,2.58,2.89,3.22,3.5,3.77],
 [0,.25,.54,.89,1.31,1.54,1.79,2.12,2.5,2.99,3.28,3.51,3.73],
 [0,.22,.49,1.13,1.37,1.65,1.92,2.38,2.63,2.85,3.33,3.55,3.83,4.09,4.3,4.68,4.91,5.19,5.49,5.8,6.04]
]
export function expression(face,id){
 const [,,,x,m,w,h,u,v]=landmarks[id],mouth=new T.Vector4(x,m,w,h)
 const pose=new T.Vector4(0,0,0,0)
 const orbit=ocular(face.parent,id,landmarks[id],pose)
 if(!face.geometry.morphAttributes.position)sculpt(face,mouth)
 else face.name='面部 / 下颌、颊肌、眉弓、紧缩'
 face.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,orbit,{complexion:{value:[.69,.39,.94,.14][id]},mouth:{value:mouth},scaleUV:{value:new T.Vector2(u,v)}})
  s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rest=position;')
  s.fragmentShader=eyelids+'varying vec3 rest;uniform vec4 mouth;uniform vec2 scaleUV;uniform float complexion;\n'+s.fragmentShader.replace('#include <map_fragment>',shader)
  epidermis(s,id)
 }
 const blend=face.morphTargetInfluences
 return (dt,t,look,talk,age,hit,fall,f)=>{
  const phase=t+.81*id
  const period=[3.64,4.53,3.95,4.78][id]
  const loop=(phase+1.84+.206*Math.sin(.61*phase))%period
  const blink=smooth(loop,0,.075)*(1-smooth(loop,.095,.225))
  const pain=Math.max(smooth(hit,.09,.81),smooth(fall,0,.105))
  const glance=smooth(loop,.19,.29)*(1-smooth(loop,.95,1.045))
  const speaking=age>=0?talk*(1-pain):0
  let open=0
  if(speaking)for(const [i,start] of phrases[id].entries()){
   const f=(age-start)/.255
   if(f>0&&f<1)open=Math.max(open,Math.sin(f*Math.PI)*(.65+.32*Math.cos(i*4+id)))
  }
  const pulse=Math.sin(phase*3.2)
  const focus=clamp(.0024*look+.0018*glance*Math.sin(phase*1.3),-.0027,.0027)
  pose.set(Math.max(pain,blink),focus,.00048*Math.sin(phase*2)-.0013*glance,open*speaking)
  blend[0]=pose.w
  blend[1]=(.13*pulse+speaking*[.54,-.18,-.29,.68][id])*(1-pain)
  blend[2]=(.095*Math.sin(phase*2.4)+speaking*(.26+.45*pulse))*(1-pain)
  blend[3]=pain+speaking*[.04,.28,.55,.14][id]
  if(f){
   const air=.091+.054*f.tremor+f.run*.119+f.burst*.225
   const voice=f.speak>0?f.speech*.855:0
   const tense=clamp(f.guard*.29+f.run*.18+f.hurt*.41,0,1)
   pose.w=clamp(Math.max(voice,air*f.amount,f.flinch*.88),0,1)
   if(f.active){
    // The protective blink precedes the recoil, the fast gaze change
    // precedes the neck. Suppress the idle saccade during a search.
    const start=f.mode==='shock'?smooth(f.age,0,.041)*(1-smooth(f.age,.063,.156)):0
    const wince=f.mode==='stagger'?smooth(f.age,.009,.043)*(1-smooth(f.age,.075,.178)):0
    const flinch=Math.max(start,wince,f.reaction?.blink||0)
    pose.x=Math.max(pose.x,flinch*.946)
    const lead=(f.glanceLead||0)*(1-pain)
    pose.y=clamp(.00167*look+.00248*lead+.00034*f.tremor+
       .00056*glance*Math.sin(phase*1.3)*(1-f.run),-.0031,.0031)
    pose.z=clamp(-.00066*f.run+.00038*f.tremor+.00129*f.peek+
       ((f.gate||0)*.00167-.00038)*f.sink,-.0022,.0022)
   }
   blend[0]=pose.w;blend[1]=-.31*tense
   blend[2]=(1-pain)*(.34*f.amount+.46*f.burst+.08*f.tremor)
   blend[3]=Math.max(pain,tense)
  }
 }
}
