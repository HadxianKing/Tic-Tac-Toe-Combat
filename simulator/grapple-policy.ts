// Shared game balance candidates, not measured athletic performance.
export const GRAPPLE_TIMING={shot:1,follow:2/3,defense:2/3,contestedReset:10,soloPassiveRiseDelay:3,backControlLimit:10,sweep:2} as const;
export type GroundDefense='none'|'cover'|'hold';
export function groundDefenseIntent(gesture:string,towardDot:number,stage:string|null):GroundDefense{if(gesture!=='guard'||stage==='rear-body-lock'||stage==='one-knee')return 'none';return towardDot>.12?'hold':'cover';}
export function groundDefenseFactor(d:GroundDefense,stage:string|null){return d==='none'?1:stage==='turtle'||stage==='back-control'?d==='cover'?.85:.90:d==='cover'?.65:.75;}
export function groundStalled(t:{down:boolean,striking:boolean},b:{up:boolean,down:boolean,striking:boolean,groundDefense?:GroundDefense},damage:boolean,passive:boolean){return !passive&&!damage&&!t.striking&&!b.striking&&t.down&&(b.up||b.down||b.groundDefense==='hold');}
export type GrappleFeedback={kind:'attack'|'defense'|'rise'|'none',progress:number,contested:boolean,label:string};
export const emptyFeedback=():GrappleFeedback=>({kind:'none',progress:0,contested:false,label:''});
export function standingFeedback(shot:number,tied:boolean,close:boolean,self:{down:boolean,up:boolean,striking:boolean},other:{down:boolean,up:boolean,striking:boolean,away?:boolean}):GrappleFeedback{if(!tied||self.striking)return emptyFeedback();if(self.down)return {kind:'attack',progress:Math.min(1,shot/GRAPPLE_TIMING.shot),contested:shot<=0&&(!close||!other.striking&&(other.up||other.down||!!other.away)),label:!close?'Reclosing / range':shot>0?'Takedown':'Takedown attempt'};if(self.up&&other.down&&!other.striking)return {kind:'defense',progress:0,contested:true,label:'Defending takedown'};return emptyFeedback();}
export class ClinchDownIntent{held=0;latched=false;reset(){this.held=0;this.latched=false;}step(dt:number,tied:boolean,close:boolean,intent:{down:boolean,striking:boolean}){if(!tied||!intent.down||intent.striking){this.reset();return false;}this.held+=dt;if(close||this.held>=GRAPPLE_TIMING.follow-1e-8)this.latched=true;return this.latched&&!close;}}
export type SoloPosture='supine'|'turtle'|'rising'|'standing';
// Pure policy, not yet attached to the existing paired-only runtime.
export function soloPassiveStep(state:{posture:SoloPosture,untouched:number},dt:number,touched:boolean,passive:boolean){if(state.posture==='standing'||state.posture==='rising')return state;const untouched=touched?0:state.untouched+dt;return {posture:passive&&untouched>=GRAPPLE_TIMING.soloPassiveRiseDelay?'rising' as const:state.posture,untouched};}

export type TrainingMode='grappler'|'clinch-attacker'|'ground-pound';
export function trainingBehavior(mode:string){return {special:mode==='grappler'||mode==='clinch-attacker'||mode==='ground-pound',seekClinch:mode==='grappler'||mode==='clinch-attacker'||mode==='ground-pound',seekShot:mode==='grappler'||mode==='ground-pound',standingStrike:mode!=='grappler'&&mode!=='ground-pound',groundStrike:mode!=='grappler'&&mode!=='clinch-attacker',forceGroundStrike:mode==='ground-pound'};}

// Common ground intent policy. Forward is the pair's top-to-bottom body axis,
// not an arbitrary nearest enemy. Strike, rise, sweep and guard consume movement.
export function groundMotionIntent(input:{x:number,z:number},forward:{x:number,z:number},top:boolean,gesture:string,striking:boolean,stage:string|null){
 const length=Math.hypot(forward.x,forward.z);
 const x=length>1e-8?forward.x/length:0,z=length>1e-8?forward.z/length:0;
 const along=input.x*x+input.z*z,tangent=-input.x*z+input.z*x;
 return {defense:!top&&!striking?groundDefenseIntent(gesture,-along,stage):'none' as GroundDefense,
 turn:top&&!striking&&gesture==='neutral'?Math.max(-1,Math.min(1,tangent)):0,
 scoot:!top&&!striking&&gesture==='neutral'&&along>.25};
}
export const GROUND_TURN_RATE=1.67;
export function advanceGroundScoot(clock:number,dt:number,wants:boolean){
 const remaining=Math.max(0,clock-dt);
 return wants&&remaining<=1e-8?{clock:.30,distance:.18}:{clock:remaining,distance:0};
}
