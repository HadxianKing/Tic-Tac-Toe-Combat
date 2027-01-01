export type Strike='jab'|'cross'|'leadElbow'|'rearElbow'|'hook'|'uppercut'|'shortPunch'|'knee'|'leadKnee'|'rearKnee'|'leadKick'|'rearKick'|'leadUppercut'|'rearUppercut'|'leadBodyPunch'|'rearBodyPunch'|'leadHighKick'|'rearHighKick'|'leadBodyKick'|'rearBodyKick'|'leadLowKick'|'rearLowKick'|'leadHook'|'rearHook'|'leadBodyHook'|'rearBodyHook'|'leadExtended'|'rearExtended'|'leadLeap'|'rearLeap'|'leadGazelleHook'|'rearOverhand';
export type Action='jab'|'cross'|'clinch'|'leadHook'|'rearHook'|'leadKick'|'rearKick';
export function stickVector(x:number,y:number,dead=.10){
 const n=Math.hypot(x,y);if(!Number.isFinite(n)||n<=dead)return {x:0,z:0};
 const scale=(Math.min(1,n)-dead)/(1-dead);return {x:x/n*scale,z:y/n*scale};
}
export const strikeLabels:Record<Strike,string>={jab:'Jab',cross:'Cross',leadElbow:'Lead elbow',rearElbow:'Rear elbow',hook:'Hook',uppercut:'Uppercut',shortPunch:'Short punch',knee:'Knee',leadKnee:'Lead knee',rearKnee:'Rear knee',leadKick:'Lead kick',rearKick:'Rear kick',leadUppercut:'Lead uppercut',rearUppercut:'Rear uppercut',leadBodyPunch:'Lead body punch',rearBodyPunch:'Rear body punch',leadHighKick:'Lead high kick',rearHighKick:'Rear high kick',leadBodyKick:'Lead body kick',rearBodyKick:'Rear body kick',leadLowKick:'Lead low kick',rearLowKick:'Rear low kick',leadHook:'Lead hook',rearHook:'Rear hook',leadBodyHook:'Lead body hook',rearBodyHook:'Rear body hook',leadExtended:'Stiff jab',rearExtended:'Stiff cross',leadLeap:'Leaping jab',rearLeap:'Leaping cross',leadGazelleHook:'Gazelle hook',rearOverhand:'Rear overhand'};
export type Gesture='neutral'|'up'|'down'|'guard'|'upForward'|'upBack';
// DEF-008 (owner request 2026-12-28): the upper diagonal away from the opponent also defends while
// standing free, like the two lower diagonals. Only the band that was plain movement changes: near
// straight up stays 'up' (circle, upward attacks), and the upper diagonal toward the opponent stays
// free for upward attacks.
export const GUARD_BAND_MAX=62;// degrees either side of straight away that defend
/** DEF-010 (owner 2026-12-30): while standing free the guard follows the opponent and the camera. `away` is the
 * screen direction (x right, z down) that moves the fighter straight away from the locked-on opponent. Pushing
 * anywhere within 62 degrees of it guards: straight away, backing away with a block on one side, or backing away
 * and pulling up on the other (owner 2026-12-30: backing straight away defends too). Everything else keeps the
 * screen stick, except that a lower diagonal toward the opponent steps around him (MOVE-011). With the opponent
 * below, pushing 12, 10:30 or 1:30 guards. */
export function standingGesture(x:number,z:number,away:{x:number,z:number}):Gesture{
 const g=stickGesture(x,z),n=Math.hypot(x,z),a=Math.hypot(away.x,away.z);if(n<.38||a<1e-6)return g;
 const deg=Math.acos(Math.max(-1,Math.min(1,(x*away.x+z*away.z)/(n*a))))*180/Math.PI;
 if(deg<=GUARD_BAND_MAX)return 'guard';
 /* MOVE-011 (owner 2026-12-30): a lower diagonal on the side toward the opponent (5 o'clock with him at 3) no
  * longer blocks; it steps around him the way the upper diagonal (2 o'clock) does, mirrored. */
 return g==='guard'?'neutral':g;}
/** MOVE-010 (owner 2026-12-30): backing away runs at 90% of walking forward, whatever the guard, so a fighter
 * who moves well can back off and cut angles; the chaser keeps a small edge. `toward` points at the opponent.
 * Straight back is 0.9, sideways and forward are 1, and angles in between blend. */
