import * as T from 'three'
import {mesh,mat} from './rig.js'

// Per-character aperture width and lid heights. Both eyes share one draw.
const shape=[
 [.0148,.00527,.00518,.00131],
 [.0141,.00452,.00432,.00061],
 [.0147,.005,.00485,.00123],
 [.015,.00384,.00426,.00044]
]
const depth=.0823
function globe(x,y,side){
 return depth-.205*x*side-20*x*x-29*y*y
}
// Seat skin over the eyeball, fading the margin to the sculpted orbital bone.
export function socket(x,y,z,landmarks){
 if(z<.044)return z
 const u=x-landmarks[x<0?0:1],v=y-landmarks[2]
 const w=1-T.MathUtils.smoothstep(Math.hypot(u,v*1.5),.0155,.024)
 // Separate the soft upper lid pad from the firmer supraorbital ridge.
 const crease=.00066*Math.exp(-(((v-.0082)/.0019)**2))
 const margin=.00053*Math.exp(-(((v-.0052)/.0023)**2))+.00035*Math.exp(-(((v+.0058)/.0021)**2))
 return T.MathUtils.lerp(z,globe(u,v,Math.sign(x))+.00123+margin-crease,w)
}

export const eyelids= /* glsl */ `
 uniform vec3 eyes;
 uniform vec4 aperture;
 uniform vec4 expression;
 // Distances to the moving lash lines, positive inside the opening.
 vec2 lidEdges(vec2 p){
   float u=p.x/aperture.x;
   float arch=pow(max(0.,1.-u*u),.84);
   float v=p.y-u*aperture.w;
   float seam=-.0021*arch;
   float shut=expression.x;
   float top=mix(arch*aperture.y*(.94+.09*u-.17*u*u),seam,shut);
   float bottom=mix(-arch*aperture.z*(.89+.12*u),seam,shut);
   return vec2(top-v,v-bottom);
 }
`

