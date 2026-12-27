// Draw the studio's project sheets once, shared by monitors, pin boards and printouts.
import {basic,paint,surface} from './materials.js'
import {rand} from './build.js'
function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function txt(g,c,text,x,y,size=16){g.fillStyle=c;g.font='500 '+size+'px Helvetica, sans-serif';g.fillText(text,x,y)}
function facade(g){
 const sky=g.createLinearGradient(0,0,0,560);sky.addColorStop(0,'#939ebb');sky.addColorStop(.69,'#e6e3de');sky.addColorStop(1,'#a19580')
 rect(g,sky,0,0,960,560)
 function poly(c,p){
  g.fillStyle=c;g.beginPath();for(let j=0;j<p.length;j+=2)g.lineTo(p[j],p[j+1]);g.fill()
 }
 for(let i=0;i<30;i++)rect(g,'#9d9a9d',rand()*960,350-rand()*80,48,155)
 poly('#454958',[70,262,420,69,874,213,874,435,420,484,70,427])
 for(let i=0;i<42;i++){
   const f=i/42
   poly('#cebfa8',[420+454*f,69+144*f,427+454*f,72+144*f,427+454*f,421+8*f,420+454*f,425+8*f])
   poly('#f3f0df',[420-350*f,69+193*f,411-350*f,72+193*f,411-350*f,425,420-350*f,425])
 }
 poly('#696255',[0,486,960,445,960,560,0,560])
 poly('#e7dfd6',[0,503,960,456,960,487,0,553])
 for(let i=0;i<17;i++){
   const x=rand()*950,y=403+rand()*55,r=18+rand()*24
   rect(g,'#3e3633',x,y,4,68)
   for(let j=0;j<66;j++){
     g.fillStyle=rand()<.5?'#695f3d92':'#889053a3';g.beginPath();g.arc(x+(rand()-.5)*r*1.8,y+(rand()-.5)*r*1.5,rand()*14,0,Math.PI*2);g.fill()
   }
 }
}
function plan(g){
 rect(g,'#eceae4',0,0,960,560)
 for(let i=0;i<56;i++)rect(g,'#c7c8cb',i*18,0,1,560)
 for(let i=0;i<33;i++)rect(g,'#c7c8cb',0,i*18,960,1)
 for(let i=0;i<12;i++){
  const x=51+i%6*143,y=i<6?64:335
  g.strokeStyle='#42464a';g.lineWidth=4;g.strokeRect(x,y,143,156);g.lineWidth=1
  for(let j=0;j<7;j++)g.strokeRect(x+10+j*16,y+10,15,39)
  g.strokeRect(x+20,y+63,108,44);g.beginPath();g.arc(x+25,y+154,25,-1.57,0);g.stroke()
  txt(g,'#65676b','A – '+(101+i),x+49,y+91,14)
 }
 txt(g,'#3a3941','RIVERSIDE     /     L03    +12.000',53,287,19)
}
export function graphics(atlas){
 basic('floor',paint(512,162,g=>{
   rect(g,'#191a1c',0,0,512,162);txt(g,'#ffce82','▼   18',97,125,115)
 }),{toneMapped:false})
 basic('keys',paint(1392,480,g=>{
   for(const [j,row] of ['1234567890-=    +',' QWERTYUIOP[]    ',' ASDFGHJKL;      ',' ZXCVBNM,./      ','           ◀ ▲ ▼ ▶'].entries()){
     for(const [i,c] of [...row].entries())txt(g,'#b8b3b0',c,i*82+28,j*96+56,25)
   }
 }),{transparent:true,depthWrite:false})
 for(const [i,title] of ['第一会议室','第二会议室','项目主管','总经理室','茶水间','文印室','模型工作室','档案库','南翼  ·  设计二组','南翼  ·  出图室','项目评审室','材料样品室'].entries()){
   basic('room'+i,paint(768,242,g=>{
    rect(g,'#393434',0,0,768,242);rect(g,'#ed994a',0,0,9,242)
    txt(g,'#e0b37d','F O R M   /   18 . '+String(i+1).padStart(2,'0'),43,70,38);txt(g,'#f5e5cf',title,38,183,76)
   }))
 }
 // Two alternate studies also preserve the original layout random stream.
 const studies=[paint(960,560,facade),paint(960,560,plan)]
 const sw=atlas.width/2,sh=atlas.height/2
 function view(g,i,x,y,w,h){
   if(i>=4)g.drawImage(studies[i-4].image,x,y,w,h)
   else g.drawImage(atlas,(i%2)*sw+2,Math.floor(i/2)*sh+2,sw-4,sh-4,x,y,w,h)
 }
 const paper=paint(1664,1404,g=>{
  for(let i=0;i<6;i++)view(g,i,(i%2)*832,Math.floor(i/2)*468,832,468)
 })
 surface('paper',.84,0,{map:paper}).userData.noCast=true
 const screen=paint(2048,1776,g=>{
  for(let i=0;i<6;i++){
   g.save();g.translate((i%2)*1024,Math.floor(i/2)*592);g.scale(1024/1440,592/840)
   const dark=i===1||i===3
   rect(g,dark?'#212734':'#bcbdc1',0,0,1440,840)
   rect(g,'#21242a',0,0,1440,37)
   txt(g,'#ebe9e7','FORM   /   18         滨江艺术中心     —     Phase 03      |      A - 1.0'+i,22,25,17)
   for(let j=0;j<30;j++)rect(g,'#777982',20+j*36,47,23,11)
   if(i===0){
    rect(g,'#efedea',87,73,1076,748)
    view(g,0,107,94,1036,525)
    view(g,2,107,643,272,157);view(g,3,402,643,278,157);view(g,1,712,643,431,157)
   }else if(i===1){
    g.globalCompositeOperation='screen';g.filter='invert(1)';view(g,1,70,78,1090,707);g.filter='none';g.globalCompositeOperation='source-over'
    rect(g,'#7bcbc1',881,205,1,201);rect(g,'#7bcbc1',777,309,208,1)
   }else if(i===3){
    view(g,3,76,74,1082,717)
   }else if(i===4){
    rect(g,'#16222d',0,0,1440,840);view(g,2,3,3,1434,834)
   }else{
    rect(g,'#eeeae6',87,80,1076,721)
    view(g,i===5?1:i,117,105,1016,598)
    txt(g,'#504b49','RIVERSIDE     /     滨江艺术中心       —       0'+(i+1),125,765,25)
   }
   if(i!==4){
    for(let j=0;j<16;j++){
     rect(g,dark?'#565a64':'#d6d5d6',1186,76+j*46,232,42)
     rect(g,'#83828b',1197,88+j*46,12,12)
     txt(g,dark?'#dbd9ce':'#393b45',['Materials','Project  023','Elevation','Properties','Site'][j%5],1224,102+j*46,16)
     rect(g,'#676977',19,77+j*46,21,20)
    }
   }
   g.restore()
  }
 })
 basic('screen',screen,{toneMapped:false})
 basic('clock',paint(512,210,g=>drawClock(g,"17:57")),{toneMapped:false})
 basic('ticket',paint(720,300,g=>{
  rect(g,'#ffedcf',0,0,720,300);rect(g,'#a3352b',22,22,676,7)
  txt(g,'#361d1a','CINEMA      /      02',30,86,35);txt(g,'#36272a','19:30     HALL  6     ROW  07',30,262,24)
  txt(g,'#ad292d','♥',265,210,108)
  for(let i=0;i<16;i++)rect(g,'#8f7663',540,i*20,3,10)
  for(let x=578;x<681;x+=6)rect(g,'#2a2123',x,54,1+rand()*4,193)
 }))
 basic('spine',paint(128,640,g=>{
  rect(g,'#e7dfd0',12,20,104,300);for(let i=0;i<8;i++)rect(g,'#605856',22,50+i*19,45+rand()*40,3)
  g.fillStyle='#12151a';g.beginPath();g.arc(64,512,32,0,7);g.fill()
 }),{transparent:true})
}

export function drawClock(g,label){
 g.save()

  rect(g,'#120f10',0,0,512,210)
  g.shadowColor='#ff6725';g.shadowBlur=13;g.translate(18,17);g.transform(1,0,-.08,1,13,0)
  for(const [i,v] of Array.from(label,k=>({0:'abcdef',1:'bc',5:'acdfg',7:'abc',8:'abcdefg',9:'abcdfg'})[k]).entries()){
   if(!v){for(const y of [57,101])rect(g,'#ffdaa1',233,y,12,12);continue}
   const x=[21,119,0,273,371][i]
   for(const id of v){
    const [a,b,w,h]=({a:[7,15,62,10],b:[70,23,10,57],c:[70,90,10,57],d:[7,147,62,10],f:[0,23,10,57],g:[7,81,62,10],e:[0,90,10,57]})[id]
    rect(g,'#ffe6b1',x+a,b,w,h)
   }
  }
 g.restore()
}
