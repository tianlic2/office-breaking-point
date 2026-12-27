// Active only between a fatal hit and recycling. Metres, Y up, world space.
// Position-based rigid bodies: solve attachment points, relative angular
// limits and unilateral contacts together. No mesh traversal or render delta
// in the constraint loop. Scratch vectors are shared by synchronous solves.
import {Vector3, Quaternion, Matrix4} from 'three';
import {releaseTool,dischargeStep} from './reaction_ragdoll.js';
import {nearby} from './collision_field.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z), q=()=>new Quaternion();
const ra=v(),rb=v(),delta=v(),axis=v(),crossA=v(),crossB=v(),tmp=v(),scratch=v();
const dq=q(),inv=q(),relative=q(),patch=new Matrix4();
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const STEP=1/90;
const X=v(1,0,0),UP=v(0,1,0);

function rotate(b,r,scale){
  // Small world-space exponential map with a bounded angular correction.
  const h=.5*scale;
  dq.set(r.x*h,r.y*h,r.z*h,1);
  b.q.premultiply(dq).normalize();
}

function proxy(x,y,z,r){
  return {offset:v(x,y,z),r,normal:v(),old:v(),plane:0,load:0};
}

class Part{
  constructor(bone,parent,mass,gyration,center,limits,shapes){
    this.bone=bone;
    this.parent=parent;
    this.w=1/mass;
    this.i=this.w/(gyration*gyration);
    this.center=center;
    this.limits=limits;
    this.shapes=shapes;
    for(const shape of shapes)shape.offset.sub(center);
    this.socket=v();
    this.p=v();this.q=q();
    this.prev=v();this.before=q();
    this.vel=v();this.spin=v();
    this.pose=q();this.display=v();
    this.touch=false;
  }
}

// Angular impulse shared by both ends. Project a shortest-arc rotation
// vector in the parent's frame, including a narrow hinge for knees/elbows.
function limit(a,b,strength){
  relative.copy(a.q).invert().multiply(b.q);
  if(b.frame)relative.premultiply(b.inverseFrame).multiply(b.bias);
  const w=relative.w, l=b.limits;
  const len=Math.sqrt(Math.max(0,1-w*w));
  if(len<1e-6)return;
  const mult=(w<0?-2:2)*Math.atan2(len,Math.abs(w))/len;
  const x=relative.x*mult,y=relative.y*mult,z=relative.z*mult;
  axis.set(x-clamp(x,l[0],l[1]),y-clamp(y,l[2],l[3]),z-clamp(z,l[4],l[5]));
  const size=axis.lengthSq();
  if(size<1e-9)return;
  if(b.frame)axis.applyQuaternion(b.frame);
  axis.applyQuaternion(a.q);
  const k=Math.min(strength,.14/Math.sqrt(size))/(a.i+b.i);
  rotate(a,axis,a.i*k);
  rotate(b,axis,-b.i*k);
}

function attach(a,b){
  ra.copy(b.socket).applyQuaternion(a.q);
  rb.copy(b.center).negate().applyQuaternion(b.q);
  delta.subVectors(b.p,a.p).add(rb).sub(ra);
  const len=delta.lengthSq();
  if(len<1e-11)return;
  crossA.crossVectors(ra,delta);
  crossB.crossVectors(rb,delta);
  const k=.96/(a.w+b.w+(a.i*crossA.lengthSq()+b.i*crossB.lengthSq())/len);
  a.p.addScaledVector(delta,k*a.w);
  b.p.addScaledVector(delta,-k*b.w);
  rotate(a,crossA,k*a.i);
  rotate(b,crossB,-k*b.i);
}

// Non-adjacent pairs only. Use spherical exclusion zones at the limb
// centres and extremities, so arms can cross without folding into the chest.
function separate(a,b,r){
  delta.subVectors(b.p,a.p);
  const d2=delta.lengthSq();
  if(d2>=r*r||d2<1e-10)return;
  const k=.72*(r/Math.sqrt(d2)-1)/(a.w+b.w);
  a.p.addScaledVector(delta,-k*a.w);
  b.p.addScaledVector(delta,k*b.w);
}

