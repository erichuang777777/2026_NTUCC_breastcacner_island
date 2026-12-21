// Stylized Taiwan silhouette, north at negative Z. Shared curved cuts form ten pieces.
import {shores,modelPieces,divisionLevels,coastline as sourceCoastline} from './taiwan-coastline.js?v=15';
export const WORLD_SCALE=4.32;
// Geographic anchors are authored on the 3.6-scale map. Mesh sizes stay in world units.
export const MAP_RATIO=WORLD_SCALE/3.6;
export const SHORE_JOIN_RADIUS=WORLD_SCALE;
export const coastline=sourceCoastline.map(p=>p.map(n=>n*WORLD_SCALE));
export function mapPoint(u,v){
 const i=Math.max(0,shores.findIndex((p,j)=>j<shores.length-1&&v>=p[0]&&v<=shores[j+1][0]));
 const a=shores[i],b=shores[i+1],t=(v-a[0])/(b[0]-a[0]);
 const left=a[1]+(b[1]-a[1])*t,right=a[2]+(b[2]-a[2])*t;
 const bend=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
 return [(left+(right-left)*u+.38*bend*Math.sin(v*19))*WORLD_SCALE,(24*v-12+.72*bend*Math.sin(u*10+v*17))*WORLD_SCALE];
}
export const levels=divisionLevels;
export const bandV=(row,fraction)=>levels[row]+(levels[row+1]-levels[row])*fraction;
export const seams=[.50,.57,.45,.56,.43,.50];
export function seamAt(v){const row=Math.max(0,levels.findIndex((a,i)=>i<5&&v>=a&&v<=levels[i+1])),t=(v-levels[row])/(levels[row+1]-levels[row]);return seams[row]+(seams[row+1]-seams[row])*t+.06*Math.sin(t*Math.PI*2);}
export const pieces=modelPieces.map(p=>({...p,center:p.center.map(n=>n*WORLD_SCALE),points:p.points.map(point=>point.map(n=>n*WORLD_SCALE))}));
export const routes=[];
for(let row=0;row<5;row++)for(const f of [.26,.5,.74]){const v=bandV(row,f);routes.push(Array.from({length:61},(_,i)=>mapPoint(seamAt(v)*.5+i/60*.5,v)));}
for(const col of [0,1])routes.push(Array.from({length:241},(_,i)=>{const v=bandV(0,.26)+i/240*(bandV(4,.74)-bandV(0,.26));return mapPoint(col?(1+seamAt(v))/2:seamAt(v)/2,v);}));
// Split the static route samples along their longest axis. Keep routes in walking order.
function routeTree(points){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
 const node={left,right,top,bottom};
 if(points.length<=8)return {...node,points};
 const axis=right-left>bottom-top?0:1,mid=points.length>>1;
 points.sort((a,b)=>a[axis]-b[axis]);
 return {...node,a:routeTree(points.slice(0,mid)),b:routeTree(points.slice(mid))};
}
const tree=routeTree(routes.flat());
function bound(node,x,z){
 const dx=Math.max(node.left-x,x-node.right,0),dz=Math.max(node.top-z,z-node.bottom,0);
 return dx*dx+dz*dz;
}
// Round the pruning threshold outward; Math.hypot still decides the returned distance.
const margin=1+8*Number.EPSILON;
function nearest(node,x,z,best){
 if(node.points){
  for(const p of node.points){
   const dx=x-p[0],dz=z-p[1];
   if(dx*dx+dz*dz<=best*best*margin)best=Math.min(best,Math.hypot(dx,dz));
  }
  return best;
 }
 const a=bound(node.a,x,z),b=bound(node.b,x,z);
 if(Math.min(a,b)>best*best*margin)return best;
 best=nearest(a<b?node.a:node.b,x,z,best);
 return Math.max(a,b)<=best*best*margin?nearest(a<b?node.b:node.a,x,z,best):best;
}
export function routeClearance(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return Math.hypot(x,z);
 return nearest(tree,x,z,Infinity);
}
// Short shared shore tips connect all ten pieces, without elevated bridges.
export const joins=[];
function addJoin(point,a,b){
 let clearance=Infinity;
 for(let i=1;i<coastline.length;i++){const p=coastline[i-1],q=coastline[i],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((point[0]-p[0])*dx+(point[1]-p[1])*dz)/(dx*dx+dz*dz||1)));clearance=Math.min(clearance,Math.hypot(point[0]-p[0]-dx*t,point[1]-p[1]-dz*t));}
 const r=Math.min(SHORE_JOIN_RADIUS,clearance-.12);if(r>.6)joins.push({point,a,b,r});
}
for(let row=0;row<5;row++)for(const f of [.26,.5,.74]){const v=bandV(row,f);addJoin(mapPoint(seamAt(v),v),row*2,row*2+1);}
for(let row=1;row<5;row++)for(const col of [0,1]){const v=levels[row];addJoin(mapPoint(col?(1+seamAt(v))/2:seamAt(v)/2,v),(row-1)*2+col,row*2+col);}
export function insidePolygon(x,z,points){let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
 const a=points[i],b=points[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
}return yes;}
const bounds=pieces.map(({points})=>{
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 return {points,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)};
});
export function onLand(x,z){return bounds.some(p=>x>=p.left&&x<=p.right&&z>=p.top&&z<=p.bottom&&insidePolygon(x,z,p.points))||joins.some(j=>Math.hypot(x-j.point[0],z-j.point[1])<j.r);}
