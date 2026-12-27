// Mid-range NPCs keep the same head, materials, expressions, skin weights
// and motion slots. Only the index buffer changes. Source topology is
// shared by appearance, never by a specific actor's current distance.
import * as T from 'three'
export const reduced=new WeakMap()
export function register(index,array){
 const Type=index.array.constructor
 reduced.set(index,new T.BufferAttribute(new Type(array),1))
}
// Parametric grids have a duplicated closing column. Keep the seam, tips,
// outward winding and both ends of the profile. The left ear is reflected.
export function rings(mesh,width,rows,pair=false){
 const idx=mesh.geometry.index
 if(reduced.has(idx))return
 const tri=[]
 for(let n=0;n<=(pair?1:0);n++){
  const start=n*(width+1)*(rows+1)
  for(let i=0;i<rows;i+=2){
   const row=start+i*(width+1)
   const dy=Math.min(2,rows-i)*(width+1)
   for(let j=0;j<width;j+=2){
    const a=row+j,b=a+Math.min(2,width-j),c=a+dy,d=b+dy
    if(pair&&n===0)tri.push(a,c,b,c,d,b)
    else tri.push(a,b,c,c,b,d)
   }
  }
 }
 register(idx,tri)
}
export function portraitRange(head){
 const parts=[]
 head.traverse(o=>{
  if(!o.isMesh)return
  const base=o.geometry,high=base.index,mid=reduced.get(high)
  if(!mid)return
  // The same portrait may be on two independently moving workers. Keep
  // the shared morph attributes but give each mesh its own index binding,
  // including on the lite renderer that has no velocity attachment.
  const g=new T.BufferGeometry()
  g.attributes={...base.attributes}
  g.morphAttributes=base.morphAttributes
  g.morphTargetsRelative=base.morphTargetsRelative
  o.geometry=g.setIndex(high)
  parts.push({o,high,mid})
 })
 let close=true
 return distance=>{
  const high=distance<(close?3.95:3.41)
  if(close===high)return
  close=high
  for(const p of parts)p.o.geometry.setIndex(close?p.high:p.mid)
 }
}
