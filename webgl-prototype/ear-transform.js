const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// These regions belong to the fixed r03 topology; use original coordinates so selection does not drift after sculpting.
export function earRegion(x,y,z){return smooth(.185,.23,Math.abs(x))*smooth(.48,.535,y)*(1-smooth(.745,.795,y))*(1-smooth(.085,.14,Math.abs(z+.02)));}
export function rootRegion(x,y,z){const ear=smooth(.21,.235,Math.abs(x))*(1-smooth(.055,.10,z));return smooth(.14,.195,Math.abs(x))*smooth(.46,.55,y)*(1-smooth(.69,.78,y))*smooth(-.12,-.035,z)*(1-smooth(.12,.22,z))*(1-ear);}
export function prepareEars(reference,current){
 const weights=new Float32Array(reference.length/3),roots=weights.slice(),pivots={};
 for(const side of [-1,1]){let nearest=Infinity,index=0;for(let i=0;i<reference.length;i+=3){const d=(reference[i]-side*.215)**2+(reference[i+1]-.635)**2+(reference[i+2]+.02)**2;if(d<nearest){nearest=d;index=i;}}pivots[side]=Array.from(current.subarray(index,index+3));}
 for(let i=0;i<weights.length;i++){weights[i]=earRegion(...reference.subarray(i*3,i*3+3));roots[i]=rootRegion(...reference.subarray(i*3,i*3+3));}return {weights,roots,pivots,reference};
}
export function transformEars(base,output,regions,{side='both',tilt=0,open=0,roll=0,inset=0}){
 if(base===output||base.length!==output.length||![tilt,open,roll,inset].every(Number.isFinite)||!['both','left','right'].includes(side))throw new Error('Invalid ear transform');
 const rad=value=>Math.max(-25,Math.min(25,value))*Math.PI/180,depth=Math.max(0,Math.min(100,inset))*.00025;
 output.set(base);
 for(let i=0;i<regions.weights.length;i++){const k=i*3,s=Math.sign(regions.reference[k]);if(!s||(side==='left'&&s<0)||(side==='right'&&s>0))continue;
 const w=regions.weights[i],p=regions.pivots[s];let x=(base[k]-p[0])*s,y=base[k+1]-p[1],z=base[k+2]-p[2];
 for(const [axis,angle] of [[0,rad(tilt)*w],[1,rad(open)*w],[2,rad(roll)*w]]){const c=Math.cos(angle),t=Math.sin(angle);if(axis===0)[y,z]=[c*y-t*z,t*y+c*z];if(axis===1)[x,z]=[c*x+t*z,-t*x+c*z];if(axis===2)[x,y]=[c*x-t*y,t*x+c*y];}
 if(w){output[k]=p[0]+x*s;output[k+1]=p[1]+y;output[k+2]=p[2]+z;}
 output[k]-=s*depth*regions.roots[i];
 }
}

// Relax only the skin beside the ear; keep the ear shell and all distant vertices fixed.
export function relaxEarRoots(reference,positions,adjacency){
 if(reference.length!==positions.length||positions.length!==adjacency.length*3)throw new Error('Invalid root mesh');
 const before=positions.slice(),active=[];
 for(let i=0;i<adjacency.length;i++){const k=i*3,[x,y,z]=reference.subarray(k,k+3);const weight=rootRegion(x,y,z)*(1-earRegion(x,y,z));if(weight>0&&adjacency[i].length)active.push([i,weight]);}
 let source=positions.slice(),next=positions.slice();
 for(let pass=0;pass<200;pass++){
  for(const [i,weight] of active){const k=i*3,neighbors=adjacency[i];for(let axis=0;axis<3;axis++){let sum=0;for(const j of neighbors)sum+=source[j*3+axis];next[k+axis]=source[k+axis]+.45*weight*(sum/neighbors.length-source[k+axis]);}
   const distance=Math.hypot(next[k]-before[k],next[k+1]-before[k+1],next[k+2]-before[k+2]);if(distance>.012)for(let axis=0;axis<3;axis++)next[k+axis]=before[k+axis]+(next[k+axis]-before[k+axis])*.012/distance;
  }
  [source,next]=[next,source];
 }
 positions.set(source);
}
