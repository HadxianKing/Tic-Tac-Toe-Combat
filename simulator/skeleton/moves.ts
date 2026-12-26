import * as T from 'three';
import {HumanoidRig} from './rig';
import {applyHandShape,type HandShape} from './drive';

// Full-body moves authored directly on the skeleton (RIG-SKEL-006): the
// first celebrations that need a real human body rather than 17 blocks, a
// standing backflip and a kick-up to handstand. Keys are anatomical angles in
// degrees ([flexion, abduction, twist]); 'both' keys mirror to each side.
// The root pitches about the fighter's own side-to-side axis (positive tips
// the head backward). Joint limits apply to every frame.

type Angles=[number,number?,number?];
export type MoveKey={t:number,height?:number,forward?:number,pitch?:number,grounded?:boolean,hands?:HandShape,joints:Record<string,Angles>};
export type Move={name:string,label:string,keys:MoveKey[]};

const stand:Record<string,Angles>={bothUpperLeg:[8],bothLowerLeg:[14],bothFoot:[6],bothShoulder:[0],bothUpperArm:[10,-20],bothLowerArm:[60]};
export const MOVES:Record<'backflip'|'handstand',Move>={
 backflip:{name:'backflip',label:'Backflip (full skeleton)',keys:[
  {t:0,joints:stand,hands:'fist',grounded:true},
  {t:.16,grounded:true,height:-.24,pitch:-12,joints:{bothUpperLeg:[75],bothLowerLeg:[100],bothFoot:[28],spine:[12],spine1:[10],bothUpperArm:[-55,-10],bothLowerArm:[25]},hands:'open'},
  {t:.30,height:.18,pitch:28,joints:{bothUpperLeg:[-5],bothLowerLeg:[4],bothFoot:[-42],spine:[-14],spine1:[-10],chest:[-6],bothUpperArm:[165,10],bothLowerArm:[8]},hands:'open'},
  {t:.48,height:.78,pitch:180,joints:{bothUpperLeg:[122],bothLowerLeg:[140],bothFoot:[-20],spine:[16],spine1:[14],chest:[10],bothUpperArm:[70,5],bothLowerArm:[95],neck:[18]},hands:'grip'},
  {t:.66,height:.48,pitch:300,joints:{bothUpperLeg:[48],bothLowerLeg:[50],bothFoot:[-10],spine:[4],bothUpperArm:[110,30],bothLowerArm:[30]},hands:'open'},
  {t:.82,grounded:true,pitch:360,joints:{bothUpperLeg:[62],bothLowerLeg:[82],bothFoot:[26],spine:[10],bothUpperArm:[60,25],bothLowerArm:[35]},hands:'open'},
  {t:1,pitch:360,grounded:true,joints:stand,hands:'fist'},
 ]},
 handstand:{name:'handstand',label:'Handstand (full skeleton)',keys:[
  {t:0,joints:stand,hands:'fist',grounded:true},
  {t:.22,pitch:-45,forward:.25,grounded:true,joints:{leftUpperLeg:[70],leftLowerLeg:[60],rightUpperLeg:[-25],rightLowerLeg:[5],spine:[10],bothUpperArm:[170,5],bothLowerArm:[5],bothHand:[-60]},hands:'open'},
  {t:.45,pitch:-178,forward:.55,grounded:true,joints:{leftUpperLeg:[30],leftLowerLeg:[20],rightUpperLeg:[-30],rightLowerLeg:[4],spine:[-10],bothUpperArm:[176,6],bothLowerArm:[0],bothHand:[-75],bothFoot:[-40],neck:[-20]},hands:'spread'},
  {t:.62,pitch:-180,forward:.55,grounded:true,joints:{bothUpperLeg:[0,8],bothLowerLeg:[0],spine:[-8],bothUpperArm:[178,6],bothLowerArm:[0],bothHand:[-78],bothFoot:[-45],neck:[-22]},hands:'spread'},
  {t:.9,pitch:-182,forward:.55,grounded:true,joints:{bothUpperLeg:[-6,10],bothLowerLeg:[0],spine:[-12],bothUpperArm:[178,6],bothLowerArm:[0],bothHand:[-78],bothFoot:[-48],neck:[-22]},hands:'spread'},
  {t:1,pitch:-182,forward:.55,grounded:true,joints:{bothUpperLeg:[-6,10],bothLowerLeg:[0],spine:[-12],bothUpperArm:[178,6],bothLowerArm:[0],bothHand:[-78],bothFoot:[-48],neck:[-22]},hands:'spread'},
 ]},
};
export type MoveName=keyof typeof MOVES;
const D=Math.PI/180;
const ease=(x:number)=>x*x*(3-2*x);
function expand(j:Record<string,Angles>){const out:Record<string,Angles>={};for(const [k,v] of Object.entries(j)){if(k.startsWith('both')){const n=k.slice(4);out['left'+n]=v;out['right'+n]=v;}else out[k]=v;}return out;}