// Replace the photographed iris in the original albedo. Keep the brow and
// lower orbital crease. The same cutout is used even during the pain pose.
export const lidSkin= /* glsl */ `
     float side=sign(p.x);
     vec2 q=vec2((p.x-(side<0.?eyes.x:eyes.y))*side,p.y-eyes.z);
     vec2 edge=lidEdges(q);
     if(min(edge.x,edge.y)>0.)discard;
     float u=q.x/aperture.x;
     float y=q.y-u*aperture.w;
     float mask=1.-smoothstep(.86,1.25,length(vec2(u*.65,y/.0108)));
     vec2 sampleUv=vMapUv+vec2(0.,-.014-.62*y)/scaleUV;
     vec3 lid=texture2D(map,sampleUv).rgb*diffuse;
     float soft=clamp(.00031+fwidth(y)*.26,.00038,.001);
     float spread=(1.-smoothstep(.79,1.11,abs(u)))*smoothstep(-1.15,-.45,u);
     float root=.00014+.00012*u;
     float liner=(1.-smoothstep(root,root+.00046+soft,abs(edge.x+.00017)))*spread;
     float wet=(1.-smoothstep(.00008,.00034+soft,abs(edge.y+.00023)))*spread;
     float crease=exp(-pow(abs((edge.x+.00392+.00054*u)/.00088),2.))*spread;
     float upper=exp(-pow(abs((edge.x+.0012)/.0025),2.))*spread;
     float lower=exp(-pow(abs((edge.y+.00042)/.0011),2.))*spread;
     float roll=exp(-pow(abs((edge.x+.00253)/.0015),2.))*spread;
     lid*=vec3(1.042,.976,.968)*(.94-.18*crease-.30*upper-.27*lower+.12*roll);
     pigment=mix(pigment,lid,mask);
     float trough=(1.-smoothstep(.001,.006,abs(y+.009)))*(1.-smoothstep(.75,1.46,abs(u)));
     pigment=mix(pigment,texture2D(map,vMapUv+vec2(0.,-.0158-y*.92)/scaleUV).rgb*diffuse,.54*trough);
     pigment=mix(pigment,pigment*vec3(.99,.72,.67)+vec3(.029,.012,.008),wet*(1.-expression.x));
     pigment=mix(pigment,vec3(.012,.005,.003),liner*.78);
`
const iris= /* glsl */ `
 if(abs(eyePos.z)>1.5){
   diffuseColor.rgb=vec3(.014,.006,.004);
   catchLight=vec3(0.);
   eyeNormal=vec3(0.,0.,1.);
 }else{
 vec2 q=vec2(eyePos.x*eyePos.z,eyePos.y);
 vec2 edge=lidEdges(q);
 // Trim the concealed back margin at the canthi.
 if(abs(q.x)>aperture.x+.001 || min(edge.x,edge.y)<-.0035)discard;
 vec3 viewDir=normalize(eyeView);
 vec2 axis=expression.yz*vec2(.81,.61)+vec2(-eyePos.z*.00032,.00093);
 vec2 rel=eyePos.xy-axis;
 // A recessed iris seen through the curved cornea. Clamp grazing parallax.
 vec2 uv=rel-.00143*clamp(viewDir.xy,-.79,.79);
 float radius=length(uv);
 float angle=atan(uv.y,uv.x+1.e-9);
 float irisR=.00595;
 float r=radius/irisR;
 float aa=clamp(fwidth(r)*.52,.026,.24);
 // Collarette, radial trabeculae, a warm inner ring and a soft limbus.
 float warp=angle+.028*sin(9.*angle+r*7.);
 float strands=sin(warp*42.+sin(29.*angle)+r*4.)*.16+sin(warp*78.+sin(angle*17.)*2.)*.18;
 float fibre=strands*(1.-smoothstep(.044,.145,aa))+.075*sin(angle*17.+r*3.);
 float light=clamp(.61-uv.y*67.,.23,.97);
 vec3 brown=irisTone*vec3(.91,.91,.98)*(.68+light+fibre);
 float border=.53+.025*sin(angle*15.);
 brown*=.65+.35*smoothstep(.38,border,r);
 brown+=vec3(.025,.009,.001)*exp(-pow(abs((r-border)/.07),2.));
 brown*=1.-.64*smoothstep(.76,.965,r);
 brown=mix(vec3(.0038,.0026,.0021),brown,smoothstep(.37-aa,.37+aa,r));
 float rim=smoothstep(.96-aa,1.034+aa,r);
 float corner=smoothstep(.006,.015,abs(q.x));
 vec3 white=mix(vec3(.512,.474,.435),vec3(.284,.161,.132),corner);
 // Capillaries converge towards the canthi. Filter them out at distance.
 float vessel=sin(1120.*q.y+.52*sin(1480.*q.x)+eyePos.z*1.7+angle*2.);
 white.gb*=1.-.085*smoothstep(.89,.995,vessel)*corner*(1.-smoothstep(.07,.23,aa));
 float lidShadow=.36+.64*smoothstep(-.00055,.0046,edge.x);
 float tear=smoothstep(-.0007,.00155,edge.y);
 float duct=1.-smoothstep(-.01465,-.0103,q.x-.21*q.y);
 diffuseColor.rgb=mix(brown,white,rim)*lidShadow*(.63+.37*tear);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.281,.091,.065),duct*.91);
 // The corneal bulge follows gaze; outside the limbus it blends into
 // the less curved sclera. Use the studio PMREM for the reflected scene.
 vec3 cap=normalize(vec3(rel*113.,1.));
 vec3 sclera=normalize(vec3(eyePos.xy*65.,1.));
 vec3 globeN=normalize(mix(cap,sclera,smoothstep(.68,1.26,r)));
 eyeNormal=normalize(mat3(viewMatrix)*eyeWorld*globeN);
 vec3 reflection=normalize(eyeWorld*reflect(-viewDir,globeN));
 // Narrow overhead light strips are smaller than the filtered probe.
 // Intersect against the actual studio ceiling grid in world space.
 vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec2 lightPos=world.xz+reflection.xz*max(0.,3.179-world.y)/max(.18,reflection.y);
 float lampX=min(abs(lightPos.x+7.),min(abs(lightPos.x+3.),abs(lightPos.x-1.27)));
 float lampZ=abs(mod(lightPos.y+24.63+2.,4.)-2.);
 float filterSize=clamp(aa*3.,.062,.48);
 float strip=(1.-smoothstep(1.05,1.21,lampX))*(1.-smoothstep(.047,.095+filterSize,lampZ));
 strip*=smoothstep(.20,.55,reflection.y)*(1.-smoothstep(24.,25.,abs(lightPos.y)));
 float tearLine=(1.-smoothstep(.00006,.00021+aa*.001,abs(edge.y-.00018)))*.052;
 float visible=smoothstep(.00002,.0014,edge.x)*(1.-smoothstep(.46,1.,expression.x));
 // Resolve the bright part of the window separately from the blurred
 // probe. Anchor the glint to the curved surface as the eye turns.
 vec2 spec=globeN.xy-.46*viewDir.xy-vec2(-.166,.183);
 float pane=length(vec2(spec.x+.26*spec.y,spec.y*1.37));
 float glint=1.-smoothstep(.048,.112+aa*.34,pane);
 float bloom=1.-smoothstep(.055,.214,pane);
 float glimmer=1.-smoothstep(.017,.065+aa*.23,length(spec-vec2(.132,-.026)));
 float coverage=1.-smoothstep(.073,.26,aa);
 catchLight=visible*(vec3(1.,.92,.85)*(tearLine+strip*.36*(1.-.68*rim))
     +vec3(.83,.934,1.)*(glint*.62+bloom*.105+glimmer*.25)*coverage);
 }
`

