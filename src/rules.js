// A 300 mm scale with 10 mm end margins. The faces, thumb rib, polished
// edges and eyelet use the same deformation field, including their normals.
import * as T from 'three'
import {mesh} from './rig.js'

function laminate(steel){
 const w=2048,h=256,n=w*h
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d',{willReadFrequently:true})
 g.scale(w/320,h/41)
 g.fillStyle='#fff';g.textAlign='center'
 // Register both measuring edges in millimetres. The underside receives
 // the same scale in its own reading direction, with no floating decal.
 for(let edge=0;edge<2;edge++){
  g.save()
  if(edge){g.translate(320,41);g.rotate(Math.PI)}
  for(let i=0;i<=300;i++){
   const major=i%10===0,mid=i%5===0,x=10+i
   const weight=major?.45:mid?.31:.209
   g.fillRect(x-weight/2,0,weight,major?7.4:mid?5.5:3.65)
   if(major){
    g.font='bold 4.25px Arial'
    g.fillText(i/10,x,12)
   }
  }
  g.restore()
 }
 g.font='bold 2.8px Arial';g.fillText('mm',22,16.1)
 g.font='bold 3.8px Arial';g.fillText(steel?'SUS 304     /     300 mm':'FORM     /     30 cm',58,20.6)
 g.fillRect(30,17.05,56,.22);g.fillRect(30,21.7,56,.22)
 const marks=g.getImageData(0,0,w,h).data
 g.clearRect(0,0,320,41)
 let state=739
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 // Abrasion on raised rails and isolated scuffs on the polished flats.
 for(let i=0;i<314;i++){
  const x=rand()*320,y=rand()*41
  g.strokeStyle='rgba(255,255,255,'+(.14+.67*rand())+')'
  g.lineWidth=.047+rand()*.137;g.beginPath();g.moveTo(x,y)
  g.lineTo(x+1+rand()**3*32,y+(rand()-.5)*(steel?2:8));g.stroke()
 }
 const scuffs=g.getImageData(0,0,w,h).data
 const base=new Uint8ClampedArray(n*4),slope=new Uint8ClampedArray(n*4)
 const orm=new Uint8ClampedArray(n*(steel?4:2))
 const height=new Float32Array(n)
 for(let j=0;j<h;j++){
  const z=(j+.5)*41/h-20.5,az=Math.abs(z),line=rand()-.5
  const ridge=steel?0:Math.exp(-(((az-6.75)/.58)**2))
  let brush=0
  for(let x=0;x<w;x++){
   const i=j*w+x,b=4*i,a=b+3,grain=rand()-.5
   brush=brush*.96+(rand()-.5)*.175
   const ink=marks[a]/255,scratch=scuffs[a]/255
   const edge=az>19.6||x<6||x>=w-6
   const v=steel?(.94+.116*line+.15*brush+.058*grain+.12*scratch):1+.018*grain+.21*ridge+.12*scratch
   const light=v*(1-ink*.94)
   base[b]=(steel?209:254)*light
   base[b+1]=(steel?219:139+20*ridge)*light
   base[b+2]=(steel?226:29+54*ridge)*light
   base[a]=steel?255:161+68*ridge+93*ink+65*scratch+(edge?70:0)
   const r=i*(steel?4:2)
   orm[r+1]=(steel?102+line*42+brush*33:52+ridge*31)+53*scratch+64*ink+grain*16-(edge?14:0)
   if(steel){orm[r+2]=177-169*ink;orm[r+3]=255}
   height[i]=(steel?.133*line+.078*brush:.006*line)+.013*grain-.121*scratch+(steel?-.17:.05)*ink
  }
 }
 for(let j=0;j<h;j++)for(let x=0,i=j*w;x<w;x++,i++){
  const du=height[i-(x>0?1:0)]-height[i+(x<w-1?1:0)]
  const dv=height[i+(j<h-1?w:0)]-height[i-(j>0?w:0)]
  const nz=127/Math.hypot(du,dv,1)
  slope[4*i]=128+du*nz;slope[4*i+1]=128+dv*nz;slope[4*i+2]=128+nz;slope[4*i+3]=255
 }
 function tex(bytes,rg=false){
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),w,h,rg?T.RGFormat:T.RGBAFormat)
  map.flipY=true;map.anisotropy=8;map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
 }
 const map=tex(base),finish=tex(orm,!steel)
 map.colorSpace=T.SRGBColorSpace
 const Material=steel?T.MeshPhysicalMaterial:T.MeshStandardMaterial
 const m=new Material({map,normalMap:tex(slope),roughnessMap:finish,roughness:1,
   metalness:steel?1:0,metalnessMap:steel?finish:null,transparent:!steel,vertexColors:true})
 if(steel){m.envMapIntensity=1.48;m.anisotropy=.59}
 m.userData.workshop=true
 m.name=steel?'发纹不锈钢 · 蚀刻尺':'琥珀树脂 · 斜边绘图尺'
 if(!steel){
  // Thin coloured polymer has long optical paths through the edge.
  m.customProgramCacheKey=()=> 'cast-acrylic'
  m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
    diffuseColor.a=mix(diffuseColor.a,1.,rim);
    outgoingLight+=diffuseColor.rgb*vec3(.58,.27,.073)*(.17+rim*.88);
    #include <opaque_fragment>`)
  }
 }
 return m
}