// Rounded edge contacts, in fixture-local space.
function distance(c,p,r,n){
  if(c.disabled)return Infinity;
  const dx=p.x-c.x,dz=p.z-c.z,lo=c.y0??0;
  if(Math.abs(dx)>c.hx+r||Math.abs(dz)>c.hz+r||p.y>c.h+r||p.y<lo-r)return Infinity;
  if(c.owner){
    // Falling limbs see the full orientation of the seat and screen.
    const h=c.half,ob=c.owner;
    n.set(dx,p.y-c.y,dz).applyQuaternion(ob.inverse);
    const x=n.x,y=n.y,z=n.z;
    n.set(x-clamp(x,-h.x,h.x),y-clamp(y,-h.y,h.y),z-clamp(z,-h.z,h.z));
    let d=n.lengthSq();
    if(d>=r*r)return Infinity;
    if(d>1e-12){
      d=Math.sqrt(d);n.multiplyScalar(1/d);
    }else{
      const a=Math.abs(x)-h.x,b=Math.abs(y)-h.y;
      d=Math.max(a,b,Math.abs(z)-h.z);
      if(d===a)n.set(x<0?-1:1,0,0);
      else if(d===b)n.set(0,y<0?-1:1,0);
      else n.set(0,0,z<0?-1:1);
    }
    n.applyQuaternion(ob.rotation);
    return d;
  }
  const {yaw,cos,sin}=c;
  const x=dx*cos-dz*sin,z=dx*sin+dz*cos;
  const hx=c.localHx??c.hx,hz=c.localHz??c.hz;
  n.set(x-clamp(x,-hx,hx),p.y-clamp(p.y,lo,c.h),z-clamp(z,-hz,hz));
  let d=n.lengthSq();
  if(d>=r*r)return Infinity;
  if(d>1e-12){
    d=Math.sqrt(d);n.multiplyScalar(1/d);
  }else{
    const a=Math.abs(x)-hx,b=Math.abs(z)-hz;
    d=Math.max(a,b,lo-p.y,p.y-c.h);
    if(d===a)n.set(x<0?-1:1,0,0);
    else if(d===b)n.set(0,0,z<0?-1:1);
    else n.set(0,d===lo-p.y?-1:1,0);
  }
  if(yaw)n.set(n.x*cos+n.z*sin,n.y,n.z*cos-n.x*sin);
  return d;
}

function detect(b,s){
  const n=s.normal,r=s.r;
  const p=tmp.copy(s.offset).applyQuaternion(b.q).add(b.p);
  s.old.copy(s.offset).applyQuaternion(b.before).add(b.prev);
  s.load=0;
  let best=r+.014;
  s.back=s.fixture=null;
  const items=nearby(p.x,p.z);
  for(let j=0;j<items.length;j++){
    const c=items[j];
    const d=distance(c,p,r+.014,axis);
    if(d<best){best=d;n.copy(axis);s.kind=c.kind;s.back=c.back;s.fixture=c;}
  }
  // A heel sliding down a wall can hit BOTH planes in the same tick.
  // Preserve tangential motion on the wall and solve a separate support
  // constraint below it. Reuse the same world-space contact anchor.
  s.onEdge=best<r+.014&&Math.abs(n.y)<.55&&p.y<r+.053
  if(s.onEdge){
    s.floor.speed=(s.old.y-p.y)/STEP
    s.floor.load=0
  }else if(p.y<best){best=p.y;n.copy(UP);s.kind='floor';s.back=s.fixture=null;}
  if(3.24-p.y<best){best=3.24-p.y;n.set(0,-1,0);s.kind='ceiling';s.back=s.fixture=null;}
  if(best>=r+.014)return false;
  s.speed=(n.dot(s.old)-n.dot(p))/STEP;
  s.plane=n.dot(p)+r-best;
  return true;
}

