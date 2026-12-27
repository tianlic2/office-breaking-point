// A small static volume of solid coverage shared by all rooms. Mip levels
// accumulate nearby furniture and room corners over successively wider cones.
import * as T from 'three'
import {depth,south} from './floorplan.js'
const nx=384,ny=48,density=12.8,nz=Math.round(depth*density)
const voxels=new Uint8Array(nx*ny*nz)
const volume=new T.Data3DTexture(voxels,nx,ny,nz)
const bounds=new T.Box3()
export function includeSolid(g,world){
 if(!g.boundingBox)g.computeBoundingBox()
 bounds.copy(g.boundingBox).applyMatrix4(world)
 const {min:l,max:h}=bounds
 if(h.y<=0||h.x<=-10||l.y>=3.55||l.x>=20||h.z<=-25||l.z>=south)return
 const a=Math.max(0,Math.floor((l.x+10)*density)),b=Math.min(nx,Math.ceil((h.x+10)*density))
 const c=Math.max(0,Math.floor((l.z+25)*density)),d=Math.min(nz,Math.ceil((h.z+25)*density))
 const v=Math.max(0,Math.floor(l.y*density)),w=Math.min(ny,Math.ceil(h.y*density))
 const weight=Math.min(1,(h.x-l.x)*density)*Math.min(1,(h.z-l.z)*density)*Math.min(1,(h.y-l.y)*density)
 if(weight<.045)return
 const level=Math.ceil(255*Math.sqrt(weight))
 for(let z=c;z<d;z++)for(let y=v;y<w;y++){
  let i=a+nx*(y+ny*z)
  for(let x=a;x<b;x++,i++)voxels[i]=Math.max(voxels[i],level)
 }
}
export function bakeVolume(){
 volume.format=T.RedFormat
 volume.minFilter=T.LinearMipmapLinearFilter
 volume.magFilter=T.LinearFilter
 volume.generateMipmaps=true
 volume.needsUpdate=true
}
export function bindBounce(s){
 s.uniforms.occupancy={value:volume}
 s.fragmentShader='uniform highp sampler3D occupancy;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 unit=vec3(1./30.,1./3.75,1./${depth.toFixed(1)});
  vec3 P=(officeP+vec3(10.,0.,25.))*unit;
  vec3 dn=N*unit;
  float nearCover=textureLod(occupancy,P+dn*.103,.65).r;
  float middle=textureLod(occupancy,P+dn*.185,1.9).r;
  float broad=textureLod(occupancy,P+dn*.39,3.1).r;
  float ao=.29+.71*exp(-1.05*nearCover-1.18*middle-1.45*broad);
  float west=1.-smoothstep(-9.,4.,officeP.x);
  float floorLight=smoothstep(-.22,1.4,officeP.y);
  float ceilingLight=max(0.,dot(N,vec3(0.,1.,0.)));
  float fromWindow=max(0.,dot(N,normalize(vec3(-1.,.33,-.31))));
  vec3 bounce=vec3(.68,.76,.90)+vec3(.15,.11,.04)*floorLight;
  bounce+=vec3(.77,.54,.34)*west*(.45+fromWindow);
  bounce+=vec3(.19,.08,.016)*(1.-ceilingLight)*west;
  // Pools below the paired luminaires and over the model tables.
  vec2 d=officeP.xz;
  vec2 q=vec2(abs(d.x-6.74),min(abs(d.y+15.18),abs(d.y+7.05)));
  vec2 model=vec2(d.x-16.30,min(abs(d.y-2.27),abs(d.y-6.42)));
  float task=exp(-dot(q,q)*.38)+exp(-dot(model,model)*.43);
  float aisle=exp(-pow(abs(d.x-1.27)*.71,2.))*pow(max(0.,cos((d.y+.63)*1.5708)),4.);
  float portal=max(0.,1.-length(d-vec2(1.5,-21.5))*.31);
  bounce+=vec3(1.,.71,.42)*(task*(.71+ceilingLight)+aisle*.29)+vec3(1.8,.69,.15)*portal;
  if(d.y>=25.){
   float up=clamp(.48+.58*N.y,0.,1.);
   vec2 axis=d-vec2(6.1,32.4);
   axis.y=min(abs(axis.y+.55),abs(axis.y-3.85));
   float display=exp(-axis.x*axis.x*.086-axis.y*axis.y*.53);
   float bar=exp(-.34*pow(abs(d.x+3.12),2.)-.098*pow(abs(d.y-45.3),2.));
   bounce+=vec3(1.14,1.08,.96)*display*(.28+up)+vec3(1.47,1.11,.76)*bar*(.28+up);
   if(d.x>11.9){
    if(d.y>37.){
     float projector=smoothstep(39.,50.,d.y)*(.64+.64*N.z);
     float wallDist=abs(abs(d.x-15.945)-3.81);
     vec2 lamp=vec2(wallDist,mod(d.y-37.719,2.48)-1.24);
     float sconce=exp(-dot(lamp,lamp)*1.68-1.42*pow(abs(officeP.y-1.88),2.));
     bounce=bounce*vec3(1.02,1.01,1.06)+vec3(.68,1.,1.32)*projector;
     bounce+=vec3(1.,.84,.65)*(.83+1.36*sconce+.61*up);
    }else bounce+=vec3(.89,1.,1.25)*smoothstep(28.,35.,d.y);
   }
   if(d.x>1.&&d.x<11.9&&d.y>39.)bounce+=vec3(.86,.79,.65)*smoothstep(43.,47.,d.y);
  }
  bounce*=mix(.64,1.,smoothstep(0.,.44,officeP.y));
  vec3 spec=reflectedLight.directSpecular;
  spec/=1.+spec*.25;
  outgoingLight=reflectedLight.directDiffuse+spec+totalEmissiveRadiance+
    reflectedLight.indirectDiffuse*bounce*ao+reflectedLight.indirectSpecular*mix(.36,1.,ao);
  #include <opaque_fragment>`)
}
