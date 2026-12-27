// Adapted from our original FPS Sentinel. Local snapshot, no FPS runtime dependency.
import * as T from 'three';
const TAU=Math.PI*2, V=(...xyz)=>new T.Vector3(...xyz), sides=[-1,1];
const pelvis=0,chest=1,neck=2;
export const offsets=[[0,.95,0],[0,1.29,0],[0,1.51,0]];
// Paired shoulder, elbow, palm, hip, knee and ankle reference stations.
for(const s of sides)offsets.push([s*.185,1.495,0],[s*.185,1.175,0],
  [s*.185,.885,0],[s*.1,.91,0],[s*.1,.49,0],[s*.1,.09,0]);

offsets.push([0,1.695,0]); // eye station

function surface(shell,panel){
  const pos=[],idx=[],uv=[],colors=[],indices=[],weights=[],seams=[],reduced=[]
  const hue=new T.Color();
  const count=()=>pos.length/3;
  const add=(bone,x,y,z,u,v,tone,shade=1,blend=-1,w=0,die=0)=>{
    const off=offsets[bone];
    pos.push(off[0]+x,off[1]+y,off[2]+z);
    indices.push(bone,blend<0?bone:blend,0,0);
    weights.push(1-w,w,0,0);
    uv.push(u+bone*.23,v+bone*.09)
    hue.setHex(tone);

    colors.push(hue.r*shade,hue.g*shade,hue.b*shade);
  };
  const join=(a,b,n)=>{
    for(let j=0;j<n;j++)idx.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j);
  };
  function cap(i,n,upper){
    for(let a=1;a<n-1;a++)upper?idx.push(i,i+a,i+a+1):idx.push(i,i+a+1,i+a);
  }
  const curve=(t,e)=>Math.sign(t)*Math.pow(Math.abs(t),e);
  function loft(key,color,rows,n=14,power=.93,wrinkle=0,slope=0){
    // Bias-cut compression folds cluster at elbows and trouser cuffs.
    const cloth=(color===shell||color===panel)&&wrinkle>.046;
    if(cloth){
      n+=4;
      const dense=[];
      for(let j=0;j<rows.length;j++){
        const hi=rows[j],lo=rows[j-1];
        if(j&&hi[0]-lo[0]>.031&&lo.length<7&&hi.length<7){
          dense.push(Array.from({length:6},(_,i)=>((lo[i]??(i===5?1:0))+(hi[i]??(i===5?1:0)))*.5));
        }
        dense.push(hi);
      }
      rows=dense;
    }
    const start=count(), repeats=Math.max(1,Math.round(5*Math.max(...rows.map(r=>r[1]+r[2]))));
    for(let l=0;l<rows.length;l++){
      const [y,a,b,z=0,x=0,shade=1,blend=-1,w=0]=rows[l];
      const row=count(),phase=key*2.13+l*.19;
      for(let j=0;j<=n;j++){
        const angle=TAU*j/n,s=Math.sin(angle),t=Math.cos(angle);
        let fold=wrinkle*(Math.sin(angle*3+phase+12*y)*.47+Math.cos(angle*6+32*y-phase)*.37+
          Math.sin(angle*4+42*y+phase)*.41);
        if(cloth){
          const crease=108*y+2.6*s+Math.sin(3*angle+key)+.54*key;
          const foldLine=Math.sin(crease)*.57+.37*Math.sin(2*crease+.9);
          fold+=wrinkle*foldLine*(.75+.29*Math.cos(3*angle+48*y));
        }
        const gather=wrinkle*b*(.73*Math.sin(2*angle+phase)+.42*Math.cos(angle-11*y));
        add(key,x+curve(s,power)*a*(1+fold),y+gather,z+curve(t,power)*b*(1+fold)+slope*curve(s,power)*a,
          j/n*repeats,y*1.74,color,shade*(1+fold*(cloth?2.02:1.5)),blend,w);
      }
      seams.push([row,row+n]);
      if(l)join(row-n-1,row,n);
    }
    cap(start,n,false);cap(count()-n-1,n,true);
    // A second index buffer reuses the same skinned vertices. Preserve
    // all joint rings and strip sub-pixel piping when viewed down the hall.
    if(n<12)return
    const step=n>=36?3:n>=23?2:1,tail=count()-n-1
    for(let j=0;j<n;j+=step){
      const q=Math.min(n,j+step)
      if(j>0&&q<n)reduced.push(start,start+q,start+j,tail,tail+j,tail+q)
      for(let k=start;k<tail;k+=n+1){
        const a=k+j,b=k+q,c=a+1+n,d=b+1+n
        reduced.push(a,b,d,a,d,c)
      }
    }
  }
  function pad(key,color,x,y,z,a,h,b,power=.6,n=10){
    loft(key,color,[[-1,.76,.57],[-.7,1,.85],[.66,1,1],[1,.76,.85]].map(
      ([v,f,o])=>[y+v*h,a*f,b*f,z,x,o]),n,power);
  }
  function tube(key,color,points,r,n=6){
    let axis=V(...points[1]).sub(V(...points[0])).normalize();
    let across=Math.abs(axis.y)>.96?V(1,0,0):V(0,1,0);
    const start=count();
    for(let j=0;j<points.length;j++){
      const center=V(...points[j]),row=count();
      axis=V(...points[Math.min(j+1,points.length-1)]).sub(V(...points[Math.max(0,j-1)])).normalize();
      const normal=axis.clone().cross(across).normalize();across=normal.clone().cross(axis).normalize();
      for(let k=0;k<=n;k++){
        const radius=Array.isArray(r)?r[j]:r
        const point=center.clone().addScaledVector(across,Math.cos(k*TAU/n)*radius)
          .addScaledVector(normal,Math.sin(k*TAU/n)*radius);
        add(key,point.x,point.y,point.z,k/n,j*.1,color,.9);
      }
      if(j)join(row-n-1,row,n);
      seams.push([row,row+n]);
    }
    cap(start,n,false);cap(count()-n-1,n,true);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [name,val,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(val,size));
    {
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    }
    g.setIndex(idx)
    g.userData.farIndex=new T.Uint16BufferAttribute(reduced,1)
    return g
  }
  function bake(g){
    g.computeVertexNormals()
    const normals=g.attributes.normal;
    const a=V(),b=V();
    for(const [i,j] of seams){
      a.fromBufferAttribute(normals,i).add(b.fromBufferAttribute(normals,j)).normalize();
      normals.setXYZ(i,a.x,a.y,a.z);normals.setXYZ(j,a.x,a.y,a.z);
    }
    occlude(g)
    return g
  }
  return {loft,pad,tube,finish,bake}
}
function occlude(g){
  const {position:p,normal:n,skinIndex:b,color:c,uv1:k}=g.attributes;
  const grid=new Set(),cell=.009;
  const key=(j,x,y,z)=>j*16777216+(x+80)*65536+y*256+z;
  const px=i=>p.getX(i)/cell,py=i=>p.getY(i)/cell,pz=i=>p.getZ(i)/cell;
  for(let i=0;i<p.count;i++)grid.add(key(b.getX(i),Math.round(px(i)),Math.round(py(i)),Math.round(pz(i))));
  const faces=g.index.array;
  for(let f=0;f<faces.length;f+=3){
    const i=faces[f],j=faces[f+1],l=faces[f+2];
    grid.add(key(b.getX(i),Math.round((px(i)+px(j)+px(l))/3),Math.round((py(i)+py(j)+py(l))/3),Math.round((pz(i)+pz(j)+pz(l))/3)));
  }
  for(let i=0;i<p.count;i++){

    const x=px(i),y=py(i),z=pz(i),bone=b.getX(i);
    let shade=0;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++){
      const cos=n.getX(i)*u+n.getY(i)*v+n.getZ(i)*w;
      if(cos<.45)continue;
      for(let step=1;step<=3;step++){
        if(grid.has(key(bone,Math.round(x)+u*step,Math.round(y)+v*step,Math.round(z)+w*step))){
          shade+=cos/(1+.5*step); break;
        }
      }
    }
    const ao=Math.max(.38,1-shade*.118);
    c.setXYZ(i,c.getX(i)*ao,c.getY(i)*ao,c.getZ(i)*ao);
  }
}