function contact(b,s,mu){
  const n=s.normal;
  ra.copy(s.offset).applyQuaternion(b.q);
  const depth=s.plane-n.dot(b.p)-n.dot(ra);
  if(depth<=0)return;
  crossA.crossVectors(ra,n);
  const force=Math.min(.06,depth)/(b.w+b.i*crossA.lengthSq());
  b.p.addScaledVector(n,force*b.w);
  rotate(b,crossA,force*b.i);
  s.load+=force;
  // Coulomb friction on motion of the surface point, including spin.
  ra.addScaledVector(n,-s.r);
  delta.subVectors(b.p,s.old).add(ra).addScaledVector(n,s.r);
  delta.addScaledVector(n,-delta.dot(n));
  const d=delta.length();
  if(d<1e-7)return;
  delta.multiplyScalar(1/d);
  crossA.crossVectors(ra,delta);
  const drag=Math.min(force*mu,d/(b.w+b.i*crossA.lengthSq()));
  b.p.addScaledVector(delta,-drag*b.w);
  rotate(b,crossA,-drag*b.i);
}

export class SentinelRagdoll{
  constructor(rig){
    this.parts=[];
    this.pairs=[];
    this.limbs=[];
    this.rig=rig;
    const part=(...args)=>{
      const b=new Part(...args);
      this.parts.push(b);
      for(const s of b.shapes)s.body=b;
      return b;
    };
    const pelvis=this.hips=part(rig.pelvis,null,12,.158,v(0,.012,0),null,
      [proxy(-.067,0,0,.142),proxy(.067,0,0,.142),proxy(0,0,-.044,.135)]);
    const chest=this.chest=part(rig.chest,pelvis,24,.221,v(0,-.039,-.012),
      [-.38,.55,-.59,.59,-.46,.46],
      [proxy(0,-.108,.026,.171),proxy(0,.059,-.014,.142),proxy(0,-.086,-.012,.15),
       proxy(-.118,.107,.012,.116),proxy(.118,.107,.012,.116)]);
    const head=this.head=part(rig.head,chest,5,.132,v(0,.015,0),
      [-.59,.68,-1.04,1.04,-.58,.58],[proxy(0,-.007,.009,.122),proxy(0,-.036,.066,.075)]);
    // The attachment on each child is at the proximal joint.
    chest.center.y+=.28;
    head.center.y+=.185;head.center.z+=.031;
    const pair=(a,b,r)=>this.pairs.push({a,b,r});
    for(let k=0;k<2;k++){
      const side=k?1:-1,arm=rig.arms[k],leg=rig.legs[k];
      const humerus=part(arm.sh,chest,2.8,.134,v(0,-.155,0),
        [-2.81,1.08,-1.49,1.49,side>0?-.73:-2.65,side>0?2.65:.73],
        [proxy(0,-.053,0,.082),proxy(0,-.178,0,.079),proxy(0,-.285,0,.069)]);
      const forearm=part(arm.el,humerus,1.8,.127,v(0,-.145,0),
        [-2.53,.065,-.59,.59,-.43,.43],
        [proxy(0,-.067,0,.085),proxy(side*.046,-.059,-.071,.055),proxy(0,-.211,0,.069)]);
      const hand=part(arm.hd,forearm,.87,.079,v(0,-.015,.016),
        [-1.25,1.05,-1.68,1.68,-.83,.83],[proxy(0,-.046,.005,.054),proxy(0,-.119,0,.039)]);
      const thigh=part(leg.hip,pelvis,8.5,.173,v(0,-.196,0),
        [-1.77,.47,-.68,.68,side>0?-.19:-1.04,side>0?1.04:.19],
        [proxy(0,-.083,0,.104),proxy(0,-.24,0,.095),proxy(0,-.386,.01,.094)]);
      const calf=part(leg.knee,thigh,4,.159,v(0,-.187,0),
        [-.02,2.38,-.12,.12,-.073,.073],
        [proxy(0,.004,.05,.072),proxy(0,-.104,0,.082),proxy(0,-.251,0,.077),proxy(0,-.374,0,.074)]);
      const boot=part(leg.ankle,calf,1.45,.125,v(0,-.032,.056),
        [-.65,.77,-.55,.55,-.43,.43],[proxy(0,-.016,-.046,.088),proxy(0,-.015,.148,.088)]);
      this.limbs.push({side,forearm,hand,thigh,calf,boot});
      pair(forearm,chest,.21);pair(forearm,head,.176);pair(forearm,pelvis,.197);
      pair(hand,chest,.231);pair(hand,head,.198);pair(hand,pelvis,.21);
      pair(hand,thigh,.146);pair(forearm,thigh,.148);pair(humerus,pelvis,.204);
      pair(calf,pelvis,.197);pair(boot,pelvis,.198);pair(calf,chest,.255);
      pair(boot,head,.243);pair(thigh,head,.27);pair(calf,head,.258);
      pair(thigh,chest,.248);
      if(k){
        const a=this.parts;
        pair(a[3],humerus,.157);pair(a[4],forearm,.14);pair(a[5],hand,.14);
        pair(a[6],thigh,.183);pair(a[7],calf,.149);pair(a[8],boot,.153);
        pair(a[8],calf,.14);pair(a[7],boot,.14);
      }
    }
    // Socket vectors in the parent's body frame, relative to its COM.
    for(const b of this.parts)if(b.parent){
      b.socket.copy(b.bone.position);
      if(b===chest)b.socket.copy(rig.spine.position);
      if(b===head)b.socket.copy(rig.neck.position);
      if(b.parent===chest)b.socket.add(rig.chest.position);
      b.socket.sub(b.parent.center);
    }
    for(const i of [4,5,10,11]){
      const b=this.parts[i];
      b.frame=q();b.inverseFrame=q();b.bias=q();
    }
    // Detached folder. Its corners and edges collide, but its settling
    // does not count as support for a falling person.
    const edge=[];
    for(const x of [-.151,0,.151])for(const y of [-.109,0,.109])edge.push(proxy(x,y,0,.014));
    this.paper=new Part(rig.page,null,.34,.123,v(),null,edge);
    for(const s of edge)s.body=this.paper;
    this.bodies=[...this.parts,this.paper];
    const scale=this.scale=rig.root.scale.x;
    for(const b of this.bodies){
      b.center.multiplyScalar(scale);b.socket.multiplyScalar(scale);b.i/=scale*scale;
      for(const s of b.shapes){
        s.offset.multiplyScalar(scale);s.r*=scale;
        s.floor={offset:s.offset,old:s.old,body:b,r:s.r,plane:s.r,normal:UP,kind:'floor',load:0,speed:0};
      }
    }
    for(const pair of this.pairs)pair.r*=scale;
    this.contacts=new Array(2*this.bodies.reduce((n,b)=>n+b.shapes.length,0));
    this.impact=v();
    this.history=[];
    this.chestPose=q();this.headPose=q();
  }


