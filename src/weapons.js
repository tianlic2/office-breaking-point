// Slots are stable across the HUD, input, first-person model and foley.
export const REEL=6, SEAL=7, CANOPY=8, GRID=9
export const kit=[null,
 {name:'塑料尺',style:'轻快拍打',xp:0,reach:1.69,time:[.45,.78],damage:[1,2],lead:[.073,.15],stop:[.033,.052],force:[.85,.95]},
 {name:'钢尺',style:'反腕快切',xp:80,reach:1.95,time:[.36,.624],damage:[1,2],lead:[.066,.125],stop:[.028,.048],force:[.94,1.05]},
 {name:'木棍',style:'直刺斜劈',xp:160,reach:2.26,time:[.41,.71],damage:[1,2],lead:[.102,.16],stop:[.042,.062],force:[1.08,1.14]},
 {name:'棒球棍',style:'双手挥棒',xp:260,reach:2.38,time:[.59,.93],damage:[2,3],lead:[.163,.233],stop:[.032,.046],force:[1.17,1.32]},
 {name:'锤子',style:'短击重砸',xp:380,reach:1.84,time:[.52,1.02],damage:[2,3],lead:[.13,.25],stop:[.065,.106],force:[1.12,1.38]},
 {name:'钢卷尺',style:'放线回抽',xp:480,reach:4.2,short:2.39,time:[.49,.83],damage:[1,2],lead:[.13,.212],stop:[.039,.068],force:[.89,1.14],move:'甩尺',special:'放线 4.2 米',accent:'#ffbe51'},
 {name:'退件章',style:'驳回',xp:600,reach:1.78,time:[.447,.762],damage:[1,2],lead:[.136,.224],stop:[.051,.098],force:[1,1.34],move:'盖印',special:'重压',accent:'#ff9075'},
 {name:'长柄伞',style:'逆风清场',xp:720,reach:3.18,short:2.29,time:[.47,.94],damage:[2,1],lead:[.118,.14],stop:[.036,.049],force:[1.01,1.47],move:'直刺',special:'开伞掀飞',accent:'#85e0ea'},
 {name:'电蚊拍',style:'跳闸',xp:840,reach:2.08,time:[.434,.798],damage:[1,2],lead:[.109,.245],stop:[.038,.071],force:[1,1.17],move:'拍击',special:'连锁放电',accent:'#abaaff'}
]
export const lastTool=kit.length-1
export function reachFor(d){
 const w=kit[d.weapon]
 return d.swing&&!d.heavy&&w.short?w.short:w.reach
}
// Earn proficiency independently for each tool. Only the next swing benefits.
export const practiceGoal=5
export const perks=['','重击伤害 +1','攻速 +15%','轻击伤害 +1','击退力度 +18%','重击用时 −18%','回卷提速','重压伤害 +1','推力更强','额外跳电 1 人']
export function stats(id,heavy,mastered){
 const w=kit[id],k=+heavy
 let duration=w.time[k],damage=w.damage[k],power=w.force[k]
 if(mastered){
  if(id===1&&heavy||id===3&&!heavy)damage++
  if(id===2)duration/=1.15
  if(id===4)power*=1.18
  if(id===5&&heavy)duration*=.82
  if(id===REEL)duration*=.84
  if(id===SEAL&&heavy)damage++
  if(id===CANOPY&&heavy)power*=1.2
 }
 return {duration,damage,power,mastered}
}
const icons=['','M4 11h52v8H4z M10 11v4m6-4v3m6-3v4m6-4v3m6-3v4m6-4v3m6-3v4',
 'M4 10h52v10H4z M8 15h2m6-5v4m6-4v6m6-6v4m6-4v6m6-6v4m6-4v6m6-6v4',
 'M4 13L54 11Q58 15 54 19L4 17Z M18 13v4m3-4v4',
 'M4 11v8h3v-2q13-1 25 2l20 2q7-5 0-12l-20 2q-12 3-25 2v-2z M17 13v4',
 'M5 12h35v6H5z M40 9l-1-5h14l-1 5v12l1 5H39l1-5z M40 10h12m-12 10h12',
 'M5 13h19v6H5z M23 9q7-11 18-4t1 19H24z M37 14a5 5 0 1 1-10 0a5 5 0 1 1 10 0M46 11h10v5M9 13v4m5-4v4m5-4v4',
 'M7 12q0-7 11-4l12 4 7-3v12l-7-3-12 4Q7 25 7 18Z M37 5h6v20h-6z M46 3h6v24h-6z M37 15h9',
 'M6 11q-5 9 4 9h22M31 5q19 0 24 15-10-3-24 4-12-7-19-4Q15 6 31 5ZM32 5Q22 8 22 20m10-15q10 5 10 15M32 1v23',
 'M4 13h20v5H4z M24 15h4M28 15a14 11 0 1 0 28 0a14 11 0 1 0-28 0 M36 6v18m6-20v22m6-20v18M31 11h23M30 16h26M32 21h21']
export function rack(parent){
 const panel=document.createElement('div')
 panel.id='rack'
 panel.innerHTML='<div class="row"><b></b><small>1–9　/　滚轮</small></div><div class="slots"></div><div class="skill"></div><div class="rail"><i></i></div><div class="row"><span></span><strong></strong></div>'
 parent.append(panel)
 const slots=kit.slice(1).map((w,i)=>{
  const el=document.createElement('div')
  el.innerHTML=(i+1)+'<svg viewBox="0 0 60 30"><path d="'+icons[i+1]+'"/></svg>'
  panel.querySelector('.slots').append(el)
  return el
 })
 let last=''
 return d=>{
  panel.hidden=!d.armed
  if(!d.armed)return
  const key=d.xp*10000+d.level*1000+d.weapon*100+d.next*10+d.practice[d.weapon]
  if(last===key)return
  last=key
  const active=kit[d.weapon],next=kit[d.level+1],base=kit[d.level].xp
  panel.style.setProperty('--brass',active.accent||'#ffd295')
  const progress=d.practice[d.weapon]
  const skill=panel.querySelector('.skill')
  skill.textContent=(progress>=practiceGoal?'精通　':'命中 '+progress+' / '+practiceGoal+'　·　精通后 ')+perks[d.weapon]
  skill.classList.toggle('gold',progress>=practiceGoal)
  panel.querySelector('small').textContent=d.weapon>=REEL?'F 检视　 /　 1–9':'1–9　 /　 滚轮'
  panel.querySelector('b').textContent=active.name+' · '+active.style
  panel.querySelector('span').textContent=d.next?'切换至 '+kit[d.next].name:next?'下一把　'+next.name:'全部武器已解锁'
  panel.querySelector('strong').textContent=d.xp+(next?' / '+next.xp:'')+' XP'
  panel.querySelector('i').style.transform='scaleX('+(next?(d.xp-base)/(next.xp-base):1)+')'
  slots.forEach((slot,i)=>slot.className=i+1===d.weapon?'active':i+1===d.next?'pending':i>=d.level?'locked':'')
 }
}
