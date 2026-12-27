// This director only places sounds in the listener's space. Hearing and
// reactions run in the simulation independently of mute / audio availability.
import * as T from 'three'
import {hardFloor} from './floorplan.js'
import {REEL,GRID,CANOPY,SEAL} from './weapons.js'
import {obstruction,sound} from './office_senses.js'
import {lip} from '../assets/foley/shift_cuts.js'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const rand=(lo,hi)=>lo+Math.random()*(hi-lo)
// Production recordings by character. The first sound after contact is
// physical and short. Save words for warning, being found and intervention.
const takes=[
 {hit:['yelp','sore'],short:['catch','breath'],warn:['warn','fear'],hear:['say06'],found:['found','back','fear'],hush:['hush','say05'],calm:['found'],work:['say09']},
 {hit:['yelp','sore'],short:['start','catch'],warn:['warn','calm'],hear:['say15'],found:['back','calm'],hush:['hush','say16'],calm:['calm','back'],work:['say19']},
 {hit:['start','yelp'],short:['sore','breath'],warn:['warn','fear'],hear:['say25'],found:['fear','calm'],hush:['hush','say26','say27'],calm:['calm','say23'],work:['say29']},
 {hit:['yelp','start'],short:['catch','sore','say30'],warn:['warn','fear'],hear:['breath','say37'],found:['found','fear','back'],hush:['hush','say37'],calm:['found'],work:['say39']}
]
// One column per voice. Compression forces the air out, a sudden tug
// catches a breath, and a shock interrupts speech. Keep the original
// performer, including on the second hit of a combo.
const efforts={
 tug:[['catch','yelp','sore'],['catch','start','sore'],['sore','start','yelp'],['sore','start','catch']],
 press:[['sore','breath','catch'],['start','sore','yelp'],['yelp','sore','start'],['start','yelp','sore']],
 lift:[['yelp','catch','sore'],['yelp','start','catch'],['start','yelp','sore'],['start','catch','yelp']],
 spark:[['catch','yelp','breath'],['yelp','start','catch'],['start','yelp','sore'],['start','sore','catch']]
}
function profile(a){
 const face=a.face??a.id
 return face===1&&a.id%2===0?3:face===3?1:face
}
function level(p,camera){
 const pos=camera.position
 const x=p.x-pos.x,z=p.z-pos.z,dist=Math.hypot(x,z),yaw=camera.rotation.y
 const sin=Math.sin(yaw),cos=Math.cos(yaw),r=Math.max(.78,dist)
 const back=Math.max(0,(x*sin+z*cos)/r)
 const muffled=dist>.76?obstruction(pos.x,pos.y,pos.z,p.x,p.y,p.z,sound):0
 return {distance:dist,pan:.924*(x*cos-z*sin)/r,
  gain:(1-.84*muffled)*(1-.16*back)/(1+.198*Math.max(0,dist-1.25)**1.23),
  cutoff:clamp(15100/(1+dist*.11+3.14*back+10.4*muffled),740,15000)}
}
const voicePoint=new T.Vector3()
function head(a){
 // Include the horizontal reach of a bowed head and any ragdoll movement.
 return a.rig.head.getWorldPosition(voicePoint)
}
export function roomVoices(camera,ctx,bank){
 let lastWords=-5,lastHurt=-1,nextBreath=0,nextFoot=0,stepSide=1,nextType=.25,nextOffice=2.6,nextWork=3.7,refresh=0
 const last=new Map(),actors=new Map()
 // Retain one take index across restarts, never a source node or actor.
 const lastEffort=[]
 let focusUntil=0
 const points=[[-2.4,6.47],[-3.5,-4.6],[-1.2,14.4],[-1.9,-13.1],[6.6,5.6],[-5.5,1.6]]
 function reset(){
  for(const [a,v] of actors){bank.stop(v);a.fear.speech=a.fear.speak=a.fear.exhale=0}
  last.clear();actors.clear();focusUntil=0;lastWords=-5;lastHurt=-1;nextBreath=nextFoot=refresh=0
  generation++;afterPalm=afterKnee=afterRustle=candidate.score=0
  nextType=.25;nextOffice=2.6;nextWork=3.7
 }
 function at(key,p,volume,rate=1,soft=true,wait=0){
  const levelAt=level(p,camera)
  const {distance,gain,pan,cutoff}=levelAt
  if(distance>17.9||volume*gain<.014)return
  return bank.one(key,volume*gain,rate,pan,wait+distance/343,soft,cutoff)
 }
 function pick(id,code,character,heavy){
  const pool=takes[id][code],n=pool.length
  const key=id+'-'+code,old=last.get(key)
  let i=heavy?0:Math.floor(Math.random()*n)
  if(n>1&&(pool[i]===old||pool[i]===character.previous)){
   i=(i+1+Math.floor(Math.random()*(n-1)))%n
  }
  const take=pool[i]
  last.set(key,take);character.previous=take
  return take.startsWith('say')?take:'live'+id+take
 }
 function exert(id,q,rec,quick){
  const shape=q.id===REEL?'tug':q.id===GRID?'spark':q.id===CANOPY&&q.heavy?'lift':'press'
  const pool=efforts[shape][id]
  // A second blow cuts off the first vowel with a shorter exhalation.
  let i=quick?(id===0?pool.indexOf('catch'):pool.indexOf('start')):Math.random()<.69?0:1
  for(let n=0;n<2&&(pool[i]===lastEffort[id]||pool[i]===rec.previous);n++)i=(i+1)%pool.length
  lastEffort[id]=rec.previous=pool[i]
  return 'live'+id+pool[i]
 }
 function speak(a,name,vol,pos,delay,effort=false){
  const prev=actors.get(a)
  if(prev){bank.stop(prev,.033);actors.delete(a)}
  const id=profile(a)
  const rate=1+(id===1?-.008:id===2?.004:0)+.009*((a.id%5)-2)+rand(-.009,.009)
  const {distance,gain,pan,cutoff}=pos
  const voice=bank.one(name,vol*gain,rate,pan,distance/343+delay,false,cutoff,0,true)
  if(!voice)return 0
  voice.strength=vol;voice.effort=effort
  actors.set(a,voice)
  const f=a.fear
  f.speak=f.lip=voice.seconds+delay+distance/343
  return f.speak
 }
 // Scripted dialogue occupies only one foreground voice. Interrupting the
 // director must not also silence footsteps or the first startled reaction.
 function interrupt(a){
  const v=actors.get(a)
  if(!v?.dialogue)return
  bank.stop(v,.057);actors.delete(a)
  a.fear.speech=a.fear.speak=a.fear.exhale=0
 }
 function dialogue(a,name){
  const length=speak(a,name,.72,level(head(a),camera),.04)
  if(length)actors.get(a).dialogue=true
 }
 function tell(a,code){
  const t=ctx.currentTime,id=profile(a),f=a.fear
  const hit=code==='hurt',near=code==='hush'||code==='hear',calm=code==='calm'
  const l=level(head(a),camera),dist=l.distance
  if(dist>(near?8.6:hit?17:13)||l.gain<(near?.146:.094))return 0
  const rec=record(a)
  const quick=hit&&t-rec.lastCry<1.18
  const strong=!!a.rig.impact?.heavy
  if(hit){
   if(t-lastHurt<.089){
    // Only one close cry for a fan or chain. Stop any interrupted line
    // on the secondary body, even though it will not add another cry.
    if(f.reaction?.id>=REEL&&actors.has(a)){
     bank.stop(actors.get(a),.036);actors.delete(a)
     f.speech=f.exhale=0
    }
    return 0
   }
   rec.lastCry=t;lastHurt=t
  }else{
   if(t-lastHurt<(calm?.35:.59)||t-lastWords<(calm?.73:near?1.83:1.42))return 0
   // A worker across a wall must not consume the foreground warning slot.
   if(code==='warn'&&(l.gain<.195||dist>8.65))return 0
   if(t<rec.quietUntil)return 0
  }
  const key=hit?quick||(!strong&&Math.random()<.217)?'short':'hit':code
  const q=hit&&f.reaction?.id>=REEL?f.reaction:null
  const name=q?exert(id,q,rec,quick):pick(id,key,rec,strong&&!quick)
  const vol=hit?(quick?.525:strong?.696:.634):calm?.641:code==='work'?.254:code==='hush'?.303:near?.298:.513
  const delay=q?(quick?.047:q.id===GRID?.114:q.id===CANOPY&&q.heavy?.096:.079):
    hit?(quick?.022:.048):rand(.028,.095)
  if(q)focusUntil=t+(q.flight?.98:q.id===GRID?.867:.72)
  const scale=q?(q.id===GRID?.61:q.id===SEAL?.73:q.id===REEL?.65:.72):!hit&&t<focusUntil?.65:1
  const length=speak(a,name,vol*scale,l,delay)
  if(length){
   rec.quietUntil=t+length+(hit?.17:.84)
   if(hit)f.lastVocal=t
   else lastWords=t
   if(!near)nextBreath=t+Math.min(length,.67)
  }
  return length
 }
 function breath(a,quiet){
  const now=ctx.currentTime,rec=record(a),f=a.fear
  if(now<nextBreath||f.speak>.001||now<rec.quietUntil||now-rec.lastBreath<1.78)return
  const l=level(head(a),camera)
  if(l.distance>(quiet?6.8:8.5)||l.gain<.194)return
  const type=rec.lastType==='pant'?'breath':rec.lastType==='breath'?'pant':
    quiet&&(a.id%3===0||Math.random()<.48)?'breath':'pant'
  const key='live'+profile(a)+type
  if(!speak(a,key,quiet?.174:.294,l,.019,true))return
  rec.lastType=type;rec.lastBreath=now
  nextBreath=now+rand(.72,1.29)
 }
 // Nearby shoe, knee and hand contacts take priority. All candidates are
 // taken from the same pose just solved by IK. No playback-clock gait.
 const contacts=new WeakMap(),socket=new T.Vector3()
 let generation=0,afterRustle=0,afterPalm=0,afterKnee=0
 const candidate={score:0}
 function record(a){
  let c=contacts.get(a)
  if(!c||c.generation!==generation){
   c={generation,x:a.p.x,z:a.p.z,mask:3,palms:0,knee:false,running:0,
    quietUntil:-2,lastCry:-10,lastBreath:-5,nextFoot:-1,effort:0}
   contacts.set(a,c)
  }
  return c
 }
 function shoe(a,bone,fast,turn){
  const now=ctx.currentTime
  const rec=record(a)
  bone.getWorldPosition(socket)
  const dist=socket.distanceTo(camera.position)
  if(now<rec.nextFoot||dist>=12.5)return
  const score=(1+.31*fast)/(1+.34*dist*dist)
  if(score<candidate.score)return
  Object.assign(candidate,{score,rec,fast,turn,dist,x:socket.x,y:socket.y,z:socket.z})
 }
 function commit(){
  if(!candidate.score)return
  const {fast,turn,rec,dist}=candidate
  candidate.score=0
  const now=ctx.currentTime
  if(now<nextFoot&&dist>2.8)return
  const tile=hardFloor(candidate.x,candidate.z)
  const key=tile?'heel':turn?'carpetTurn':fast>.64?'footDrive':'footLight'
  const rate=rand(.946,1.064)
  const v=at(key,candidate,turn?.202:.219+.146*fast,rate,dist>4.2)
  if(!v)return
  nextFoot=now+(dist>5.8?.087:.071)
  rec.nextFoot=now+.135
 }
 function steps(a,now){
  const c=record(a),p=a.p,r=a.rig,f=a.fear
  const shift=Math.hypot(c.x-p.x,c.z-p.z)
  c.x=p.x;c.z=p.z
  const [right,left]=r.legs
  const mask=Number(right.down)+2*Number(left.down),landing=mask&~c.mask
  const palms=Number(!!r.armR.contact)+2*Number(!!r.armL.contact),touch=palms&~c.palms
  const leap=f.run>.48&&c.running<=.48
  const brake=f.run<.24&&c.running>=.24
  c.running=f.run;c.mask=mask;c.palms=palms
  if(!a.root.visible||r.dying||shift>.6)return
  const flight=f.reaction?.flight
  if(flight&&(!flight.landed||flight.clock-flight.landed<.26))return
  const range=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)
  if(range>12.8)return
  const pivot=shift<.002&&Math.abs(r.pivot)>.56
  if(landing&&(shift>.00015||pivot)&&f.sink<.51&&!f.tucked)
   shoe(a,(landing&1?right:left).ankle,f.run,pivot)
  if(!f.active||range>9.1)return
  if((leap||brake)&&now>afterRustle){
   if(at(brake?'carpetTurn':'suitMove',p,brake?.166:.149,rand(.908,1.11)))
    afterRustle=now+.324
  }
  if(f.run>.58&&f.age>.78&&range<7.2&&now>c.effort){
   c.effort=now+rand(1.61,2.9)
   breath(a,false)
  }
  if(f.sink<.27)c.knee=false
  else if(!c.knee){
   const lower=right.knee.getWorldPosition(socket).y<.138?right:left
   lower.knee.getWorldPosition(socket)
   if(socket.y<.138){
    c.knee=true
    if(now>afterKnee&&at('kneeDown',socket,.251,rand(.94,1.06)))afterKnee=now+.164
   }
  }
  if(f.flat>.87&&touch&&now>afterPalm){
   const arm=touch&1?r.armR:r.armL
   arm.hd.getWorldPosition(socket)
   if(at('handDown',socket,.176,rand(.924,1.11))){
    afterPalm=now+.139
    if(now>afterRustle&&range<5.3){
     at('sleeve',socket,.086,rand(.97,1.05),true,.063)
     afterRustle=now+.51
    }
   }
  }
 }
 function movement(m){
  const tile=hardFloor(camera.position.x,camera.position.z)
  if(m.step){
   stepSide*=-1
   const pan=stepSide*.112
   bank.one(tile?'stone':'carpet',.214*m.step,rand(.944,1.037),pan)
   if(m.step>1.16)bank.one(tile?'heel':'scuff',.142,rand(1.01,1.13),pan,.018,false,5200)
  }
  if(m.takeoff){
   bank.one(tile?'heel':'scuff',.24,1.047,.113)
   bank.one('rustle',.12,1.24,-.08,.033,false,5200)
  }
  if(m.land){
   bank.one(tile?'stone':'carpet',.358*m.land,.948,-.1)
   bank.one(tile?'heel':'scuff',.31*m.land,.877,.112,.063)
   bank.one('drop',.278*m.land,1.24,0,.009)
  }
 }
 function tick(dt,d,people){
  // Update moving voices in world space. The sample envelope advances on
  // the audio clock, so hit-stop cannot drift apart from the jaw animation.
  const now=ctx.currentTime,sync=now>=refresh
  if(sync)refresh=now+.044
  for(const [a,v] of actors){
   const f=a.fear
   if(!bank.alive(v)||!a.root.visible){
    if(!a.root.visible)bank.stop(v)
    f.speech=f.speak=f.exhale=0;actors.delete(a);continue
   }
   const env=lip[v.key],u=(now-v.start)*v.rate*40
   if(env&&u>=0){
    const i=Math.floor(u)
    f.speech=((env[i]||0)*(1-u+i)+(env[i+1]||0)*(u-i))/255
   }else f.speech=0
   f.exhale=v.effort?f.speech:0
   if(v.effort)f.speech*=.43
   f.speak=Math.max(0,v.start+v.seconds-now)
   if(sync){
    const l=level(head(a),camera)
    v.pan.pan.setTargetAtTime(clamp(l.pan,-1,1),now,.033)
    v.level.gain.setTargetAtTime(l.gain*v.strength,now,.036)
    v.lp.frequency.setTargetAtTime(l.cutoff,now,.04)
   }
  }
  for(const a of people)steps(a,now)
  commit()
  if(d.alerted)return
  if((nextType-=dt)<0){
   const p=camera.position
   const close=points.filter(([x,z])=>Math.hypot(p.x-x,p.z-z)<10)
   if(close.length){
    const [x,z]=close[Math.floor(Math.random()*close.length)]
    at(Math.random()<.655?'type':'keys',{x,y:.78,z},.118,rand(.96,1.095))
   }
   nextType=rand(1.18,3.44)
  }
  if((nextOffice-=dt)<0){
   const printer=camera.position.x>6&&camera.position.z<-1
   at(printer?'printer':'fileSlide',printer?{x:18.93,y:.94,z:-8.52}:{x:-.92,y:.85,z:5.8},.176,rand(.96,1.04))
   nextOffice=rand(4.7,8.3)
  }
  if((nextWork-=dt)<0){
   if(d.stage==='leave'&&d.age>4&&camera.position.z> -8){
    const a=people.filter(a=>a.extra&&a.p.distanceToSquared(camera.position)<48&&!a.fear.active)
    if(a.length)tell(a[Math.floor(Math.random()*a.length)],'work')
   }
   nextWork=rand(7.8,13.5)
  }
 }
 return {reset,at,tell,tick,movement,breath,dialogue,interrupt}
}