  start(actor,axe,point,dir){
    const rig=this.rig;
    rig.root.updateWorldMatrix(true,true);
    this.chestPose.copy(rig.chest.quaternion);
    this.headPose.copy(rig.head.quaternion);
    const page=rig.page,paper=this.paper;
    page.getWorldPosition(paper.p);page.getWorldQuaternion(paper.q);
    paper.prev.copy(paper.p);paper.before.copy(paper.q);
    rig.root.attach(page);
    this.history.length=0;
    this.lastBump=-1;
    this.onBump=actor.onBump;
    const dirX=actor.deathPushX,dirZ=actor.deathPushZ;
    const side=Math.sin(actor.seed);
    const chop=axe==='heavy',lift=axe==='thrust';
    const low=point.y<rig.pelvis.matrixWorld.elements[13]+.03;
    const carry=.35;
    const driftX=clamp(actor.vel.x*carry,-1.7,1.7);
    const driftZ=clamp(actor.vel.z*carry,-1.7,1.7);
    for(const b of this.parts){
      const joint=b===this.head?rig.neck:b===this.chest?rig.spine:b.bone;
      b.q.setFromRotationMatrix(patch.extractRotation(b.bone.matrixWorld)).normalize();
      b.before.copy(b.q);
      if(b.frame){
        // The live two-bone IK has arbitrary axial twist. Build hinge frames
        // from the actual bend plane, so releasing a grip adds no torque.
        relative.copy(b.parent.q).invert().multiply(b.q);
        b.bias.copy(relative).invert();
        if(b.bone===rig.armL.el||b.bone===rig.armR.el){
          tmp.copy(UP).applyQuaternion(relative);
          const theta=Math.atan2(-tmp.x,-tmp.z);
          b.frame.setFromAxisAngle(UP,theta);
          b.bias.multiply(b.frame).multiply(dq.setFromAxisAngle(X,-Math.acos(clamp(tmp.y,-1,1))));
        }
        b.inverseFrame.copy(b.frame).invert();
      }
      b.p.setFromMatrixPosition(joint.matrixWorld).add(tmp.copy(b.center).applyQuaternion(b.q));
      b.prev.copy(b.p);
      const h=b.p.y-this.hips.p.y;
      // Release from the exact animated pose. A torso cut pivots over
      // the boots, a low cut takes the legs out from under the pelvis.
      const near=1/(1+10*b.p.distanceToSquared(point));
      const leverage=low && !chop ? clamp(-h,-.32,.68) : clamp(h,-.46,.68);
      const snap=near*1.68;
      const drive=(chop ? 1.46 : lift ? 1.31 : 1.09)+leverage*(chop ? 1.94 : 2.48)+snap;
      const weight=clamp(1+h,.14,1.46);
      const vertical=dir.y*(chop ? 3.18 : lift ? 1.43 : 1.17)*weight+dir.y*snap;
      const torque=clamp(actor.hitTorque*4.5+side*.16,-2.25,2.25);
      const rate=(low && !chop ? -1 : 1)*((chop ? 1.85 : 2.32)+snap);
      b.vel.set(dirX*drive+driftX,vertical,dirZ*drive+driftZ);
      b.spin.set(dirZ*rate,torque*(.55+near),-dirX*rate);
      b.touch=false;
    }
    rig.balance?.transfer(this,actor.group.rotation.y);
    this.releaseLimbs(actor.group.rotation.y,dir,chop,low);
    const power=actor.power??1;
    for(const b of this.parts){
      b.vel.multiplyScalar(power);
      b.spin.multiplyScalar(Math.sqrt(power));
    }
    releaseTool(this);
    this.steps=this.sleepTime=this.time=this.carry=0;
    this.asleep=this.landed=this.wall=false;
    this.firstContact=-1;
    this.age=this.afterHits=this.lastSide=0;
    this.lastZone=null;this.visibleUntil=4.5;
    paper.vel.copy(this.parts[5].vel).multiplyScalar(.64).addScaledVector(dir,.65);
    paper.spin.set(2+side,3*dir.x,4*dir.z);
    this.touchCount=0;
    rig.dying=true;
  }

