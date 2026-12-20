export function buildAdjacency(indices,count){
 const sets=Array.from({length:count},()=>new Set());
 for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];for(const[x,y]of[[a,b],[b,c],[c,a]]){if(x>=count||y>=count)throw new Error('Invalid mesh index');sets[x].add(y);sets[y].add(x);}}
 return sets.map(s=>Uint32Array.from(s));
}
const falloff=t=>t>=1?0:(1-t*t)**2;
export function brushWeights(positions,normals,center,radius,view,symmetry){
 const n=positions.length/3,primary=new Float32Array(n),mirror=new Float32Array(n);if(!(radius>0))throw new Error('Invalid brush radius');
 for(let i=0;i<n;i++){const k=i*3,x=positions[k],y=positions[k+1],z=positions[k+2];
  if(normals[k]*view[0]+normals[k+1]*view[1]+normals[k+2]*view[2]>.05)primary[i]=falloff(Math.hypot(x-center[0],y-center[1],z-center[2])/radius);
  if(symmetry&&-normals[k]*view[0]+normals[k+1]*view[1]+normals[k+2]*view[2]>.05)mirror[i]=falloff(Math.hypot(x+center[0],y-center[1],z-center[2])/radius);
 }return {primary,mirror};
}
export function grabBrush(base,output,weights,delta,radius,strength){
 const amount=Math.max(0,Math.min(1,strength)),len=Math.hypot(...delta),scale=Math.min(1,radius*.6/Math.max(len*amount,1e-9))*amount;
 for(let i=0;i<weights.primary.length;i++){const p=weights.primary[i],m=weights.mirror[i],w=Math.max(p,m),k=i*3;output[k]=base[k]+delta[0]*scale*(p-m);output[k+1]=base[k+1]+delta[1]*scale*w;output[k+2]=base[k+2]+delta[2]*scale*w;}
}
export function smoothBrush(positions,adjacency,weights,strength){
 const amount=Math.max(0,Math.min(1,strength));let source=positions.slice();const temp=positions.slice();
 // Paired passes soften local ripples with less volume loss than a single average.
 for(const factor of [.5,-.53]){temp.set(source);for(let i=0;i<adjacency.length;i++){const w=Math.max(weights.primary[i],weights.mirror[i])*amount;if(!w||!adjacency[i].length)continue;for(let axis=0;axis<3;axis++){let sum=0;for(const j of adjacency[i])sum+=source[j*3+axis];temp[i*3+axis]=source[i*3+axis]+factor*w*(sum/adjacency[i].length-source[i*3+axis]);}}source=temp.slice();}
 positions.set(source);
}
export function createHistory(limit=20){
 const past=[],future=[];return {get undoCount(){return past.length;},get redoCount(){return future.length;},record(before,after){if(before.length!==after.length)throw new Error('History shape changed');if(before.every((x,i)=>x===after[i]))return false;past.push(before.slice());if(past.length>limit)past.shift();future.length=0;return true;},undo(current){if(!past.length)return null;future.push(current.slice());return past.pop();},redo(current){if(!future.length)return null;past.push(current.slice());return future.pop();}};
}
