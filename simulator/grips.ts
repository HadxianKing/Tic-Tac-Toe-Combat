import * as T from 'three';
export const GRIPS=['classic','double-wrist','lead-collar-biceps','double-collar','crossface'] as const;
export type Grip=typeof GRIPS[number];
export const gripLabels:Record<Grip,string>={classic:'mutual right collar tie / left elbow control','double-wrist':'Double wrist control','lead-collar-biceps':'Lead collar / rear biceps','double-collar':'Double collar tie',crossface:'Crossface frame'};
export const gripButtons={jab:'double-wrist',cross:'lead-collar-biceps',leadHook:'double-collar',rearHook:'crossface'} as const;
export const GRIP_HOLD_MS=600,GRIP_SWITCH_COOLDOWN=.8;
export type Landmarks={head:T.Vector3,neck:T.Vector3,chest:T.Vector3,abdomen:T.Vector3,leftWrist:T.Vector3,rightWrist:T.Vector3,leftBiceps:T.Vector3,rightBiceps:T.Vector3};
// Paired hand targets; visual control only, not physical grip constraints.
export function gripTargets(grip:Grip,owner:boolean,other:Landmarks,dir:T.Vector3,lead=0):T.Vector3[]{
 const side=new T.Vector3(-dir.z,0,dir.x),at=(p:T.Vector3,f:number,s:number,y=0)=>p.clone().addScaledVector(dir,f).addScaledVector(side,s).add(new T.Vector3(0,y,0));
 const collar=(s:number)=>at(other.neck,.075,s,.10),frame=(s:number)=>at(other.chest,-.12,s,.04);
 if(!owner){if(grip==='double-wrist')return [at(other.leftWrist,-.06,-.03),at(other.rightWrist,-.06,.03)];if(grip==='double-collar')return [at(other.abdomen,-.12,-.19),at(other.abdomen,-.12,.19)];if(grip==='lead-collar-biceps')return [at(other.rightBiceps,-.05,0),frame(.17)];if(grip==='crossface')return [frame(-.18),at(other.leftBiceps,-.05,.05)];}
 if(grip==='double-wrist')return [other.rightWrist.clone(),other.leftWrist.clone()];
 if(grip==='double-collar')return [collar(-.11),collar(.11)];
 if(grip==='lead-collar-biceps'){const a=[collar(-.10),other.leftBiceps.clone()];return lead===0?a:a.reverse();}
 if(grip==='crossface')return [at(other.head,-.10,-.12,-.04),frame(.17)];
 return [other.rightBiceps.clone(),collar(.085)];
}