  releaseLimbs(yaw,dir,chop,low){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const across=c*dir.x-s*dir.z;
    const lead=Math.abs(across)>.08?Math.sign(across):Math.sign(this.hips.spin.y)||1;
    for(const {side,forearm,hand,thigh,calf,boot} of this.limbs){
      // The grip breaks. Let the trailing wrist lag as the near arm opens.
      const leading=side===lead;
      const spread=side*(leading ? 1.85 : 1.26);
      hand.vel.x+=c*spread-dir.x*.86;
      hand.vel.z-=s*spread+dir.z*.86;
      hand.vel.y-=chop ? .83 : 1.44;
      forearm.vel.x+=c*spread*.59;
      forearm.vel.z-=s*spread*.59;
      forearm.vel.y-=1.25;
      // Fold one knee into the fall while the other foot drags. Use the
      // actor's sagittal plane even for side and rear strikes.
      const flex=(leading ? 1 : .19)*(chop ? .87 : low ? .58 : 1);
      // Shift the unweighted knee out and leave the trailing shoe planted.
      // A straight-on hit should not release both legs in perfect symmetry.
      const open=side*(leading?.84:.28);
      thigh.vel.x+=c*open;
      thigh.vel.z-=s*open;
      boot.vel.x+=c*open*.62;
      boot.vel.z-=s*open*.62;
      thigh.vel.x+=s*flex;
      thigh.vel.z+=c*flex;
      calf.vel.x+=s*.54*flex;
      calf.vel.z+=c*.54*flex;
      boot.vel.x-=s*1.13*flex;
      boot.vel.z-=c*1.13*flex;
      thigh.spin.x-=c*4.6*flex;
      thigh.spin.z+=s*4.6*flex;
      calf.spin.x+=c*3.4*flex;
      calf.spin.z-=s*3.4*flex;
    }
  }

