// The portrait atlas is a front projection. Shape the profile independently
// from that projection, including the underside of the jaw and the alar sulci.
import * as T from 'three'
import {rings} from './portrait_detail.js'
import {socket} from './ocular.js'
import {loft,mat,mesh} from './rig.js'
const {smoothstep:s}=T.MathUtils
const {sin,cos,exp,abs,PI}=Math
const lobe=(x,y)=>exp(-x*x-y*y)
const heads=new Map()
const dims=[
 // nasal bridge width, projection, wing half-span, jaw width, cheek relief
 [.0084,.85,.0127,.924,.0057],
 [.0105,1,.0146,1.045,.006],
 [.0087,.91,.0129,.966,.0066],
 [.0113,1.03,.0152,1.08,.0072]
]
export function faceMesh(parent,material,id,marks){
 if(heads.has(id))return mesh(parent,heads.get(id),material)
 const [bridge,depth,wing,jaw,cheek]=dims[id]
 const female=id===0||id===2
 const profile=new T.CatmullRomCurve3([
  // half-width, depth and centre offset. The bottom tucks into the neck.
  [.021,.026,.039],[.041,.052,.027],[.056,.071,.012],
  [.065,.079,.006],[.075,.087,.002],[.08,.095,-.001],[.081,.099,-.005],
  [.079,.096,-.002],[.061,.075,0],[.001,.001,0]
 ].map(v=>new T.Vector3(...v)),false,'catmullrom',.45)
 const levels=[-.004,.006,.023,.052,.086,.126,.154,.181,.21,.236]
 const rows=[]
 // Spend the existing rings on lips, nose and orbit. Leave the back of the
 // skull coarse and the frontal mesh dense without extra morph textures.
 for(let i=0;i<=112;i++){
  const t=i/112,y=-.004+.24*(.68*t+.32*t*t*t)
  let j=1
  while(j<levels.length-1&&levels[j]<y)j++
  const f=(y-levels[j-1])/(levels[j]-levels[j-1])
  const v=profile.getPoint((j-1+f)/(levels.length-1))
  const width=v.x*T.MathUtils.lerp(jaw,1,s(y,.023,.115))
  rows.push([y,0,v.z,width,v.y])
 }
 const face=loft(parent,material,rows,120,(_,y,unused,angle,i)=>{
  const a=angle-.697*sin(angle),c=cos(a)
  const side=s(abs(a),.87,1.57),frontal=s(c,.01,.88)
  const x=rows[i][3]*sin(a),ax=abs(x)
  let z=rows[i][2]+rows[i][4]*c
  const bell=(x0,y0,w,h)=>lobe((ax-x0)/w,(y-y0)/h)
  if(c>0&&y<.19){
   // Nasal dorsum, tip, alar cartilage, nostril and central columella.
   const offset=id===3?.004:id===2?-.001:0
   const ridge=bell(0,.101+offset,bridge,.031)*.016
   const tip=bell(0,.079+offset,bridge*1.19,.0094)*.019
   const ala=bell(wing,.076+offset,.0067,.0069)*.0115
   const nostril=bell(wing*.77,.0718+offset,.0042,.0026)*.0039
   const breakLine=bell(wing+.005,.076+offset,.0022,.0078)*.0019
   z+=depth*(ridge+tip+ala-nostril-breakLine+.006*bell(0,.071+offset,.0045,.005))
   const m=marks[4],w=marks[5],u=(x-marks[3])/w
   const seam=y-m-marks[6]*u*u
   const fullness=exp(-Math.pow(u,4)*1.36)
   const upper=.0042+.00145*exp(-(((ax-.006)/.004)**2))
   const vermilion=(female?.0038:.0033)*fullness*
    (.92*exp(-(((seam-upper)/.0035)**2))+exp(-(((seam+.0041)/.004)**2))-.35*exp(-((seam/.002)**2)))
   const philtrum=bell(.004,m+.013,.0026,.006)*.00155-.00089*bell(0,m+.013,.0024,.006)
   const cheeks=cheek*bell(.042,.093,.021,.019)+.0027*bell(.052,.083,.016,.03)
   const orbit=-.007*bell(.032,marks[2],.02,.012)+.0056*bell(.031,.135,.027,.009)
   const fold=bell(wing+.006+(.073-y)*.50,.058,.0035,.016)
   const foldDepth=[.00063,.00128,.00102,.00182][id]
   const chin=.0037*bell(0,.013,.021,.009)-.00165*bell(0,m-.013,.017,.0042)
   const planes=cheeks+orbit+vermilion+philtrum+chin+.0059*bell(0,m,.028,.017)
    -.0023*bell(w,m+marks[6],.005,.005)-foldDepth*fold
   z+=planes*frontal
   z=socket(x,y,z,marks)
  }
  // Avoid atlas edge and neck colours wrapping all the way up the cheek.
  const sampleX=x*(1-.118*side)
  const sampleY=y+(.003+.007*side)*(1-s(y,0,.046))
  const h=y+(.005+.009*(1-c))*s(abs(a),.56,1.72)*(1-s(y,0,.074))
  if(id<3){
   const u=.5+T.MathUtils.clamp(sampleX/(female?.247:.232),-.287,.287)
   const v=[.051,.033,.046][id]+sampleY/[.232,.212,.226][id]
   return [x,h,z,(id+u)/3,T.MathUtils.lerp(v,.435,side*.27)]
  }
  return [x,h,z,.512+Math.sign(x)*Math.min(abs(sampleX)/.247,.288)+.004*side,T.MathUtils.lerp(.042+sampleY/.249,.413,side*.33)]
 })
 rings(face,120,rows.length-1)
 heads.set(id,face.geometry)
 return face
}

