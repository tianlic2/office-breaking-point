import {resetInjury,registerHit,loadPose,spareFoot,recoilTorso,guardLimb} from './injury.js'
import {braceFoot,protect,protectHand} from './body_language.js'
import {Performance,prepare,act,carry as capturedTorso,armCapture,orientPalm} from './captured_motion.js'
import {reactionBody,reactionHand,flightFeet,catchFeet} from './reaction_pose.js'
import {ActiveBalance} from './active_balance.js'
// Adapted from our original FPS Sentinel. Local snapshot, no FPS runtime dependency.
import * as T from 'three'
import {stepClock,footstep,resetGait} from './npc_gait.js'
import {offsets} from './tailor.js'
const {smoothstep,clamp}=T.MathUtils;
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const DOWN=V(0,-1,0),a=V(),b=V(),c=V(),tmp=Q(),euler=new T.Euler();

function joint(parent,name,x=0,y=0,z=0){
  const bone=new T.Bone();
  bone.name='Bip01_'+name;bone.position.set(x,y,z);
  parent.add(bone);
  return bone;
}

// Solve two fixed-length bones in their common parent space. Project the
// preferred elbow/knee direction onto the plane normal to the end target.
function solve(upper,lower,target,pole){
  const first=-lower.position.y,second=-lower.children[0].position.y;
  a.subVectors(target,upper.position);
  const reach=clamp(a.length(),Math.abs(first-second)+.001,first+second-.0001);
  a.normalize();
  b.copy(pole).addScaledVector(a,-a.dot(pole)).normalize();
  const along=(first*first+reach*reach-second*second)/(2*reach);
  const height=Math.sqrt(Math.max(0,first*first-along*along));
  c.copy(a).multiplyScalar(along).addScaledVector(b,height);
  upper.quaternion.setFromUnitVectors(DOWN,c.normalize());
  c.copy(a).multiplyScalar(reach-along).addScaledVector(b,-height);
  lower.quaternion.setFromUnitVectors(DOWN,c.normalize())
    .premultiply(tmp.copy(upper.quaternion).invert());
}

function wrist(arm,target,rotation,rig,f,dt){
  if(f&&rig.acting.weight>.005){
    // Interpolating a high guard straight into a backswing can send the
    // wrist through its own shoulder. Arc forward across the vest instead.
    const w=rig.acting.weight
    const d=a.subVectors(target,arm.sh.position).length()
    if(d<.268&&a.z>-.064){
      const clearance=Math.sqrt(Math.max(0,.228*.228-a.x*a.x-a.y*a.y))
      target.z+=w*(1-smoothstep(d,.14,.267))*Math.max(0,clearance-a.z)
    }
    // Keep a continuous bend plane as the elbow comes down. The old
    // plane is projected onto the new wrist direction before damping.
    const axis=a.subVectors(target,arm.sh.position).normalize()
    b.copy(arm.pole).addScaledVector(axis,-axis.dot(arm.pole))
    if(b.lengthSq()>.0001)b.normalize()
    else b.set(arm.side,0,-.2)
    const prev=arm.bend
    prev.addScaledVector(axis,-axis.dot(prev))
    if(prev.lengthSq()>.002){
      prev.normalize()
      const arc=Math.atan2(axis.dot(c.crossVectors(prev,b)),clamp(prev.dot(b),-1,1))
      prev.applyAxisAngle(axis,clamp(arc,-dt*13.5,dt*13.5))
      arm.pole.copy(prev)
    }else prev.copy(b)
  }
  solve(arm.sh,arm.el,target,arm.pole);
  if(f)orientPalm(rig,arm,f,dt)
  tmp.copy(arm.sh.quaternion).multiply(arm.el.quaternion).invert();
  arm.hd.quaternion.copy(tmp).multiply(rotation);
}

