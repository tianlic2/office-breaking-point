import * as T from 'three'
import {joint,mesh,canvas,V,pi} from './rig.js'
import {RUBBER,IRON,TITANIUM,BRASS,AMBER,CARMINE,WOOD,COPPER,IVORY,BLUE,LEATHER,CHROME,SLATE,BLACK,TEAL,block,cyl,turn,rod,loop,stud,weld,handle,printPlate,keyline} from './tool_fabrication.js'
import {demoForce} from './special_motion.js'
import {filaments} from './filaments.js'
import {stroke} from './ruler_motion.js'
const {sin,cos,sqrt,abs,exp}=Math,TAU=pi*2,{smoothstep:s}=T.MathUtils
const X=new V(-1,0,0),Z=new V(0,0,1),Y=new V(0,1,0)
function label(g,txt,x,y,font,col){
 g.font=font;g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,x,y)
}
function dynamic(p,m,n,k,name){
 const g=new T.BufferGeometry(),idx=[]
 const buf=new T.BufferAttribute(new Float32Array((n+1)*(k+1)*3),3)
 buf.setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array((n+1)*(k+1)*2),2)
 for(let i=0;i<=k;i++)for(let j=0;j<=n;j++){
  const b=i*(n+1)+j,c=b+n+1
  uv.setXY(b,j/n,1-i/k)
  if(j<n&&i<k)idx.push(b,b+1,c,c,b+1,c+1)
 }
 g.setAttribute('position',buf);g.setAttribute('uv',uv);g.setIndex(idx)
 m.side=T.DoubleSide
 const o=mesh(p,g,m);o.frustumCulled=false;o.name=name
 return {buf,uv,o,flush(){
  buf.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }}
}
function tape(p){
 weld(p,'钢卷尺 / 镁合金带仓与掌托',q=>{
  handle(q,RUBBER,AMBER,IRON)
  turn(q,IRON,[[61,17],[67,21],[72,24],[91,30],[98,30]],32)
  block(q,IRON,133,0,0,123,69,122,27)
  block(q,AMBER,134,0,0,119,73,117,24)
  block(q,BLACK,125,0,49,103,61,27,11)
  block(q,RUBBER,118,0,-49,83,68,29,12)
  block(q,AMBER,129,0,51,72,63,21,9)
  for(const u of [97,106,115,124,133])block(q,IRON,u,0,-61,4,46,4,1.7)
  for(const side of [-1,1]){
   cyl(q,BLACK,135,36*side,0,48,5,'y',56)
   cyl(q,IRON,135,38*side,0,44.5,4,'y',56)
   cyl(q,AMBER,135,40*side,0,39,2.25,'y',56)
   cyl(q,BLACK,135,41*side,0,34,2,'y',56)
   for(let i=0;i<12;i++){
    const a=TAU*i/12
    block(q,i%3?SLATE:IVORY,135+42*cos(a),40*side,42*sin(a),2.9,1.5,1.35).rotation.y=a
   }
  }
  for(const [u,z] of [[92,-38],[92,37],[174,-39],[174,38]])stud(q,u,-34,z)
  block(q,IRON,189,0,0,22,63,63,7)
  block(q,TITANIUM,197,0,0,9,54,53,4)
  block(q,BLACK,201,0,0,3,25,42,1.2)
  for(const a of [-1,1])cyl(q,CHROME,201,6*a,0,3,35,'z')
  block(q,BLACK,70,-19,0,27,12,23,4)
  block(q,CARMINE,70,-24,0,20,7,19,3)
  for(let i=-1;i<=1;i++)block(q,IRON,70+5*i,-27.2,0,1.3,1.4,14,.6)
 })
 const dial=printPlate(p,135,-42.4,0,65,65,g=>{
  g.fillStyle='#252831';g.fillRect(0,0,512,512)
  for(let i=0;i<80;i++){
   g.save();g.translate(256,256);g.rotate(TAU*i/80);g.fillStyle=i%10?'#999a94':'#ffb425'
   g.fillRect(-1.8,-246,3.6,i%10?10:22);g.restore()
  }
  keyline(g,256,256,204,2.4,'#eaa72c')
  label(g,'5 m',254,242,'italic 900 163px sans-serif','#ffc037')
  label(g,'G R A D E    II',255,120,'bold 29px sans-serif','#e5e7dd')
  label(g,'25 mm    /    16 ft',255,355,'bold 30px monospace','#f8ebc6')
  g.fillStyle='#ff9b27';g.fillRect(188,394,136,8)
 },true)
 const strap=canvas(128,2048,g=>{
  g.fillStyle='#ffca44';g.fillRect(0,0,128,2048)
  for(let j=0;j<400;j++){
   const y=j*5.12,h=j%10===0?38:j%5===0?24:13
   g.fillStyle='#201a17';g.fillRect(0,y,h,1.7);g.fillRect(128-h,y,h,1.7)
   if(j%10===0)label(g,''+(40-j/10),64,y+18,'bold 29px monospace',j%50===0?'#cc2a0b':'#292424')
  }
 })
 strap.wrapT=T.RepeatWrapping
 const ribbon=dynamic(p,new T.MeshStandardMaterial({map:strap,roughness:.39,metalness:.24}),4,32,'钢卷尺 / 弹性刻度带')
 const hook=weld(p,'钢卷尺 / 铆接双面尺钩',q=>{
  block(q,IRON,-7,0,0,19,3.8,32,1.5);block(q,CHROME,1,6,0,4,21,32,1.6)
  block(q,BLACK,2,13,0,4.2,6,14,1.2)
  for(const z of [-9,0,9])cyl(q,CHROME,-7,-2.36,z,2.2,1.6,'y',12)
 })
 const point=new V(),from=new V(-.202,0,0),travel=new V(),local=new V(),right=new V(),normal=new V(),aim=new V(),up=new V(),invert=new T.Quaternion()
 // A moving glint follows the steel lip and the engraved edge. Its
 // geometry is derived from the same bent strip as the end hook.
 const sparkle=filaments(p,132,'钢卷尺 / 尺边掠光'),eye=new V(),a=new V(),b=new V(),c=new V()
 const gold=[3.65,1.56,.18],halo=[1.94,.71,.031]
 const rot=new T.Matrix4(),tip=new V()
 p.aim=(target,max,camera)=>{
  if(target)aim.copy(target)
  else camera.getWorldDirection(aim).multiplyScalar(max).add(camera.position)
 }
 p.update=(d,t,camera)=>{
  const age=d.swing-stroke(d).contact
  const k=s(age,-(d.heavy?.254:.235),0)*(1-s(age,.055,.42))
  const slack=.108+.009*sin(2.6*t)+.243*demoForce(d)
  travel.set(-slack,0,0)
  if(k>0){
   local.subVectors(aim,p.position).applyQuaternion(invert.copy(p.quaternion).invert()).sub(from)
   if(local.x>-.06)local.set(-.073,0,0)
   travel.lerp(local,k)
   travel.z+=-d.side*sin(k*pi)*(age<0?.258:.142)
  }
  const length=travel.length()
  const turn=k*(1-k)*length*.187*d.side,bow=.011+length*(.027+.035*sin((age+.25)*12))+.035*k
  right.copy(Z).addScaledVector(travel,-travel.z/(length*length)).normalize()
  normal.crossVectors(right,travel).normalize().negate()
  for(let i=0;i<=32;i++){
   const u=i/32,curve=sin(pi*u)
   point.copy(from).addScaledVector(travel,u).addScaledVector(normal,curve*bow)
    .addScaledVector(right,curve*turn+.006*sin(t*9-u*11)*curve*k)
   for(let j=0;j<=4;j++){
    const v=(j-2)*.5
    up.copy(point).addScaledVector(right,v*.0145).addScaledVector(normal,v*v*.0021)
    ribbon.buf.setXYZ(i*5+j,up.x,up.y,up.z)
    ribbon.uv.setY(i*5+j,1-(1-u)*length/.422)
   }
   if(i===31)tip.copy(point)
  }
  ribbon.uv.needsUpdate=true;ribbon.flush()
  hook.position.copy(point)
  tip.sub(point).normalize()
  normal.crossVectors(right,tip).normalize()
  up.crossVectors(tip,normal)
  hook.quaternion.setFromRotationMatrix(rot.makeBasis(tip,normal,up))
  dial.rotateZ((length-(p.oldLength??length))*8.4);p.oldLength=length
  if(!k){dial.quaternion.copy(p.dialRest);p.oldLength=slack}
  if(camera&&k>.02){
   eye.subVectors(camera.position,p.position).applyQuaternion(invert.copy(p.quaternion).invert())
   const buf=ribbon.buf
   a.fromBufferAttribute(buf,0)
   for(let j=1;j<=32;j++){
    b.fromBufferAttribute(buf,j*5)
    const shine=k*(.21+.67*exp(-((j-29*k)**2)/16))
    sparkle.line(a,b,eye,.00152,gold,halo,shine)
    a.copy(b)
   }
   c.copy(point).lerp(eye,.061)
   for(let j=0;j<2;j++){
    const axis=j?right:normal
    const w=k*(j?.046:.022)
    a.copy(c).addScaledVector(axis,-w);b.copy(c).addScaledVector(axis,w)
    sparkle.line(a,b,eye,.0024,gold,halo,k)
   }
  }
  sparkle.flush()
  p.extension=length
 }
 p.dialRest=dial.quaternion.clone()
 p.update({weapon:6,side:-1,swing:0},0)
}

