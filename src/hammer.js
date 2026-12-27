// Double-faced club hammer. Profile dimensions in mm about the original grip.
// One atlas, tangent-space detail and a shared draw for the entire assembly.
import * as T from 'three'
import {mesh} from './rig.js'

const {sin,cos,abs,sqrt,min,max,PI}=Math
const size=160,pad=7,width=4*size,height=2*size
const smooth=T.MathUtils.smoothstep
const forge=0,ground=1,face=2,resin=3,grip=4,black=5,bronze=6,edge=7
function finish(){
 let seed=5923
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const rgb=new Uint8ClampedArray(width*height*4),orm=new Uint8ClampedArray(rgb.length)
 const normal=new Uint8ClampedArray(rgb.length),relief=new Float32Array(width*height)
 // sRGB base, perceptual roughness, metal fraction.
 const finishes=[
  [103,109,115,.54,.68],[183,186,188,.32,.89],[195,194,190,.31,.91],
  [238,164,39,.42,.025],[50,48,47,.77,.01],[62,61,60,.55,.13],
  [194,142,78,.34,.81],[201,206,210,.247,.92]
 ]
 const span=size-2*pad
 for(let tile=0;tile<8;tile++){
  const [r,g,b,rough,metal]=finishes[tile]
  const origin=(tile%4)*size+(tile>>2)*size*width
  const scars=new Float32Array(size*size)
  // Local impacts cluster at the crown, die scale and chips along the cheeks.
  // Lower, tarnished pits retain a brighter compressed lip.
  const strikes=tile===face
  const count=strikes?156:tile===forge?100:tile===resin?35:14
  for(let j=0;j<count;j++){
   const angle=rand()*2*PI,dist=rand()**1.42*.46
   const x=size*(strikes?.53+dist*cos(angle):rand()),y=size*(strikes?.48+dist*sin(angle):rand())
   const radius=.42+rand()**3*(strikes?3.2:1.36)
   const length=strikes?.4:rand()**3*22,depth=.4+.6*rand()
   const theta=tile===resin?1.54+rand()*.12:rand()*PI
   const dx=cos(theta),dy=sin(theta),limit=Math.ceil(radius*1.5+length)
   for(let i=max(0,Math.floor(y-limit));i<min(size,y+limit);i++){
    for(let k=max(0,Math.floor(x-limit));k<min(size,x+limit);k++){
     const u=(k-x)*dx+(i-y)*dy,v=(i-y)*dx-(k-x)*dy
     const q=(v*v+max(0,abs(u)-length)**2)/(radius*radius)
     if(q<2.25)scars[i*size+k]+=depth*(1-smooth(q,0,1)-.3*(1-smooth(abs(q-1.1),0,.9)))
    }
   }
  }
  const fibres=Float32Array.from({length:size},()=>rand()-.5)
  for(let y=0;y<size;y++){
   const v=(y-pad)/span,cut=rand()-.5
   for(let x=0;x<size;x++){
    const u=(x-pad)/span,i=origin+y*width+x,o=i*4
    const chip=scars[x+y*size],noise=rand()-.5
    let value=noise*.09,grain=noise*.084,finish=rough+noise*.1
    if(tile===forge){
     const wear=smooth(abs(v-.5),.363,.52)
     const grainBand=.45*sin(38*u+2*cos(20*v))+.35*cos(55*v+u*9)+.2*noise
     value+=grainBand*.094+.32*wear+.19*noise
     grain+=grainBand*.08+noise*.26
     finish+=grainBand*.074-.17*wear
    }else if(tile===grip){
     // Moulded crossed knurl along the sides of the elastomer.
     const groove=smooth(max(cos((u+v)*PI*20),cos((u-v)*PI*20)),.51,.99)
     value+=noise*.09-.23*groove
     grain+=noise*.18-.175*groove
    }else if(tile===resin){
     const fibre=fibres[x]+.15*sin(u*108+v*4)
     const seat=smooth(abs(v-.5),.295,.49)
     value+=.104*fibre-.26*seat
     grain+=.059*fibre
     finish+=.063*fibre
    }else if(strikes){
     const rad=sqrt((u-.5)**2+(v-.5)**2)
     const pass=sin(343*rad)+.43*cos(196*rad)
     grain+=.04*pass
     value+=.044*pass+.09*smooth(rad,.29,.47)
     finish+=.036*pass+.12*(1-smooth(rad,.1,.43))
    }else{
     value+=cut*.116
     grain+=cut*.153
     finish+=cut*.137
    }
    relief[i]=grain-.55*chip
    const f=1+value-.46*chip
    rgb[o]=r*f;rgb[o+1]=g*f;rgb[o+2]=b*f;rgb[o+3]=255
    orm[o]=255;orm[o+1]=255*(finish+.205*chip);orm[o+2]=255*metal;orm[o+3]=255
   }
  }
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,o=4*i
  const dx=relief[x?i-1:i]-relief[x+1<width?i+1:i]
  const dy=relief[y?i-width:i]-relief[y+1<height?i+width:i]
  const z=127/sqrt(1+dx*dx+dy*dy)
  normal[o]=128+dx*z;normal[o+1]=128+dy*z;normal[o+2]=128+z;normal[o+3]=255
 }
 function texture(src,kind){
  const t=new T.DataTexture(new Uint8Array(src.buffer),width,height)
  t.name='hammer/'+kind
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
 }
 const map=texture(rgb,'base'),mix=texture(orm,'rough-metal')
 map.colorSpace=T.SRGBColorSpace
 const material=new T.MeshStandardMaterial({map,normalMap:texture(normal,'normal'),
  normalScale:new T.Vector2(.69,.69),roughness:1,metalness:1,roughnessMap:mix,metalnessMap:mix})
 material.name='双面锤 · 锻造钢与玻纤包胶'
 material.userData.workshop=true
 return material
}

