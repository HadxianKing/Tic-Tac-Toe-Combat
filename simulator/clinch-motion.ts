import * as T from 'three';
export type Motion={x:number,z:number};
export type RadialInteraction='neutral'|'single-pressure'|'stalemate'|'red-drives'|'blue-drives'|'mutual-retreat';
export const RELEASE_GAP=1.43;
const INTENT=.12;
// Commands share a world/screen frame. Resolve axial intent independently of
// tangent intent. Equal inward intent resists compression; a retreating
// opponent yields to the drive, and bilateral retreat permits disengagement.
export function coupleClinch(red:Motion,blue:Motion,axis:T.Vector3){
 const d=axis.clone().setY(0).normalize(),t=new T.Vector3(-d.z,0,d.x);
 const r=new T.Vector3(red.x,0,red.z),b=new T.Vector3(blue.x,0,blue.z);
 const rt=r.dot(t),bt=b.dot(t),rn=r.dot(d),bn=b.dot(d);
 const common=rt*bt>0?Math.sign(rt)*Math.min(Math.abs(rt),Math.abs(bt)):0;
 const rotation=(rt-bt)*.78;
 let pr=rn>0?rn*.64:rn,qr=bn<0?bn*.64:bn;
 let interaction:RadialInteraction='neutral';
 if(rn>INTENT&&bn< -INTENT){pr=qr=0;interaction='stalemate';}
 else if(rn>INTENT&&bn>INTENT){pr=qr=(rn+bn)*.5;interaction='red-drives';}
 else if(rn< -INTENT&&bn< -INTENT){pr=qr=(rn+bn)*.5;interaction='blue-drives';}
 else if(rn< -INTENT&&bn>INTENT){interaction='mutual-retreat';}
 else if(Math.abs(rn)>INTENT||Math.abs(bn)>INTENT){interaction='single-pressure';}
 const p=d.clone().multiplyScalar(pr).addScaledVector(t,common+rotation);
 const q=d.clone().multiplyScalar(qr).addScaledVector(t,common-rotation);
 return {red:{x:p.x,z:p.z},blue:{x:q.x,z:q.z},rotation,translation:common,interaction};
}
export const strikePhase=(t:number)=>Math.sin(Math.PI*T.MathUtils.clamp(t,0,1));
