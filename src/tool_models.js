import {specialTools} from './special_tools.js'
import {stick,bat} from './timber.js'
import {hammer} from './hammer.js'
import {joint,batch} from './rig.js'

// Keep the old attachment frame, including the bat's two grip stations.
export function tools(scene){
 return [stick,bat,hammer].map((build,i)=>{
  const o=joint(scene)
  o.name=['白蜡木棍','下班联赛 · 棒球棍','双面短柄锤'][i]
  build(o);batch(o);o.visible=false
  return o
 }).concat(specialTools(scene))
}