function stamp(p){
 weld(p,'退件章 / 胡桃木手持柄与搪瓷钟罩',q=>{
  handle(q,WOOD,BRASS,CARMINE,false)
  turn(q,BRASS,[[58,17],[62,21],[68,21],[69,20],[71,22],[73,21],[79,20]])
  turn(q,CARMINE,[[73,18],[79,24],[84,25],[91,28],[102,37],[114,48],[119,51],[125,52],[127,49]])
  for(const [u,r] of [[79,24],[83,25],[118,51],[124,52]])turn(q,BRASS,[[u-1,r-.4],[u,r+1],[u+1,r+.8],[u+1.5,r-.6]])
  for(let j=0;j<20;j++){
   const a=j*TAU/20,c=cos(a),t=sin(a)
   loop(q,BRASS,[[84,25*c,25*t],[97,33*c,33*t],[110,45*c,45*t],[117,50*c,50*t]],1.1,7)
  }
  turn(q,IRON,[[125,48],[128,51],[133,49],[136,39],[137,0]])
  for(const z of [-33,33]){
   rod(q,BRASS,[127,0,z],[207,0,z],5.4,16)
   cyl(q,CHROME,154,0,z,4.2,62)
  }
  cyl(q,TITANIUM,161,0,0,10,69)
  for(const z of [-39,39]){
   block(q,CARMINE,142,0,z,13,27,19,4);stud(q,143,-13,z,3.2)
  }
 })
 const base=joint(p)
 weld(base,'退件章 / 压板与朱砂胶面',q=>{
  for(const z of [-33,33])cyl(q,CHROME,194,0,z,7.3,32)
  block(q,CARMINE,205,0,0,30,86,122,11)
  block(q,IRON,209,0,0,8,89,125,3.5)
  block(q,BRASS,212,0,0,5,91,127,2.5)
  block(q,BRASS,198,0,0,6,87,123,3)
  block(q,BLACK,224,0,0,12,80,113,4)
  block(q,CARMINE,231,0,0,10,77,111,3)
  for(const z of [-53,53])stud(q,204,-43.7,z,2.7)
  for(const y of [-1,1])for(const z of [-1,1])cyl(q,BRASS,192,y*31,z*49,4,5)
 })
 printPlate(base,204,-44.7,0,84,16,g=>{
  g.fillStyle='#710f17';g.fillRect(0,0,512,256)
  g.strokeStyle='#ffcb79';g.lineWidth=8;g.strokeRect(7,8,498,240)
  label(g,'驳  回',256,139,'900 172px serif','#ffe1a2')
 })
 // The rubber die itself reads in reverse. The receipt reads normally.
 const die=canvas(512,345,(g,w,h)=>{
  g.translate(w,0);g.scale(-1,1)
  g.fillStyle='#832022';g.fillRect(0,0,w,h)
  g.lineWidth=12;g.strokeStyle='#c34b3e';g.strokeRect(21,18,470,309)
  g.lineWidth=4;g.strokeRect(38,34,436,278)
  label(g,'驳回',256,170,'900 189px "Songti SC",serif','#531417')
  label(g,'驳回',260,165,'900 189px "Songti SC",serif','#ec6b4a')
 })
 const rubber=mesh(base,new T.PlaneGeometry(.101,.068),new T.MeshStandardMaterial({map:die,roughness:.79}),-.2363)
 rubber.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new V(0,0,1),new V(0,1,0),X))
 const coil=weld(p,'退件章 / 压缩簧',q=>{
  const pts=[]
  for(let i=0;i<=113;i++){
   const a=i*TAU/16
   pts.push([.451*i,17*cos(a),17*sin(a)])
  }
  loop(q,BRASS,pts,2.3,144)
 })
 coil.position.x=-.136
 p.update=d=>{
  const a=(d.swing-stroke(d).contact)*d.duration
  const impact=d.contact&&a>=-.001
  const kick=impact?.023*exp(-a*21)*(.71+.29*cos(97*a)):0
  const charge=.009*s(a,-.25,-.12)*(1-s(a,-.12,-.042))
  p.compression=kick+charge+.012*demoForce(d)
  base.position.x=p.compression
  coil.scale.x=1-p.compression/.051
 }
}
function parasol(p){
 weld(p,'长柄伞 / 乌木节柄与黄铜套管',q=>{
  handle(q,LEATHER,BRASS,WOOD,false)
  turn(q,WOOD,[[60,16],[64,19],[67,20],[76,17],[106,13],[112,11],[114,10]])
  turn(q,BRASS,[[87,15.8],[91,16.9],[95,16.5],[102,13.7],[109,12],[113,12],[115,10]])
  turn(q,IRON,[[110,8.9],[118,8.7],[610,7.3],[641,7.5],[658,8.8]],24)
  block(q,BRASS,90,-17.5,0,22,6,10,2)
  block(q,TEAL,90,-20.2,0,14,3,7,1.2)
  for(let j=0;j<3;j++){
   const u=119+6*j
   cyl(q,BRASS,u,0,0,9.2,2.46)
  }
  for(let i=0;i<8;i++){
   const a=i*TAU/8
   rod(q,BRASS,[64,18.8*cos(a),18.8*sin(a)],[85,15*cos(a),15*sin(a)],.88)
  }
  turn(q,BRASS,[[643,8],[648,17],[652,18],[656,14],[666,11],[685,7],[703,6],[706,0]])
  cyl(q,IRON,688,0,0,9.25,18)
  for(let i=0;i<3;i++)cyl(q,TITANIUM,683+i*5,0,0,9.64,1.6)
 })
 const slider=weld(p,'长柄伞 / 滑套',q=>{
  turn(q,BRASS,[[-24,10],[-18,16],[-14,16],[-7,14],[0,12],[3,19],[10,18],[12,10]],28)
  cyl(q,BLACK,-6,0,0,15.75,13)
 })
 const n=10,m=10,nx=n*m,ny=18
 const map=canvas(256,768,(g,w,h)=>{
  const l=g.createLinearGradient(0,0,w,0)
  for(const [t,c] of [[0,'#0c1e2b'],[.06,'#1e4255'],[.32,'#174762'],[.53,'#153648'],[.92,'#2b5963'],[1,'#0f2233']])l.addColorStop(t,c)
  g.fillStyle=l;g.fillRect(0,0,w,h)
  g.strokeStyle='#b9e6d71a';g.lineWidth=1
  for(let i=0;i<75;i++){
   g.beginPath();g.moveTo(4*i,0);g.lineTo(i*4-37,h);g.stroke()
  }
  for(const x of [6,12,244,250]){g.fillStyle='#c29e69';g.fillRect(x,0,x===12||x===244?.8:2,h)}
  for(const [y,k] of [[739,2],[746,6],[763,3],[630,1],[634,1]]){
   g.fillStyle='#ddbd85';g.fillRect(0,y,w,k)
  }
  g.strokeStyle='#e5c184';g.lineWidth=1.9
  for(let j=0;j<3;j++){
   g.beginPath();g.moveTo(0,724-j*8);g.lineTo(128,568-j*22);g.lineTo(256,724-j*8);g.stroke()
  }
  for(const t of [-1,1]){
   for(let i=0;i<11;i++){
    g.beginPath();g.moveTo(128,612+9*i);g.lineTo(128+(29+6*i)*t,713+i);g.stroke()
   }
   g.beginPath();g.moveTo(128,512);g.lineTo(128+14*t,448);g.lineTo(128,257);g.stroke()
  }
  for(let j=0;j<8;j++)keyline(g,128,215+j*29,3,1.7,'#ddbd85')
 })
 map.wrapS=T.RepeatWrapping
 const fabric=new T.MeshStandardMaterial({map,roughness:.62,metalness:.16})
 fabric.userData.finishName='fabric'
 const dome=dynamic(p,fabric,nx,ny,'长柄伞 / 十片防雨绸')
 for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++)dome.uv.setXY(i*(nx+1)+j,j/m,1-i/ny)
 const skeleton=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),new T.MeshStandardMaterial({color:0xbfa579,metalness:.77,roughness:.34}),n*5)
 skeleton.name='长柄伞 / 联动撑骨';skeleton.frustumCulled=false;p.add(skeleton)
 const v=new V(),d=new V(),scale=new V(),q=new T.Quaternion(),tr=new T.Matrix4()
 function strut(i,a,b,r){
  d.subVectors(b,a);v.lerpVectors(a,b,.5);scale.set(r,d.length(),r)
  tr.compose(v,q.setFromUnitVectors(Y,d.normalize()),scale)
  skeleton.setMatrixAt(i,tr)
 }
 const root=new V(),end=new V(),one=new V(),two=new V(),edge=new V(),ferrule=new V()
 let prev=-10
 function open(k){
  if(abs(k-prev)<.00008)return
  prev=k;p.open=k
  const rad=.039+k*1.324,run=.471*sin(rad),fold=.471*cos(rad)
  for(let i=0;i<=ny;i++){
   const a=i/ny
   for(let j=0;j<=nx;j++){
    const u=TAU*j/nx,wave=j%m/m
    const tuck=sin(pi*wave)**2,pleat=sin(TAU*wave+a*.21)
    const r=.014+run*a+tuck*(.006-.016*k)*a+
     (1-k)*(.0041*pleat+.005*sin(a*12+u*4)+.007*sin(a*pi))
    const x=-.651+fold*a+.064*k*a**2+.006*tuck*a
    const angle=u+(1-k)*a*1.4
    dome.buf.setXYZ(i*(nx+1)+j,x,r*cos(angle),r*sin(angle))
   }
  }
  dome.flush()
  const buffer=dome.buf
  for(let j=0;j<n;j++){
   const read=(o,i)=>o.fromBufferAttribute(buffer,i*(nx+1)+j*m)
   read(root,0);read(one,6);read(two,12);read(end,18)
   const idx=j*5
   strut(idx,root,one,.0027);strut(idx+1,one,two,.00229);strut(idx+2,two,end,.00185)
   // The short stays have fixed length. Solve the runner on the shaft.
   const a=TAU*j/n
   const dy=one.y-.012*cos(a),dz=one.z-.012*sin(a)
   edge.set(one.x+sqrt(Math.max(.0001,.198**2-dy*dy-dz*dz)),.012*cos(a),.012*sin(a))
   slider.position.x=edge.x
   strut(idx+3,edge,one,.00227)
   ferrule.lerpVectors(two,end,1.09)
   strut(idx+4,end,ferrule,.0041)
  }
  skeleton.instanceMatrix.needsUpdate=true
 }
 open(0)
 p.update=d=>{
  const a=d.swing-stroke(d).contact
  const k=d.heavy&&d.swing?s(a,-.198,-.005)*(1-s(a,.061,.188)):0
  open(Math.max(.412*demoForce(d),k*(1+.029*sin(a*66)*exp(-Math.abs(a)*14))))
 }
}
function grid(p){
 // Two insulated cheeks wrap the copper collector, with the fine grid
 // recessed inside them. Both contact bars meet the insulated handle.
 weld(p,'跳闸 / 铆接框架与双层防护网',q=>{
  handle(q,SLATE,AMBER,BLACK)
  turn(q,IVORY,[[65,18.8],[69,19.1],[73,18.1],[89,17.75],[161,15.33],[178,15,16.9],[190,13,18],[210,12,19],[232,10,17],[247,6,13],[253,0]],40)
  turn(q,IRON,[[69,18.8],[70,19.55],[76,19],[81,17]],32)
  turn(q,COPPER,[[76,18.8],[78,18.75],[79.8,18]],32)
  block(q,BLACK,125,-14.1,0,77,7,19,3.1)
  block(q,IRON,105,-18,0,30,3,13,1.48)
  block(q,AMBER,107,-19,0,20,4,11,1.9)
  for(let j=-2;j<=2;j++)block(q,COPPER,107+3*j,-21,0,.9,1,9,.39)
  for(const u of [88,162,214])stud(q,u,u===214?-11.72:-17.4,0,2.11)
  for(let k=0;k<7;k++)block(q,BLACK,184+k*3.6,-14.03+k*.255,0,1.54,1.7,12,.71)
  for(const side of [-1,1]){
   loop(q,BLUE,[[177,0,13*side],[201,0,18*side],[230,0,35*side],[252,0,56*side],[279,0,76*side]],6,20)
   loop(q,COPPER,[[203,-3,13*side],[230,-4,27*side],[258,-4,44*side],[287,-4,65*side]],1.84,20)
   for(let j=0;j<3;j++)block(q,AMBER,212+j*5,-5,(24+j*2.67)*side,2.8,4,9,.85).rotation.y=side*.48
  }
  function ellipse(k,x,z,y,r){
   const pts=[]
   for(let i=0;i<40;i++){const a=i*TAU/40;pts.push([382+x*cos(a),y,z*sin(a)])}
   loop(q,k,pts,r,104,true)
  }
  ellipse(SLATE,141,115,0,9.3)
  ellipse(IVORY,142,116,-4.7,5.53)
  ellipse(BLUE,141,115,5.4,4.72)
  ellipse(COPPER,135,109,-6.6,1.36)
  ellipse(TITANIUM,132,106,0,2)
  for(let j=0;j<20;j++){
   const a=j*TAU/20
   if(abs(j-10)>1)stud(q,382+142*cos(a),-10.16,116*sin(a),1.99,.23+a)
  }
  for(let j=-15;j<=15;j++){
   const x=j*8.6,z=106*sqrt(1-(x/132)**2)
   rod(q,COPPER,[382+x,.1,-z],[382+x,.1,z],.49,5)
  }
  for(let j=-12;j<=12;j++){
   const z=j*8.6,x=132*sqrt(1-(z/106)**2)
   rod(q,TITANIUM,[382-x,-.68,z],[382+x,-.68,z],.54,5)
  }
  for(let j=-6;j<=6;j++){
   const z=j*16.2,x=133*sqrt(1-(z/107)**2)
   rod(q,IRON,[382-x,3.1,z],[382+x,3.1,z],.54,5)
  }
 })
 printPlate(p,141,-17.7,0,15,16,(g,w,h)=>{
  g.fillStyle='#181a26';g.fillRect(0,0,w,h)
  label(g,'HV',256,125,'bold 182px Arial','#fbb15a')
 })
 const glow=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false})
 glow.userData.transient=true
 const leds=new T.InstancedMesh(new T.BoxGeometry(.0035,.001,.011),glow,3)
 const m=new T.Matrix4()
 for(let j=0;j<3;j++)leds.setMatrixAt(j,m.makeTranslation(-.124-j*.0047,-.0181,0))
 p.add(leds)
 const sparks=filaments(p,310,'跳闸 / 预充电弧'),eye=new V(),inv=new T.Quaternion()
 const a=new V(),b=new V(),c=new V(),dome=new V()
 function endpoint(q,f,sign=1){
  q.set(-.382-.132*cos(f),-.004*sign,.106*sin(f))
 }
 p.update=(d,t,camera)=>{
  eye.subVectors(camera.position,p.position).applyQuaternion(inv.copy(p.quaternion).invert())
  const u=d.swing-stroke(d).contact
  const energy=Math.max(.81*demoForce(d),d.swing?(d.heavy?1:.74)*s(u,-.34,-.048)*(1-s(u,.058,.336)):0)
  const wave=.5+.5*sin(t*3.2)
  glow.color.setRGB(.27+energy,1+wave+energy*2,3+energy*5)
  const seed=Math.floor(t*22)
  for(let j=0;j<4;j++){
   const f=t*1.3+j*pi*.5
   endpoint(a,f-.07);endpoint(b,f+.07)
   sparks.arc(a,b,eye,.00054,4,seed+j,energy+.15+.11*wave,.005)
   if(energy>.03){
    endpoint(a,f);b.set(-.382+.012*sin(t*20),-.006,.016*cos(t*17))
    c.lerpVectors(a,b,.49);endpoint(dome,f+.57)
    sparks.arc(a,b,eye,.00123,12,seed*543+j*421,energy,.028)
    sparks.arc(c,dome,eye,.00051,7,seed+j+1,energy*.72,.015)
   }
  }
  sparks.flush()
  p.charge=energy
 }
}
export function specialTools(scene){
 return [tape,stamp,parasol,grid].map((build,i)=>{
  const p=joint(scene)
  p.name=['钢卷尺','退件章','长柄伞','电蚊拍'][i]
  build(p)
  p.visible=false
  return p
 })
}
