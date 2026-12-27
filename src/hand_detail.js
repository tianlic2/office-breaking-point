// Local centimetre-scale folds and plates are parameterised on the same skin
// as the pads. No floating nail shells, line meshes or per-frame CPU sculpt.
import * as T from 'three'
const {smoothstep:s}=T.MathUtils
const bell=(t,width)=>Math.exp(-(t*t)/(width*width))
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
// Tile of fine cross-hatched furrows, pores and shallow follicles. Pack the
// individual pore coverage and colour noise alongside the roughness channel.
function dermis(){
 const n=256,len=n*n,field=new Float32Array(len)
 const normal=new Uint8ClampedArray(len*4),detail=new Uint8ClampedArray(len*4)
 const index=(x,y)=>(x&255)+n*(y&255)
 let seed=5963
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<2600;i++){
  const x=rnd()*n,y=rnd()*n,r=.38+1.01*rnd(),strength=.25+.49*rnd()
  for(let u=(x|0)-3;u<=(x|0)+3;u++)for(let v=(y|0)-3;v<=(y|0)+3;v++){
   const d=((x-u)**2+(y-v)**2)/(r*r)
   field[index(u,v)]+=strength*(d*.82-1)*Math.exp(-d)
  }
 }
 for(let i=0;i<1650;i++){
  const x=rnd()*n,y=rnd()*n,theta=(rnd()-.5)*1.18+(i%2?.97:-.72)
  const a=Math.cos(theta),b=Math.sin(theta),s=4+rnd()*24
  for(let j=0;j<s;j++){
   const dx=x+j*a,dy=y+j*b
   const h=Math.sin(Math.PI*j/s)*.107
   for(const k of [0,1])for(const l of [0,1]){
    const u=Math.floor(dx)+k,v=Math.floor(dy)+l
    field[index(u,v)]-=h*(1-Math.abs(u-dx))*(1-Math.abs(v-dy))
   }
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=index(x,y),i=k*4
  const du=field[index(x-1,y)]-field[index(x+1,y)]
  const dv=field[index(x,y-1)]-field[index(x,y+1)]
  const nz=127/Math.hypot(1,du,dv)
  normal[i]=128+du*nz;normal[i+1]=128+dv*nz;normal[i+2]=128+nz;normal[i+3]=255
  detail[i]=140+field[k]*194;detail[i+1]=232+field[k]*94+(rnd()-.5)*33
  detail[i+2]=rnd()*255;detail[i+3]=rnd()*255
 }
 function tile(raw){
  const map=new T.DataTexture(new Uint8Array(raw.buffer),n,n)
  map.generateMipmaps=true;map.needsUpdate=true;map.anisotropy=2
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  return map
 }
 return {normalMap:tile(normal),roughnessMap:tile(detail)}
}
const skin=new T.MeshStandardMaterial({color:0xc6967e,roughness:.61,...dermis()})
skin.name='掌部 · 角质层'
skin.normalScale.setScalar(.31)
skin.userData.workshop=true
skin.customProgramCacheKey=()=> 'atelier-palm-v2'
skin.onBeforeCompile=program=>{
 const vary='varying vec4 handCoord; varying vec3 handLight;\n'
 program.vertexShader='attribute vec4 handParam; '+vary+program.vertexShader
  .replace('#include <morphtarget_vertex>',`
   #include <morphtarget_vertex>
   handCoord=handParam;
   float roundGrip=morphTargetInfluences[1];
   float flatGrip=0.;
   float toolDepth=.0157;
   float watchShade=0.;
   #if MORPHTARGETS_COUNT >= 4
    roundGrip+=morphTargetInfluences[3];
    flatGrip=morphTargetInfluences[0]+morphTargetInfluences[2];
    toolDepth+=.0028*morphTargetInfluences[3];
   #else
    watchShade=1.-smoothstep(.010,.017,abs(position.z-.052));
   #endif
   float cyl=length(transformed.yz-vec2(-.027,-.095))-toolDepth;
   vec2 gap=abs(transformed.yz+vec2(.0216,.100))-vec2(.0018,.0205);
   float blade=length(max(gap,vec2(0.)));
   float contact=roundGrip*(1.-smoothstep(.001,.014,cyl))+flatGrip*(1.-smoothstep(.0,.011,blade));
   #if MORPHTARGETS_COUNT > 4
    float cupDistance=length(transformed.yz-vec2(-.054,-.102))-.043;
    float pad=1.-smoothstep(.012,.03,abs(transformed.y+.024));
    contact+=morphTargetInfluences[4]*(1.-smoothstep(.001,.014,cupDistance))+pad*morphTargetInfluences[5];
    flatGrip+=morphTargetInfluences[4]+morphTargetInfluences[5];
   #endif
   handLight=vec3(contact,flatGrip+roundGrip,watchShade);
  `)
 program.fragmentShader=vary+program.fragmentShader
  .replace('#include <color_fragment>',`
   #include <color_fragment>
   float a=handCoord.x,t=handCoord.y,digit=handCoord.z;
   float dorsal=max(cos(a),0.),inner=max(0.,-cos(a));
   float band=abs(sin(a)),plate=0.,crease=0.,flush=0.;
   vec2 derm=vNormalMapUv;
   vec4 pores=texture2D(roughnessMap,derm);
   vec4 tissue=texture2D(roughnessMap,derm*.058+digit*.11);
   vec4 fine=texture2D(roughnessMap,derm*.18);
   float mottled=tissue.a-.5;
   float speckle=fine.a-.5;
   float muscle=handLight.y;
   diffuseColor.rgb*=handCoord.w*(1.+.189*(pores.r-.5)+.096*speckle+.092*mottled);
   diffuseColor.gb*=1.+.084*(fine.b-.5)+.071*(tissue.b-.5);
   if(digit>=0.){
    float center=t+.016*band*band+.004*sin(4.9*a+digit)+.002*cos(12.*a+digit)+.018*sin(2.*digit+1.);
    float b1=center-.431,b2=center-.675;
    float valley=min(abs(b1),abs(b2));
    float other=min(abs(b1+.032),abs(b2+.025));
    float side=pow(abs(cos(a)),1.35);
    crease=side*((1.-smoothstep(.001,.012,valley))*.285+(1.-smoothstep(.001,.009,other))*.163);
    crease*=(.87+.22*cos(6.*a+digit)+.41*inner)*(.59+.47*muscle);
    float offset=.007*sin(digit*3.+1.)+.002*cos(8.*a+digit);
    float root=.754+.048*band*band+offset;
    float tip=.95-.034*band*band+.35*offset;
    float width=.735+.034*sin(digit*1.64)+.114*smoothstep(.79,.88,t);
    vec2 bevel=vec2(abs(a)/width-1.,max(root-t,t-tip)*11.);
    float edge=length(max(bevel+.18,vec2(0.)))+min(max(bevel.x,bevel.y)+.18,0.)-.18;
    float aa=clamp(fwidth(edge)*.5,.018,.22);
    plate=1.-smoothstep(-aa,aa,edge);
    float cuticle=1.-smoothstep(.015,.117+aa,abs(edge-.061));
    float white=smoothstep(tip-.023,tip-.007,t);
    float moon=(1.-smoothstep(root+.005,root+.034,t))*(1.-smoothstep(.15,.74,abs(a)));
    vec3 nailBed=mix(vec3(.63,.307,.266),vec3(.799,.596,.467),.58*white+.32*moon+.091*muscle);
    nailBed*=.954+.016*cos(36.*a)+.018*sin(73.*a+digit)+.094*(fine.b-.5);
    nailBed*=1.+.142*(1.-smoothstep(.0,.65,abs(a-.21)));
    diffuseColor.rgb=mix(diffuseColor.rgb,nailBed*handCoord.w,plate);
    crease+=cuticle*.295;
    float fork=abs(b1+.056-.025*sin(3.*a+digit*1.65));
    crease+=.116*side*(1.-smoothstep(0.,.01+fwidth(t)*.28,fork))*(1.-plate);
    crease+=.085*side*(1.-smoothstep(.00,.008,abs(valley-.041-.01*cos(7.*a))))*(1.-plate);
    diffuseColor.rgb*=1.-.145*inner*(1.-smoothstep(.63,.84,t));
    flush=.32*dorsal*(1.-smoothstep(.16,.31,t))+.57*(1.-smoothstep(.016,.108,valley))+.46*smoothstep(.72,.99,t);
    // Graduated contact colour along the sides, stronger under the thumb.
    float adjacent=smoothstep(.62,1.,band)*(1.-smoothstep(.73,.93,t));
    float thumbOcclusion=(1.-smoothstep(.0,.177,abs(t-.707)))*(1.-smoothstep(0.,1.6,digit));
    diffuseColor.rgb*=1.-(.13*adjacent+.28*thumbOcclusion)*muscle;
   }else{
    float mark=t+.003*cos(3.5*a)+.00032*sin(10.*a)+.0012*speckle;
    crease=inner*(1.-smoothstep(.0,.00137,min(abs(mark-.011),abs(mark-.017))))*.22;
    float arc=t+.051-.024*sin(a+.96)-.003*sin(5.*a);
    float crossLine=t+.062+.011*sin(2.2*a)-.003*cos(6.*a);
    crease+=inner*(1.-smoothstep(.0001,.00134,min(abs(arc),abs(crossLine))))*.255;
    float vein=a-.21*sin(t*42.)-.39-.025*sin(t*171.)+.045*mottled;
    float branch=a+.47+3.8*t-.078*cos(t*54.);
    float vessel=(1.-smoothstep(.012,.13,min(abs(vein),abs(branch))))*smoothstep(-.074,-.041,t);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.761,.931,.99),vessel*.41);
    diffuseColor.rgb*=1.-.38*handLight.z;
    flush=.36*inner+.31*dorsal*(1.-smoothstep(.004,.026,abs(t+.073)));
   }
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.101,.811,.802),flush*(1.-plate));
   diffuseColor.rgb*=vec3(1.)-vec3(.76,1.,1.05)*crease;
   diffuseColor.rgb*=1.-.47*handLight.x;
  `)
  .replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor+.075*mottled+crease*.18-.047*flush,.255+.04*mottled,plate);`)
  .replace('#include <normal_fragment_maps>',`
   vec3 smoothBed=normal;
   #include <normal_fragment_maps>
   normal=normalize(mix(normal,smoothBed,.81*plate));
  `)
  .replace('#include <opaque_fragment>',`
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   outgoingLight+=diffuseColor.rgb*vec3(1.,.41,.27)*(.034+.118*rim)*(1.-plate);
   #include <opaque_fragment>`)
}

