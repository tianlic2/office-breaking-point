// Dynamic parts use local metres. Collapse only rigid subtrees, keeping the joints separate.
import * as T from 'three'
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js'
import {m} from './build.js'
export const V=T.Vector3,pi=Math.PI
export function add(parent,node,x=0,y=0,z=0){parent.add(node);node.position.set(x,y,z);return node}
export const joint=(p,...a)=>add(p,new T.Group(),...a)
export const mat=(color,roughness=.64,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra})
export const gold=mat(0xcc9551,.25,.85),silver=mat(0xdde0e4,.22,.92),skin=mat(0xc78a69,.64),nail=mat(0xe7ae95,.44),crease=mat(0x9f5e49),black=mat(0x211918,.52)
// Tileable pores and fine twill. Sample in local coordinates so the detail stays attached during motion.
export function finishSurface(material,cloth=false){
 const texture=canvas(256,256,g=>{
  const data=g.createImageData(256,256)
  let seed=213
  for(let j=0;j<data.data.length;j+=4){
   seed=(1664525*seed+1013904223)>>>0
   const x=j/4%256,y=Math.floor(j/1024)
   const v=174+Math.floor(seed/4294967296*74)+(cloth?16*Math.sin((x+2*y)*pi/2):0)
   data.data.set([v,v,v,255],j)
  }
  g.putImageData(data,0,0)
 })
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 material.onBeforeCompile=s=>{
  s.uniforms.grain={value:texture}
  s.vertexShader='varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLocal=position;')
  s.fragmentShader='varying vec3 vLocal; uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 plane=vec2(vLocal.x+vLocal.y*.51,vLocal.z-vLocal.y*.78);
    float high=texture2D(grain,plane*9.).r-.65;
    float low=texture2D(grain,plane*.94).r-.65;
    diffuseColor.rgb *= 1.+.26*high+.095*low;
    ${cloth?'':'diffuseColor.gb*=1.-.1*smoothstep(.068,.11,-vLocal.z);'}
  `)
 }
 material.customProgramCacheKey=()=>cloth?'twill':'pores'
}
finishSurface(skin)
export function mesh(p,g,m,...a){const o=add(p,new T.Mesh(g,m),...a);o.receiveShadow=true;return o}
export const box=(p,m,x,y,z,w,h,d,r=0)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
export function oval(p,m,x,y,z,w,h,d){
 const o=mesh(p,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(w,h,d);return o
}
export function disk(p,m,x,y,z,r,h){return mesh(p,new T.CylinderGeometry(r,r,h,48),m,x,y,z)}
export function shadow(p,x,y,z,w,d,opacity=.9){
 const o=mesh(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:m.ao.map,transparent:true,depthWrite:false,opacity}),x,y,z)
 o.rotation.x=-pi/2;return o
}
export function canvas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
export function sheet(p,map,x,y,z,w,h,color=0xffffff,transparent=false){
 return mesh(p,new T.PlaneGeometry(w,h),mat(color,.71,0,{map,transparent,side:T.DoubleSide}),x,y,z)
}
export function wire(p,m,pts,r=.001,n=7){
 const path=new T.CatmullRomCurve3(pts.map(a=>new V(...a)))
 return mesh(p,new T.TubeGeometry(path,Math.max(3,pts.length*3),r,n),m)
}
function surface(p,m,n,k,fn){
 const pos=[],uv=[],idx=[]
 for(let i=0;i<=k;i++)for(let j=0;j<=n;j++){
  const u=j/n,v=i/k,[x,y,z,s=u,t=v]=fn(i,j,u,v)
  pos.push(x,y,z);uv.push(s,t)
  if(i<k&&j<n){const a=i*(n+1)+j,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1)}
 }
 const g=new T.BufferGeometry()
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 return mesh(p,g,m)
}
// Sections [y, x, z, half width, depth] in bottom-up order.
export function loft(p,m,rows,n=32,warp){
 return surface(p,m,n,rows.length-1,(i,j,u,v)=>{
  const [y,x,z,w,h]=rows[i],a=2*pi*(u-.5),q=[x+w*Math.sin(a),y,z+h*Math.cos(a)]
  return warp?warp(...q,a,i,u,v):q
 })
}
export function strip(p,m,rows){
 m.side=T.DoubleSide
 return surface(p,m,1,rows.length-1,(i,j)=>rows[i][j])
}
// Cross sections along a bent limb. Width follows the projected local X axis.
export function limb(p,m,pts,n=16,axis=new V(1,0,0)){
 const c=new T.CatmullRomCurve3(pts.map(a=>new V(...a))),k=(pts.length-1)*3
 let b,d,o,w,h
 return surface(p,m,n,k,(i,j,u,v)=>{
  if(!j){
   o=c.getPoint(v);const t=c.getTangent(v)
   b=new V().crossVectors(t,axis).normalize();d=new V().crossVectors(b,t).normalize()
   const f=Math.min(pts.length-2,Math.floor(i/3)),a=pts[f],e=pts[f+1]
   w=T.MathUtils.lerp(a[3],e[3],i/3-f);h=T.MathUtils.lerp(a[4]??a[3],e[4]??e[3],i/3-f)
  }
  return o.clone().addScaledVector(d,w*Math.cos(u*2*pi)).addScaledVector(b,h*Math.sin(u*2*pi)).toArray()
 })
}
export function batch(root,alternate=null){
 const sets=new Map()
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  const g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
  if(!sets.has(o.material))sets.set(o.material,[])
  sets.get(o.material).push([g,o])
 })
 for(const [m,list] of sets){
  if(list.length<2)continue
  let count=0
  const indices=[]
  const other=alternate&&list.some(([,o])=>alternate.has(o.geometry.index))?[]:null
  for(const [g,o] of list){
   if(other){
    const part=alternate.get(o.geometry.index)||g.index
    for(let i=0;i<(part?.count??g.attributes.position.count);i++)other.push(count+(part?part.array[i]:i))
   }
   const n=g.attributes.position.count
   for(let i=0;i<(g.index?.count??n);i++)indices.push(count+(g.index?g.index.array[i]:i))
   count+=n;o.removeFromParent()
  }
  const buf=new T.BufferGeometry()
  for(const name of ['position','normal','uv']){
   const size=name==='uv'?2:3,a=new Float32Array(count*size)
   let start=0
   for(const [g] of list){a.set(g.attributes[name].array,start);start+=g.attributes[name].array.length}
   buf.setAttribute(name,new T.BufferAttribute(a,size))
  }
  buf.setIndex(indices);mesh(root,buf,m)
  if(other)alternate.set(buf.index,new T.BufferAttribute(new buf.index.array.constructor(other),1))
 }
}
