// All passes through resolve and lens diffusion use linear HDR radiance.
// Depth in temporal history is positive view distance in metres.
export const common=`
 varying vec2 uv0;
 uniform vec2 px;
 uniform sampler2D zBuffer;
 const vec3 photopic=vec3(.2126,.7152,.0722);
 uniform vec2 nearFar;
 float zAt(vec2 p){
  float s=texture2D(zBuffer,p).r;
  return nearFar.x/(1.-s*(1.-nearFar.x/nearFar.y));
 }
`
export const focus=`
 uniform sampler2D lastFocus;
 uniform float focusRate;
 float median(float a,float b,float c){return max(min(a,b),min(c,max(a,b)));}
 void main(){
  // A foreground pointer, thin mullion or a paper scrap should not pull focus.
  float a=zAt(vec2(.50,.5)),b=zAt(vec2(.46,.52)),c=zAt(vec2(.54,.52));
  float d=zAt(vec2(.52,.46)),e=zAt(vec2(.48,.46));
  float target=clamp(median(median(b,c,a),median(d,e,a),.25*(b+c+d+e)),.84,12.);
  float next=1./target;
  float diopter=mix(texture2D(lastFocus,vec2(.5)).r,next,focusRate);
  gl_FragColor=vec4(diopter,0.,0.,1.);
 }
`
// Integrate direct sunlight through the actual blinds and furniture shadow
// map. Terminate at the first surface or the west curtain wall, not the sky.
export const air=`
 uniform highp sampler2DShadow buildingShadow;
 uniform mat4 sunSpace;
 uniform mat4 worldFromView;
 uniform vec3 sunView;
 uniform vec2 proj;
 uniform float phase;
 void main(){
  float z=zAt(uv0);
  vec3 viewRay=vec3((uv0-.5)*2./proj,-1.);
  vec3 ray=mat3(worldFromView)*viewRay;
  vec3 origin=worldFromView[3].xyz;
  float end=min(z,18./length(ray));
  if(ray.x<-.001)end=min(end,max(0.,(-10.-origin.x)/ray.x));
  vec3 toLight=(sunSpace*vec4(origin,1.)).xyz;
  vec3 stride=mat3(sunSpace)*ray*(end/16.);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+phase);
  float illuminated=0.;
  for(int i=0;i<16;i++){
   vec3 p=toLight+stride*(float(i)+noise);
   if(all(lessThan(abs(p-.5),vec3(.5))))illuminated+=texture(buildingShadow,p);
  }
  float mu=max(0.,dot(normalize(viewRay),sunView));
  float falloff=.00066+.0048*pow(mu,5.);
  float scatter=length(ray)*end*(illuminated/16.)*falloff;
  gl_FragColor=vec4(scatter*vec3(1.,.56,.27),z);
 }
`
export const resolve=`
 uniform sampler2D radiance,history,velocity,airMap;
 uniform float keep,phase;
 uniform vec3 sunView;
 uniform vec2 proj;
 // Horizon pairs cancel first-order surface slope. Radius is specified in
 // world space and capped in screen pixels near the eyes.
 float horizon(float depth, vec2 p, float radius){
  float d=(depth-zAt(p))/radius;
  return clamp(d,-1.,1.)*(1.-smoothstep(1.6,3.4,abs(d)));
 }
 float shade(float d){
  if(d>39.)return 1.;
  float angle=phase+fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*3.14159;
  vec2 axis=vec2(cos(angle),sin(angle));
  float scale=2.*px.y*d/proj.y;
  float rMax=clamp(.26/scale,4.,53.);
  float ao=0.;
  for(int i=0;i<5;i++){
   float ring=(float(i)+.42)/5.;
   float r=1.6+ring*ring*rMax;
   vec2 stepUv=axis*r*px;
   float radius=max(.002,scale*r*1.05);
   float pair=horizon(d,uv0+stepUv,radius)+horizon(d,uv0-stepUv,radius);
   ao+=max(0.,pair-.089);
   axis=mat2(-.737,.676,-.676,-.737)*axis;
  }
  // Contact along the actual key light, with a short finite thickness
  // interval. Limit reach to avoid projecting foreground objects onto walls.
  float contact=0.;
  vec2 sunRay=.5*proj*sunView.xy+(uv0-.5)*sunView.z;
  float reach=clamp(scale*32.,.024,.21);
  for(int j=1;j<=5;j++){
   float t=reach*float(j*j)*.04;
   float plane=d-sunView.z*t;
   vec2 testUv=uv0+sunRay*t/plane;
   float delta=plane-zAt(testUv);
   float bias=.002+.66*scale+.10*t;
   contact=max(contact,smoothstep(bias,bias+.005,delta)*(1.-smoothstep(.013+t*.29,.025+t*.58,delta))*(1.-.105*float(j)));
  }
  return max(.50,1.-ao*.108)*(1.-contact*.22);
 }
 vec3 opponent(vec3 c){
  return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),.5*c.g-.25*(c.r+c.b));
 }
 vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
 vec3 readColor(vec2 off){return opponent(clamp(texture2D(radiance,uv0+off*px).rgb,0.,128.));}
 void main(){
  float z=zAt(uv0);
  float occlusion=shade(z);
  vec4 fog=texture2D(airMap,uv0);
  float surface=clamp(z/max(.01,fog.a),0.,1.);
  vec3 airLight=opponent(fog.rgb)*surface;
  vec3 c=readColor(vec2(0.));
  vec3 l=readColor(vec2(-1.,0.)),r=readColor(vec2(1.,0.));
  vec3 b=readColor(vec2(0.,-1.)),t=readColor(vec2(0.,1.));
  vec3 mn=min(c,min(min(l,r),min(b,t))),mx=max(c,max(max(l,r),max(b,t)));
  vec3 avg=(c+l+r+b+t)*.2;
  vec3 sigma=sqrt(max((c*c+l*l+r*r+b*b+t*t)*.2-avg*avg,vec3(0.)));
  vec4 flow=texture2D(velocity,uv0);
  // Thin translucent surfaces still need both the previous depth and a
  // dynamic history tag, even when their blend requires full coverage.
  if(flow.z<=-4.){flow.z=-4.-flow.z;flow.a=0.;}
  vec2 back=uv0-flow.xy;
  vec4 past=texture2D(history,back);
  vec3 old=opponent(past.rgb);
  float speed=length(flow.xy/px);
  ivec2 dim=textureSize(history,0);
  float previous=texelFetch(history,clamp(ivec2(back*vec2(dim)),ivec2(0),dim-1),0).a;
  float gap=min(abs(abs(past.a)-flow.z),abs(abs(previous)-flow.z))/max(.1,flow.z);
  // Static edges can change depth by metres across subpixel jitter alone.
  // Never use this exception on a newly exposed surface behind a moving actor.
  float quiet=flow.a>.75&&previous>0.?1.-smoothstep(.03,.27,speed):0.;
  float reuse=keep*(1.-smoothstep(.014,.058,gap)*(1.-quiet));
  if(flow.z<=0.||previous==0.||any(greaterThan(abs(back-.5),vec2(.4999))))reuse=0.;
  vec3 pad=vec3(.0015,.00085,.00085)+abs(c)*.045;
  vec3 lo=max(mn,avg-1.67*sigma)*occlusion-pad+airLight;
  vec3 hi=min(mx,avg+1.67*sigma)*occlusion+pad+airLight;
  vec3 prior=mix(clamp(old,lo,hi),old,quiet*.98);
  float reactive=abs(old.x-prior.x)/(.04+max(c.x,old.x));
  float amount=reuse*mix(.90,.57,smoothstep(.2,12.,speed))*(1.-.84*smoothstep(.14,.8,reactive));
  // Weight in compressed luminance so a single clipped sun glint cannot burn in.
  vec3 now=c*occlusion+airLight;
  float scale=1.-quiet;
  float a=amount/(1.+scale*prior.x),b0=(1.-amount)/(1.+scale*now.x);
  vec3 clean=rgb((now*b0+prior*a)/(a+b0));
  if(any(isnan(clean))||any(isinf(clean)))clean=vec3(0.);
  gl_FragColor=vec4(max(clean,vec3(0.)),flow.z< -1.5?0.:(flow.a>.75?z:-z));
 }
`
export const diffuse=`
 uniform sampler2D source;
 uniform vec2 spread;
 uniform float threshold;
 vec3 sampleLight(vec2 v){
  vec3 c=texture2D(source,v).rgb;
  float l=dot(c,photopic);
  return min(c,vec3(14.))*mix(1.,smoothstep(.68,2.1,l),threshold);
 }
 void main(){
  vec2 a=spread,b=vec2(a.x,-a.y);
  vec3 c=sampleLight(uv0+a)+sampleLight(uv0-a)+sampleLight(uv0+b)+sampleLight(uv0-b);
  gl_FragColor=vec4(c*.25,1.);
 }
`
export const output=`
 uniform sampler2D colorTex,velocity,focusTex,halo,wide;
 uniform float shutter,aperture;
 void main(){
  vec4 center=texture2D(colorTex,uv0);
  center.a=max(.025,abs(center.a));
  vec3 c=center.rgb;
  vec2 motion=texture2D(velocity,uv0).xy/px;
  float speed=length(motion);
  // Bounded exposure, measured in pixels per second, not a radial zoom.
  float travel=min(speed*shutter,8.)*smoothstep(.6,3.,speed);
  vec2 axis=motion/max(.001,speed);
  float focal=texture2D(focusTex,vec2(.5)).r;
  float coc=min(2.65,abs(1./center.a-focal)*aperture);
  // Keep hands and nearby targets readable in first person.
  coc*=mix(.13,1.,smoothstep(.67,1.84,center.a));
  if(max(coc,travel)>.35){
   float weights=1.5;
   vec3 sum=c*weights;
   for(int i=0;i<6;i++){
    float f=float(i)-2.5;
    vec2 pupil=vec2(cos(f*2.4),sin(f*2.4))*.76;
    vec2 offset=(f*.20*travel*axis+pupil*coc)*px;
    vec4 tap=texture2D(colorTex,uv0+offset);
    float diff=abs(abs(tap.a)-center.a)/max(.2,center.a);
    float w=(1.-smoothstep(.032,.17,diff))*(1.-.075*abs(f));
    sum+=tap.rgb*w;weights+=w;
   }
   c=sum/weights;
  }
  // Mild local contrast recovery after TAA. No high-contrast outlines.
  vec2 a=vec2(px.x,0.),b=vec2(0.,px.y);
  vec3 mean=.25*(texture2D(colorTex,uv0+a).rgb+texture2D(colorTex,uv0-a).rgb+
                   texture2D(colorTex,uv0+b).rgb+texture2D(colorTex,uv0-b).rgb);
  vec3 diff=clamp(center.rgb-mean,-.27*c,.24*c);
  c+=diff*.37/(1.+coc+travel);
  c+=texture2D(halo,uv0).rgb*.072+texture2D(wide,uv0).rgb*vec3(.053,.049,.045);
  vec2 v=uv0-.5;
  c*=1.028-.40*dot(v,v);
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  gl_FragColor.rgb=clamp(gl_FragColor.rgb*vec3(1.012,1.008,1.009)+vec3(-.008,-.006,.001)+noise/255.,0.,1.);
 }
`