// Average the skin normals in the overlapping web of the thumb and
// metacarpals once per shape. Exclude folded fingertips, nails and opposing
// normals so the gaps between the fingers remain legible during a grasp.
function webbing({position:p,normal:n,handParam:a}){
 const neighborhoods=new Map(),original=n.array.slice(),basis=v(),sum=v(),other=v()
 const width=.008
 const key=(x,y,z)=>x+64*y+4096*z
 for(let i=0;i<p.count;i++){
  if(a.getZ(i)<0?p.getZ(i)>-.017:a.getY(i)>.347)continue
  const cell=key(Math.floor(p.getX(i)/width),Math.floor(p.getY(i)/width),Math.floor(p.getZ(i)/width))
  if(!neighborhoods.has(cell))neighborhoods.set(cell,[])
  neighborhoods.get(cell).push(i)
 }
 for(const [cell,indices] of neighborhoods){
  const near=[]
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   const group=neighborhoods.get(cell+key(x,y,z))
   if(group)near.push(...group)
  }
  for(const i of indices){
   basis.fromArray(original,3*i);sum.set(0,0,0)
   let weight=0
   for(const j of near){
    const d=((p.getX(i)-p.getX(j))**2+(p.getY(i)-p.getY(j))**2+(p.getZ(i)-p.getZ(j))**2)/(width*width)
    if(d>=1)continue
    other.fromArray(original,j*3)
    const w=(1-d)**2*s(basis.dot(other),-.53,.32)
    sum.addScaledVector(other,w)
    if((a.getZ(j)<0)!==(a.getZ(i)<0))weight+=w
   }
   if(weight>.001){
    const f=s(weight,0,1.45)
    basis.lerp(sum.normalize(),f).normalize()
    n.setXYZ(i,basis.x,basis.y,basis.z)
    a.setW(i,T.MathUtils.lerp(a.getW(i),.98,f*.9))
   }
  }
 }
}