export class OfficeRig {
  constructor(){
    this.root=new T.Group();this.root.name='sentinel';
    this.fox=new T.Group();this.root.add(this.fox);
    this.pelvis=joint(this.fox,'Pelvis',0,.95);
    this.spine=joint(this.pelvis,'Spine',0,.06);
    this.chest=joint(this.spine,'Spine2',0,.28);
    this.neck=joint(this.chest,'Neck',0,.22);
    this.head=joint(this.neck,'Head',0,.185,.031);
    joint(this.head,'Head_end',0,.118);
    this.bones=[this.pelvis,this.chest,this.neck];
    this.legs=[];this.arms=[];
    for(const side of [-1,1]){
      const k=side===1?'L_':'R_';
      const sh=joint(this.chest,k+'UpperArm',.180*side,.179);
      const el=joint(sh,k+'Forearm',0,-.32);
      const hd=joint(el,k+'Hand',0,-.29);
      const hip=joint(this.pelvis,k+'Thigh',side*.1,-.04);
      const knee=joint(hip,k+'Calf',0,-.42);
      const ankle=joint(knee,k+'Foot',0,-.40);
      joint(ankle,k+'Toe0',0,-.06,.14);
      this.arms.push({side,sh,el,hd,target:V(),pole:V(.6*side,-1,-.36),rotation:Q(),bend:V()});
      this.legs.push({side,hip,knee,ankle,target:V(),pole:V(.12*side,0,1),pitch:0,yaw:0});
      this.bones.push(sh,el,hd,hip,knee,ankle);
    }
    [this.legR,this.legL]=this.legs;
    [this.armR,this.armL]=this.arms;
    
    this.bones.push(this.head);
    this.skeleton=new T.Skeleton(this.bones,offsets.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z)));
    this.balance=new ActiveBalance()
    this.acting=new Performance()
    this.baseAction={time:0}
    this.reset()
  }
  reset(){
    this.move=this.motionSide=this.sprint=this.phase=0
    this.motionForward=1
    this.lastYaw=null
    this.stepped=false
    resetGait(this);resetInjury(this)
    this.acting.reset()
    for(const a of this.arms){a.contact=false;a.primed=false;a.bend.set(0,0,0);a.previous??=new T.Quaternion()}
    this.balance.reset();this.impact=null
  }
  strike(dir,heavy,lever,power=1,point){
    const {x,y,z}=dir
    const h={x,y,z,heavy,age:0,axe:true,power,gain:power*(heavy?1.2:.88),torque:.46*x-z*lever}
    if(point){
      registerHit(this,h,point)
      if(h.head)h.torque+=h.x*.135
    }
    this.impact=h
    this.balance.strike(h,lever,this.root.rotation.y)
  }
  pose(dt,t,speed,look,talk,recoil,id){
    // FPS Sentinel stepResponse envelopes. The shoulder catches the blow
    // first, then the neck, then the load reaches the hips and planted feet.
    this.balance.advance(dt)
    const q=this.balance.q,h=this.impact
    let pitch=q[0],roll=q[1],twist=q[2],nod=q[3],tip=q[4],sink=q[5],dx=q[6],dz=q[7]
    if(h&&h.age<.41){
      const u=h.age+=dt,v=u-.029
      const body=smoothstep(u,0,h.heavy?.078:.058)*(1-smoothstep(u,.086,.255))
        -.13*smoothstep(u,.18,.27)*(1-smoothstep(u,.27,.38))
      const neck=smoothstep(v,0,.049)*(1-smoothstep(v,.072,.205))
        -.19*smoothstep(v,.132,.222)*(1-smoothstep(v,.222,.34))
      const load=smoothstep(u,.025,h.heavy?.142:.11)*(1-smoothstep(u,.145,h.heavy?.405:.35))
      const bend=body*h.power*(h.heavy?1.28:1)
      roll-=.38*bend*h.x
      pitch+=bend*(.21*h.z-.3*h.y)
      twist+=bend*.47*h.torque
      tip-=neck*.18*h.x
      nod+=neck*.18*(.66*h.z-1.16*h.y)
      sink+=load*(h.leg?.18:h.heavy?.156:.064-.059*h.y)
      if(h.head){nod+=.14*neck*h.z;tip-=.14*neck*h.x}
      dx+=load*h.x*.091
      dz+=load*h.z*(h.heavy?.12:.074)
    }
    const heading=this.root.rotation.y
    const delta=heading-(this.lastYaw??heading)
    this.lastYaw=heading
    const turnRate=dt?Math.atan2(Math.sin(delta),Math.cos(delta))/dt:0
    const f=this.response?.active?this.response:null
    const capture=prepare(this,f,dt,speed)
    const response=f?.reaction,flight=response?.flight,airborne=!!flight&&!flight.landed
    if(response){
      sink=.18*sink+response.load
      dx*=.39;dz*=.39
      if(flight||response.times)capture.catching=false
      if(flight?.landed)catchFeet(this,flight)
    }
    let lateral=f?.lateral,forward=f?.forward,moved=dt*speed
    const root=this.root.position
    if(f&&this.stepped&&!f.tucked&&!airborne){
      const x=root.x-this.originX,z=root.z-this.originZ,distance=Math.hypot(x,z)
      // Distant actors share several simulation ticks per pose. Integrate
      // the actual displacement over that interval, not the last velocity.
      if(distance>.00001&&distance<.71){
        moved=distance/this.root.scale.y
        lateral=(x*Math.cos(heading)-z*Math.sin(heading))/distance
        forward=(x*Math.sin(heading)+z*Math.cos(heading))/distance
      }
    }
    this.originX=root.x;this.originZ=root.z;this.stepped=true
    stepClock(this,dt,{speed,capture,moved,turnRate,airborne,jumpPhase:flight?.phase,yawDelta:turnRate*dt,crouching:f?.sink>.28,
      moveSide:lateral,moveForward:forward})
    if(airborne)flightFeet(this,flight)
    if(f)act(this,capture,f,dt,t,speed)
    loadPose(this,f,airborne)
    const cycle=this.phase+.18,move=this.move,turn=clamp(this.pivot*.052,-.18,.18)
    const clip=capture?.body,acting=capture?.motion||0
    const run=capture?.step||0
    const yaw=.099*Math.cos(cycle-.38)*move*(1-run)-turn*.52+
       (capture?clamp(clip[2],-.196,.196)*acting*(.57+.43*run):0)
    const shift=Math.sin(t*1.38+id)*(1-move)
    const sideShift=this.injury.shift-.026*Math.sin(cycle)*move*(1-run)+.009*shift+.014*this.bank+
       (capture?clamp(clip[1]*.94,-.043,.043)*acting:0)
    const z=-.012*this.brake-(f?.sink||0)*.127
    const hit=Math.sin(recoil*Math.PI)
    let hipY=.951-.021*move-.013*move*Math.cos(2*cycle-1.67)
    if(run>.0001){
      const nominal=capture.runTake.source==='127_06'?.69:.8
      hipY+=(.922+clamp(capture.stride[0]-nominal,-.054,.051)*.86-hipY)*run
    }
    // A rolling pelvis shortens reach on the high hip. Account for the
    // rotated socket in all three axes before limiting the stance height.
    const sway=this.injury.roll+(capture?acting*clamp(clip[3]*.64,-.088,.088):0)
    const sn=Math.sin(sway),cs=Math.cos(sway),u=Math.sin(yaw),v=Math.cos(yaw)
    for(const leg of this.legs){
      footstep(this,leg)
      const across=leg.side*.1*cs+.04*sn
      const dx=leg.target.x-sideShift-across*v
      const dz=leg.target.z-z+across*u
      const drop=.04*cs-leg.side*.1*sn
      hipY=Math.min(hipY,drop+leg.target.y+Math.sqrt(Math.max(0,.816**2-dx*dx-dz*dz)))
    }
    const low=f?.sink||0
    // Mix the measured unloading and settle into the floor-safe crouch.
    const lowering=acting*low*(1-low)
    const dip=capture?clamp(clip[0]+.133-hipY+.46*low,-.08,.078):0
    // Seat the cloth at the bent knee. Leave space for the passing
    // shin on a crawl. Contact height is in unscaled skeleton metres.
    const down=.458+.004*(f?.tremor||0)+(.029+.009*(capture?.sustain||0))*(f?.flat||0)
    const y=hipY+(down-hipY)*low+2.41*lowering*dip
    // A kneeling shin cannot absorb a second downward impulse through
    // the floor. Transfer that part of the load to the trunk and shoulders.
    const loadY=clamp(sink+this.injury.dip,0,.225)*(1-.8*low)
    const compressed=loadY*smoothstep(low,.68,.975)
    this.pelvis.position.set(sideShift+clamp(dx,-.105,.105)*(1-.57*low),
      y-(loadY-compressed),z+clamp(dz,-.11,.11)*(1-.53*low))
    this.pelvis.rotation.set(0,yaw,sway)
    for(const leg of this.legs){
      if(f){
        braceFoot(f,leg,turn,capture)
        if(run>.01){
          const j=leg.side<0?24:45
          leg.pole.x+=clamp(capture.stride[j],-.19,.19)*run
          leg.pole.z+=clamp(capture.stride[j+2],-.46,.62)*run
        }
      }
      spareFoot(this,leg)
      leg.target.sub(this.pelvis.position).applyQuaternion(tmp.copy(this.pelvis.quaternion).invert())
      if(!f)leg.pole.set(leg.side*.18+turn,0,1)
      solve(leg.hip,leg.knee,leg.target,leg.pole)
      tmp.copy(this.pelvis.quaternion).multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert()
      leg.ankle.rotation.set(leg.pitch,leg.yaw,0,'YXZ')
      leg.ankle.quaternion.premultiply(tmp)
    }
    const breath=Math.sin(t*2.4+id),gesture=talk*(1-hit),beat=Math.sin(4*t+id)
    this.spine.rotation.set(.036+.047*gesture+.041*this.brake+clamp(pitch,-.32,.32),-yaw-turn*.29+clamp(twist,-.41,.41),.014*shift+clamp(roll,-.36,.36))
    this.chest.rotation.set(-.019+.012*breath-.041*hit,.053*Math.cos(cycle)*move+gesture*[.13,-.18,.069,.04][id],.014*breath)
    this.neck.rotation.set(.035*gesture+nod*.54,look*.24,tip*.57)
    this.head.rotation.set(.032*breath+gesture*(.063+.028*beat)+nod*.52,look*.76+.035*breath+twist*.29,.029*beat-.06*gesture+tip*.51)
    if(f){
      protect(this,f,cycle,t)
      capturedTorso(this,capture,f)
      if(response)reactionBody(this,f,response)
      if(compressed>0){
        this.spine.rotation.x+=compressed*(.83+.44*f.flat)
        this.chest.rotation.x+=compressed*.53
        this.head.rotation.x+=compressed*.55
      }
    }
    if(!airborne)recoilTorso(this)
    for(const arm of this.arms){
      const right=arm.side<0
      const swing=.171*move*Math.cos(cycle)*arm.side
      const carry=[.041,-.145,.45]
      const targets=right?[[.038,-.015,.44],[-.089,-.108,.452],[-.145,-.008,.487],[-.215,.038,.507]]:
        [[.208,-.218,.22],[.104,-.008,.436],[.248,-.365,.081],[.365,-.26,.121]]
      const dest=targets[id]
      arm.target.set(arm.side*.255,-.41+(right ? .069:0),.049+swing)
      if(right)arm.target.lerp(a.fromArray(carry),.34)
      arm.target.lerp(a.fromArray(dest),gesture)
      arm.target.y+=gesture*beat*.026+hit*(h?.heavy?.035:.093)+q[8]*arm.side*.16
      arm.target.x+=arm.side*(hit*.136)
      arm.pole.set(.63*arm.side,-1,-.38)
      arm.rotation.setFromEuler(euler.set(right?-.43-gesture*.65:-.14-gesture*(id===1?.92:.59),right?-.13:.05,arm.side*.1))
      if(f){
        a.copy(arm.target);b.copy(arm.pole)
        protectHand(f,arm,cycle,t,this)
        armCapture(capture,f,arm)
        if(capture.weight<1){
          arm.target.lerp(a,1-capture.weight)
          arm.pole.lerp(b,1-capture.weight)
        }
        if(response)reactionHand(arm,f,response)
      }
      if(!airborne)guardLimb(this,arm)
      wrist(arm,arm.target,arm.rotation,this,f,dt)
    }
  }
}