// Closed back surfaces stay inside the head, so only tessellate the exposed caps.
export function ocular(head,id,landmarks,pose){
 const [l,r,y]=landmarks
 const uniforms={eyes:{value:new T.Vector3(l,r,y)},aperture:{value:new T.Vector4(...shape[id])},expression:{value:pose}}
 const pos=[],param=[],idx=[]
 const nx=36,ny=20
 for(const side of [-1,1]){
  const x=side<0?l:r
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=(i/nx-.5)*.033,v=(j/ny-.5)*.019
   const k=pos.length/3
   pos.push(x+u,y+v,globe(u,v,side))
   param.push(u,v,side)
   if(i<nx&&j<ny)idx.push(k,k+1,k+nx+1,k+nx+1,k+1,k+nx+2)
  }
 }
 // Fine tapered lashes ride the same upper lid. Orbit magnitude 2 marks
 // lash vertices. The first two channels store the closed-pose displacement.
 const [half,upper,,slope]=shape[id]
 const long=id===0||id===2
 for(const side of [-1,1])for(let j=0;j<49;j++){
  const u=-.76+j*.0354+.008*Math.sin(15*j),a=(1-u*u)**.84
  const x=half*u*side,open=u*slope+upper*a*(.94+.09*u-.17*u*u),closed=u*slope-.0021*a
  const y0=side<0?l:r
  const length=(long?.0039:.0027)*(.76+.2*Math.sin(71*j)+.19*u)
  for(let i=0;i<=3;i++){
   const t=i/3,k=pos.length/3,w=.000118*(1.02-t)
   for(const direction of [-1,1]){
    const dx=x+t*length*(.23+u*.44)*side+w*direction
    pos.push(y0+dx,y+open+.00037+length*t*(.19+.47*t),globe(x,open,side)+.00177+t*length)
    param.push(closed-open-t*length*.94,globe(x,closed,side)-globe(x,open,side),side*2)
   }
   if(i<3)idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+1,k,k+3,k+1,k+2)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('orbit',new T.Float32BufferAttribute(param,3))
 g.setIndex(idx);g.computeVertexNormals()
 for(let k=2*(nx+1)*(ny+1);k<pos.length/3;k++)g.attributes.normal.setXYZ(k,0,0,1)
 const cornea=mat(0xffffff,.16)
 cornea.envMapIntensity=.68
 const eye=mesh(head,g,cornea)
 eye.name='眼球 / 巩膜、虹膜、角膜'
 cornea.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms,{irisTone:{value:new T.Color([0x613719,0x503420,0x643922,0x50301e][id])}})
  const common='varying vec3 eyePos,eyeView; varying mat3 eyeWorld;\n'
  s.vertexShader=common+'attribute vec3 orbit;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   eyePos=orbit;
   eyeView=transpose(mat3(modelViewMatrix))*(-(modelViewMatrix*vec4(position,1.)).xyz);
   eyeWorld=mat3(modelMatrix);
   if(abs(orbit.z)>1.5)transformed.yz+=orbit.xy*expression.x;
   else transformed.z+=.00076*(1.-smoothstep(.0001,.0069,length(orbit.xy-expression.yz-vec2(0.,.00093))));
  `)
  s.vertexShader='uniform vec4 expression;\n'+s.vertexShader
  s.fragmentShader=common+eyelids+'uniform vec3 irisTone; vec3 catchLight,eyeNormal;\n'+s.fragmentShader
   .replace('#include <map_fragment>',iris)
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(abs(eyePos.z)<1.5)normal=eyeNormal;')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n if(abs(eyePos.z)>1.5)roughnessFactor=.85;')
   .replace('#include <opaque_fragment>','outgoingLight+=catchLight;\n#include <opaque_fragment>')
 }
 return uniforms
}