export function hammer(p){
 const positions=[],uv=[],indices=[],seams=[]
 const body=(x,y,z)=>[x-320,y,z],shaft=(x,y,z)=>[y,-x,z]
 // Revolve a section about its local Y. A row is [axial position, radius X,
 // radius Z, superellipse exponent]. A negative exponent cuts a hex socket.
 function turn(frame,tile,rows,n=48,planar=false){
  const start=positions.length/3,arc=[0]
  for(let j=1;j<rows.length;j++)arc.push(arc[j-1]+Math.hypot(rows[j][0]-rows[j-1][0],rows[j][1]-rows[j-1][1]))
  const span=size-2*pad
  for(let j=0;j<rows.length;j++){
   const [y,w,d=w,q=2]=rows[j]
   const off=start+j*(n+1)
   seams.push([off,off+n])
   for(let i=0;i<=n;i++){
    const a=i/n*2*PI,s=sin(a),c=cos(a)
    const k=q<0?cos(PI/6)/cos(a%(PI/3)-PI/6):q===2?1:(abs(s)**q+abs(c)**q)**(-1/q)
    const x=s*w*k,z=c*d*k
    const pt=frame(x,y,z)
    positions.push(pt[0]*.001,pt[1]*.001,pt[2]*.001)
    const u=planar?.5+x/72:i/n,v=planar?.5-z/72:arc[j]/arc.at(-1)
    uv.push(((tile%4)*size+pad+span*u)/width,((tile>>2)*size+pad+span*v)/height)
    if(i<n&&j+1<rows.length){
     const b=off+i,l=b+n+1
     indices.push(b,b+1,l,l,b+1,l+1)
    }
   }
  }
 }
 const shoulder=[[0,40,34,4.3],[27,39.2,33.6,4.2],[35,37.9,32.5,3.8],
  [40,35.2,31,3.3],[45,31,29,2.75],[49,29.8,28.1,2.4],[53,29],[57,31]]
 turn(body,forge,[...shoulder.slice(1).reverse().map(([y,...rest])=>[-y,...rest]),...shoulder],64)
 for(const s of [-1,1]){
  const end=(x,y,z)=>body(x,y*s,z*s)
  // Overlapping shoulders, tool relief and a radiused polished striking crown.
  turn(end,black,[[55,30.5],[57,32.8],[59,33],[61,32.8],[62,31.7]],56)
  turn(end,ground,[[60.5,32],[61.6,33.5],[64,36.9],[65,37.3],[66.2,37.3],
    [66.8,36.9],[67.6,36.9],[68.2,37.5],[71,38],[81.3,38],[83,37.7]],64)
  turn(end,edge,[[83,37.7],[85.8,35.5],[86.6,34.7],[87,33.3]],64)
  turn(end,face,[[87,33.3],[87.6,29],[88,16],[88.18,0]],64,true)
  // A recessed, captive transverse pin retains the composite haft.
  const side=(x,y,z)=>body(x,-z*s,y*s)
  turn(side,black,[[31,19.2],[33.66,19.2],[34.45,18],[34.55,15],[33.5,14]])
  turn(side,bronze,[[34.1,16.25],[34.79,15.8],[35.2,14.8],[35.2,13.7],[34.65,13]])
  turn(side,ground,[[33.8,12.8],[35.45,12.8],[36.25,11.9],[36.5,10.8],[36.48,7.4],[36,6.6,6.6,-1]])
  turn(side,black,[[36,6.6,6.6,-1],[34.6,6,6,-1],[34.48,0]],24)
 }
 // Composite neck, overstrike boot and a rolled steel eye.
 turn(shaft,resin,[[-300,17,14,3.2],[-249,17.7,14,3.2],[-223,16.4,13,3.5],
  [-181,14.95,11.8,3.7],[-149,15.3,12.3,3.6],[-121,17.3,13.8,3.4],[-99,17,14,3.3]],40)
 turn(shaft,ground,[[-290,24,19,3.3],[-279.3,24,19,3.3],[-277.8,23.5,18.6,3.3],[-276,21,17,3.3]],40)
 turn(shaft,black,[[-279,22,17.5,3.1],[-273,22.4,18,3.1],[-268,21,17.2,3.1],
  [-249,19.8,16.5,3.1],[-244,20.1,16.7,3.1],[-242,19.5,16,3],[-240,17.3,13.7,3]],40)
 turn(shaft,bronze,[[-274,22,17.8,3.1],[-273,22.6,18.3,3.1],[-271.6,22.5,18.2,3.1],[-270.7,21.7,17.3,3]],40)
 const sleeve=[[-121,16.7,13.6,3],[-119,19.2,15.9,3],[-115,20,16.7,3],[-108,19.8,16.5,3],[-101,18.8,15.8,2.9]]
 for(let i=0;i<11;i++){
  const x=-97+i*14.8
  for(const [t,h] of [[0,0],[1,-.65],[2.2,-.65],[3.25,0]])
   sleeve.push([x+t,18.5+h,15.5+h,2.75])
 }
 sleeve.push([58,18.6,15.8,2.8],[65,21,17,3],[70,21,17,3],[72,19.6,15.5,3])
 turn(shaft,grip,sleeve,40)
 turn(shaft,resin,[[70.8,19.5,15.5,3],[73,20.1,16.1,3],[75,18.9,15,3],[76,0]],40)
 turn(shaft,black,[[75.2,13,10,3],[76.6,12.1,9.5,3],[77.3,0]],32)
 // Sealed top of the eye, visible when the head is drawn back.
 const eye=(x,y,z)=>body(-y,-x,-z)
 turn(eye,ground,[[34,21,16,3],[40.2,21,16,3],[41.6,19,14,3],[41.75,0]],40)
 turn(eye,black,[[41.3,16,11,3],[42.3,15,10.4,3],[42.6,0]],40)
 const g=new T.BufferGeometry()
 g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 const normal=g.attributes.normal,v=new T.Vector3(),w=new T.Vector3()
 for(const [a,b] of seams){
  v.fromBufferAttribute(normal,a).add(w.fromBufferAttribute(normal,b)).normalize()
  normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z)
 }
 mesh(p,g,finish())
}
