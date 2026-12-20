export const MAX_CHEEK_INSET=.03;
export const MAX_TEMPLE_FILL=.02;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function clampStrength(value){return Number.isFinite(Number(value))?Math.max(0,Math.min(100,Number(value))):0;}
// Y-up coordinates: positive Z is in front of the ear. The auricle/lobe is excluded.
const outsideEar=(x,z)=>1-smooth(.205,.235,Math.abs(x))*(1-smooth(.10,.12,z));
export function cheekWeight(x,y,z){return smooth(.13,.215,Math.abs(x))*smooth(.48,.55,y)*(1-smooth(.64,.73,y))*smooth(.04,.105,z)*(1-smooth(.20,.29,z))*outsideEar(x,z);}
export function templeWeight(x,y,z){return smooth(.13,.205,Math.abs(x))*smooth(.66,.73,y)*(1-smooth(.81,.88,y))*smooth(.04,.10,z)*(1-smooth(.19,.29,z))*outsideEar(x,z);}
export function deformFaceContour(base,output,cheekStrength,templeStrength){
 if(base===output||base.length!==output.length||base.length%3)throw new Error('Contour edit requires separate, matching position buffers');
 const inset=MAX_CHEEK_INSET*clampStrength(cheekStrength)/100,fill=MAX_TEMPLE_FILL*clampStrength(templeStrength)/100;
 for(let i=0;i<base.length;i+=3){const x=base[i],y=base[i+1],z=base[i+2];output[i]=x+Math.sign(x)*(-inset*cheekWeight(x,y,z)+fill*templeWeight(x,y,z));output[i+1]=y;output[i+2]=z;}
}