function sleeve({loft,pad,tube},s,upper,shell){
  const fore=upper+1,hand=fore+1;
  loft(upper,shell,[
    [-.337,.047,.043,0,0,.68,fore,.64],[-.326,.068,.067,0,0,.89,fore,.48],
    [-.302,.075,.068,0,0,1,fore,.29],[-.281,.065,.059,0,0,.65,fore,.17],
    [-.265,.073,.07],[-.246,.069,.063,0,0,.65],[-.213,.075,.072],
    [-.186,.072,.069],[-.122,.078,.075],[-.087,.079,.074],[-.055,.08,.076],
    [-.021,.072,.071,0,-.003*s,1,chest,.09],[.006,.074,.073,0,-.012*s,.99,chest,.24],
    [.016,.068,.066,0,-.022*s,.97,chest,.41],[.025,.051,.053,0,-.03*s,.94,chest,.54],[.029,.024,.028,0,-.042*s,.89,chest,.76]
  ],24,.94,.042);
  loft(fore,shell,[[-.27,.044,.044,0,0,.64],[-.268,.05,.048],[-.257,.051,.049],
    [-.232,.055,.053],[-.221,.047,.044,0,0,.56],[-.207,.055,.053],
    [-.187,.055,.055,0,0,.79],[-.156,.062,.063],[-.114,.07,.067],
    [-.092,.066,.063,0,0,.68],[-.071,.074,.071],[-.048,.072,.066,0,0,.71,upper,.13],
    [-.027,.077,.072,0,0,.85,upper,.29],[.004,.066,.065,0,0,.95,upper,.58],
    [.026,.052,.054,0,0,.65,upper,.79]],24,.94,.05);
}
function trousers({loft,pad,tube},s,hip,panel){
  const knee=hip+1,ankle=knee+1;
  loft(hip,panel,[[-.452,.061,.068,0,0,.7,knee,.79],[-.417,.079,.082,0,0,.8,knee,.52],
    [-.389,.076,.078,0,0,.7,knee,.28],[-.367,.082,.089,-.005,0,.96,knee,.12],
    [-.346,.073,.078,0,0,.61],[-.319,.081,.092],[-.287,.087,.091],
    [-.235,.088,.102],[-.195,.099,.103],[-.159,.094,.095,0,0,.7],
    [-.113,.099,.106],[-.081,.1,.111,-.004],[-.035,.102,.114,-.006,0,.93,pelvis,.29],
    [.004,.091,.112,-.004,0,.82,pelvis,.49],[.045,.069,.096,0,0,.7,pelvis,.61]
  ],24,.9,.052);
  loft(knee,panel,[[-.347,.071,.073,0,0,.86,ankle,.1],[-.329,.075,.075],[-.307,.068,.071],[-.283,.064,.067],
    [-.25,.071,.077,-.004,0,.7],[-.216,.076,.084,-.008],[-.182,.075,.081,-.005,0,.64],
    [-.155,.083,.089,-.01],[-.128,.079,.085,-.008],[-.096,.073,.074,-.004,0,.71],
    [-.058,.077,.078,0,0,.92,hip,.17],[-.01,.078,.081,0,0,.98,hip,.4],
    [.031,.07,.072,0,0,.68,hip,.81]],24,.93,.055);
}