// Lowest point of the hands and feet (palms, soles, toe tips).
function lowestContact(rig:HumanoidRig){
 let y=Infinity;
 for(const s of ['left','right'])for(const n of ['Hand','MiddleProximal','Foot','BigToeDistal','Toe3Distal','LowerLeg'])if(rig.has(s+n))y=Math.min(y,rig.position[rig.get(s+n)].y-(n==='Foot'?rig.nativeRestPos[rig.get(s+'Foot')].y:n==='LowerLeg'?.06:.015));
 return y;
}

// Pose the skeleton at phase t (0..1) of a move, standing at origin facing
// along 'facing' (a rotation of fighter +X), with the floor at floorY.
export function poseMove(rig:HumanoidRig,name:MoveName,t:number,origin:T.Vector3,facing:T.Quaternion,floorY=0){
 const keys=MOVES[name].keys,x=T.MathUtils.clamp(t,0,1);
 let k=0;while(k<keys.length-2&&x>keys[k+1].t)k++;
 const a=keys[k],b=keys[k+1],u=ease(T.MathUtils.clamp((x-a.t)/Math.max(1e-6,b.t-a.t),0,1));
 const lerp=(p?:number,q?:number)=>T.MathUtils.lerp(p??0,q??0,u);
 const ja=expand(a.joints),jb=expand(b.joints);
 for(const q of rig.local)q.identity();
 const side=new T.Vector3(0,0,1);
 rig.local[0].copy(facing).multiply(new T.Quaternion().setFromAxisAngle(side,lerp(a.pitch,b.pitch)*D));
 rig.rootPosition.copy(origin).add(new T.Vector3(lerp(a.forward,b.forward),rig.joints[0].restPos.y-rig.joints[rig.get('leftFoot')].restPos.y+rig.nativeRestPos[rig.get('leftFoot')].y+lerp(a.height,b.height),0).applyQuaternion(facing));
 for(const n of new Set([...Object.keys(ja),...Object.keys(jb)])){
  if(!rig.has(n))continue;const i=rig.get(n),p=ja[n]??[0],q=jb[n]??[0];
  const flex=lerp(p[0],q[0])*D,abd=lerp(p[1],q[1])*D,twist=lerp(p[2],q[2])*D;
  if(rig.joints[i].bind)rig.setAnatomical(i,flex,abd,twist);else rig.setAngles(i,flex,abd,twist);
 }
 rig.forward();
 const hands=u<.5?a.hands??'guard':b.hands??a.hands??'guard';
 for(const s of ['left','right'] as const)applyHandShape(rig,s,hands);
 rig.forward();
 // Planted keys keep the lowest hand or foot on the floor; take-off and
 // landing blend between the planted height and the keyed flight.
 const plant=(a.grounded?1-u:0)+(b.grounded?u:0);
 if(plant>0){const low=lowestContact(rig);rig.rootPosition.y+=(floorY-low)*plant;rig.forward();}
}
