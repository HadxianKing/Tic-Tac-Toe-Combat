import * as T from 'three';
export const GRIPS=['classic','double-wrist','lead-collar-biceps','double-collar','crossface','double-underhooks'] as const;
export type Grip=typeof GRIPS[number];
export const gripLabels:Record<Grip,string>={classic:'mutual right collar tie / left elbow control','double-wrist':'Double wrist control','lead-collar-biceps':'Lead collar / rear biceps','double-collar':'Double collar tie',crossface:'Crossface frame','double-underhooks':'Double underhooks'};
export const gripButtons={jab:'double-wrist',cross:'lead-collar-biceps',leadHook:'double-collar',rearHook:'crossface',leadKick:'double-underhooks',rearKick:'classic'} as const;
export const gripShort:Record<Grip,string>={classic:'Standard','double-wrist':'Double wrist','lead-collar-biceps':'Collar / biceps','double-collar':'Double collar',crossface:'Crossface','double-underhooks':'Double unders'};
export const gripNotes:Record<Grip,string>={classic:'Neutral collar and arm tie. Baseline escape timing.','double-wrist':'Arm control; knees allowed, hand strikes require grip change (experimental).','lead-collar-biceps':'One collar tie and opposite biceps control; asymmetrical hand positions.','double-collar':'Posture and knees; hand strikes require grip change; holder exit 0.50s (experimental).','crossface':'Defensive frame; 1s response unless opposed by double unders; holder exit 0.50s; hand strikes require grip change (experimental).','double-underhooks':'Torso control; opponent response 0.50s unless crossface; knees allowed; hand strikes require grip change; holder exit 0.85s (experimental).'};
export const GRIP_HOLD_MS=600,GRIP_SWITCH_COOLDOWN=.8;
export type Landmarks={head:T.Vector3,neck:T.Vector3,chest:T.Vector3,abdomen:T.Vector3,leftWrist:T.Vector3,rightWrist:T.Vector3,leftBiceps:T.Vector3,rightBiceps:T.Vector3};
// Paired hand targets; visual control only, not physical grip constraints.
export function gripTargets(grip:Grip,owner:boolean,other:Landmarks,dir:T.Vector3,lead=0):T.Vector3[]{
 const side=new T.Vector3(-dir.z,0,dir.x),at=(p:T.Vector3,f:number,s:number,y=0)=>p.clone().addScaledVector(dir,f).addScaledVector(side,s).add(new T.Vector3(0,y,0));
 const collar=(s:number)=>at(other.neck,.075,s,.10),frame=(s:number)=>at(other.chest,-.12,s,.04);
 if(!owner){if(grip==='double-underhooks')return [at(other.rightBiceps,-.04,-.02),at(other.leftBiceps,-.04,.02)];if(grip==='double-wrist')return [at(other.leftWrist,-.06,-.03),at(other.rightWrist,-.06,.03)];if(grip==='double-collar')return [at(other.abdomen,-.12,-.19),at(other.abdomen,-.12,.19)];if(grip==='lead-collar-biceps')return [at(other.rightBiceps,-.05,0),frame(.17)];if(grip==='crossface')return [frame(-.18),at(other.leftBiceps,-.05,.05)];}
 if(grip==='double-underhooks')return [at(other.chest,.19,-.21,.13),at(other.chest,.19,.21,.13)];
 if(grip==='double-wrist')return [other.rightWrist.clone(),other.leftWrist.clone()];
 if(grip==='double-collar')return [collar(-.11),collar(.11)];
 if(grip==='lead-collar-biceps'){const a=[collar(-.10),other.leftBiceps.clone()];return lead===0?a:a.reverse();}
 if(grip==='crossface')return [at(other.head,-.07,.17,-.06),frame(.17)];
 return [other.rightBiceps.clone(),collar(.085)];
}

