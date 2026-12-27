// The original work floor runs from -25 to 25. The new wing shares
// both passages with it, including the continuous Rapier ground plane.
export const south=50, depth=south+25
export const doors=[[.06,2.54],[10.22,12.28]]
export const hardFloor=(x,z)=>z< -19.075||z>=25&&(x<1||z>39&&x<11.9||x>=11.9&&z<37)
export const wingPlaces=[
 ['讨论区',-1.98,28.5],['设计二组',6,29.7],['出图室',12.72,28.3],
 ['员工茶歇区',-2,42],['材料室',6.14,44.12],['评审室',15.55,42]
]
export function wingRoom(x,z){
 if(x>=11.9)return z<37?'南翼出图室':'南翼评审室'
 if(x<=1)return z<39?'南翼临江讨论区':'南翼员工茶歇区'
 return z<39?'南翼设计二组':'南翼材料室'
}
