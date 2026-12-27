import {bindBounce} from './bounce.js'
import * as T from 'three'
import {m,rand} from './build.js'
export function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
export function basic(key,map,opts={}){
 // Print and wall plaques respond to the same lights as their backing.
 // Displays, cut-out ink, glow and soft occlusion keep their own compositing.
 if(key==='page'||key==='note'||/^room\d+$/.test(key)){
  const print=surface(key,key.startsWith('room')?.48:.85,0,{map,...opts})
  print.userData.noCast=true
  return
 }
 m[key]=new T.MeshBasicMaterial({map,vertexColors:true,...opts})
}
export function surface(key,roughness,metalness=0,opts={}){
 const mat=m[key]=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...opts})
 // Low frequency bounce gradient from curtain wall, amber lift in the recess and softer light under furniture.
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 officeP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 sourceP=vec4(position,1.);\n#ifdef USE_INSTANCING\n sourceP=instanceMatrix*sourceP;\n#endif\n officeP = (modelMatrix*sourceP).xyz;')
  s.fragmentShader='varying vec3 officeP;\n'+s.fragmentShader
  bindBounce(s)
 }
 return mat
}
function grain(key,scale,rough,bump){
 const tex=paint(512,512,(g,w,h)=>{
   const img=g.createImageData(w,h),a=img.data
   const grid=Float32Array.from({length:512*512},()=>rand()-.5)
   function noise(x,y,s){
    let u=x/s,v=y/s,i=Math.floor(u),j=Math.floor(v),k=512/s
    const l=(ix,iy)=>grid[((ix+k)%k)+((iy+k)%k)*512]
    u-=i;v-=j
    return (l(i,j)*(1-u)+l(i+1,j)*u)*(1-v)+(l(i,j+1)*(1-u)+l(i+1,j+1)*u)*v
   }
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x, s=grid[i],b=noise(x,y,32)*12+noise(x,y,128)*15
    let val=218+b
    if(key==='carpet'){
     const u=x%128,v=y%128,across=((x>>7)+(y>>7))%2
     val=202+69*s+b+14*Math.sin((across?u:v)*2.1)+noise(x,y,4)*23-(u===0||v===0?29:0)+12*noise(x>>7,y>>7,1)
    }else if(key==='wood'){
     const q=y+4.2*Math.sin(x*.01227+y*.0491)+1.5*Math.sin(x*.02454-y*.01227)+1.2*noise(x,y,64)
     val=221+20*s+Math.sin(q*2.3)*4+noise(x*.28,q,4)*21+noise(x/4,q,16)*21+noise(x/14,q,1)*28-12*Math.pow(Math.abs(Math.cos(.29*q)),16)
    }else if(key==='fabric'){
     val=203+69*s+15*Math.sin(x*2.5)+14*Math.sin(y*2.5)+b
    }else val+=s*32+noise(x,y,4)*13+noise(x,y,16)*10-(s<-.47?35:0)
    a[i*4]=a[i*4+1]=a[i*4+2]=val;a[i*4+3]=255
   }
   g.putImageData(img,0,0)
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 const mat=surface(key,rough,0,{map:tex,bumpMap:tex,bumpScale:bump,roughnessMap:tex})
 mat.userData.tile=scale
}
export function materials(){
 // Set physical repeat lengths before the spatial batches bake their UVs.
 surface('paint',.59,.04).userData.tile=.41
 surface('steel',.29,.84).userData.tile=.34
 surface('rubber',.86).userData.tile=.26

 grain('wood',1.55,.72,.00021);grain('stone',1.6,.88,.0017);grain('fabric',.48,.99,.0008);grain('carpet',2.4,1,.00185)
 surface('glass',.083,.36,{color:0x9fb8c7,transparent:true,opacity:.27,side:T.DoubleSide,depthWrite:false,envMapIntensity:4.8})
 surface('amber',.17,.06,{emissive:0xb74c00,emissiveIntensity:.38,transparent:true,opacity:.64})
 basic('led',null,{toneMapped:false,color:new T.Color(4,3.55,3.1)})
 basic('ao',paint(128,128,(g,w,h)=>{
  const r=g.createRadialGradient(64,64,0,64,64,64)
  for(const [a,b] of [[0,.72],[.42,.47],[.76,.14],[1,0]])r.addColorStop(a,'rgba(29,16,11,'+b+')')
  g.fillStyle=r;g.fillRect(0,0,w,h)
 }),{transparent:true,depthWrite:false})
 basic('glow',paint(128,128,(g,w,h)=>{
  const r=g.createRadialGradient(64,64,0,64,64,64)
  for(const [a,b] of [[0,.48],[.2,.23],[.59,.051],[1,0]])r.addColorStop(a,'rgba(255,255,255,'+b+')')
  g.fillStyle=r;g.fillRect(0,0,w,h)
 }),{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
 basic('weave',paint(64,64,g=>{g.fillStyle='#fff';for(let y=0;y<64;y+=8){g.fillRect(0,y,64,3);g.fillRect(y,0,3,64)}}),{side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.88})
 m.weave.map.wrapS=m.weave.map.wrapT=T.RepeatWrapping;m.weave.map.repeat.set(9.7,12.4)
}