export type GripChoice={grip:Grip,order:number};
export class GripBook {
 private next=0;readonly choices:GripChoice[];
 constructor(n:number){this.choices=Array.from({length:n},()=>({grip:'classic',order:Infinity}));}
 choose(i:number,grip:Grip){const old=this.choices[i];if(old.grip===grip)return false;this.choices[i]={grip,order:grip==='classic'?Infinity:++this.next};return true;}
 reset(i:number){this.choices[i]={grip:'classic',order:Infinity};}
 retreat(defender:number,attacker:number){const cross=this.choices[defender].grip==='crossface',under=this.choices[attacker].grip==='double-underhooks';if(cross&&under)return 2/3;return cross?1:under?.5:2/3;}
 resolution(a:number,b:number){const x=this.choices[a].grip,y=this.choices[b].grip,neutral=Math.min(a,b);if(x==='classic'&&y==='classic')return {owner:neutral,grip:'classic' as Grip,kind:'neutral' as const};if(x==='classic'||y==='classic'){const owner=x==='classic'?b:a;return {owner,grip:this.choices[owner].grip,kind:'single-custom' as const};}return {owner:neutral,grip:'classic' as Grip,kind:x===y?'unresolved-same' as const:x==='crossface'&&y==='double-underhooks'||y==='crossface'&&x==='double-underhooks'?'opposed-modifiers' as const:'unresolved-matchup' as const};}
 pair(a:number,b:number){const {owner,grip}=this.resolution(a,b);return {owner,grip};}
}
export function styleGrip(skin:string):Grip{if(skin==='boxer'||skin==='kickboxer'||skin==='topknot')return 'crossface';if(skin==='wrestler'||skin==='bjj'||skin==='chinstrap')return 'double-underhooks';if(skin==='muay-thai')return 'double-collar';if(skin==='undercut')return 'double-wrist';return 'lead-collar-biceps';}
export function retreatWindow(grip:Grip,owner:number,defender:number){return grip==='crossface'&&owner===defender?1:grip==='double-underhooks'&&owner!==defender?.5:2/3;}

// The holder's occupied hands are a tradeoff. Timings are provisional game parameters.
export const GRIP_TRAITS:Record<Grip,{occupiedHands:number,maintainedHandStrikes:boolean,exitSeconds:number,focus:string}>={classic:{occupiedHands:2,maintainedHandStrikes:true,exitSeconds:2/3,focus:'Neutral; alternating releases approximated'},'double-wrist':{occupiedHands:2,maintainedHandStrikes:false,exitSeconds:2/3,focus:'Arm control'},'lead-collar-biceps':{occupiedHands:2,maintainedHandStrikes:true,exitSeconds:2/3,focus:'Asymmetric control; alternating releases approximated'},'double-collar':{occupiedHands:2,maintainedHandStrikes:false,exitSeconds:.5,focus:'Posture and knees'},crossface:{occupiedHands:2,maintainedHandStrikes:false,exitSeconds:.5,focus:'Frame and disengage'},'double-underhooks':{occupiedHands:2,maintainedHandStrikes:false,exitSeconds:.85,focus:'Torso control and takedowns'}};
export function maintainedGripStrikeAllowed(grip:Grip,owner:boolean,strike:string){return !owner||GRIP_TRAITS[grip].maintainedHandStrikes||/knee/i.test(strike);}
export function holderExitWindow(grip:Grip,owner:boolean){return owner?GRIP_TRAITS[grip].exitSeconds:2/3;}

// The reference range-dependent frame replaces distant nape contact in BOTH adapters.
export function rangedGripTargets(grip:Grip,owner:boolean,other:Landmarks,elbow:T.Vector3,fore:T.Vector3,dir:T.Vector3,gap:number,lead=0){const lateral=new T.Vector3(-dir.z,0,dir.x),head=other.head,neck=other.neck.clone(),chest=other.chest,w=T.MathUtils.smoothstep(gap,.88,1.18);const close=[elbow.clone().lerp(fore,.28).addScaledVector(dir,-.025),neck.lerp(head,.28).addScaledVector(dir,.075).addScaledVector(lateral,.085)];const extended=[fore.clone().addScaledVector(dir,-.08),chest.clone().addScaledVector(dir,-.12).addScaledVector(lateral,.16).add(new T.Vector3(0,.10,0))];if(grip!=='classic')return gripTargets(grip,owner,{...other,neck},dir,lead).map((v,j)=>v.lerp(extended[j],grip==='crossface'?Math.max(.25,w):w*.65));return close.map((v,j)=>v.lerp(extended[j],w));}
