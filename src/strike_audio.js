import {REEL,SEAL,CANOPY,GRID} from './weapons.js'
import {roomVoices} from './room_voices.js'
import {shiftCuts} from '../assets/foley/shift_cuts.js'
import {obstruction,sound} from './office_senses.js'
import {objectCuts} from '../assets/foley/object_cuts.js'
import {toolCuts} from '../assets/foley/tool_cuts.js'
import {cuts} from '../assets/foley/cuts.js'

// Sheets are mono for close positioning,
// the room is stereo. The manifest uses source frames, independent of device rate.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
import {hardFloor} from './floorplan.js'
const stone=p=>hardFloor(p.x,p.z)
const jitter=()=>.965+Math.random()*.07
const path=name=>new URL('../assets/foley/'+name+'.wav',import.meta.url)
const names=['foley','room','tools','objects','shift','ventilation']
let preload
function files(){
 return preload??=names.map(async name=>{
  try{
   const response=await fetch(path(name))
   if(!response.ok)throw Error(response.status)
   return await response.arrayBuffer()
  }catch(e){console.warn('办公室音频未载入',name,e);return null}
 })
}
function smooth(g,v,t,s=.023){g.cancelScheduledValues(t);g.setTargetAtTime(v,t,s)}

export function strikeBank(ctx,master){
 const voices=new Set(),last=new Map()
 const bed=ctx.createGain(),close=ctx.createGain(),world=ctx.createGain()
 for(const bus of [bed,close,world])bus.connect(master)
 let sheet,tools,objects,room,loop,active=false,enabled=true,lastImpact=-1
 let shift,vent,fan
 const roomTail=ctx.createGain(),hush=ctx.createGain()
 const profile={peak:0,played:0,dropped:0,decoded:0}
 hush.connect(master)
 // Two early, quiet reflections. All hits share the same delay lines.
 const cut=ctx.createBiquadFilter()
 cut.frequency.value=3420;cut.Q.value=-3
 roomTail.connect(cut)
 for(const side of [-1,1]){
  const delay=ctx.createDelay(.09),tap=ctx.createGain(),pan=ctx.createStereoPanner()
  delay.delayTime.value=side===1?.047:.026
  tap.gain.value=side===1?.053:.078;pan.pan.value=.63*side
  cut.connect(delay);delay.connect(tap);tap.connect(pan);pan.connect(master)
 }
 let roomGain=.085,fanGain=.024
 function startRoom(){
  if(!active||!enabled)return
  if(room&&!loop){
   loop=ctx.createBufferSource();loop.buffer=room;loop.loop=true;loop.connect(bed)
   bed.gain.value=0;smooth(bed.gain,roomGain,ctx.currentTime,.32);loop.start()
  }
  if(vent&&!fan){
   fan=ctx.createBufferSource();fan.buffer=vent;fan.loop=true;fan.connect(hush)
   hush.gain.value=0;smooth(hush.gain,fanGain,ctx.currentTime,.45);fan.start()
  }
 }
 function quiet(release){
  for(const [source,bus] of [[loop,bed],[fan,hush]])if(source){
   smooth(bus.gain,0,ctx.currentTime,release)
   source.stop(ctx.currentTime+5*release)
  }
  loop=fan=null
 }
 const ready=Promise.all(files().map(async(p,i)=>{
  const bytes=await p
  if(!bytes)return
  try{
   const data=await ctx.decodeAudioData(bytes.slice(0))
   profile.decoded++
   if(i===3)objects=data
   else if(i===4)shift=data
   else if(i===5){vent=data;startRoom()}
   else if(i===2)tools=data
   else if(i){room=data;startRoom()}
   else sheet=data
  }catch(e){console.warn('办公室音频解码失败',i,e)}
 }))
 function stop(v,release=.024){
  if(!voices.has(v))return
  const t=ctx.currentTime
  v.level.gain.setTargetAtTime(0,t,release/6)
  v.source.stop(t+release);voices.delete(v)
 }
 // Use a different take from the previous one. Ambience and distant steps
 // give up their voices before a foreground strike is ever dropped.
 function one(key,gain,rate=1,pan=0,delay=0,far=false,cutoff=0,sweep=0,follow=false){
  if(!enabled||gain<.002)return
  if(far&&voices.size>=12){profile.dropped++;return}
  if(voices.size>=20)stop([...voices].find(v=>v.far)||voices.values().next().value)
  const buffer=shiftCuts[key]?shift:objectCuts[key]?objects:toolCuts[key]?tools:sheet
  const list=shiftCuts[key]||objectCuts[key]||toolCuts[key]||cuts[key]
  if(!list||!buffer)return
  const n=list.length,prev=last.get(key)
  let i=Math.floor(Math.random()*(prev==null?n:n-1))
  if(n>1&&i>=prev)i++
  last.set(key,i)
  const offset=list[i][0]/32000,duration=list[i][1]/32000
  const source=ctx.createBufferSource(),level=ctx.createGain()
  const t=ctx.currentTime+delay
  source.buffer=buffer;source.playbackRate.value=rate
  level.gain.value=gain
  let out=source,lp,p
  if(cutoff||follow){
   lp=ctx.createBiquadFilter()
   lp.frequency.value=cutoff||16000;lp.Q.value=-3
   out.connect(lp);out=lp
  }
  if(pan||sweep||follow){
   p=ctx.createStereoPanner()
   p.pan.setValueAtTime(clamp(pan,-1,1),t)
   if(sweep)p.pan.linearRampToValueAtTime(sweep,t+duration*.76/rate)
   out.connect(p);out=p
  }
  out.connect(level);level.connect(far?world:close)
  if(follow||!far&&key!=='pulse')level.connect(roomTail)
  const v={source,level,far,key,start:t,seconds:duration/rate,rate,pan:p,lp}
  voices.add(v);profile.played++;profile.peak=Math.max(profile.peak,voices.size)
  source.onended=()=>{voices.delete(v);source.disconnect();lp?.disconnect();p?.disconnect();level.disconnect()}
  source.start(t,offset,duration)
  return v
 }
 function duck(strong){
  const now=ctx.currentTime
  world.gain.cancelScheduledValues(now)
  world.gain.setTargetAtTime(strong?.34:.56,now,.009)
  world.gain.setTargetAtTime(1,now+.078,strong?.17:.11)
 }
 function specialHit(d,rate,pan){
  const h=d.heavy
  if(d.weapon===REEL)one('hookSnap',h?.524:.391,rate*(h?.945:1.093),pan)
  if(d.weapon===SEAL){
   one('dieDown',h?.619:.50,rate*(h?.852:1.055),pan)
   one('forms',h?.178:.107,rate,pan,.054)
  }
  if(d.weapon===CANOPY)one(h?'ribCatch':'hard',h?.271:.263,rate*(h?.88:1.065),pan)
  if(d.weapon===GRID)one('contactArc',h?.531:.414,rate,pan,0,false,11800)
 }
 function play(event,d,file=false,pan=0){
  if(!enabled||!sheet)return
  const rate=jitter()
  switch(event){
   case 'equip':
    if(d.weapon>=REEL){
     one(['unlockTape','inkLock','clip','switchOn'][d.weapon-REEL],.317,rate,.25,.067)
     one('rustle',.17,rate,.31)
     if(d.weapon===GRID)one('whine',.123,1.15,.24,.088)
     break
    }
    one('flick',.15,rate*.89,.32)
    one(['','tap','hard','stick','line','mallet'][d.weapon],.125,rate*1.16,.28,.049,false,5100)
    break
   case 'tryTool':
    one(['tapeCast','inkLift','latchUp','whine'][d.weapon-REEL],.23,rate*1.06,.23)
    if(d.weapon===CANOPY)one('unfurl',.192,1.06,.12,.06)
    break
   case 'stowTool':
    one(['reel','inkLock','fold','staticPop'][d.weapon-REEL],.194,rate*1.14,.04)
    break
   case 'release':
    if(d.weapon===REEL)one('springRun',.19,rate*Math.min(1.81,1.005/d.duration),-.02,0,false,8300,.23)
    else if(d.weapon===SEAL&&d.contact)one('dieUp',d.heavy?.264:.218,rate,.14)
    else if(d.weapon===CANOPY&&d.heavy)one('clothAir',.238,rate,.21,0,false,0,-.23)
    break
   case 'seat':
    if(d.weapon===REEL)one('hookHome',.261,rate,.245)
    if(d.weapon===CANOPY)one('ribLock',.226,rate,.16)
    break
   case 'toolObject':
    specialHit(d,rate,pan);break
   case 'swing':{
    if(d.weapon>=REEL){
     const h=d.heavy
     one(h?'arc':'flick',h?.203:.156,rate*(h?1.04:1.21),.35,0,false,0,-.14)
     if(d.weapon===REEL)one('tapeCast',.318,h?1.32:1.56,.26,0,false,0,-.06)
     if(d.weapon===SEAL)one('inkLift',.26,rate,.24)
     if(d.weapon===CANOPY){
      one('latchUp',h?.265:.17,h?.96:1.37,.13)
      if(h)one('unfurl',.547,.961,.15,.049,false,0,-.21)
     }
     if(d.weapon===GRID&&h)one('whine',.088,1.13,.22)
     break
    }
    if(tools&&d.weapon>=3){
     const jab=d.weapon===3&&!d.heavy,bat=d.weapon===4
     const side=bat?(d.heavy?.58:.53):jab?.09:.23
     const sound=bat?'sweep':d.weapon===5?'heave':jab?'jab':'whip'
     one(sound,d.heavy?.358:.255,rate*(d.heavy?.94:jab?1:1.33),side,0,false,0,bat?-side:0)
     break
    }
    const side=d.heavy?.18:-d.side*.34
    if(d.weapon===2)one('hard',.082,1.31*rate,side,.016,false,9300)
    one(d.heavy?'arc':'flick',d.heavy?.41:.305,rate*(d.weapon===2?1.05:1),side,0,false,0,-side)
    break
   }
   case 'throwHit':{
    duck(d.heavy||d.finish)
    one(d.kind==='papers'?'folder':'drive',d.heavy?.57:.34,rate*.85,pan,0,false,3100)
    one('clothHit',d.heavy?.38:.235,rate*.94,pan,.005,false,4700)
    one('rustle',.141,rate,pan,.035)
    break
   }
   case 'anatomy':{
    const z=d.zone,g=d.heavy?.215:.143
    if(z==='foot'||z==='shin'||z==='knee')one('kneeDown',g,rate*(z==='foot'?1.25:1.04),pan,.027,false,3700)
    else if(z==='abdomen'||z==='pelvis'||z==='chest')one('weight',g,rate*.87,pan,.022,false,2150)
    else if(z)one('suitSnap',g*.8,rate*(z==='head'?1.27:1.11),pan,.014,false,6100)
    if(d.grounded)one('rustle',g,rate*.79,pan,.051,false,3100)
    break
   }
   case 'hit':case 'finish':{
    const finish=event==='finish',heavy=d.heavy,steel=d.weapon===2
    duck(heavy||finish)
    const custom=tools&&d.weapon>=3
    if(d.weapon>=REEL)specialHit(d,rate,pan)
    else if(custom){
     const sound=[['stick','chop'],['line','homer'],['mallet','slam']][d.weapon-3][+heavy]
     one(sound,file?.44:heavy?.69:.54,rate,pan)
    }
    if(file){
     one('folder',.67,rate*.93,pan)
     one(finish?'scatter':'page',finish?.53:.28,rate,pan,.034)
    }else if(d.weapon>=REEL){
     // Keep the close tool transient intact. Fabric, compression and
     // cloth movement have different timings and masses for each hit.
     const gain=(heavy?[.291,.476,.417,.264]:[.235,.302,.424,.193])[d.weapon-REEL]
     one('suitSnap',gain,rate*(heavy?.88:1.013),pan,.002,false,6900)
     if(d.weapon===REEL)one('clothAir',heavy?.169:.117,rate*1.27,pan,.052,false,5800)
     if(d.weapon===SEAL)one('kneeDown',heavy?.302:.157,rate*(heavy?.823:.99),pan,.064,false,2400)
     if(d.weapon===CANOPY){
      if(heavy)one('clothAir',.228,rate*1.26,pan,.013,false,5200)
      else one('weight',.346,rate*1.08,pan,.016,false,3900)
     }
     if(finish&&d.weapon!==GRID)one('weight',.208,rate,pan,.019,false,2400)
    }else{
     if(!custom)one(steel?(heavy?'force':'steel'):(heavy?'drive':'tap'),heavy?.61:.49,rate,pan)
     const dense=d.weapon>=4
     // Separate tool contact, compressed garment and the low body impulse.
     // Landing noise is dispatched later by the physical contacts.
     one('clothHit',heavy?.376:dense?.314:.219,rate*(dense?.89:.986),pan,.004,false,5600)
     one('rustle',heavy?.157:.098,rate*1.182,pan,.033,false,7200)
     if(steel)one('steelRing',.163,rate*1.23,pan,.018,false,5800)
     if(d.weapon===3||d.weapon===4)one('handle',.188,rate*.884,pan,.008,false,4800)
     if(heavy||finish)one('weightHit',finish?.341:.249,rate*.962,pan,.031,false,2250)

    }
    break
   }
   case 'ping':one('notice',.21,1,.16);break
   case 'handout':one('page',.25,rate,pan);one('folder',.14,.94,pan,.18);break
   case 'tickets':one('page',.19,rate,-.14);break
   case 'ruler':one('hard',.13,1.28,.21);break
   case 'watch':one('click',.084,.89,-.23);break
   case 'pulse':one('pulse',.34,rate);break
   case 'break':duck(true);one('surge',.79);break
   case 'upgrade':one('latch',.27,1.22,.19,.11);one('hard',.12,1.25,.21,.19);break
   case 'unlock':one('latch',.3,.86,0,.22);one('bell',.094,1,0,.35,false,4200);break
   case 'stamp':one('click',.19,.78,0,.045);one('bell',.095,1.33,0,.086,false,5300);break
   case 'ding':one('bell',.132,.82,0,0,false,4600);break
   case 'end':
    for(const v of voices)stop(v,.064)
    quiet(.46)
    active=false
    one('click',.28,.87,.2);one('bell',.15,.85,0,.1,false,4800);one('door',.25,1,0,.62)
    break
  }
  return true
 }
 function fall(kind,speed,pan=0,range=1,minor=false){
  if(!enabled||!sheet||range>12)return
  const now=ctx.currentTime
  if(now-lastImpact<.07)return
  lastImpact=now
  const g=clamp(speed*.156,.12,.81)*(minor?.71:1)/(1+.22*Math.max(0,range-1.5))
  const chair=kind.startsWith('chair'),wood=['desk','drawer','cabinet'].includes(kind)
  const soft=kind==='sofa'||kind==='floor'||kind==='divider'
  one('weight',g*(soft?1.02:.71),jitter()*(minor?1.14:.96),pan)
  if(!soft)one(chair?'chair':wood?'wood':kind==='wall'?'wall':'hard',g*.69,jitter(),pan,.008)
 }
 // Collision events from adjacent solver steps share a short per-material
 // gate. Keep the first attack and let glass tails ring out over the room.
 const recent=new Map()
 let count=0,group=-1
 function object(key,pan,distance,energy,occluded,rate=1){
  if(!enabled||!active||distance>18)return
  const t=ctx.currentTime
  if(t-group>.052){group=t;count=0}
  if(t-(recent.get(key)??-1)<.078||count>=5)return
  recent.set(key,t);count++
  const far=distance>5
  const gain=clamp(energy,.045,1.18)*(occluded?.28:1)/(1+.22*Math.max(0,distance-1.55))
  one(key,gain,rate*jitter(),pan,Math.min(.04,distance/343),far,occluded?1350:far?5400:0)
 }
 function reset(){
  recent.clear();count=0;group=-1
  active=false
  for(const v of voices)stop(v)
  last.clear();lastImpact=-1
  smooth(world.gain,1,ctx.currentTime,.02)
  quiet(.018)
 }
 return {object,play,fall,reset,ready,one,stop,profile,alive:v=>voices.has(v),get occupied(){return voices.size},
  start(){active=true;startRoom()},
  enable(value){enabled=value;if(!value){for(const v of voices)stop(v)}else startRoom()},
  ambience(gain,air){
   if(fanGain!==air){fanGain=air;smooth(hush.gain,air,ctx.currentTime,.42)}
   if(roomGain!==gain){roomGain=gain;smooth(bed.gain,gain,ctx.currentTime,.23)}
  }
 }
}

