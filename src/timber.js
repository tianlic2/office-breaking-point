// Turn both tools about the existing grip axis. Distances are in metres.
// UV.v is the arc length along the profile, including the recessed end grain.
import * as T from 'three'
import {mat,mesh,pi} from './rig.js'
const tau=pi*2,clamp=x=>Math.max(0,Math.min(1,x))
function sequence(s){
 return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}
function turned(profile,n=48){
 const path=profile.map(([d,r])=>new T.Vector2(r,d))
 const lengths=[0]
 for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+path[i].distanceTo(path[i-1]))
 const total=lengths.at(-1)
 const g=new T.LatheGeometry(path,n)
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setY(i,lengths[i%path.length]/total)
 return {g:g.rotateZ(pi/2),path,lengths,total}
}
function tex(data,w,h,format,label){
 const t=new T.DataTexture(data,w,h,format)
 t.name=label;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.anisotropy=4;t.wrapS=T.RepeatWrapping;t.generateMipmaps=t.needsUpdate=true
 return t
}
// Relief has its own height field. A change of dye alone never creates a bump.
function finish(label,w,h,colour,relief,gloss,foil=false){
 const slope=new Uint8ClampedArray(4*w*h)
 for(let y=0;y<h;y++){
  const lo=y===0?0:-w,hi=y===h-1?0:w
  for(let x=0,i=y*w;x<w;x++,i++){
   const a=relief[i+(x?-1:w-1)]-relief[i+(x===w-1?1-w:1)]
   const b=relief[i+lo]-relief[i+hi]
   const k=127/Math.sqrt(1+a*a+b*b)
   slope[4*i]=128+a*k;slope[4*i+1]=128+b*k;slope[4*i+2]=128+k;slope[4*i+3]=255
  }
 }
 const map=tex(new Uint8Array(colour.buffer),w,h,T.RGBAFormat,label+' / colour')
 map.colorSpace=T.SRGBColorSpace
 const normalMap=tex(new Uint8Array(slope.buffer),w,h,T.RGBAFormat,label+' / relief')
 const roughnessMap=tex(new Uint8Array(gloss.buffer),w,h,foil?T.RGBAFormat:T.RGFormat,label+' / finish')
 const m=mat(0xffffff,1,foil?1:0,{map,normalMap,roughnessMap,metalnessMap:foil?roughnessMap:null})
 m.name=label;m.userData.workshop=true
 return m
}
// Red = hot stamp. Green = dents and broken varnish. All masks are local
// to the tool and baked once. The mark is pressed below the clear coat.
function masks(w,h,bat,rng,at){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d')
 ctx.strokeStyle=ctx.fillStyle='#f00'
 if(bat){
  for(const u of [.166,.666]){
   ctx.save();ctx.translate(u*w,at(.466));ctx.rotate(-pi/2)
   ctx.textAlign='center'
   for(const [r,b,l] of [[143,59,3.7],[134,52,1.4]]){
    ctx.lineWidth=l;ctx.beginPath();ctx.ellipse(0,0,r,b,0,0,tau);ctx.stroke()
   }
   ctx.font='italic 900 72px Georgia';ctx.fillText('18:00',0,12,203)
   ctx.font='bold 16px sans-serif';ctx.fillText('O F F   D U T Y',0,34,115)
   ctx.lineWidth=2;ctx.beginPath()
   for(const s of [-1,1]){
    ctx.moveTo(s*62,26);ctx.lineTo(s*99,26)
    ctx.moveTo(s*110,-4);ctx.lineTo(s*118,-9);ctx.lineTo(s*126,-4);ctx.lineTo(s*118,1);ctx.closePath()
   }
   ctx.stroke()
   ctx.restore()
  }
  for(const [d,t] of [[.612,.0016],[.617,.003],[.324,.0012],[.319,.0026],[.295,.0013]]){
   ctx.fillRect(0,at(d),w,t*h/.83)
  }
 }else{
  // Small branded ash leaf below the turned rings.
  for(const u of [.166,.666]){
   ctx.save();ctx.translate(u*w,at(.194));ctx.lineWidth=2
   ctx.beginPath();ctx.moveTo(0,23);ctx.lineTo(0,-11);ctx.stroke()
   for(let i=0;i<3;i++)for(const side of [-1,1]){
    ctx.beginPath();ctx.ellipse(8*side,12-i*10,9-i,3,-.64*side,0,tau);ctx.fill()
   }
   ctx.beginPath();ctx.ellipse(0,-15,3.2,9,0,0,tau);ctx.fill()
   ctx.restore()
  }
 }
 ctx.globalCompositeOperation='lighter'
 ctx.strokeStyle=ctx.fillStyle='#0f0'
 // Hairline scuffs clustered around the impact zone; leave the neck intact.
 for(let i=0;i<28;i++){
  const x=rng()*w,y=at(bat?.395+.255*rng():.326+.15*rng())
  const a=rng()*pi
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  for(let j=0;j<6;j++){
   ctx.globalAlpha=.12+rng()*.53
   const l=2+rng()**2*30,v=rng()**2*8
   ctx.beginPath();ctx.moveTo(-l*.4,v);ctx.lineTo(l*.51,v+.17);ctx.lineTo(-l*.35,v+rng()*1.7);ctx.fill()
  }
  ctx.restore()
 }
 return ctx.getImageData(0,0,w,h).data
}
function timber(p,profile,bat){
 const {g,path,lengths,total}=turned(profile,bat?64:48)
 const w=bat?448:256,h=bat?1280:1024
 const rng=sequence(bat?5213:213)
 const yAt=d=>{
  const i=path.findIndex(q=>q.y>d)
  const k=(d-path[i-1].y)/(path[i].y-path[i-1].y)
  return h*(1-(lengths[i-1]+k*(lengths[i]-lengths[i-1]))/total)
 }
 const mask=masks(w,h,bat,rng,yAt)
 const base=new Uint8ClampedArray(w*h*4),height=new Float32Array(w*h)
 const gloss=new Uint8ClampedArray(w*h*(bat?4:2))
 const sin=[],cos=[],grain=[]
 for(let x=0;x<w;x++){sin.push(Math.sin(tau*x/w));cos.push(Math.cos(tau*x/w));grain.push(rng()-.5)}
 // Offset the heartwood beyond the centre of the tool. Intersect those
 // growth rings with each turned section to produce quartersawn stripes,
 // flat-cut cathedrals, and concentric arcs across the ends.
 let j=1
 for(let y=0;y<h;y++){
  const s=(y+.5)*total/h
  while(s>lengths[j])j++
  const f=(s-lengths[j-1])/(lengths[j]-lengths[j-1])
  const d=path[j-1].y*(1-f)+path[j].y*f
  const radius=path[j-1].x*(1-f)+path[j].x*f
  const drift=.0039*Math.sin(12*d)+.00042*Math.cos(53*d)
  const core=.049+drift,skew=.018+.0022*Math.sin(22*d)
  const rim=bat?clamp((d-.649)/.016):clamp((d-.471)/.009)
  const band=bat?(d>.617||d>.295&&d<.32):false
  const charred=!bat&&([.137,.145,.410,.415,.42].some(a=>Math.abs(d-a)<.00145))
  const edge=bat?Math.min(Math.abs(d-.617),Math.abs(d-.319)):Math.abs(d-.415)
  for(let x=0,i=y*w;x<w;x++,i++){
   const u=sin[x]*radius+core,v=cos[x]*radius+skew
   const age=Math.sqrt(u*u+v*v)*(bat?279:347)
   const phase=age+.18*Math.sin(age*1.93)+.012*Math.cos(v*390)
   const t=phase-Math.floor(phase)
   const early=clamp(1-Math.abs(t-.245)*4.3)
   const noise=rng()-.5
   const fibre=grain[(x+Math.round(drift*w*3)+w)%w]
   const vessel=clamp((early*.61+fibre*.54+noise*.38-.398)*3.2)
   const tone=14*Math.cos(phase*tau)-early*25-vessel*28+fibre*13+noise*7
   const k=4*i,m=4*((h-1-y)*w+x)
   const dent=mask[m+1]/255
   const stamp=mask[m]/255*(1-dent*.87)
   const wear=clamp(dent*1.33+rim*clamp(1.6*noise+fibre*.84-.36)+clamp(1-edge*650)*clamp(fibre+noise-.51))
   if(bat){
    const tint=band?.27:1
    const ink=stamp*(.9+noise*.17)
    base[k]=(115+tone*.82)*tint+ink*(235-115*tint)+wear*88
    base[k+1]=(34+tone*.49)*tint+ink*(181-34*tint)+wear*103
    base[k+2]=(19+tone*.28)*tint+ink*(88-19*tint)+wear*63
    gloss[k+1]=76+tone*.24+vessel*7+ink*23+wear*83+noise*8
    gloss[k+2]=ink*108;gloss[k+3]=255
   }else{
    const shade=(1-.67*stamp)*(charred?.28:1)
    base[k]=(202+tone+wear*26)*shade
    base[k+1]=(149+tone*1.1+wear*44)*shade
    base[k+2]=(91+tone*.89+wear*37)*shade
    gloss[i*2+1]=128+vessel*32-tone*.37+wear*48+noise*16
   }
   base[k+3]=255
   height[i]=(fibre*.093+noise*.025-vessel*.158-early*.033)*(bat?.42:1)-stamp*.17-dent*.36
  }
 }
 mesh(p,g,finish(bat?'下班联赛 · 酒红漆蜡木':'白蜡木 · 蜂蜡油饰',w,h,base,height,gloss,bat))
}
function grip(p,bat){
 const w=192,h=48,rng=sequence(bat?183:927)
 const colour=new Uint8ClampedArray(w*h*4),height=new Float32Array(w*h),gloss=new Uint8ClampedArray(w*h*2)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,t=y/h
  const thread=Math.sin(tau*(x/4+t*8))*Math.cos(tau*(t*11-x/6))
  const tooth=rng()-.5,edge=clamp(Math.min(t*11,(1-t)*9))
  const shade=(.66+edge*.34)*(1+tooth*.12+thread*.12)
  colour[4*i]=(bat?213:62)*shade;colour[4*i+1]=(bat?189:42)*shade;colour[4*i+2]=(bat?149:32)*shade
  colour[4*i+3]=255;height[i]=thread*.085+tooth*.093
  gloss[2*i+1]=(bat?180:135)-17*thread+27*tooth
 }
 const gripMat=finish(bat?'本色棉布缠带':'烟熏皮革缠带',w,h,colour,height,gloss)
 // Each turn advances one pitch. Shared seam endpoints close the spiral
 // without any disconnected torus rings protruding through the fingers.
 const positions=[],indices=[],uv=[],sides=36,turns=13
 const rows=[[0,.01515],[.08,.01566],[.19,.0157],[.86,.01559],[.965,.01544],[1,.01515]]
 for(let k=0;k<=sides*turns;k++){
  const u=k/sides,a=u*tau
  for(let j=0;j<rows.length;j++){
   const [t,r]=rows[j],x=-.07+(u+t)*.013
   const b=positions.length/3,c=b+rows.length
   positions.push(-x,r*Math.sin(a),r*Math.cos(a));uv.push(2*u,t)
   if(k<sides*turns&&j<rows.length-1)indices.push(b,c,b+1,c,c+1,b+1)
  }
 }
 const g=new T.BufferGeometry().setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 mesh(p,g,gripMat)
 const end=mat(0x261d1a,.43),brass=mat(0xc09150,.36,.73)
 for(const d of [-.063,.106]){
  mesh(p,turned([[d-.008,.014],[d-.007,.0156],[d-.006,.016],[d+.006,.016],[d+.007,.0157],[d+.008,.014]],40).g,end)
  mesh(p,turned([[d+.003,.0157],[d+.0034,.0161],[d+.0046,.0161],[d+.005,.0157]],40).g,brass)
 }
}
export function stick(p){
 const profile=[[-.081,0],[-.081,.0135],[-.0805,.0154],[-.079,.0166],[-.077,.017],[-.074,.017],[-.069,.0143],[.106,.0143],[.127,.0176],[.133,.018]]
 for(const d of [.137,.145,.41,.415,.42]){
  const r=d<.2?.0181:.021
  profile.push([d-.00155,r],[d,r-.00067],[d+.00155,r])
 }
 profile.push([.465,.0209],[.474,.0205],[.477,.0198],[.48,.0176],[.481,.015],[.481,0])
 timber(p,profile,false);grip(p,false)
}
export function bat(p){
 timber(p,[[-.087,0],[-.086,.021],[-.084,.0245],[-.081,.026],[-.075,.026],[-.073,.025],[-.069,.018],[-.063,.014],[.114,.014],[.196,.016],[.264,.02],[.32,.025],[.362,.0295],[.436,.036],[.51,.039],[.645,.039],[.655,.038],[.661,.0363],[.665,.0338],[.668,.0308],[.668,.028],[.664,.025],[.662,.023],[.661,0]],true)
 grip(p,true)
}
