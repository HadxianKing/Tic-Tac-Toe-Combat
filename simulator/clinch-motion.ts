import * as T from 'three';
export type Motion={x:number,z:number};
// Commands share a world/screen frame. A unilateral lateral command creates
// rotation, a matched pair translates, and opposed commands rotate in place.
export function coupleClinch(red:Motion,blue:Motion,axis:T.Vector3){
 const d=axis.clone().setY(0).normalize(),t=new T.Vector3(-d.z,0,d.x);
 const r=new T.Vector3(red.x,0,red.z),b=new T.Vector3(blue.x,0,blue.z);
 const rt=r.dot(t),bt=b.dot(t),rn=r.dot(d),bn=b.dot(d);
 const common=rt*bt>0?Math.sign(rt)*Math.min(Math.abs(rt),Math.abs(bt)):0;
 const rotation=(rt-bt)*.78;
 const p=d.clone().multiplyScalar(rn>0?rn*.64:rn).addScaledVector(t,common+rotation);
 const q=d.clone().multiplyScalar(bn<0?bn*.64:bn).addScaledVector(t,common-rotation);
 return {red:{x:p.x,z:p.z},blue:{x:q.x,z:q.z},rotation,translation:common};
}
export const strikePhase=(t:number)=>Math.sin(Math.PI*T.MathUtils.clamp(t,0,1));
