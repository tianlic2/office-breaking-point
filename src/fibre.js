import * as T from 'three'
import {register} from './portrait_detail.js'
import {mat,mesh} from './rig.js'

// Filtered striation atlas shared by all four grooms. Variations run down
// the lock, with a slightly different tilt at the roots and the tips.
let streaks
function comb(){
 if(streaks)return streaks
 const w=1024,h=128,data=new Uint8Array(w*h*4)
 let state=9035
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const line=Float32Array.from({length:w},()=>random())
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
  const t=j/h*2*Math.PI,offset=j*w+i
  const k=(i+Math.round(1.7*Math.sin(t+i*.026)+1.9*Math.sin(2*t+i*.008)))&(w-1)
  data[4*offset]=255*(line[k]*.67+line[k>>3]*.24+random()*.09)
  data[4*offset+1]=255*line[(k+423)&(w-1)]
  data[4*offset+2]=255*line[k>>4]
  data[4*offset+3]=255
 }
 streaks=new T.DataTexture(data,w,h)
 streaks.wrapS=streaks.wrapT=T.RepeatWrapping
 streaks.generateMipmaps=true;streaks.minFilter=T.LinearMipmapLinearFilter
 streaks.magFilter=T.LinearFilter;streaks.anisotropy=4;streaks.needsUpdate=true
 return streaks
}
export function fibre(colour,silver){
 const m=mat(colour,.56)
 m.onBeforeCompile=s=>{
  s.uniforms.combMap={value:comb()}
  s.vertexShader='varying vec2 strand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n strand=uv;')
  s.fragmentShader='varying vec2 strand; uniform sampler2D combMap;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float a=strand.x*6.283185;
    float t=strand.y<0. ? -strand.y-1. : strand.y;
    bool scalp=strand.x>=0.&&strand.x<=1.;
    // Only the embedded base receives this transition. The opaque wisps,
    // tied locks and undercut keep full coverage even at grazing angles.
    float emergence=scalp?smoothstep(.03,.22,t):1.;
    // Use a stable UV scale on each lock, independent of camera position.
    float mult=strand.x>1.5 ? .012 : (strand.x<0. ? .104 : 1.);
    vec3 grain=texture2D(combMap,vec2(strand.x*mult,t*.52)).rgb;
    float salt=${silver?'smoothstep(.65,.99,abs(sin(a)))*(1.-smoothstep(.13,.71,t))':'0.'};
    float tint=clamp(1.+(grain.x-.5)*1.66+(grain.z-.5)*.69,.32,2.);
    tint*=mix(.76,1.,emergence);
    diffuseColor.rgb=(diffuseColor.rgb+salt*vec3(.086,.078,.069))*tint;
    vec3 tangentHair=dFdx(vViewPosition)*dFdy(strand.x)-dFdy(vViewPosition)*dFdx(strand.x);
    tangentHair=normalize(tangentHair+vec3(1e-13));
   `)
   .replace('#include <opaque_fragment>',`
    vec3 viewHair=normalize(vViewPosition);
    // A broad warm transmission band and a narrower neutral reflection
    // follow the comb tangent. Shift the two lobes away from one another
    // and break them up with per-fibre roughness in the existing atlas.
    vec3 lightHair=normalize(mat3(viewMatrix)*vec3(-.65,.74,.19));
    vec3 halfHair=normalize(viewHair+lightHair);
    float alignment=dot(tangentHair,halfHair)+.096*(grain.y-.5);
    float slope=dot(halfHair,normal);
    float primary=alignment+.049*slope;
    float scatter=alignment-.11*slope;
    float highlight=exp(-(70.+grain.z*55.)*primary*primary);
    float secondary=exp(-18.*scatter*scatter);
    float rim=1.-clamp(dot(viewHair,normal),0.,1.);
    float glint=(.24+grain.x*1.23)*(.67+.33*emergence);
    float backlight=max(0.,dot(mat3(viewMatrix)*vec3(-.89,.13,-.44),-viewHair));
    vec3 sheen=vec3(.022,.024,.029)*highlight+vec3(.012,.0085,.006)*secondary;
    sheen*=smoothstep(-.21,.68,dot(normal,lightHair));
    sheen+=vec3(.041,.023,.012)*backlight*rim*rim;
    outgoingLight-=.36*(reflectedLight.directSpecular+reflectedLight.indirectSpecular);
    outgoingLight+=sheen*glint+diffuseColor.rgb*.17;
    #include <opaque_fragment>
   `)
 }
 m.customProgramCacheKey=()=>silver?'salt-pepper':'silk'
 return m
}

// Tapered ribbons are batched into the existing two rigid and moving groups.
// Use both windings for silhouette hairs, fixed outward normals for lighting.
export function flyaways(parent,material){
 const pos=[],uv=[],normal=[],indices=[],mid=[]
 function strand(points,n,width,seed){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const radial=new T.Vector3(...n).normalize()
  const samples=points.length<7?8:10
  for(let i=0;i<=samples;i++){
   const t=i/samples,p=curve.getPoint(t)
   const d=curve.getTangent(t),across=new T.Vector3().crossVectors(d,radial).normalize()
   const b=pos.length/3
   const w=width*(.07+.93*Math.pow(1-t,.56))
   for(const sign of [-1,1]){
    pos.push(p.x+sign*w*across.x,p.y+sign*w*across.y,p.z+sign*w*across.z)
    uv.push(2+seed*68+sign*.018,t)
    normal.push(...radial.toArray())
   }
   if(i<samples)indices.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+1,b,b+3,b+1,b+2)
   // Thin, double-sided silhouette filaments fall below one pixel first.
   // Keep a distributed sample, including both endpoints of each strand.
   if(i<samples&&i%2===0&&seed<.41)mid.push(b,b+1,b+4,b+4,b+1,b+5,b+4,b+1,b,b+5,b+1,b+4)
  }
 }
 function finish(){
  if(!indices.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  if(mid.length)register(g.index,mid)
  mesh(parent,g,material)
 }
 return {strand,finish}
}
