// Original TTTC duel grappling state machine. Input is intent, not an automatic win.
export type GroundStage='half-guard'|'turtle'|'one-knee'|'rear-body-lock'|'mount'|'back-control';
export const GROUND_STAGES:GroundStage[]=['half-guard','turtle','one-knee','rear-body-lock','mount','back-control'];
export const TAKEDOWN_SECONDS=1,ESCAPE_SECONDS=.85,IDLE_RESET_SECONDS=10;
export type GrappleIntent={down:boolean,up:boolean,striking:boolean};
export class Grapple {
 top=-1;stage=-1;progress=0;shot=[0,0];quiet=0;last='Ready';lastStage=-1;transition=0;cooldown=0;passive=0;
 get active(){return this.top>=0;}
 get bottom(){return this.active?1-this.top:-1;}
 get position(){return this.active?GROUND_STAGES[this.stage]:null;}
 reset(){this.top=-1;this.stage=-1;this.progress=0;this.shot=[0,0];this.quiet=0;this.cooldown=.6;this.passive=0;this.lastStage=-1;this.transition=0;}
 updateStanding(dt:number,close:boolean,intents:GrappleIntent[]){
  this.cooldown=Math.max(0,this.cooldown-dt);if(this.active)return false;
  for(let i=0;i<2;i++){const a=intents[i],b=intents[1-i];if(close&&this.cooldown===0&&a.down&&!a.striking&&!(b.up&&!b.striking)&&!(b.down&&!b.striking))this.shot[i]+=dt;else this.shot[i]=0;}
  const winner=this.shot.findIndex(t=>t>=TAKEDOWN_SECONDS-1e-8);if(winner<0)return false;
  this.top=winner;this.stage=0;this.passive=0;this.lastStage=-1;this.transition=0;this.progress=0;this.quiet=0;this.shot=[0,0];this.last='Takedown';return true;
 }
 forceTakedown(top:number){this.top=top;this.stage=0;this.passive=0;this.lastStage=-1;this.transition=0;this.progress=0;this.quiet=0;this.shot=[0,0];this.last='Counter takedown';}
 updateGround(dt:number,intents:GrappleIntent[],damage:boolean,wallMultiplier=1){
  if(!this.active)return false;this.transition=Math.min(1,this.transition+dt/.42);
  this.quiet=damage?0:this.quiet+dt;
  if(this.quiet>=IDLE_RESET_SECONDS-1e-8){this.last='Inactivity reset to standing';this.reset();return true;}
  const t=intents[this.top],b=intents[this.bottom],hold=t.down&&!t.striking,rise=b.up&&!b.striking;
  // Give the bottom fighter a short response window before positional advancement.
  if((this.stage===0||this.stage===1)&&hold&&!rise&&!b.striking&&!b.down&&!damage){this.passive+=dt;}else this.passive=0;
  if(this.passive>=1-1e-8&&this.transition>=1){this.lastStage=this.stage;this.stage=this.stage===0?4:5;this.passive=0;this.quiet=0;this.progress=0;this.transition=0;this.last=GROUND_STAGES[this.stage];return false;}
  if(rise&&!hold)this.progress+=dt*wallMultiplier;else if(!rise)this.progress=Math.max(0,this.progress-dt*.6);
  if(this.progress>=ESCAPE_SECONDS-1e-8&&this.transition>=1){this.progress=0;this.quiet=0;this.lastStage=this.stage;this.passive=0;this.stage=this.stage===4?0:this.stage===5?2:this.stage===3?6:this.stage+1;this.transition=0;if(this.stage>=GROUND_STAGES.length){this.last='Turn into close clinch';this.reset();return true;}this.last=GROUND_STAGES[this.stage];}
  return false;
 }
 canStrike(i:number){return this.active&&(i===this.top||this.stage!==1&&this.stage!==5);}
 damageScale(i:number){return i===this.top?1:.22;}
 snapshot(){return {active:this.active,top:this.top,bottom:this.bottom,stage:this.position,progress:this.progress/ESCAPE_SECONDS,takedown:this.shot.map(v=>v/TAKEDOWN_SECONDS),quiet:this.quiet,last:this.last};}
}