function blade(steel){
 // The outline is swept in mm. Split each face at the centre line to leave
 // an actual hole at the free end, with a separately shaded cylindrical wall.
 const pos=[],index=[],uv=[],col=[]
 const r=steel?2.9:3.25,eye=-151,corner=steel?2.2:3.3
 const t=steel?.9:2.4
 const xs=[]
 for(let j=0;j<=8;j++)xs.push(-160+corner*(1-Math.cos(j*Math.PI/16)))
 for(let j=0;j<=24;j++)xs.push(eye-r*Math.cos(j*Math.PI/24))
 for(let x=-145;x<=155;x+=5)xs.push(x)
 for(let j=0;j<=8;j++)xs.push(160-corner*(1-Math.sin(j*Math.PI/16)))
 const outline=x=>{
  const c=Math.max(0,Math.abs(x)-160+corner)
  return 20.5-corner+Math.sqrt(Math.max(0,corner*corner-c*c))
 }
 const gap=x=>Math.sqrt(Math.max(0,r*r-(x-eye)**2))
 const vertex=(x,y,z,side,tone=1,wall=false)=>{
  pos.push(.001*x,.001*(y+2.4),.001*z)
  uv.push(.5+x/320,wall?.61:.5-side*z/41)
  col.push(tone,tone,tone)
 }
 const strip=(pts,width,flip)=>{
  const start=pos.length/3
  for(let i=0;i<pts.length;i++){
   pts[i].forEach(q=>vertex(...q))
   if(i===0)continue
   for(let j=0;j<width-1;j++){
    const a=start+(i-1)*width+j,b=a+width
    if(flip)index.push(a,b,a+1,b,b+1,a+1)
    else index.push(a,a+1,b,b,a+1,b+1)
   }
  }
 }
 for(const sign of [-1,1]){
  const bevel=steel?.28:.65
  const section=steel?[[5,t],[14,t]]:[[5,t],[6,t],[6.4,t-.16],[6.75,t-.28],[7.1,t-.16],[7.5,t],[12.5,t],[13,t-.08],[16,1.57]]
  for(const side of [-1,1]){
   const rows=xs.map(x=>{
    const z=outline(x)
    return [[gap(x),t],...section,[z-bevel,steel?t:1.12],[z-.19*bevel,steel?t-.108:.887],[z,steel?t-.32:.61]]
     .map(([d,y],j)=>[x,y*side,sign*d,side,j===0&&gap(x)>.1?.73:j>=section.length+2?1.21:1])
   })
   strip(rows,rows[0].length,side*sign<0)
  }
  const height=steel?t-.32:.61
  strip(xs.map(x=>[-1,1].map(v=>[x,v*height,sign*outline(x),1,.96,true])),2,sign>0)
  const hole=xs.filter(x=>Math.abs(x-eye)<=r+.0001)
  strip(hole.map(x=>[-1,1].map(v=>[x,v*t,sign*gap(x),1,.54,true])),2,sign<0)
  const z=20.5-corner
  const cap=[...[...section].reverse().map(q=>[-q[0],q[1]]),[0,t],...section]
  for(const k of [-1,1]){
   const end=[[z-bevel,steel?t:1.12],[z-.19*bevel,steel?t-.108:.887],[z,height]].map(([d,y])=>[k*d,y])
   if(k<0)cap.unshift(...end.reverse())
   else cap.push(...end)
  }
  strip(cap.map(([d,y])=>[-1,1].map(v=>[sign*160,v*y,d,1,.91,true])),2,sign<0)
 }
 const g=new T.BufferGeometry().setIndex(index)
 for(const [id,arr,size] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(id,new T.Float32BufferAttribute(arr,size))
 g.computeVertexNormals()
 const {position,normal}=g.attributes,delta=position.clone(),tilt=normal.clone()
 for(let i=0;i<position.count;i++){
  const u=Math.max(0,(.055-position.getX(i))/.215)
  delta.setXYZ(i,0,.024*u*u,0)
  tilt.setXYZ(i,.048*u/.215*normal.getY(i),0,0)
 }
 g.morphTargetsRelative=true
 g.morphAttributes.position=[delta];g.morphAttributes.normal=[tilt]
 return g
}
export function rules(parent){
 const blades=[false,true].map(steel=>{
  const o=mesh(parent,blade(steel),laminate(steel))
  o.name=o.material.name
  o.visible=!steel
  return o
 })
 return (steel,amount)=>{
  blades[0].visible=!steel;blades[1].visible=steel
  blades[+steel].morphTargetInfluences[0]=amount
 }
}
