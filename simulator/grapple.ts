import {GRAPPLE_TIMING,groundStalled,groundDefenseFactor,type GroundDefense} from './grapple-policy';
// Original TTTC grappling state machine; all timings in simulated seconds.
import {wrestlingStep,type WrestlingIntent} from './wrestling-intent';
export type AdvancedGround='mount'|'knee-on-belly';
export const ADVANCED_GROUND=['knee-on-belly','mount'] as const;
export const groundLabels:Record<AdvancedGround,string>={'knee-on-belly':'Knee on belly',mount:'Mount'};
export type GroundStage='knee-on-belly'|'half-guard'|'turtle'|'one-knee'|'rear-body-lock'|'mount'|'back-control';
export const GROUND_STAGES:GroundStage[]=['half-guard','turtle','one-knee','rear-body-lock','mount','back-control'];
export const TAKEDOWN_SECONDS=1,ESCAPE_SECONDS=.85,IDLE_RESET_SECONDS=GRAPPLE_TIMING.contestedReset,CONTESTED_ESCAPE_SECONDS=2,RETURN_ESCAPE_WINDOW=.5;
export type GrappleIntent=WrestlingIntent;
export const groundTopScale=(stage:number)=>stage===4?.85:stage===5?.45:stage===0?.45:stage===1?.30:.35;
export const REGRESS_SECONDS=.6;
export class Grapple {
 advanced:AdvancedGround='mount';
 static seed=0x2f6b1d;side:1|-1=1;regress=0;
 top=-1;stage=-1;progress=0;sweep=0;shot=[0,0];quiet=0;last='Ready';lastStage=-1;transition=0;cooldown=0;passive=0;contested=0;hitOpening=false;defense:GroundDefense='none';
 get active(){return this.top>=0;}
 get bottom(){return this.active?1-this.top:-1;}
 get position(){return this.active?(this.stage===4?this.advanced:GROUND_STAGES[this.stage]):null;}
 // Pilot routes only: full guard after a mount bridge is not yet supported. No substitute landing.
 get sweepLanding(){return this.position==='half-guard'||this.position==='knee-on-belly'||this.position==='back-control'?0:this.position==='turtle'?1:-1;}
 reset(){this.top=-1;this.stage=-1;this.progress=0;this.sweep=0;this.shot=[0,0];this.quiet=0;this.cooldown=RETURN_ESCAPE_WINDOW;this.passive=0;this.lastStage=-1;this.transition=0;this.contested=0;this.hitOpening=false;this.defense='none';}
 resetShots(){this.shot=[0,0];}
 updateStanding(dt:number,close:boolean,intents:GrappleIntent[],tied=close,windows:readonly number[]=[2/3,2/3]){
  this.cooldown=Math.max(0,this.cooldown-dt);if(this.active)return false;
  const r=wrestlingStep(dt,this.shot,tied,close,intents,windows,this.cooldown===0);this.shot=r.shot;const winner=r.winner;if(winner<0)return false;
  this.forceTakedown(winner);this.last='Takedown';return true;
 }
 setAdvanced(position:AdvancedGround){if(!ADVANCED_GROUND.includes(position))return false;if(this.advanced===position)return true;this.advanced=position;return true;}
 startRear(top:number){this.forceTakedown(top);this.stage=3;this.last='Rear body lock';}
 matReturn(){if(this.active&&this.stage===3)this.move(1);}
 forceTakedown(top:number){this.top=top;/* GRP-013: each takedown lands on a side picked at random (seeded, so runs repeat): which leg the half guard traps. */Grapple.seed=(Math.imul(Grapple.seed,1103515245)+12345)>>>0;this.side=(Grapple.seed>>>16)&1?1:-1;this.stage=0;this.sweep=0;this.passive=0;this.lastStage=-1;this.transition=0;this.progress=0;this.quiet=0;this.contested=0;this.hitOpening=false;this.defense='none';this.shot=[0,0];this.last='Counter takedown';}
 // Only registered hits against the bottom create a free escape opening.
 noteBottomHit(){if(this.active)this.hitOpening=true;}
 private move(stage:number){this.lastStage=this.stage;this.stage=stage;this.progress=0;this.sweep=0;this.quiet=0;this.passive=0;this.contested=0;this.hitOpening=false;this.transition=0;this.last=stage===4?this.advanced:GROUND_STAGES[stage];}
 private escape(timed:boolean){const s=this.stage;if(s===3){this.last='Turn into close clinch';this.reset();return true;}this.move(s===4||s===5?1:s===1&&timed?3:s+1);return false;}
 updateGround(dt:number,intents:GrappleIntent[],damage:boolean,wallMultiplier=1,passiveOpponent=false){
  if(!this.active)return false;this.transition=Math.min(1,this.transition+dt/.42);
  const t=intents[this.top],b=intents[this.bottom],hold=t.down&&!t.striking,rise=b.up&&!b.striking;
  this.defense=b.striking?'none':b.groundDefense??'none';
  // Actual paired reversal pilot. Top hits do not reset; top UP cancels pending reversal.
  // Independent top release, vulnerable solo posture and full guard remain separate open features.
  // GRP-018 (owner review): the top fighter holding UP steps back one position in every
  // sequence: knee on belly or mount to half guard, back control to turtle, turtle or one
  // knee back to the rear body lock, the rear body lock back to the standing clinch, and
  // from half guard he stands up and leaves the bottom fighter on the mat.
  // RBL-003 (owner 2026-12-29): the back fighter letting go of the rear body lock pushes off into
  // open space, no clinch; the front fighter defending (escape) still turns into the close clinch.
  if(t.release&&this.stage===3&&this.transition>=1){this.regress=0;this.last='Push off';this.reset();return true;}
  if(t.up&&!t.striking&&this.transition>=1){this.regress+=dt;if(this.regress>=REGRESS_SECONDS-1e-8){this.regress=0;const s=this.stage;
   if(s===4){this.move(0);this.last='Back to half guard';return false;}if(s===5){this.move(1);this.last='Back to turtle';return false;}
   if(s===1||s===2){this.move(3);this.last='Back to the rear body lock';return false;}
   if(s===3){this.last='Push off';this.reset();return true;}
   if(s===0){this.last='Stood up — opponent left down';this.reset();return true;}}}else this.regress=0;
  if(t.up){this.sweep=0;}else if(b.down&&!b.striking&&this.sweepLanding>=0&&this.transition>=1){this.sweep+=dt;this.quiet=0;this.passive=0;this.contested=0;this.progress=0;if(this.sweep>=GRAPPLE_TIMING.sweep-1e-8){const next=this.sweepLanding;this.top=1-this.top;this.move(next);this.last='Ground reversal — roles swapped';}return false;}else this.sweep=0;
  this.quiet=groundStalled(t,b,damage,passiveOpponent)?this.quiet+dt:0;
  if(this.quiet>=IDLE_RESET_SECONDS-1e-8){this.last='Inactivity reset to standing';this.reset();return true;}
  // Bottom attacks are not escape defense; top can advance if bottom stops rising.
  if((this.stage===0||this.stage===1||this.stage===3)&&hold&&!rise&&this.defense!=='hold'&&!damage)this.passive+=dt;else this.passive=0;
  if(this.passive>=1-1e-8&&this.transition>=1){this.move(this.stage===0?4:this.stage===1?5:1);return false;}
  if(this.stage!==0&&hold&&rise)this.contested+=dt;else this.contested=0;
  if(rise&&!hold)this.progress+=dt*wallMultiplier;else if(!rise)this.progress=Math.max(0,this.progress-dt*.6);
  // A landed strike grants one opportunity, not an automatic escape for an idle player.
  if(this.hitOpening&&rise)this.progress=ESCAPE_SECONDS;
  if(this.transition>=1&&(this.progress>=ESCAPE_SECONDS-1e-8||this.contested>=CONTESTED_ESCAPE_SECONDS-1e-8))return this.escape(this.contested>=CONTESTED_ESCAPE_SECONDS-1e-8);
  return false;
 }
 canStrike(i:number){return this.active&&(i===this.top||this.stage!==1&&this.stage!==5);}
 damageScale(i:number){return i===this.top?groundTopScale(this.stage)*groundDefenseFactor(this.defense,this.position):.22;}
 snapshot(){return {regress:this.regress/REGRESS_SECONDS,active:this.active,top:this.top,bottom:this.bottom,stage:this.position,side:this.side,advanced:this.advanced,sweepProgress:this.sweep/GRAPPLE_TIMING.sweep,sweepSupported:this.sweepLanding>=0,progress:this.progress/ESCAPE_SECONDS,takedown:this.shot.map(v=>v/TAKEDOWN_SECONDS),quiet:this.quiet,defense:this.defense,contested:this.contested,contestedProgress:this.stage!==0?this.contested/CONTESTED_ESCAPE_SECONDS:0,stageLimit:this.stage===0?IDLE_RESET_SECONDS:CONTESTED_ESCAPE_SECONDS,hitOpening:this.hitOpening,last:this.last};}
}
