import * as T from 'three'
import {prop,scene,m,at,fixture,collider,box as B,slab as S,cyl,block,face,flat,glow,shade,rand,pick} from './build.js'
import {basic,paint} from './materials.js'
const iron=0x52463d, dark=0x302d2b,trim=0x46392f,plaster=0xe6dacf,walnut=0x9e6848
const pi=Math.PI
export function river(tex){
 // Cylindrical horizon. Extend only the far flanks outside the main field of view.
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.MirroredRepeatWrapping
 const vs=[],uv=[],ix=[]
 for(let i=0;i<=160;i++){
  const a=-pi/2+i*pi*2/160
  for(const y of [-1,1]){
   vs.push(-235*Math.sin(a),1.5+y*520,-235*Math.cos(a))
   uv.push(.5+(.57-a)/2.56,.46+y*1.84)
  }
  const n=i*2;if(i)ix.push(n-2,n-1,n,n,n-1,n+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix)
 const sky=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,fog:false,toneMapped:false,color:new T.Color(1.55,1.47,1.45)}))
 sky.material.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', `
    vec2 p=vMapUv;
    p.y=max(.002,p.y);
    vec3 sky=texture2D(map,p).rgb;
    float sun=length((p-vec2(.29,.565))*vec2(2.5,1.));
    sky+=vec3(4.,2.25,1.)*exp(-sun*45.);
    diffuseColor.rgb*=mix(vec3(.115,.087,.077),sky,smoothstep(-.02,.084,vMapUv.y));
    `)
 }
 sky.name='Huangpu';scene.add(sky)
 // Parapet, recessed façade and rooftop plant of neighbouring buildings.
 B('stone',0x6c6763,-10.7,-.23,0,1.7,.33,50)
 B('steel',dark,-11.52,-.03,0,.12,.14,50)
 for(let i=0;i<14;i++){
  const x=-34-rand()*36,z=-125+i*19,h=-28-rand()*12
  B('stone',0x514c50,x,h-34,z,16,68,15)
  for(const s of [-1,1]){
   B('stone',0x807773,x,h+.53,z+s*7.52,16.35,.89,.27)
   B('stone',0x807773,x+s*8.01,h+.53,z,.25,.94,15.17)
   for(let f=0;f<11;f++)B('steel',0x676466,x-7.5+1.5*f,h-18,z+s*7.54,.19,36,.14)
  }
  for(let f=0;f<11;f++)B('steel',0x575359,x+8.1,h-18,z-7.25+1.45*f,.16,36,.2)
  for(let f=0;f<5;f++)B('steel',0x575359,x+5+.245*f,h+.52,z,.12,.39,14)
  for(let f=0;f<11;f++)B('stone',0x85746c,x,h-f*3.1-1,z,16.18,.54,15.19)
  B('stone',0x79695e,x,h,z,16.4,.5,15.3)
  B('steel',0x665e5a,x,h+1,z,9,2,7)
  for(let j=1;j<=12;j++)B('steel',0x536075,x+8,h-2.9*j,z,.08,1.92,14.5)
  for(let j=0;j<4;j++){
    cyl('steel',0x978979,x+2,h+2.32,z+2.8-j*1.85,.84,.72)
    cyl('paint',0x393843,x+2,h+2.69,z+2.8-j*1.85,.68,.04)
    for(let f=-2;f<=2;f++)B('steel',0x69635d,x+2+.21*f,h+2.74,z+2.8-j*1.85,.067,.06,1.1)
  }
 }
}
export function wall(w){
 S('stone',plaster,0,1.71,0,w,3.42,.15,0,'wall')
 for(let i of [-1,1]) B('steel',trim,0,.047,i*.082,w,.094,.02)
}
export function glazing(w){
 const count=Math.ceil(w/1.7)
 // The transom sits above head height. Only the jambs stay solid when a
 // light breaks. The exterior curtain wall is deliberately structural.
 fixture('header','wood',walnut,0,3,0,w,.82,.19)
 B('steel',dark,0,2.59,0,w,.07,.13)
 B('steel',dark,0,.041,0,w,.082,.1)
 const width=w/count-.046
 for(let i=0;i<=count;i++){
  S('steel',dark,(i/count-.5)*w,1.32,0,.046,2.64,.093,0,'jamb')
  if(i<count)at(((i+.5)/count-.5)*w,1.318,0,0,()=>{
   prop('pane',width.toFixed(5),()=>{
    block(0,0,width,.046)
    face('glass',0xffffff,0,0,0,width,2.472)
    for(const sign of [-1,1])B('paint',0xeaa45c,0,-.248,sign*.005,width,.028,.005)
   },{width})
  })
 }
}
function entry(z1,z2,door,x,open=true){
 const gap=1.68
 at(x,0,(z1+z2)/2,pi/2,()=>{
  const d=(z1+z2)/2-door,w=(z2-z1)/2
  for(const s of [-1,1]){
   const a=d+s*gap/2,b=w*s
   at((a+b)/2,0,0,0,()=> (open?glazing:wall)(Math.abs(a-b)))
   B('steel',trim,a,1.31,0,.07,2.62,.2)
  }
  B('wood',walnut,d,3,0,gap,.84,.19)
  B('steel',trim,d,2.58,0,gap,.06,.2)
  B('steel',0xbda997,d,.003,0,gap,.006,.13)
 })
}
export function shell(){
 B('carpet',0x696673,5,-.11,0,30,.22,50)
 B('paint',0x2e2828,5,3.52,0,30,.18,50)
 for(let i=0;i<125;i++){
  const z=i*.4-24.8
  B('wood',pick([0x5d463a,0x533d31,0x654d3e]),-3.25,3.32,z,13.5,.18,.074)
  if(i%10===0)for(const x of [-7,-3,1.27]){
    B('steel',0x38332f,x,3.23,z+.17,2.36,.095,.175)
    B('led',0xffe8d3,x,3.179,z+.17,2.24,.012,.117)
  }
 }
 for(const x of [6.75,11.25,16.25]){
  B('stone',0xe4d6c6,x,3.29,0,x===11.25?2.5:x===6.75?6.5:7.5,.22,50)
  for(let z=-24;z<25;z+=2){
   B('steel',trim,x,3.158,z,.63,.04,.11)
   B('led',0xffe6bf,x,3.134,z,.57,.012,.077)
  }
 }
 at(5,0,-25,0,()=>wall(30));at(20,0,0,pi/2,()=>wall(50))
 collider('glass',-9.99,1.7,0,.058,3.4,50)
 // Curtain wall
 for(let i=0;i<25;i++){
  const z=i*2-24
  B('steel',trim,-9.955,1.7,z-1,.11,3.43,.069)
  const n=6+Math.floor(rand()*7)
  B('paint',0xc0ad98,-9.84,3.165,z,.14,.135,1.988)
  for(let j=0;j<n;j++)at(-9.83,3.07-.059*j,z,0,()=>B('wood',0x906548,0,0,0,.116,.014,1.97),0,-.35)
  for(const s of [-1,1])B('rubber',trim,-9.775,3.1-n*.03,z+s*.68,.007,.06*n,.012)
 }
 B('steel',dark,-9.9,.125,0,.22,.25,50)
 B('stone',0xb6a699,-9.84,.255,0,.33,.045,50)
 face('glass',0xffffff,-9.99,1.77,0,50,3,pi/2)
 for(let z=-22;z<25;z+=8){
  cyl('stone',0xd5c7b5,-9.25,1.7,z,.39,3.4,.39,32);block(-9.25,z,.75,.75);collider('wall',-9.25,1.7,z,.716,3.4,.716)
  cyl('steel',trim,-9.25,.05,z,.403,.1,.403,32)
  shade(-9.25,0,z,1.8,1.9)
 }
 let room=0
 for(const [a,b,d] of [[-19,-12,-15],[-12,-3,-7],[0,9,3],[12,25,15]]){
  entry(a,b,d,3.5);entry(a,b,d,10);entry(a,b,d,12.5,false)
  for(const x of [3.5,12.5]){
    B('steel',dark,x-.094,x===3.5?2.726:1.48,x===3.5?d:d+1.195,.034,.19,.569)
    face('room'+(room+(x>11?4:0)),0xffffff,x-.113,x===3.5?2.726:1.48,x===3.5?d:d+1.195,.536,.166,-pi/2)
  }
  room++
 }
 for(let z of [-19,-12,-3,0,9,12]){
  at(6.75,0,z,0,()=>wall(6.5));at(16.25,0,z,0,()=>wall(7.5))
 }
 for(const z of [-23.73,-22.22,-20.71]){
  B('steel',dark,1.5,2.778,z,1.332,.031,.12)
  B('led',0xffdca3,1.5,2.757,z,1.238,.011,.074)
 }
 // Recessed lift bank, illuminated walnut reveal and reception floor
 fixture('floor','stone',0xb7aaa0,5,.007,-22,30,.014,5.85)
 for(let x of [-.8,3.8]){
  S('wood',walnut,x,1.56,-22,.21,3.12,5.8,0,'wall')
  B('led',0xffad55,x,1.39,-19.08,.026,2.79,.025)
  glow(x,1.5,-19,.78,5,0xff8521)
 }
 B('wood',walnut,1.5,3,-22,5.2,.43,5.83)
 B('led',0xffaa4f,1.5,2.787,-19.075,4.63,.026,.035);glow(1.5,2.79,-19,7,.75,0xff7d21)
 for(const x of [1.5,7,10,13]){
  B('steel',dark,x,1.28,-24.84,2.31,2.56,.2)
  for(const s of [-1,1])B('steel',0xb7a494,x+s*.49,1.14,-24.713,.969,2.28,.07)
  face('floor',0xfff6e7,x,2.413,-24.732,.391,.124)
  for(const k of [-1,1])B('steel',0x544843,x+k*1.019,1.138,-24.719,.065,2.27,.081)
  for(let k=0;k<4;k++)B('steel',iron,x,.019,-24.611+k*.047,2.01,.009,.016)
  B('steel',0x57463a,x+1.3,1.18,-24.88,.15,.34,.07)
  for(const y of [1.14,1.23])rodButton(x+1.3,y,-24.83)
  collider('wall',x,1.28,-24.79,2.31,2.56,.23)
  block(x,-24.82,2.31,.31)
 }
}
function rodButton(x,y,z){at(x,y,z,0,()=>cyl('led',0xffce91,0,0,0,.021,.02),pi/2)}
