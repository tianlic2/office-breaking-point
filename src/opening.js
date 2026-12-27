// Three compressed minutes. A visit is triggered by arrival at the desk.
// Each deadline is a fallback for a visitor whose path is obstructed.
export const briefs=[
 {name:'小林',line:'帮我换个封面呗。',voice:'deskLin',hold:1.76,deadline:3.15},
 {name:'陈工',line:'两版都得改啊。',voice:'deskChen',hold:1.82,deadline:6.55},
 {name:'方经理',line:'整套重做，今晚发我。',voice:'deskFang',hold:2.29,deadline:8.59}
]
export const taunt={line:'六点就走？你倒挺准时。',voice:'deskZhou',hold:2.74}
const deskSeconds=10.95,walkSeconds=4.98
export function advanceClock(d,dt,seated,z){
 // The fastest direct route can reach the lobby before the clock catches up.
 const travel=seated?0:Math.max(0,(7.644-z)/24)
 // On standing, let the current line and gesture finish together before
 // accelerating the remaining messages. Arrival still has priority.
 const duration=seated||d.speaker?deskSeconds:walkSeconds
 d.seconds=Math.min(180,Math.max(180*travel,d.seconds+dt*180/duration))
}
export function delivery(d,person,remaining,seated){
 if(remaining>0)return ''
 if(!seated)return d.seconds>=9+60*d.count?'message':''
 if(person.status==='desk')return 'visit'
 return d.age>=briefs[d.count].deadline?'message':''
}
