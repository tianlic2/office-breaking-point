import * as T from 'three'
import {scene,m,rand} from './build.js'
export function atmosphere(){
 const time={value:0}
 m.leaf.onBeforeCompile=((base)=>s=>{
   base(s);s.uniforms.breeze=time
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.y+=uv.y*uv.y*.004*sin(breeze*1.7+position.x*3.+position.z);
   `)
 })(m.leaf.onBeforeCompile)
 m.leaf.needsUpdate=true
 const dust=new T.BufferGeometry()
 const p=new Float32Array(1400*3)
 for(let i=0;i<p.length;i+=3){p[i]=rand()*11-9.8;p[i+1]=.45+rand()*2.43;p[i+2]=rand()*47-24}
 dust.setAttribute('position',new T.BufferAttribute(p,3))
 const points=new T.Points(dust,new T.ShaderMaterial({
  uniforms:{t:time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float t;varying float a;
  void main(){
    vec3 p=position;
    p.x+=.125*sin(.6*t+p.z);
    p.y+=.046*cos(t+p.x);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(6./max(.1,-v.z),1.,3.);
    a=smoothstep(.28,1.,-v.z)*(1.-smoothstep(3.,11.,-v.z))*(.12+.1*cos(3.*p.z+t*1.55));
  }`,
  fragmentShader:`varying float a;void main(){
    gl_FragColor=vec4(1.,.69,.35,a*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));
  }`
 }))
 points.renderOrder=4;scene.add(points)
 return dt=>{time.value+=dt}
}
