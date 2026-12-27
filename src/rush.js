// Optional time trial. Every stamp is earned from live gameplay statistics.
// The clock starts on the first input and pauses with a hidden game tab.
const $=id=>document.getElementById(id)
const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}
export function timecard(){
 const panel=$('scorecard'),paystub=$('paystub'),fill=panel.querySelector('.expiry i')
 const tasks=Array.from($('orders').children)
 const awards=[1,3,3]
 let best=0,done=0
 function reset(){
  done=0
  panel.hidden=paystub.hidden=true
  panel.classList.remove('closing')
  tasks.forEach(el=>el.classList.remove('stamped'))
 }
 function score(d,office,fx){
  const s=office.stats
  const current=[s.throwHits+s.throwPanes,s.brokenScreens,s.partitions]
  for(let i=0;i<awards.length;i++){
   const required=awards[i],amount=Math.min(current[i],required)
   write(tasks[i].lastElementChild,amount+' / '+required)
   if(amount===required&&!(done&(1<<i))){
    done|=1<<i
    d.bill+=500;d.stamps++
    tasks[i].classList.add('stamped')
    fx.play('stamp')
   }
  }
  panel.hidden=false
  const t=Math.ceil(d.left)
  panel.classList.toggle('closing',t<=10)
  write($('remains'),t===60?'01:00':'00:'+String(t).padStart(2,'0'))
  write($('points'),d.bill.toLocaleString('zh-CN')+' 分')
  fill.style.transform='scaleX('+(d.left/60)+')'
 }
 function finish(d,s){
  panel.hidden=true
  const previous=best
  best=Math.max(best,d.bill)
  write($('seal'),d.stamps===3?'全勤':'已打卡')
  write($('grade'),d.bill.toLocaleString('zh-CN'))
  write($('compare'),previous&&d.bill>previous?'刷新本次最佳　+'+(d.bill-previous):'本次打开游戏最高　'+best.toLocaleString('zh-CN'))
  const card=$('receipt')
  card.replaceChildren()
  const stats=[['完成挑战',d.stamps+' / 3'],['最高连锁','×'+d.record],['破坏物品',s.broken+' 件'],['击退同事',d.colleagues+Number(d.out>0)+' 人']]
  for(const [title,text] of stats){
   const cell=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b')
   label.textContent=title;value.textContent=text
   cell.append(label,value);card.append(cell)
  }
  paystub.hidden=false
 }
 return {score,finish,reset}
}