  step(iterations){
    const parts=this.parts,contacts=this.contacts;
    let count=0;
    this.time=++this.steps*STEP;
    if(this.discharge)dischargeStep(this,STEP);
    for(const b of this.bodies){
      b.prev.copy(b.p);b.before.copy(b.q);
      b.vel.y-=9.81*STEP;
      b.p.addScaledVector(b.vel,STEP);
      rotate(b,b.spin,STEP);
      b.touch=false;
      for(const shape of b.shapes){
        if(detect(b,shape)){
          contacts[count++]=shape;
          if(shape.onEdge)contacts[count++]=shape.floor;
        }
      }
    }
    const strength=.41*Math.min(1,this.time/.14);
    for(let i=0;i<iterations;i++){
      for(let j=0;j<this.pairs.length;j++){
        const x=this.pairs[j];
        separate(x.a,x.b,x.r);
      }
      for(let j=1;j<parts.length;j++){
        const b=parts[i&1?parts.length-j:j];
        limit(b.parent,b,strength);
        attach(b.parent,b);
      }
      for(let j=0;j<count;j++){
        const s=contacts[j];
        // Heels can skid across the carpet. A smooth partition should
        // shed weight downwards rather than pinning the shoulders to it.
        const boot=s.body===parts[8]||s.body===parts[14];
        contact(s.body,s,s.kind==='wall'||s.kind==='glass'?.31:boot?.41:s.kind==='floor'?.59:.63);
      }
    }
    let support=0,bump=null;
    for(let j=0;j<count;j++){
      const s=contacts[j];
      if(s.load<=0)continue;
      if(s.body===this.paper){
        s.body.touch=true;
        continue;
      }
      if(s.back&&s.speed>.55)s.back.kick(s.normal,s.speed,s.load/STEP);
      if(s.fixture?.kick&&s.speed>.66){
        tmp.copy(s.offset).applyQuaternion(s.body.q).add(s.body.p).addScaledVector(s.normal,-s.r);
        s.fixture.kick(s.normal,s.speed,s.load/STEP,tmp);
      }
      const trunk=s.body===this.chest||s.body===this.hips||s.body===this.head;
      if(s.speed>(trunk?1.05:1.65)&&(!bump||s.speed>bump.speed))bump=s;
      if(Math.abs(s.normal.y)<.45)this.wall=true;
      if(s.normal.y<.49)continue;
      support++;
      s.body.touch=true;
      if(!this.landed&&(s.body===this.chest||s.body===this.hips||s.body===this.head)){
        this.landed=true;this.firstContact=this.time;
        this.impact.copy(s.offset).applyQuaternion(s.body.q).add(s.body.p);
        this.impact.addScaledVector(s.normal,s.plane-s.r-this.impact.dot(s.normal));
      }
    }
    if(bump&&this.time-this.lastBump>.135){
      this.lastBump=this.time;
      const {kind,speed,body,normal}=bump;
      if(this.history.length<24)this.history.push({time:this.time,kind,speed,bone:body.bone.name,normal:normal.toArray()});
      tmp.copy(bump.offset).applyQuaternion(body.q).add(body.p).addScaledVector(normal,-bump.r);
      this.onBump?.(kind,speed,tmp,body.bone.name);
    }
    this.touchCount=count;
    // Inelastic settling. Damp relative joint motion without removing the
    // common translation of a sliding body or stopping an unsupported fall.
    const settle=this.landed&&support>=2?Math.min(1,(this.time-this.firstContact)*3.5):0;
    let energy=0;
    for(const b of this.bodies){
      b.vel.subVectors(b.p,b.prev).multiplyScalar((b.touch ? .993 : .999)/STEP);
      relative.copy(b.q).multiply(inv.copy(b.before).invert());
      b.spin.set(relative.x,relative.y,relative.z)
        .multiplyScalar((relative.w<0?-2:2)*(b.touch ? .76 : .961)/STEP);
      if(b.parent){
        b.spin.lerp(b.parent.spin,.14+.19*settle);
        b.vel.lerp(b.parent.vel,.042+.07*settle);
      }
      if(settle>0&&b!==this.paper){
        b.spin.multiplyScalar(1-.14*settle);
        b.vel.multiplyScalar(1-.049*settle);
      }
      b.vel.clampLength(0,10);
      b.spin.clampLength(0,19);
      energy=Math.max(energy,b.vel.lengthSq()+b.spin.lengthSq()*.022);
    }
    this.sleepTime=this.landed&&support>=3&&energy<.028?this.sleepTime+STEP:0;
    this.asleep=this.sleepTime>.12&&!this.discharge;
  }

