import * as T from 'three'
// Tile of submillimetre pores. RG encodes slopes, B a fine roughness
// variation, A a broader albedo variation. Filter all four at distance.
let detail
function pores(){
 if(detail)return detail
 const n=256,mask=n-1,field=new Float32Array(n*n),data=new Uint8Array(n*n*4)
 const at=(x,y)=>(x&mask)+n*(y&mask)
 let seed=6157
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<3500;i++){
  const x=rand()*n,y=rand()*n,r=.41+rand()*.97,depth=.25+.6*rand()
  for(let u=Math.floor(x)-3;u<=x+3;u++)for(let v=Math.floor(y)-3;v<=y+3;v++){
   const a=((x-u)**2+(y-v)**2)/(r*r)
   field[at(u,v)]+=depth*(.83*a-1)*Math.exp(-a)
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=at(x,y)*4
  data[i]=T.MathUtils.clamp(128+113*(field[at(x-1,y)]-field[at(x+1,y)]),0,255)
  data[i+1]=T.MathUtils.clamp(128+113*(field[at(x,y-1)]-field[at(x,y+1)]),0,255)
  data[i+2]=T.MathUtils.clamp(134+field[at(x,y)]*121+45*(rand()-.5),0,255)
  data[i+3]=rand()*255
 }
 detail=new T.DataTexture(data,n,n)
 detail.wrapS=detail.wrapT=T.RepeatWrapping
 detail.generateMipmaps=true;detail.minFilter=T.LinearMipmapLinearFilter
 detail.magFilter=T.LinearFilter;detail.needsUpdate=true
 return detail
}
export function epidermis(s,id){
 s.uniforms.poreAtlas={value:pores()}
 s.uniforms.poreStrength={value:[.21,.29,.22,.32][id]}
 s.fragmentShader='uniform sampler2D poreAtlas;uniform float poreStrength;\n'+s.fragmentShader
  .replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   // Rest coordinates keep all scales of the skin locked to the blend shapes.
   vec2 skinUV=rest.xy+rest.z*vec2(.28,-.27);
   vec4 pore=texture2D(poreAtlas,skinUV*18.);
   float mottling=texture2D(poreAtlas,skinUV*1.37).a-.5;
   float pigmentNoise=texture2D(poreAtlas,skinUV*.449+vec2(.66,.32)).a-.5;
   float bridge=exp(-pow(abs(rest.x/.019),2.))*smoothstep(.052,.079,rest.y);
   vec2 cheekPos=vec2(abs(rest.x)-.043,rest.y-.086)/vec2(.023,.017);
   float cheek=exp(-dot(cheekPos,cheekPos))*front;
   float lipX=(rest.x-mouth.x)/mouth.z;
   float lipY=rest.y-mouth.y-mouth.w*lipX*lipX;
   float lipArch=max(0.,1.-lipX*lipX);
   float lipEdge=abs(lipY)-.00412*expression.w*lipArch;
   float lips=front*(1.-smoothstep(.016,.029,abs(rest.x)))*
       (1.-smoothstep(.003,.007,lipEdge))*smoothstep(-.0006,.0012,lipEdge);
   float oil=max(max(.87*bridge,.45*cheek),lips)*front;
   float scarlet=clamp(cheek+.56*bridge*front+.7*lips,0.,1.);
   float jawShadow=1.-.19*(1.-smoothstep(-.001,.024,rest.y));
   float micro=.129*(pore.b-.5)+.055*mottling;
   roughnessFactor=clamp(.587-.208*oil+micro,.326,.72);
   diffuseColor.rgb*=jawShadow*(1.+micro+.046*pigmentNoise);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.059,.93,.94),scarlet*(.87+.46*mottling));
   diffuseColor.gb*=1.045+.073*pigmentNoise;
  `)
  .replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   // Convert pore and lip slopes into view space using the surface gradient.
   vec2 du=dFdx(skinUV),dv=dFdy(skinUV);
   float freq=length(vec2(du.x,dv.x));
   float furrow=sin(3880.*rest.x+sin(1620.*rest.x)+lipY*146.)*(1.-smoothstep(.00025,.00082,freq));
   vec2 slope=(pore.rg-.5)*poreStrength*(1.+.46*oil)+vec2(.062*furrow*lips,0.);
   vec3 Sr=-dFdx(vViewPosition),St=-dFdy(vViewPosition);
   vec3 rt=cross(St,normal),rs=cross(normal,Sr);
   float det=dot(Sr,rt);
   vec3 grad=rt*dot(slope,du)+rs*dot(slope,dv);
   normal=normalize(normal-grad*sign(det)/max(abs(det),1.e-11));
  `)
  .replace('#include <opaque_fragment>',`
   // Thin skin gets a warm, low-frequency contribution from indirect light.
   // Increase the red falloff without lifting the pupils or oral cavity.
   float wrap=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   float flush=(.064+.088*wrap+.031*cheek);
   outgoingLight+=reflectedLight.indirectDiffuse*vec3(1.,.56,.38)*flush;
   outgoingLight+=diffuseColor.rgb*vec3(.67,.47,.36)*(.036+.089*wrap);
   #include <opaque_fragment>
  `)
}