// Continuous closed auricle. The front dish, forked antihelix, tragus and
// earlobe share a single surface and the back rolls into the temporal bone.
const ears=new Map()
export function auricles(parent,id){
 if(!ears.has(id)){
  const pos=[],uv=[],color=[],index=[]
  const n=60,k=26
  for(const side of [-1,1]){
   const offset=pos.length/3
   for(let j=0;j<=k+6;j++)for(let i=0;i<=n;i++){
    const a=2*PI*i/n
    const r=j<=k?.001+.999*j/k:cos((j-k)*PI/12)
    const u=r*cos(a),v=r*sin(a)
    const hollow=lobe((u-.13)/.45,(v+.08)/.39)
    const canal=lobe((u-.265)/.17,(v+.12)/.154)
    const rim=lobe((r-.874)/.119,0)*(1-.67*s(-v,.36,.95))
    const groove=lobe((r-.66)/.139,0)*(1-s(u,.08,.73))
    const lobePad=lobe((u-.06)/.59,(v+.67)/.36)
    const inner=lobe((u+.43-.38*v*v)/.15,(v-.013)/.61)
    const fork=lobe((u+.03-.95*(v-.35))/.47,(v-.38-u*.17)/.104)
    const tragus=lobe((u-.58)/.182,(v+.083)/.21)
    const structure=.0048*rim-.0021*groove-.0049*hollow-.002*canal+.0045*inner+.0037*fork+.0063*tragus+.0033*lobePad
    const flare=.086-.008*u+.0015*v-.0038*s(-v,.48,1)
    const x=j<=k?flare+structure:flare-.016*sin((j-k)*PI/12)
    const y=.096+v*.0305
    const z=-.008+.0161*u*(1+.156*v)-.005*v
    pos.push(side*x,y,z);uv.push(.5+.48*u,.5+.48*v)
    const shadow=j>k?.71:Math.max(.115,.94-.38*groove-.42*hollow-.62*canal-.12*tragus+.14*rim+.09*inner+.08*fork)
    color.push(shadow,shadow*(.94-.15*hollow),shadow*(.94-.095*hollow))
    if(i<n&&j<k+6){
     const b=offset+j*(n+1)+i,c=b+n+1
     if(side===1)index.push(b,b+1,c,c,b+1,c+1)
     else index.push(b,c,b+1,c,c+1,b+1)
    }
   }
  }
  const g=new T.BufferGeometry().setIndex(index)
  for(const [key,data,n] of [['position',pos,3],['color',color,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,n))
  g.computeVertexNormals()
  const skin=mat([0xd79c82,0xcc9070,0xd99e81,0xbd8264][id],.62,0,{vertexColors:true})
  skin.name='耳廓'
  ears.set(id,[g,skin])
 }
 const o=mesh(parent,...ears.get(id))
 o.name='耳廓'
 rings(o,60,32,true)
}