  advance(dt,actor,iterations=6){
    if(this.asleep)return;
    this.carry+=Math.min(dt,.1);
    const ticks=Math.floor(this.carry/STEP+1e-8);
    this.carry-=ticks*STEP;
    for(let i=0;i<ticks&&!this.asleep;i++)this.step(iterations);
    const alpha=this.asleep?1:clamp(this.carry/STEP,0,1);
    const rig=this.rig,origin=actor.group.position;
    // Reconstruct local rotations only. The render skeleton always keeps
    // its exact bind lengths, including when the solver has residual error.
    for(const b of this.bodies){
      b.pose.copy(b.before).slerp(b.q,alpha);
      b.display.lerpVectors(b.prev,b.p,alpha);
    }
    const h=this.hips;
    inv.copy(actor.group.quaternion).invert();
    rig.page.position.copy(this.paper.display).sub(origin).applyQuaternion(inv).multiplyScalar(1/this.scale);
    rig.page.quaternion.copy(inv).multiply(this.paper.pose);
    rig.pelvis.position.copy(h.display).sub(tmp.copy(h.center).applyQuaternion(h.pose))
      .sub(origin).applyQuaternion(inv).multiplyScalar(1/this.scale);
    const cos=Math.cos(actor.group.rotation.y),sin=Math.sin(actor.group.rotation.y);
    // Preserve the live neck and spine split on the first rendered frame.
    const release=clamp((this.time-STEP+alpha*STEP)/.105,0,1);
    rig.pelvis.quaternion.copy(actor.group.quaternion).invert().multiply(h.pose);
    for(let i=1;i<this.parts.length;i++){
      const b=this.parts[i];
      const local=relative.copy(b.parent.pose).invert().multiply(b.pose);
      if(b===this.chest){
        rig.chest.quaternion.copy(this.chestPose).slerp(dq.identity(),release);
        rig.spine.quaternion.copy(local).multiply(inv.copy(rig.chest.quaternion).invert());
      }else if(b===this.head){
        rig.head.quaternion.copy(this.headPose).slerp(dq.identity(),release);
        rig.neck.quaternion.copy(local).multiply(inv.copy(rig.head.quaternion).invert());
      }else b.bone.quaternion.copy(local);
    }
    // The three contact lobes follow the actual resting planes, including
    // different heights under the shoulders, hips and boots.
    const mesh=rig.contact;
    mesh.count=0;
    let mask=0;
    for(let j=0;j<this.touchCount;j++){
      const s=this.contacts[j],b=s.body;
      if(!s.load||s.normal.y<.56)continue;
      const bit=b===h?1:b===this.chest?2:b===this.parts[8]||b===this.parts[14]?4:0;
      if(!bit||(mask&bit))continue;
      mask|=bit;
      tmp.copy(s.offset).applyQuaternion(b.pose).add(b.display);
      tmp.addScaledVector(s.normal,s.plane-s.r+.012-tmp.dot(s.normal)).sub(origin);
      const x=tmp.x*cos-tmp.z*sin,z=tmp.z*cos+tmp.x*sin;
      const n=s.normal;
      axis.set(n.x*cos-n.z*sin,n.y,n.z*cos+n.x*sin);
      const size=bit===4?.42:.68;
      patch.makeRotationFromQuaternion(dq.setFromUnitVectors(UP,axis))
        .scale(scratch.set(size,1,size)).setPosition(x/this.scale,tmp.y/this.scale,z/this.scale);
      mesh.setMatrixAt(mesh.count++,patch);
    }
    mesh.visible=mesh.count>0;
    mesh.instanceMatrix.needsUpdate=true;
  }
}
