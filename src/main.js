import {southWing,prepareVisibility} from './south_wing.js'
import {ready} from './rigid_office.js'
import {movable} from './build.js'
import {enhanceSurfaces} from './surfaces.js'
import {radiance} from './radiance.js'
import {staff} from './staff.js'
import {chapter} from './chapter.js'
import {worker} from "./hands.js"
import {director} from "./zhou.js"
import {finishes} from './stationery.js'
import {graphics} from './graphics.js'
import * as T from 'three'
import {scene,finish,solids,shell as root} from './build.js'
import {atmosphere} from './atmosphere.js'
import {film} from './film.js'
import {materials} from './materials.js'
import {river,shell} from './architecture.js'
import {player,places,clear} from './walk.js'
import {furnish} from './furniture.js'

async function boot(){
 const flags=new URLSearchParams(location.search)
 const lite=flags.has('lite')
 const renderer=new T.WebGLRenderer({antialias:lite,powerPreference:'high-performance'})
 const camera=new T.PerspectiveCamera(61,1,.025,600),canvas=renderer.domElement
 function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2750000/innerWidth/innerHeight)))
  renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize);document.body.prepend(canvas)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 scene.background=new T.Color(0xbbb1aa)
 scene.fog=new T.FogExp2(0xcfbab1,.011)
 const loader=new T.TextureLoader()
 const [city,art,face,atlas]=await Promise.all(['bund',"riverside","zhou-face","team"].map(name=>loader.loadAsync('./assets/'+name+'.png')))
 materials();finishes();graphics(art.image);river(city)
 shell();furnish();southWing(art.image);art.dispose();finish()
 const hemi=new T.HemisphereLight(0xfff1e3,0xddbfb2,1.53);scene.add(hemi)
 const sun=new T.DirectionalLight(0xffb067,8.6)
 sun.target.position.set(5,1.55,12.5)
 sun.position.set(-44,11.75,-23.5);sun.castShadow=true;scene.add(sun,sun.target)
 const sm=sun.shadow;sm.mapSize.set(Math.min(5632,renderer.capabilities.maxTextureSize),1536)
 Object.assign(sm.camera,{left:-42,right:42,top:5.25,bottom:-5.25,near:8,far:107})
 // Roll only the cached shadow camera. The long facade now projects
 // horizontally, so its full 75 m fit without sacrificing texel density.
 sm.camera.up.set(10.2,49,0).normalize()
 sm.camera.updateProjectionMatrix();sm.bias=-.00005;sm.normalBias=.009;sm.radius=2
 // Desk-side oblique bounce. Its short cone is contained within the open studio.
 const bounce=new T.SpotLight(0xffc47c,23,5,.64,.89,2)
 bounce.position.set(-3.46,1.98,5.63)
 bounce.target.position.set(-1.84,.77,6.99)
 bounce.castShadow=true;bounce.shadow.mapSize.set(1024,1024)
 bounce.shadow.bias=-.00009;bounce.shadow.normalBias=.0017;bounce.shadow.radius=3
 scene.add(bounce,bounce.target)
 const fill=new T.DirectionalLight(0xc6dfff,.57);fill.position.set(-4,3,2);scene.add(fill)
 renderer.shadowMap.autoUpdate=false
 const drift=atmosphere()
 const controls=player(camera,canvas)
 const team=staff(scene,atlas)
 const chief=director(scene,face),hands=worker(scene,camera,controls)
 await ready
 const shift=chapter(scene,camera,controls,hands,chief,canvas,team)
 const surfaces=enhanceSurfaces(scene)
 // Exclude characters, drifting dust and first-person props from baked lighting.
 const actors=scene.children.filter(o=>o.visible&&!o.isLight&&o!==root&&o.name!=='Huangpu')
 let env
 try{
  for(const actor of actors)actor.visible=false
  env=radiance(renderer,scene,sun)
 }finally{for(const actor of actors)actor.visible=true}
 env.glazing()
 const audit=flags.has('check')
 const hdr=!lite&&env.info.hdr
 const pipeline=hdr?film(renderer,scene,camera,root,sun,!(audit&&flags.has('fixed'))):
  {draw:()=>renderer.render(scene,camera),reset(){},stats:{path:'lite'}}
 pipeline.stats.lighting=env.info
 window.addEventListener('keydown',e=>{if(e.code==='KeyR')pipeline.reset()})

 const visibility=prepareVisibility(root)
 const times=[]
 let last=performance.now()
 function frame(now){
  const dt=Math.max(0,(now-last)/1000);last=now
  if(!document.hidden){
   const step=Math.min(dt,.06)
   shift.step(step);drift(step);visibility(camera)
   pipeline.draw(dt)
   if(audit){times.push(dt*1000);if(times.length>180)times.shift()}
  }
  requestAnimationFrame(frame)
 }
 shift.tick(0);pipeline.draw(0)
 if(audit)window.inspectOffice={chapter:shift.d,signatures:shift.signatures,panic:shift.panic,fx:shift.fx,chief,team:team.people,hands,controls,renderer,camera,places,clear,scene,solids,times,root,pipeline,surfaces,office:shift.office,movable}
 document.querySelector('#cover').remove();requestAnimationFrame(frame)
}
boot().catch(e=>{console.error(e);document.querySelector('#cover').textContent='加载失败 · '+e.message})