export const BACK_SPEED=.9;
/** MOVE-012 (owner 2026-12-30): an invisible stance range, like the clinch range. Inside STANCE_RANGE (a step
 * outside the longest kick) fighters move carefully in their stance as before; farther out, where nobody can
 * touch anybody, they move up to OPEN_SPEED times faster, blending in up to the 2.5 m lock range (owner 2026-12-31). */
export const STANCE_RANGE=2.0,OPEN_RANGE=2.5,OPEN_SPEED=1.35;// OPEN_RANGE is the lock range (LOCK-001), so a free player is already at full open speed
export function rangeSpeed(gap:number):number{if(!Number.isFinite(gap))return 1;const t=Math.max(0,Math.min(1,(gap-STANCE_RANGE)/(OPEN_RANGE-STANCE_RANGE)));return 1+(OPEN_SPEED-1)*t*t*(3-2*t);}
/** LOCK-001: free movement (locked onto nobody) never guards or blocks; the stick just walks. */
export function freeGesture(x:number,z:number):Gesture{const g=stickGesture(x,z);return g==='guard'?'neutral':g;}
export function retreatScale(v:{x:number,z:number},toward:{x:number,z:number}):number{
 const n=Math.hypot(v.x,v.z),t=Math.hypot(toward.x,toward.z);if(n<1e-6||t<1e-6)return 1;
 const back=Math.max(0,-(v.x*toward.x+v.z*toward.z)/(n*t));return 1-(1-BACK_SPEED)*back;}
