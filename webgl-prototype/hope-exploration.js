export const treePoint=[2.125,-32.875];
export const cats=[
 {name:'杏仁',hint:'病理科南方',point:[-3.875,-28.125],color:'#d98942'},
 {name:'芝麻',hint:'腫瘤外科西北方',point:[12.625,-25.125],color:'#666881'},
 {name:'奶茶',hint:'慈恩塔西南方',point:[-7.375,-1.875],color:'#c18b62'},
 {name:'麻糬',hint:'復健科北方',point:[-13.875,17.875],color:'#f0d7c2'},
 {name:'芋圓',hint:'鵝鑾鼻燈塔北方',point:[-5.875,39.625],color:'#9e859f'}
];
export const bloomGoal=10;
export function bloomState(count,previous){
 const level=count===0?0:(count-1)%bloomGoal+1;
 return {level,celebrate:previous!=null&&Math.floor(count/bloomGoal)>Math.floor(previous/bloomGoal)};
}
export function collect(p,items,radius,owned){
 const found=[];
 items.forEach(({point:[x,z]},i)=>{
  if(!owned.has(i)&&Math.hypot(p.x-x,p.z-z)<=radius){owned.add(i);found.push(i);}
 });
 return found;
}