// Fitted jackets and pressed office trousers share the FPS bind stations.
export const jackets=[0xbca483,0x6a879b,0x652739,0x343239]
const slacks=[0x343a43,0x42444b,0x2a2932,0x36353e]
export function tailoring(id,coat=jackets[id]){
 const female=id===0||id===2,trouser=slacks[id]
 const cloth=id===3?0xeee8de:coat
 const form=surface(cloth,trouser),{loft,pad,tube}=form
 const broad=id===3 ? .025:female?-.013:.006
 // pelvis and chest blend over the whole waist; the bottom of the coat stays at the belt.
 loft(chest,coat,[
  [-.485,.22,.17,-.004,0,.79,pelvis,1],[-.477,.22,.169,-.004,0,.96,pelvis,1],
  [-.411,.219,.158,0,0,1,pelvis,1],[-.344,.201,.149,0,0,.86,pelvis,.96],
  [-.316,.189+broad,.14,0,0,.97,pelvis,.86],[-.252,.169+broad,.123+broad,0,0,.96,pelvis,.59],
  [-.204,.161+broad,.121+broad,0,0,.9,pelvis,.44],[-.146,.165+broad,.126+broad,0,0,.96,pelvis,.21],
  [-.104,.179+broad,.131+broad,.005,0,1,pelvis,.08],
  [-.051,.186+broad,.139+broad,.009],[.015,.187+broad,.144+broad,.01],
  [.065,.189+broad,.139+broad,.008],[.099,.186+broad,.127+broad,.004],
  [.143,.193+broad,.112+broad],[.167,.202+broad,.107+broad],[.186,.189,.096],[.204,.149,.081],
  [.213,.092,.069],[.216,.061,.061]
 ],42,.91,.022)
 loft(neck,[0xc98b70,0xad7354,0xc68c6f,0xad7456][id],[[-.046,.073,.072],[.003,.061,.064],[.026,.054,.059,.003,0,.88],[.063,.054,.056,.006,0,.73],[.118,.061,.064,.013,0,.69],[.155,.063,.06,.014,0,.64]],32)
 loft(pelvis,trouser,[[-.182,.139,.093],[-.124,.179,.12],[-.024,.185,.132],[.04,.141,.128]],26)
 for(const s of sides){
  const key=s<0?3:9,fore=key+1,hip=key+3,ankle=hip+2
  sleeve(form,s,key,cloth)
  trousers(form,s,hip,trouser)
  loft(fore,[0xd69c80,0xc08665,0xd29a79,0xba815f][id],[[-.302,.026,.024],[-.292,.031,.029],[-.274,.034,.032,0,0,.65]],20)
  loft(fore,0xece6db,[[-.287,.034,.033,0,0,.71],[-.286,.041,.041],[-.282,.042,.042],[-.26,.044,.044,0,0,.82],[-.248,.044,.044]],20)
  pad(fore,0xb89657,s*.042,-.274,.005,.004,.005,.005)
  // Derby shoes, piping, vamp and laces.
  const shoe=id===0?0x3a2d27:0x231e1e
  loft(ankle,shoe,[[-.081,.071,.141,.052],[-.062,.072,.145,.056],[-.043,.069,.137,.052],[-.025,.065,.111,.03],[.012,.058,.085,.006],[.045,.055,.066],[.076,.051,.056]],24,.79)
  loft(ankle,0x181619,[[-.100,.069,.137,.053],[-.095,.076,.15,.054],[-.078,.076,.15,.054],[-.075,.069,.142,.055]],24,.76)
  for(let j=0;j<4;j++)tube(ankle,0x55453c,[[-.036,.011-j*.007,.071+j*.013],[0,.019-j*.008,.073+j*.013],[.036,.011-j*.007,.071+j*.013]],.002)
  tube(hip,trouser,[[s*.091,-.159,-.013],[s*.083,-.246,-.001],[s*.078,-.325,-.002]],.002)
 }
 const g=form.finish(),p=g.attributes.position,b=g.attributes.skinIndex,w=g.attributes.skinWeight
 // Let the lower panels follow the thighs in stride. Fade through the
 // side vents into the fixed waistband and keep the centre seam continuous.
 for(let i=0;b.getX(i)===chest;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(y>.936)break
  const lift=T.MathUtils.smoothstep(.94-y,.002,.143)
  const edge=T.MathUtils.smoothstep(Math.abs(x),.003,.086)
  const share=lift*(.12+.39*edge)
  b.setZ(i,x<0?6:12);w.setZ(i,share);w.setY(i,w.getY(i)-share)
  p.setZ(i,z*(1+.057*lift*edge))
  if(z<0)p.setY(i,y+.029*(1-edge)*lift)
 }
 for(let i=0;i<p.count;i++){
  const key=b.getX(i)
  if(key<3||key===15)continue
  const hand=(key-3)%6<3
  const factor=hand?(female ? .794:.90):(female ? .878:.935)
  const x=offsets[key][0]
  p.setX(i,x+(p.getX(i)-x)*factor)
  if(hand||p.getY(i)>.2)p.setZ(i,p.getZ(i)*factor)
 }
 form.bake(g)
 g.computeBoundingSphere()
 return g
}