// One ring strip per anatomical region. Corresponding cross sections retain
// their indices between open, pinch, flat and cylindrical grips.
function sculpt(parent,pose){
 const positions=[],params=[],uv=[],indices=[],seams=[]
 const cup=pose==='cup',pinch=pose==='pinch'
 const hammer=pose==='hammer',steel=pose==='steel',ticket=pose==='tickets'
 const round=pose==='round'||hammer,flat=pose==='ruler'||steel,held=round||flat||cup||pinch
 function ring(n,rows,fn){
  const base=positions.length/3
  for(let i=0;i<=rows;i++){
   const off=base+i*(n+1)
   seams.push([off,off+n])
   for(let j=0;j<=n;j++){
    const a=(2*j/n-1)*Math.PI
    const [p,t,id,occlusion,perimeter,length]=fn(i/rows,a)
    // Fit the fleshy side of the finger, not the nail, to the handle.
    // The hammer has a rounded rectangle section. Its grooves are shallower
    // than the uncompressed pads. Fit the envelope rather than each groove.
    if(cup&&p.z<-.05){
     const dy=p.y+.054,dz=p.z+.102,dist=Math.hypot(dy,dz)||1
     const r=.042+.003*s(p.x,-.037,.044)
     const k=Math.max(0,r+.0002-dist)/dist
     p.y+=k*dy;p.z+=k*dz
    }
    if(pinch&&p.z<-.083){
     if(id===4)p.y=Math.min(p.y,-.038)
     else p.y=Math.max(p.y,-.009)
    }
    if(round&&p.z<-.061){
     const dy=p.y+.027,dz=p.z+.095,dist=Math.hypot(dy,dz)
     const r=hammer?dist/(Math.abs(dy/.0185)**2.75+Math.abs(dz/.0155)**2.75)**(1/2.75):.0157
     const move=Math.max(0,r+(id===4?.00031:.000095)-dist)
     p.y+=dy*move/dist;p.z+=dz*move/dist
    }
    if(flat&&p.z<-.071){
     const half=steel?.0009:.0024
     const dz=Math.cos(.03)*(p.z+.097)+Math.sin(.03)*(.099-p.x)
     const dy=p.y+.0216
     // Round the outside of each blade corner before projecting the
     // pad. Always keep each triangle on its anatomical side of the edge.
     if(id===4){
      p.z+=(steel?.00022:.00158)*bell(t-.41,.13)
      if(t>.44&&dz<.021&&p.y>-.0216-half-.00014)p.y=-.0216-half-.00014
     }else if(id<0){
      if(dz<.0211&&p.y<-.0216+half+.00009)p.y=-.0216+half+.00009
     }else{
      const face=t<.45?1:-1
      if(t<.59&&Math.abs(dy)<half+.0018&&dz<-.018)p.z-=Math.max(0,dz+.02116)/Math.cos(.03)
      else if(dz>-.0209&&face*dy<half+.00005)p.y=-.0216+face*(half+.00005)
     }
    }
    positions.push(p.x,p.y,p.z)
    params.push(a,t,id,occlusion)
    uv.push(j/n*perimeter,length)
    if(i<rows&&j<n){
     const b=off+j,c=b+n+1
     indices.push(b,b+1,c,b+1,c+1,c)
    }
   }
  }
 }
 function finish(){
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('handParam',new T.Float32BufferAttribute(params,4))
  geo.computeVertexNormals()
  webbing(geo.attributes)
  const n=geo.attributes.normal
  for(const [i,j] of seams){
   const b=v().fromBufferAttribute(n,i).add(v().fromBufferAttribute(n,j)).normalize()
   n.setXYZ(i,b.x,b.y,b.z);n.setXYZ(j,b.x,b.y,b.z)
  }
  const mesh=new T.Mesh(geo,skin)
  mesh.receiveShadow=true
  mesh.name='手部 · 掌骨与指节'
  parent.add(mesh)
  return mesh
 }
 const baseX=[.029,.0083,-.012,-.0308]
 const baseZ=[-.087,-.091,-.086,-.078]
 // One surface from inside the cuff to the knuckle heads. The wrist
 // uses extra cross sections through the bend, with the styloid on its rim.
 const armRows=30,handRows=40
 const profile=new T.CatmullRomCurve3([[.0335,.023,-.006],[.037,.024,-.029],[.042,.022,-.054],[.043,.018,-.073],[.039,.012,-.085],[.023,.008,-.092],[.001,.0004,-.096]].map(([x,y,z])=>v(x,y,z)))
 ring(56,armRows+handRows,(f,a)=>{
  const row=Math.round(f*(armRows+handRows)),sx=Math.sin(a),top=Math.cos(a)
  if(row<armRows){
   const u=1-row/armRows,z=-.006+.212*(.48*u+.52*u*u)
   const styloid=bell(z-.012,.013)*bell(sx+.94,.34)
   const w=.0335+.020*s(z,.003,.197)+.0026*styloid
   const h=.023+.023*s(z,.002,.203)+.0014*styloid
   const p=v(w*sx,h*top,z)
   const vein=bell(p.x-.011+.085*z+.002*Math.sin(z*103),.0018)*bell(z-.045,.057)
   const sinew=bell(p.x+.009-.072*z,.004)*bell(z-.038,.052)
   p.y+=Math.max(0,top)*(.00058*vein+.0013*sinew)*s(z,-.006,.014)
   return [p,z,-1,1-.052*styloid-.064*vein-.145*s(z,.091,.123),3.3,(.21-z)*13]
  }
  const t=(row-armRows)/handRows
  const {x:w,y:h,z}=profile.getPoint(t)
  const x=w*sx,p=v(x,h*top,z)
  const thenar=bell(x-.025,.021)*bell(z+.046,.026)
  const hypothenar=bell(x+.027,.018)*bell(z+.052,.033)
  p.y-=Math.max(0,-top)*(.007*thenar+.004*hypothenar)
  p.x+=thenar*.0094
  if(flat&&top<0)p.y+=top*(.00366+(steel?.00145:0))*bell(z+.078,.017)
  if(round&&top<0)p.y+=top*.00249*bell(z+.086,.013)
  let ridge=0,vein=0
  if(top>0){
   for(let j=0;j<4;j++){
    const dx=x-baseX[j]*(.48+.52*s(-z,.005,.086))
    ridge+=.00202*bell(dx,.0049)*bell(z+.047,.031)
    ridge+=(held?.0056:.0043)*bell(dx,.0079)*bell(z-baseZ[j]-.009,.011)
   }
   vein=bell(x+.004+.13*z+.003*Math.sin(z*138),.0018)*bell(z+.035,.029)
   p.y+=top*(ridge+.00052*vein)
  }
  return [p,z,-1,1-.09*vein-.09*thenar,3.3,(.21-z)*13]
 })

 function digit(id,path,r){
  const thumb=id===4
  const curve=new T.CatmullRomCurve3(path.map(p=>v(...p)))
  let center,normal,side
  ring(28,52,(t,a)=>{
   if(a===-Math.PI){
    center=curve.getPoint(t)
    const tangent=curve.getTangent(t)
    if(!thumb){
     normal=v().crossVectors(v(1,0,0),tangent).normalize()
    }else{
     // The thumb nail rotates outward as it crosses over the curled
     // fingers. Project the dorsal direction onto its changing section.
     normal=held?v(.94*(1-t),-.18-t,.31):v(.54,.78,.08)
     normal.projectOnPlane(tangent).normalize()
    }
    side=v().crossVectors(tangent,normal).normalize()
   }
   const up=Math.cos(a),across=Math.sin(a),dorsal=Math.max(up,0)
   const shift=.018*Math.sin(2*id+1)
   const joint=bell(t-.431+shift,.057)+.9*bell(t-.675+shift,.054)
   const tip=s(t,.66,.935),pad=bell(t-.865,.094)
   const cap=Math.sqrt(Math.max(.0009,1-Math.pow(Math.max(0,(t-.906)/.094),2)))
   const taper=1.055-.302*t+.116*joint+.094*pad+.18*bell(t-.109,.12)-.032*bell(t-.548,.056)
   const width=r*(taper+(held&&!thumb?.076*bell(t-.596,.191):0))*cap
   const height=r*(taper-.071+.079*joint-.032*tip)*cap
   const crease=t+.018*Math.sin(2*id+1)
   const grooves=bell(crease-.431,.017)+bell(crease-.675,.018)
   const p=center.clone().addScaledVector(side,width*across)
   const compression=flat&&!thumb?.27*bell(t-.49,.164):0
   const top=up*(1+.18*tip*across*across)*(1-compression*Math.max(0,-up))
   p.addScaledVector(normal,height*(top-.072*grooves*dorsal+.045*pad*dorsal-.09*pad*Math.max(0,-up)))
   // The nail is a shallow, flattened arc. A low fold rises around the bed.
   const fold=bell(Math.abs(a)-.84,.16)*bell(t-.85,.065)
   const bed=bell(t-.848,.061)*dorsal
   p.addScaledVector(normal,.00049*fold+.00081*bed*across*across-.00029*bed)
   if(held&&!thumb){
    // Vary the arch of the knuckles and flatten the lateral skin where
    // adjacent fingers support one another, retaining the original grip.
    const crowd=bell(t-.545,.257)
    p.x-=.00024*crowd*across**3
    p.addScaledVector(normal,.00058*joint*dorsal-.00041*bed*dorsal)
   }
   const ao=1-.405*Math.pow(Math.abs(across),4)*(1-.48*tip)-.119*grooves-.104*bell(t-.16,.17)-.088*fold
   return [p,t,id,ao,1.,1.68*t]
  })
 }
 for(let j=0;j<4;j++){
  const x=baseX[j],z=baseZ[j],L=[.077,.085,.08,.066][j],r=[.01045,.0107,.00995,.009][j]
  const spread=(1.45-j)*.0035
  const y=[.001,.003,.0015,-.001][j]
  const path=[[x*.96,.003,z+.023],[x,y+.005,z+.005]]
  if(held){
   const curl=[.0007,0,.0015,.0033][j],dx=(1.4-j)*.00041
   const arc=[.0006,.0011,-.0004,-.0016][j]
   if(cup){
    const short=[0,-.005,-.002,.006][j]
    path.push([x,y-.001,-.106+curl],[x+dx,-.012,-.133+curl],[x+dx,-.031,-.149+curl],
     [x,-.053+short,-.155+curl],[x-dx,-.066+short,-.153+curl],[x-dx,-.075+short,-.146+curl])
   }else if(pinch){
    path.push([x,y-.0005,-.102+curl],[x+dx,-.001,-.119+curl],[x+dx,-.001,-.135+curl],
     [x,.0004,-.143+curl],[x-dx,.0007,-.151+curl],[x-dx,-.0004,-.156+curl])
   }else if(flat){
    const centre=-.097-(.099-x)*Math.tan(.03),bottom=steel?-.0295:-.031
    path.push([x,y-.006,centre-.010],[x+dx,-.015,centre-.0288],[x+dx,-.032,centre-.0277],
      [x,-.034+arc,centre-.014],[x-dx,bottom,centre+.003],[x-dx*1.4,bottom+.001,centre+.013+curl])
   }else{
    const bulge=hammer?.0032:0
    path.push([x,y-.0015+bulge,-.110+curl],[x+dx,-.015+arc,-.121+curl],[x+dx,-.039+arc,-.119+curl],
     [x,-.048+curl-bulge,-.111],[x-dx,-.051+curl-bulge,-.094-curl*.66],
     [x-dx*1.6,-.0468+curl-bulge,-.082-curl*1.28])
   }
  }else{
   const bend=ticket?-.007:-.022-.004*j
   path.push([x+spread*.26,y+.001,z-.215*L],[x+spread*.43,y-.001,z-.431*L],
     [x+spread*.64,bend*.44,z-.574*L],[x+spread*.76,bend*.82,z-.715*L],
     [x+spread*.9,bend,z-.885*L],[x+spread,bend-.003,z-L])
  }
  digit(j,path,r)
 }
 const thumb=cup?[[.018,-.006,-.027],[.032,-.013,-.042],[.043,-.028,-.054],[.049,-.049,-.055],[.048,-.071,-.05],[.041,-.088,-.061],[.035,-.099,-.077],[.027,-.105,-.09]]:
 pinch?[[.018,-.006,-.027],[.031,-.013,-.042],[.04,-.032,-.057],[.041,-.044,-.074],[.04,-.049,-.09],[.032,-.052,-.099],[.025,-.051,-.111],[.018,-.049,-.123]]:
 ticket?[[.021,-.005,-.031],[.033,-.002,-.045],[.045,.006,-.056],[.052,.014,-.073],[.054,.02,-.086],[.052,.022,-.099],[.046,.021,-.115],[.04,.018,-.128]]:
 held?[[.018,-.006,-.027],[.031,-.011,-.042],[.039,-.023,-.057],[.043,-.038,-.072],[.041,-.052,-.078],[.034,-.061,-.087],[.022,-.065,-.098],[.009,-.064,-.106]]:
 [[.018,-.007,-.032],[.031,-.007,-.043],[.04,-.011,-.056],[.049,-.015,-.068],[.055,-.019,-.081],[.061,-.025,-.095],[.065,-.03,-.106],[.066,-.035,-.117]]
 if(flat)for(let i=2;i<thumb.length;i++){
  thumb[i][1]+=(steel?.019:.017)*s(i,2,5)
  thumb[i][2]+=.003*bell(i-3,1)
 }
 if(hammer)for(let i=3;i<thumb.length;i++)thumb[i][1]-=.003*s(i,3,5)
 digit(4,thumb,.0142)
 return finish()
}
export const palm=(parent,pose)=>sculpt(parent,pose)
// Bend only the forearm part of the hand mesh. Finger deltas are
// relative, so the same base works for the resting and all closed hands.
export function carpus(geometry){
 const {position,normal,handParam}=geometry.attributes
 const rows=[],q=new T.Quaternion(),p=new T.Vector3()
 for(let i=0;i<position.count;){
  if(handParam.getZ(i)!==-1||position.getZ(i)<=-.026)break
  const z=position.getZ(i),first=i
  while(i<position.count&&position.getZ(i)===z)i++
  rows.push([first,i,s(z,-.026,.036)])
 }
 const base=position.array.slice(),norm=normal.array.slice()
 const last=new T.Quaternion()
 geometry.boundingSphere=new T.Sphere(v(0,0,.019),.21)
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
 return rotation=>{
  if(Math.abs(last.dot(rotation))>.99999999)return
  last.copy(rotation)
  for(const [a,b,w] of rows){
   q.identity().slerp(rotation,w)
   for(let i=a;i<b;i++){
    p.fromArray(base,i*3).applyQuaternion(q)
    position.setXYZ(i,p.x,p.y,p.z)
    p.fromArray(norm,i*3).applyQuaternion(q)
    normal.setXYZ(i,p.x,p.y,p.z)
   }
  }
  for(const attr of [position,normal]){
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,rows.at(-1)[1]*3)
   attr.needsUpdate=true
  }
 }
}
