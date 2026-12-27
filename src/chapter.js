import {specialContacts} from './special_contacts.js'
import {signatureFX} from './signature_fx.js'
import {officePanic} from './panic.js'
import {followUp} from './follow_up.js'
import {bodyReach,clearReach} from './body_reach.js'
import {timecard} from './rush.js'
import {interaction} from './interaction.js'
import {kit,rack,practiceGoal,perks,stats,reachFor,lastTool,REEL,SEAL,CANOPY,GRID} from './weapons.js'
import {advanceBacks,resetBacks} from './recliner.js'
import {connect,stroke,track} from './ruler_motion.js'
import * as T from 'three'
import {m} from './build.js'
import {drawClock} from './graphics.js'
import {drawPhone} from './stationery.js'
import {effects} from './strike_audio.js'
import {paperwork} from './impact.js'
import {briefs,taunt,advanceClock,delivery} from './opening.js'

const slots=['17:57','17:58','17:59','18:00']
const $=id=>document.getElementById(id)
function put(id,str){const el=$(id);if(el.textContent!==str)el.textContent=str}
function show(id,b){const el=$(id);if(el.hidden===b)el.hidden=!b}
const defaults=()=>({
 toolHelp:0,inspect:0,inspectBlend:0,marked:false,mastered:false,departed:false,answer:false,hunt:false,quick:false,alerted:false,huntTime:0,clue:'',broadcast:0,leftPeople:18,settle:0,
 free:false,timed:false,running:false,left:60,stamps:0,carry:'',pickup:0,throwPhase:0,drop:0,
 chain:0,record:0,bill:0,remaining:0,tag:'',stage:'ready',age:0,seconds:0,count:0,rage:0,armed:false,draw:0,level:1,xp:0,
 swing:0,duration:0,contact:false,weapon:1,practice:kit.map(()=>0),power:1,damage:1,next:0,swap:0,aimX:0,aimY:0,kick:0,finish:false,heavy:false,out:0,recoil:0,side:1,nod:0,hp:3,index:0,canHit:false,
 followUps:0,hits:0,misses:0,colleagues:0,visits:0,target:'',speaker:'',range:0,caption:'',objective:'',progress:0
})
export function chapter(scene,camera,controls,hands,chief,canvas,team){
 const d=defaults(),fx=effects(camera,team,chief),files=paperwork(scene)
 const forward=new T.Vector3(),delta=new T.Vector3(),target=new T.Vector3()
 const hud=$('story'),aside=document.querySelector('aside')
 const updateRack=rack(hud),punch=timecard()
 let lastChain=-1
 const office=interaction(d,camera,hands,team,chief,fx,thrown,award,(p,r)=>panic.noise(p,r))
 const panic=officePanic(scene,team,chief,camera,d,fx)
 const totalPeople=panic.people.length
 const special=specialContacts(camera,panic.people,chief,d)
 const lowMotion=matchMedia('(prefers-reduced-motion: reduce)')
 const signatures=signatureFX(scene,camera,lowMotion,special.seals)
 const primary=()=>d.canHit?(selected||(d.stage==='boss'?chief:null)):null
 const handling=$('handling'),chain=$('chain')
 const marks={monitor:['液晶报废',160],cup:['咖啡自由',90],tumbler:['落地开花',100],
  pane:['破窗而出',220],keyboard:['告别加班',120],papers:['撤回需求',80],chair:['工位漂移',130],
  throw:['隔空投递',220],sweep:['全垒打',320],strike:['请先排队',130],bump:['工位碰撞',180],gust:['逆风清场',300],arc:['集体跳闸',320]}
 function award(kind,reason){
  const [name,points]=marks[kind]
  d.chain++;d.record=Math.max(d.chain,d.record);d.remaining=4.2
  const factor=Math.min(5,1+(d.chain-1)*.25)
  d.tag=(reason==='collision'?'连锁 · ':'')+name
  d.bill+=Math.round(points*factor)
 }
 let selected=null,attending=null
 let t=0,minute=-1,toast=0,message=0,pulse=0,freeze=0,reply=false,shake=0,queued=null
 const reduced=lowMotion.matches
 function stage(name){
  d.stage=name;d.age=0;d.nod=0;d.caption='';d.canHit=false;d.answer=false;reply=false
  hud.dataset.stage=name
  if(name==='ready'||name==='end')hud.classList.remove('cinema')
 }
 function clock(){
  const next=Math.floor(d.seconds/60)
  if(next===minute)return
  minute=next
  put('time',slots[next])
  for(const [name,draw] of [['clock',drawClock],['phone',drawPhone]]){
   const map=m[name].map
   draw(map.image.getContext('2d'),slots[next]);map.needsUpdate=true
  }
 }
 function alert(text,seconds=1.55){
  put('toast',text);toast=seconds
 }
 const heldLight=new Set()
 function cancelHold(){heldLight.clear();queued=null;reply=false}
 function reset(){
  if(document.pointerLockElement===canvas)document.exitPointerLock?.()
  cancelHold();punch.reset();lastChain=-1
  Object.assign(d,defaults());stage('ready')
  t=toast=message=freeze=shake=pulse=0;queued=null
  office.reset();resetBacks();team.reset();chief.reset();panic.reset();selected=attending=null;controls.glance(null)
  special.reset();signatures.reset()
  fx.reset();files.reset();hands.reset();controls.reset()
  aside.classList.remove('hide');aside.inert=false;clock();paint()
 }
 function begin(){
  fx.unlock()
  if(d.stage!=='ready')return
  d.hunt=true;d.leftPeople=totalPeople
  stage('work');fx.start();aside.classList.add('hide');aside.inert=true
 }
 function captureMouse(){
  if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
 }
 function freePlay(timed=false,quick=false){
  begin()
  captureMouse()
  controls.glance(null)
  if(quick){team.handoff();controls.pose(.14,-2.815,.986,-.162)}
  else controls.pose(-.59,-8.11,1.12,-.647)
  Object.assign(d,{timed,quick,hunt:quick,armed:true,level:lastTool,weapon:4,seconds:180,free:true,count:3,rage:100})
  stage('boss')
  fx.play('equip',d)
  alert(timed?'到点打卡':quick?'办公室躲猫猫':'自由解压',.94)
 }
 for(const el of aside.querySelectorAll('button'))el.addEventListener('click',()=>{
  if(d.stage!=='ready')return
  const mode=el.dataset.play
  el.blur()
  if(mode==='work'){begin();captureMouse()}
  else freePlay(mode==='rush',mode==='hunt')
 })
 function finishRush(){
  cancelHold()
  stage('end');d.armed=false;toast=0
  d.inspect=0;signatures.reset();special.reset();hands.tick(0,d)
  fx.play('end')
  punch.finish(d,office.stats)
  document.exitPointerLock?.()
  paint()
 }
 function select(id){
  if(!d.armed)return
  if(id>d.level){alert(kit[id].name+'　还需 '+(kit[id].xp-d.xp)+' XP',.8);return}
  if(d.carry)office.launch(false,true)
  d.next=id===d.weapon?0:id
 }
 let lastWheel=-Infinity
 canvas.addEventListener('wheel',e=>{
  if(!d.armed||e.ctrlKey||!e.deltaY)return
  e.preventDefault()
  if(e.timeStamp-lastWheel<115)return
  lastWheel=e.timeStamp
  select(1+((d.next||d.weapon)-1+Math.sign(e.deltaY)+d.level)%d.level)
 },{passive:false})
 function resumeAttack(){
  if(queued!==null){const q=queued;queued=null;swing(q)}
  else if(heldLight.size)swing(false)
 }
 function swing(heavy){
  if(!d.armed)return
  if(d.carry){office.launch(heavy);heldLight.clear();queued=null;return}
  if(d.draw<.29)return
  if(d.swap||(!d.swing&&d.next)){queued=heavy;return}
  if(d.swing>0){if(d.swing>.53)queued=heavy;return}
  d.heavy=heavy;d.swing=.0001;d.contact=false;d.finish=false
  if(!heavy)d.side*=-1
  d.aimX=d.aimY=0
  Object.assign(d,stats(d.weapon,heavy,d.practice[d.weapon]>=practiceGoal))
 }
 function inspection(dt){
  if(!d.inspect)return
  if(!d.armed||d.carry||d.swap>.46){d.inspect=0;return}
  if(d.next||d.swap||d.swing||d.inspectBlend<1){
   d.inspectBlend=Math.max(0,d.inspectBlend-dt*9.4)
   if(!d.inspectBlend)d.inspect=0
   return
  }
  const old=d.inspect
  d.inspect+=dt/1.38
  if(old<.213&&d.inspect>=.213)fx.play('tryTool',d)
  if(old<.543&&d.inspect>=.543)fx.play('stowTool',d)
  if(d.inspect>=1)d.inspect=0
 }
 function key(e){
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
  if((e.code==='Enter'||e.code==='Space')&&e.target?.tagName==='BUTTON')return
  if(e.code==='KeyR'){reset();return}
  if(e.code==='KeyH'&&d.stage!=='ready'&&d.stage!=='end'){hud.classList.toggle('cinema');return}
  if(e.code==='KeyX'&&(d.stage==='ready'||d.stage==='end')){
   if(d.stage==='end')reset()
   freePlay(false,true);return
  }
  if(e.code==='KeyQ'&&(d.stage==='ready'||d.timed&&d.stage==='end')){
   if(d.stage==='end')reset()
   freePlay(true);return
  }
  if(d.timed&&['KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK','KeyE','Space'].includes(e.code))d.running=true
  if(e.code==='KeyG'){
   if(d.stage==='ready')freePlay()
   else if(d.armed)office.launch(false,true)
   return
  }
  if(d.stage==='end')return
  if(/^(Digit|Numpad)[1-9]$/.test(e.code)){select(Number(e.code.at(-1)));return}
  if(e.code==='KeyF'&&d.armed){
   if(d.weapon>=REEL&&!d.inspect&&!d.next&&!d.swap&&!d.swing&&!d.carry&&d.draw>.32){d.inspect=.0001;d.inspectBlend=1}
   return
  }
  if(e.code==='KeyM'){fx.unlock();alert(fx.toggle()?'音效已关闭':'音效已开启');return}
  if(!['Space','Enter','KeyE','KeyT','KeyF','KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK'].includes(e.code))return
  begin()
  if(e.code==='KeyE'){
   if(d.carry){office.launch(false,true);return}
   if(d.armed&&!d.canHit&&office.pickup()){cancelHold();return}
   reply=true
  }
  if(e.code==='KeyJ'&&d.armed&&d.draw>=.29)heldLight.add('j')
  if(e.code==='KeyJ'||e.code==='KeyK')swing(e.code==='KeyK')
 }
 window.addEventListener('keydown',key)
 canvas.addEventListener('pointerdown',e=>{
  begin()
  if(d.timed&&(e.button===0||e.button===2))d.running=true
  if(e.button===0&&d.armed&&d.draw>=.29)heldLight.add('mouse')
  if(e.button===0||e.button===2)swing(e.button===2)
 })
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 window.addEventListener('keyup',e=>{if(e.code==='KeyJ')heldLight.delete('j')})
 window.addEventListener('mouseup',e=>{if(e.button===0)heldLight.delete('mouse')})
 window.addEventListener('pointerup',e=>{if(e.button===0)heldLight.delete('mouse')})
 window.addEventListener('blur',cancelHold)
 window.addEventListener('pointercancel',cancelHold)
 document.addEventListener('visibilitychange',cancelHold)
 document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)cancelHold()})
 function task(person,mode){
  const {name,line,voice,hold}=briefs[d.count]
  const visit=mode==='visit'
  attending=visit?person:null
  if(visit){
   d.visits++
   fx.dialogue(person,voice)
  }else{
   put('sender',name);put('body',line);put('stamp',slots[Math.floor(d.seconds/60)])
  }
  d.speaker=visit?name:''
  d.count++;d.rage+=18;message=visit?hold:1.45
  fx.play(visit?'handout':'ping',null,false,attending?.p)
 }
 function opening(dt){
  advanceClock(d,dt,!d.departed,camera.position.z)
  if(message<=0){attending=null;d.speaker=''}
  const next=d.count<briefs.length?team.people[d.count]:null
  if(next){
   const mode=delivery(d,next,message,!d.departed)
   if(mode)task(next,mode)
  }
  // Start looking up as a colleague stops. Keep eye level between visits
  // instead of sweeping down to the desk between every line.
  const last=d.count>0&&next?team.people[d.count-1].atPoint:null
  const approaching=next?.status==='visit'&&next.p.distanceToSquared(camera.position)<9
  controls.glance(!d.departed&&!hands.action?(attending?.p||(approaching?next.p:last)):null)
  d.caption=attending?briefs[d.count-1].line:''
  if(d.seconds>=180){
   stage('leave');controls.glance(null)
   if(attending)message=0
   attending=null;d.speaker=''
   fx.play('ding')
   if(camera.position.z> -10)alert('18:00　 /　 下班了',1.32)
  }
 }
 const candidate=new T.Vector3()
 // The barrel travels across the player, not through the wall behind the
 // nearest target. Capture the accessible candidates before anything breaks.
 const swingTargets=[]
 const inverse=new T.Quaternion()
 function sweep(){
  swingTargets.length=0
  if(selected?.rig.dying)return
  if(d.weapon>=REEL){special.collect(swingTargets,primary(),target);return}
  if(d.weapon!==4||!d.armed||d.carry)return
  const spread=d.heavy?.83:.58
  for(const a of team.people){
   if(a===selected||a.hp<=0||!a.root.visible||a.fall)continue
   if(!Number.isFinite(bodyReach(a,camera,kit[4].reach,candidate,spread)))continue
   delta.subVectors(candidate,camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert())
   const theta=Math.atan2(delta.x,-delta.z)
   swingTargets.push({a,point:candidate.clone(),theta})
  }
  swingTargets.sort((a,b)=>b.theta-a.theta)
  swingTargets.length=Math.min(swingTargets.length,(d.heavy?3:2)-(d.canHit?1:0))
 }
 function xp(amount){
  d.xp+=amount
  let unlocked
  while(kit[d.level+1]&&d.xp>=kit[d.level+1].xp){
   d.level++;unlocked=kit[d.level]
  }
  if(unlocked){
   d.next=d.level;fx.play('upgrade')
   alert('解锁 '+unlocked.name+'　·　'+unlocked.style,1.6)
  }else alert('+'+amount+' XP',.58)
 }
 function additional(a,point,damage,heavy,dir=null,link=0){
  if(!a||a.hp<=0||a.fall||!a.root.visible)return 0
  if(dir){
   const local=dir.clone().applyQuaternion(inverse.copy(a.root.quaternion).invert())
   a.rig.strike(local,heavy,.13,heavy?1.13:.82,point)
  }else connect(d,camera,a.rig,point)
  a.hp=Math.max(0,a.hp-damage);a.recoil=1;a.side=dir?Math.sign(dir.x)||1:stroke(d).edge.x<0?-1:1
  d.hits++
  panic.contact(a,point,heavy,!a.hp,dir?null:d,link)
  if(!a.hp){
   a.knockdown(point,a.side,fx.fall);a.fall=.001;d.colleagues++
  }
  if(!dir&&!a.hp)award('strike')
  return a.hp?20:60
 }
 function thrown(a,p,dir,damage,heavy,kind){
  if(a.rig.dying){
   const zone=followUp(a,p,{heavy,power:heavy?.89:.56,weapon:0},camera,fx,dir)
   d.followUps++
   fx.play('anatomy',{zone,heavy,grounded:true},false,p)
   return
  }
  let grant
  if(a===chief){
   if(d.out||d.stage!=='boss')return
   const local=dir.clone().applyQuaternion(inverse.copy(chief.rig.root.quaternion).invert())
   chief.rig.strike(local,heavy,.13,heavy?1.13:.82,p)
   d.hp=Math.max(0,d.hp-damage);d.hits++;d.recoil=1
   panic.contact(chief,p,heavy,!d.hp)
   grant=d.hp?20:60
   if(!d.hp){
    chief.knockdown(p,Math.sign(dir.x)||1,fx.fall)
    d.out=.001
   }
  }else grant=additional(a,p,damage,heavy,dir)
  if(grant){
   award(kind==='chair'?'bump':'throw')
   fx.play('throwHit',{heavy,kind,finish:grant===60},false,p)
   xp(grant)
  }
 }
 function aim(){
  selected=null;d.target='';d.canHit=false
  target.copy(chief.position);target.y=1.36
  if(d.stage==='files')target.copy(files.point(d.index))
  if(d.stage==='exit')target.set(1.5,1.42,-24.7)
  const eye=camera.position
  delta.subVectors(target,eye)
  d.range=delta.length()
  const facing=eye.x>-.67&&eye.x<3.65&&eye.z< -16.4&&forward.dot(delta.normalize())>.5
  if(!d.armed||controls.seated||d.carry)return facing
  let best=Infinity
  function consider(point,actor){
   delta.subVectors(point,eye)
   const range=delta.length()
   if(range>reachFor(d)||range<.05)return
   const dot=forward.dot(delta.normalize())
   const score=range*(1.4-dot)
   if(dot<.71||Math.abs(delta.y-forward.y)>.64||score>=best||!clearReach(eye,point))return
   best=score;selected=actor;d.canHit=true;target.copy(point)
   d.target=actor?actor.name:d.stage==='boss'?'周总监':'加急文件'
  }
  if(d.stage==='files'&&d.age>.22)consider(target,null)
  for(const a of panic.people){
   if(a===chief?(d.stage!=='boss'||d.out):a.hp<=0||a.fall||!a.root.visible)continue
   const score=bodyReach(a,camera,reachFor(d),candidate,d.weapon===REEL?.213:0)
   if(score<best){
    best=score;selected=a===chief?null:a;target.copy(candidate);d.canHit=true;d.target=a.name
   }
  }
  // A downed actor requires a deliberate aim. Keep mission files and
  // centred standing targets in front of the more permissive floor assist.
  if(!d.canHit||selected&&best>.62)for(const a of panic.people){
   if(!a.rig.dying||!a.root.visible)continue
   const score=bodyReach(a,camera,reachFor(d),candidate)
   if(score+.085<best){
    best=score+.085;selected=a;target.copy(candidate);d.canHit=true;d.target=a.name
   }
  }
  const h=office.look()
  if(h&&!h.obj.fixed&&d.canHit){
   // Looking down at a nearby prop must be possible with a colleague
   // standing alongside it, but a person in front still takes the hit.
   const dist=eye.distanceTo(target)
   const dot=delta.subVectors(target,eye).normalize().dot(forward)
   if(h.distance<dist-.2||dot<.896&&h.distance<dist+.08){
    d.canHit=false;selected=null;d.target=''
   }
  }
  special.check(t,primary())
  if(d.weapon===REEL&&d.swing&&!d.contact){
   hands.tapeAim(d.canHit?target:h?.inReach?h.point:null,reachFor(d))
  }
  return facing
 }
 function combat(dt){
  d.draw+=dt;d.toolHelp=Math.max(0,d.toolHelp-dt)
  const boss=d.stage==='boss'
  const exit=d.stage==='exit'
  d.objective=exit?'乘电梯下班':boss?'击退周总监':'击碎加急文件　'+d.index+' / 3'
  d.caption=d.canHit?'左键  轻击　　　 右键  重击':exit?'走近电梯，面向电梯门':d.free?'':'靠近并对准目标'
  if(selected)d.objective=(selected.role?selected.role+' · ':'')+selected.name+(selected.rig.dying?'　/　倒地追击':'　/　自由近战')
  else if(exit)d.caption='同事持续到场　 /　 可自由行动或乘电梯下班'
  const h=office.target
  if(d.free&&!d.canHit&&boss)d.objective='自由解压　 /　 破坏 '+office.stats.broken
  if(d.carry)d.caption=office.held?'左键  投掷　　右键  大力投掷　　G  放下':''
  else if(h?.name&&!d.canHit&&(h.inReach||h.grab))d.caption=h.obj.cracked?'隔断已开裂　 /　 再击一次':d.age<8?'左键  轻击　　右键  重击':''
  if(d.timed&&!d.running)d.caption='移动、拾取或攻击开始计时'
  if(d.timed&&d.running&&!d.carry&&!d.canHit&&!h?.name)d.caption=''
  if(boss&&d.out>0){
   d.out+=dt
   if(!d.hunt&&d.out>.78){stage('files');d.hp=2;d.index=0}
  }
  if(d.hunt){
   if(boss){
    d.objective=!d.alerted?'办公室躲猫猫':d.leftPeople?'找到藏起来的同事':'全员已找到'
    if(d.canHit)d.objective=d.target+(selected?.rig.dying?'　 /　 倒地追击':'　 /　 躲猫猫')
    if(!d.carry&&!d.canHit&&!h?.name){
     d.caption=!d.alerted?'靠近同事，左键轻击或右键重击':''
     if(d.alerted&&d.huntTime<6)d.caption='留意脚步和耳语　 /　 按住 C 蹲下查看桌底'
     if(d.broadcast>0)d.caption='工作群　 /　 先别围观，找地方躲起来！'
    }
    if(d.clue&&!d.canHit&&!d.carry)d.caption='附近有动静　 /　 '+d.clue
    if(!d.leftPeople){
     d.settle+=dt
     d.caption='';cancelHold()
     if(d.settle>1.58){
      if(d.quick){
       d.armed=false;stage('end');toast=0;fx.play('end')
       document.exitPointerLock?.();return
      }
      stage('files');d.hp=2;d.index=0
      alert('最后三份文件　 /　 返回电梯厅',2.1)
     }
    }
   }else if(d.stage==='files'&&!d.canHit)d.caption='返回电梯厅，清理加急文件'
   else if(exit)d.caption='走近电梯，面向电梯门'
  }
  if(d.carry)return
  if(d.marked&&d.weapon<REEL&&!d.settle)d.caption='已盖印　·　再击伤害 +1'
  const tool=kit[d.weapon]
  const showTool=d.canHit||h?.inReach&&h.name||d.toolHelp>0
  if(tool.special&&showTool&&(!d.clue||d.canHit)&&(!d.timed||d.running)&&!d.settle&&!(d.stage==='exit'&&!d.canHit)){
   const distance=d.canHit?camera.position.distanceTo(target):h?.inReach&&h.name?h.distance:0
   if(tool.short&&distance>tool.short)d.caption='右键 '+tool.special+'　·　超出轻击距离'
   else if(d.marked)d.caption='已盖印　·　再击伤害 +1'
   else if(d.weapon===SEAL)d.caption='左键 盖印　·　4 秒内再击 +1　　右键 重压'
   else d.caption='左键 '+tool.move+'　　 右键 '+tool.special
  }
  // Finish the old attack, exchange the model below frame, then accept the buffered input.
  if(!d.swing&&(d.next||d.swap)){
   const previous=d.swap
   d.swap=Math.min(1,previous+dt/(d.weapon>=REEL||d.next>=REEL?.385:.29))
   if(previous<.5&&d.swap>=.5&&d.next){
    d.weapon=d.next;d.next=0;d.side=1;d.toolHelp=1.95
    fx.play('equip',d)
   }
   if(d.swap===1){d.swap=0;if(!d.next)resumeAttack()}
   return
  }
  if(!d.swing)return
  const w=kit[d.weapon],mode=+d.heavy
  const old=d.swing,at=stroke(d).contact
  const whoosh=at-w.lead[mode]/d.duration
  if(old<at)track(d,camera,target,dt)
  d.swing+=dt/d.duration
  if(old<whoosh&&d.swing>=whoosh)fx.play('swing',d)
  if(old<at&&d.swing>=at){
   sweep()
   const touched=office.swing(!d.canHit)
   const total=swingTargets.length+(d.canHit?1:0)
   // Clearing the last urgent file switches stage and clears canHit.
   const direct=primary()
   const impactPoint=d.canHit?target:swingTargets[0]?.point
   const contactPoint=impactPoint||(touched?office.target?.point:null)
   if(d.weapon>=REEL){
    signatures.fire(d,contactPoint,swingTargets,direct)
    if(touched&&!total)fx.play('toolObject',d,false,contactPoint)
    if(d.weapon===CANOPY&&d.heavy)panic.noise(camera.position,8)
   }
   if(touched)panic.noise(office.target?.point||camera.position,d.heavy?10:7)
   if(total||touched){
    d.swing=at;d.contact=true;d.kick=1
    let grant=0,mastered=false,finish=false,file=false
    const side=stroke(d).edge.x<0?-1:1
    const grounded=direct?.rig.dying
    let zone
    if(grounded){
     zone=followUp(direct,target,d,camera,fx)
     d.followUps++
    }else if(d.canHit){
     const victim=selected||d
     file=!selected&&!boss
     connect(d,camera,selected?selected.rig:boss?chief.rig:null,target)
     victim.hp=Math.max(0,victim.hp-d.damage-Number(d.marked));d.hits++;victim.recoil=1
     if(selected)selected.side=side
     finish=victim.hp<=0
     if(!file){
      panic.contact(direct,target,d.heavy,finish,d)
      special.stamp(t,direct,!finish)
     }
     if(finish&&!file){
      const struck=selected||chief
      struck.knockdown(target,side,fx.fall)
      award('strike')
     }
     if(file)files.burst(target,finish)
     grant+=finish?60:20
     if(finish){
      if(selected){selected.fall=.001;d.colleagues++}
      else if(boss)d.out=.001
      else if(++d.index===3){
       stage('exit');queued=null
       alert(d.timed?'加急文件已清空':'可自由行动　 /　 电梯已解锁',2.2);fx.play('unlock')
      }else{d.hp=2;d.age=0;d.recoil=0;queued=null}
     }
    }
    let relay=0
    for(const {a,point} of swingTargets){
     if(d.weapon===GRID)relay++
     const damage=d.weapon===GRID?1:d.damage
     let value
     if(a===chief){
      connect(d,camera,chief.rig,point)
      d.hp=Math.max(0,d.hp-damage);d.hits++;d.recoil=1
      panic.contact(chief,point,d.heavy,!d.hp,d,relay)
      if(!d.hp){
       chief.knockdown(point,side,fx.fall);d.out=.001;award('strike')
      }
      value=d.hp?20:60
     }else value=additional(a,point,damage,d.heavy,null,relay)
     grant+=value;finish=finish||value===60
    }
    if(total>1){office.stats.sweeps++;award(d.weapon===GRID?'arc':d.weapon===CANOPY?'gust':'sweep')}
    if(total&&!file&&!grounded&&d.practice[d.weapon]<practiceGoal)mastered=++d.practice[d.weapon]===practiceGoal
    if(total){
     fx.play(finish?'finish':'hit',d,file,impactPoint)
     if(!file)fx.play('anatomy',{zone:zone||(direct||swingTargets[0]?.a)?.rig.impact?.zone,heavy:d.heavy,grounded},false,impactPoint)
    }
    d.finish=finish
    freeze=w.stop[mode]*(total?1:.72)+(finish?.019:0)
    const mark=$('aim')
    mark.getAnimations().forEach(a=>a.cancel())
    if(!reduced)mark.animate([
     {boxShadow:'0 0 0 2px #fff4cb',scale:1.9},
     {boxShadow:'0 0 0 11px #ffae5a80',scale:1.23,offset:.34},
     {boxShadow:'0 0 0 11px #ffc07800',scale:1}
    ],{duration:finish?255:166})
    if(grant)xp(grant)
    if(mastered&&!d.next){
     fx.play('upgrade');alert(w.name+'精通　 /　 '+perks[d.weapon],1.7)
    }
   }else{d.misses++;alert('挥空',.38)}
  }
  // Use the animation playhead (including hit-stop and reel mastery).
  // In particular the tape should lock *after* the hook is back in hand.
  if(d.weapon>=REEL){
   const unseat=at+(d.weapon===REEL?.056:d.weapon===SEAL?.057/d.duration:.094)
   if(old<unseat&&d.swing>=unseat&&(d.weapon===REEL||d.weapon===SEAL&&d.contact||d.weapon===CANOPY&&d.heavy))fx.play('release',d)
   const home=at+(d.weapon===REEL?.408:.185)
   if(old<home&&d.swing>=home&&(d.weapon===REEL||d.weapon===CANOPY&&d.heavy))fx.play('seat',d)
  }
  if(d.swing>=1){
   d.swing=0;d.contact=false
   if(!d.next)resumeAttack()
  }
 }
 function tick(dt){
  t+=dt;d.age+=dt;toast-=dt;message-=dt;shake=Math.max(0,shake-dt*4)
  d.recoil=Math.max(0,d.recoil-dt*3.85)
  if(d.armed){
   office.advance(dt)
   if(d.remaining>0&&(d.remaining=Math.max(0,d.remaining-dt))===0)d.chain=0
  }
  if(d.stage==='work'&&!controls.seated)d.departed=true
  team.tick(dt,t,camera,d)
  if(d.stage==='work')opening(dt)
  clock()
  chief.tick(camera,dt,t,d);panic.tick(dt,t,office);advanceBacks(dt);files.tick(dt,t,d,camera)
  camera.getWorldDirection(forward)
  const facing=aim()
  switch(d.stage){
   case 'work':
    d.objective=controls.seated?'19:30 的电影':'去电梯厅'
    break
   case 'leave':{
    d.objective='去电梯厅'
    if(!controls.seated&&!facing&&camera.position.z< -9)d.objective='找到周总监'
    if(!facing||d.range>=3.85)break
    // Carry an E pressed on the very frame we enter range across the
    // stage boundary. The director can be interrupted from his first word.
    const pressed=reply
    stage('talk');reply=pressed;d.rage=100;toast=message=pulse=0
    if(!reply)fx.dialogue(chief,taunt.voice)
   }
   // fall through
   case 'talk':
    d.answer=facing&&d.range<3.85
    d.objective=d.answer?'回应周总监':'走近并面向周总监'
    d.nod=Math.sin(d.age*6)*Math.exp(-d.age*1.4)
    d.caption=d.age<taunt.hold?taunt.line:''
    if(reply&&d.answer){
     fx.interrupt(chief)
     d.armed=true;stage('boss');shake=.82;fx.play('break')
     alert('忍无可忍',1.15)
    }else if((pulse-=dt)<=0){fx.play('pulse');pulse=.78}
    break
   case 'boss':case 'files':combat(dt);break
   case 'exit':
    combat(dt)
    if(!d.timed&&d.range<2.16&&facing)d.caption='E　 按下电梯按钮'
    if(!d.timed&&facing&&d.range<2.16&&reply){stage('end');d.armed=false;fx.play('end');toast=0;document.exitPointerLock?.()}
    break
   case 'end':d.objective='';break
  }
  reply=false
  d.progress+= (d.rage-d.progress)*(1-Math.exp(-7*dt))
  if(d.kick>0){
   const a=1-d.kick,k=(d.finish?1.2:d.heavy?1:.69)*d.kick*d.power
   if(!reduced){
    const kick=k*Math.sin(.41+a*10)*Math.exp(-a*3.1)
    // A press bears down, a canopy opens away from the palm. The
    // short visual impulse never modifies the controller's aim.
    const stamp=d.weapon===SEAL,fan=d.weapon===CANOPY&&d.heavy
    const swing=d.weapon===GRID?.82:fan?.41:stamp?.38:1
    camera.rotation.x+=kick*(stamp?-.035:fan?.041:d.heavy?.049:.026)
    camera.rotation.y-=kick*stroke(d).edge.x*.038*swing
    camera.rotation.z+=kick*stroke(d).edge.x*.043*swing
   }
   d.kick=Math.max(0,d.kick-dt*4.8)
  }
  if(!reduced&&shake>0){
   camera.rotation.z+=Math.sin(t*71)*.021*shake
   camera.rotation.x+=Math.sin(t*52)*.014*shake
  }
  inspection(dt)
  hands.tick(dt,d)
  if(d.armed)office.tick(dt)
  signatures.tick(dt,d.armed,hands,t)
  fx.tick(dt,d,hands);paint()
 }
 function paint(){
  const combat=d.armed&&d.stage!=='end'
  show('mission',!d.timed&&d.stage!=='ready'&&d.stage!=='end')
  show('notice',message>0&&!attending);show('toast',toast>0)
  show('ending',!d.timed&&d.stage==='end')
  if(d.timed&&combat)punch.score(d,office,fx)
  show('line',!!d.caption&&d.stage!=='end')
  put('objective',d.objective);put('words',d.caption)
  put('speaker',d.stage==='talk'&&d.caption?'周总监':d.speaker)
  const intro=d.stage==='work'||d.stage==='leave'
  const rise=intro&&controls.seated
  const aisle=intro&&!controls.seated&&camera.position.x>-.5&&camera.position.x<3.4&&camera.position.z>4.5&&camera.position.z<9&&forward.z<-.65
  show('choice',rise||aisle||d.answer)
  if(rise||aisle||d.answer){
   put('choiceKey',rise?'D':aisle?'W':'E')
   put('choiceText',rise?'起身，向右进主通道':aisle?'直走到电梯厅　·　Shift 奔跑':'明天再说。')
  }
  show('meter',true);show('aim',combat)
  if(d.stage!=='ready'&&document.pointerLockElement)aside.classList.add('hide')
  const h=office.target
  const prop=combat&&!d.carry&&!d.canHit&&h?.name&&(h.inReach||h.grab)
  $('aim').classList.toggle('target',d.canHit||!!prop)
  handling.hidden=!combat||!office.held&&!prop
  if(!handling.hidden){
   const hotkey=d.carry?'手持':h.grab?'E':h.obj.cracked?'裂':''
   const kind=d.carry?office.names[d.carry]:(h.grab?'拾取':'')+h.name
   if(handling.firstElementChild.textContent!==hotkey)handling.firstElementChild.textContent=hotkey
   if(handling.lastElementChild.textContent!==kind)handling.lastElementChild.textContent=kind
  }
  chain.hidden=!combat||!d.chain
  if(!chain.hidden){
   if(lastChain!==d.bill){
    lastChain=d.bill
    chain.querySelector('em').textContent='×'+d.chain
    chain.querySelector('b').textContent=d.tag
    chain.querySelector('span').textContent='解压值　'+d.bill.toLocaleString()
    chain.classList.add('changed')
    if(!reduced)for(const a of chain.getAnimations({subtree:true})){a.cancel();a.play()}
   }
   chain.querySelector('i').style.transform='scaleX('+(d.remaining/4.2)+')'
  }
  updateRack(d)
  const hunt=combat&&d.hunt&&d.stage==='boss'
  const found=totalPeople-d.leftPeople
  put('label',hunt&&!d.canHit?(d.alerted?'搜索进度':'尚未惊动') : combat?(d.canHit?'目标体力':d.free?'解压值 '+d.bill.toLocaleString():'自由近战'):'怒气')
  put('value',hunt?'剩余 '+d.leftPeople+' / '+totalPeople:combat?('击退 '+(d.colleagues+Number(d.out>0))+' 人'):Math.round(d.progress)+'%')
  $('gauge').style.transform='scaleX('+(combat?(!d.canHit?(hunt?found/totalPeople:1):selected?(selected.rig.dying?0:selected.hp/3):Math.max(0,d.hp)/(d.stage==='boss'?3:2)):d.progress/100)+')'
  $('burn').style.opacity=d.armed ? .22+shake*.67:d.stage==='talk'?d.progress/200:0
  if(d.stage==='end'&&!d.timed){
   const ending=$('ending')
   ending.querySelector('.eyebrow').textContent=d.quick?'办公室躲猫猫　 /　 全员已找到':'第一章　 /　 18:00'
   ending.querySelector('.replay').textContent=d.quick?'按 X 再来一局　　　按 R 返回工位':'按 R 重新开始'
   ending.querySelector('.stub').hidden=d.quick
  }
  if(d.stage==='end')put('result',(d.hunt?'用时 '+Math.floor(d.huntTime/60)+' 分 '+Math.floor(d.huntTime%60)+' 秒　 /　 ':'')+'击退 '+(1+d.colleagues)+' 人　 /　 '+d.hits+' 次命中　 /　 '+d.xp+' XP　 /　 破坏 '+office.stats.broken+' 件　 /　 解压值 '+d.bill)
 }
 reset()
 return {d,tick,office,panic,fx,signatures,step(dt){
  const held=Math.min(freeze,dt)
  freeze-=held
  if(d.stage==='end')return
  if(d.timed&&d.running)d.left=Math.max(0,d.left-dt)
  controls.tick(dt)
  const v=controls.motion
  if(d.armed){
   if(v.takeoff)panic.noise(camera.position,3.8)
   if(v.land)panic.noise(camera.position,5.8*v.land)
   if(v.step)panic.noise(camera.position,3.96*v.step)
  }
  fx.travel?.(v)
  tick(dt-held*.83)
  if(d.timed&&d.left<=0)finishRush()
 }}
}