export function effects(camera,team,chief){
 files()
 let ctx,bank,master,muted=false,active=false
 let soundscape,action='',held=false
 const actors=[...team.people,chief]
 const impactPoint=camera.position.clone()
 let lastLand=-2,lastSlide=-2
 // Read the joint position at the event. A hit can move several metres
 // before the next crackle or the shoes reach the floor.
 function response(event,a,strength){
  if(!active||muted||!bank||!soundscape)return
  const now=ctx.currentTime
  if(event==='discharge'||event==='relay'){
   if(a.rig.dying)impactPoint.copy(a.rig.ragdoll.chest.p)
   else a.rig.chest.getWorldPosition(impactPoint)
   const link=event==='relay'
   const gain=link?.289/(.73+.39*strength):.436*strength
   soundscape.at('arcBeat',impactPoint,gain,jitter()*(link?1+.064*strength:1),false)
   return
  }
  const p=impactPoint.copy(a.p)
  p.y+=.087
  const hard=stone(p)
  if(event==='touchdown'){
   if(now-lastLand<.058)return
   lastLand=now
   const gain=clamp(strength*.156,.207,.754)
   soundscape.at('soleDown',p,gain,jitter()*(hard?1.087:.944),false)
   soundscape.at(hard?'heel':'suitSnap',p,gain*(hard?.752:.523),jitter(),false,hard?0:.022)
  }else if(event==='brace'&&now-lastSlide>.129){
   lastSlide=now
   soundscape.at(hard?'scuff':'soleSlide',p,.256*strength,jitter()*1.13,false)
  }
 }
 function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext({latencyHint:'interactive'})
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-10;limiter.knee.value=7;limiter.ratio.value=4
   limiter.attack.value=.003;limiter.release.value=.14
   master=ctx.createGain();master.gain.value=muted?0:.84
   master.connect(limiter);limiter.connect(ctx.destination)
   bank=strikeBank(ctx,master);soundscape=roomVoices(camera,ctx,bank)
  }
  if(!document.hidden&&ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  if(document.hidden)ctx.suspend().catch(()=>{})
  else if(active)unlock()
 })
 function bearing(p){
  const x=p.x-camera.position.x,z=p.z-camera.position.z,yaw=camera.rotation.y
  return .79*(x*Math.cos(yaw)-z*Math.sin(yaw))/Math.max(.88,Math.hypot(x,z))
 }
 function tick(dt,d,hands){
  if(!bank||!active||muted||!dt)return
  const eye=camera.position
  soundscape.tick(dt,d,actors)
  bank.ambience(d.alerted?.021:d.stage==='talk'?.043:stone(eye)?.062:.086,d.alerted?.096:.031)
  const up=hands.phase>=(hands.action==='watch'?.22:.36)
  if(up!==held&&!d.armed)bank.play(up?hands.action:action)
  held=up;action=hands.action
 }
 function play(event,d,file,point){
  if(event==='end')active=false
  if(!muted)bank?.play(event,d,file,point?bearing(point):0)
  else if(event==='end')bank?.reset()
 }
 return {unlock,tick,play,response,
  get profile(){return bank?{...bank.profile,occupied:bank.occupied,muted}:null},
  dialogue(a,name){if(active&&!muted)soundscape?.dialogue(a,name)},
  interrupt(a){soundscape?.interrupt(a)},
  tell(a,code){if(active&&!muted)return soundscape?.tell(a,code)},
  breath(a,q){if(active&&!muted)soundscape?.breath(a,q)},
  travel(m){if(active&&!muted)soundscape?.movement(m)},
  prop(key,point,energy,rate){
   if(!bank||muted||!active)return
   const distance=camera.position.distanceTo(point)
   bank.object(key,bearing(point),distance,energy,distance>2&&obstruction(camera.position.x,camera.position.y,camera.position.z,point.x,point.y,point.z,sound)>.4,rate)
  },
  start(){active=true;bank?.start()},
  fall(kind,speed,p,bone){
   if(!p||!bank||muted)return
   bank.fall(kind==='floor'&&stone(p)?'stone':kind,speed,bearing(p),camera.position.distanceTo(p),/Hand|Foot|Forearm/.test(bone))
  },
  reset(){lastLand=lastSlide=-2;active=held=false;soundscape?.reset();action='';bank?.reset()},
  toggle(){
   muted=!muted
   if(master){smooth(master.gain,muted?0:.84,ctx.currentTime,.01);bank.enable(!muted)}
   soundscape?.reset()
   for(const a of actors)a.fear.speech=a.fear.speak=0
   return muted
  }
 }
}