export function stickGesture(x:number,z:number):Gesture{if(z>.38&&Math.abs(x)>.28&&Math.abs(x)/z>.48&&Math.abs(x)/z<1.9)return 'guard';if(z<-.38&&Math.abs(x)<-z*.7)return 'up';if(z>.38&&Math.abs(x)<z*.7)return 'down';return 'neutral';}
export function contextualStrike(a:Exclude<Action,'clinch'>,close:boolean,clinch:boolean,gesture:Gesture='neutral',held=false):Strike{
 if(clinch){
  if(a==='jab')return 'leadElbow';
  if(a==='cross')return 'rearElbow';
  if(a==='leadKick'||a==='rearKick')return a==='leadKick'?'leadKnee':'rearKnee';
 }
 if(a==='leadHook'||a==='rearHook'){
  if(!clinch&&(gesture==='up'||gesture==='upForward'))return a==='leadHook'?'leadUppercut':'rearUppercut';
  if(!clinch&&!close&&held&&(gesture==='neutral'||gesture==='guard'||gesture==='upBack'))return a==='leadHook'?'leadGazelleHook':'rearOverhand';
  if(gesture==='down')return a==='leadHook'?'leadBodyHook':'rearBodyHook';
  return a;
 }
 if(a==='jab'||a==='cross'){if(gesture==='up'||gesture==='upForward')return a==='jab'?'leadLeap':'rearLeap';if(gesture==='down')return a==='jab'?'leadBodyPunch':'rearBodyPunch';}
 if(!close&&(a==='leadKick'||a==='rearKick')){if(gesture==='up'||gesture==='upForward'||gesture==='upBack')return a==='leadKick'?'leadHighKick':'rearHighKick';if(gesture==='down')return a==='leadKick'?'leadLowKick':'rearLowKick';if(held)return a==='leadKick'?'leadBodyKick':'rearBodyKick';}
 if(close){if(a==='jab')return 'leadElbow';if(a==='cross')return 'rearElbow';if(a==='leadKick')return 'leadKnee';if(a==='rearKick')return 'rearKnee';}
 if(held&&(a==='jab'||a==='cross'))return a==='jab'?'leadExtended':'rearExtended';
 return a;
}
export const HOLD_MS=220;
export class Actions {
 mode:'free'|'entering'|'clinch'|'exiting'='free';
 punch:Strike|null=null;queued:Strike|null=null;time=0;modeTime=0;close=false;clinchRange:'close'|'extended'='extended';extending=false;last='Ready';count=0;
 // First confirmed high-kick contact arrests additional axial rotation, not recovery.
 private highKickTurnCap=1;
 get highKickTurnWeight(){return Math.min(this.envelope,this.highKickTurnCap);}
 noteHighKickContact(){if(/HighKick$/.test(this.punch??''))this.highKickTurnCap=Math.min(this.highKickTurnCap,this.envelope);}
 press(a:Action,gesture:Gesture='neutral',held=false,override?:Strike){
  if(a==='clinch'){
   this.punch=null;this.queued=null;this.time=0;
   if(this.mode==='free'){this.mode='entering';this.modeTime=0;this.extending=false;this.last='Clinch entry';}
   else if(this.mode==='entering'){this.mode='free';this.modeTime=0;this.last='Entry cancelled';}
   else if(this.mode==='clinch'){
    if(this.clinchRange==='close'){this.extending=true;this.modeTime=0;this.last='Frame / extend collar tie';}
    else{this.mode='exiting';this.modeTime=0;this.extending=false;this.last='Attempt release';}
   }
   return;
  }
  if(this.mode!=='free'&&this.mode!=='clinch'){this.last='Wait for clinch transition';return;}
  const strike=(this.mode==='free'&&!this.close&&override)||contextualStrike(a,this.mode==='clinch'?this.clinchRange==='close':this.close,this.mode==='clinch',gesture,held);
  this.requestStrike(strike);
 }
 // Preserve the reference single buffered slot (latest eligible input wins).
 requestStrike(a:Strike){if(this.punch){this.queued=a;return false;}this.start(a);return true;}
 start(a:Strike){this.highKickTurnCap=1;this.punch=a;this.time=0;this.count++;this.last=strikeLabels[a];}
 update(dt:number,gap:number,standing:boolean,canSeparate=true,pressure=false){
  this.modeTime+=dt;
  this.close=standing&&(this.close?gap<1.00:gap<=.91);
  if(!standing){this.extending=false;this.mode='free';this.punch=null;this.queued=null;this.last='Reset to stand';return;}
  if(this.mode==='entering'&&gap<=1.22){this.mode='clinch';this.modeTime=0;this.clinchRange='extended';this.extending=false;this.last='Extended collar tie';}
  if(this.mode==='entering'&&this.modeTime>8){this.mode='free';this.last='Entry timed out';}
  if(this.mode==='clinch'||this.mode==='exiting'){
   this.clinchRange=this.clinchRange==='close'?(gap>=1.05?'extended':'close'):(gap<=.88?'close':'extended');
   if(this.extending&&(gap>=1.12||this.modeTime>1.6)){this.extending=false;this.last=gap>=1.12?'Extended collar tie':'Frame resisted';}
   if(this.mode==='exiting'){
    if(gap>=1.43){this.mode='free';this.modeTime=0;this.last='Released';}
    else if((pressure&&gap<1.03)||this.modeTime>=1.25){this.mode='clinch';this.modeTime=0;this.extending=false;this.last=pressure?'Opponent re-established tie':canSeparate?'Release resisted':'Fence: release resisted';}
   }
  }
  if(this.punch){this.time+=dt;if(this.time>this.duration){const q=this.queued;this.queued=null;this.punch=null;if(q)this.start(q);}}
 }
 get duration(){return this.punch==='jab'?.46:this.punch==='cross'?.56:/Leap|Gazelle|Overhand/.test(this.punch??'')?.68:this.punch?.toLowerCase().includes('knee')?.72:this.punch?.toLowerCase().includes('kick')?.82:.55;}
 get envelope(){return this.punch?Math.sin(Math.PI*Math.min(1,this.time/this.duration)):0;}
 snapshot(){return {mode:this.mode,close:this.close,clinchRange:this.clinchRange,extending:this.extending,punch:this.punch,queued:this.queued,last:this.last,count:this.count};}
}

export const leapingStrike=(s:string|null)=>!!s&&/Leap|Gazelle|Overhand/.test(s);
/** KICK-010 (owner 2027-01-01): the upper diagonal away from the opponent (back and up) picks 'upBack', which turns a kick into a head kick; punches and hooks treat it as neutral. */
export function attackGesture(x:number,z:number,towardSign:number):Gesture{if(z<-.38&&Math.abs(x)>.28&&Math.abs(x/z)>.48&&Math.abs(x/z)<1.9){if(x*towardSign>.28)return 'upForward';if(x*towardSign<-.28)return 'upBack';}return stickGesture(x,z);}
