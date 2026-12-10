export type Strike='jab'|'cross'|'leadElbow'|'rearElbow'|'hook'|'uppercut'|'shortPunch'|'knee'|'leadKnee'|'rearKnee'|'leadKick'|'rearKick';
export type Action='jab'|'cross'|'clinch'|'hook'|'uppercut'|'leadKick'|'rearKick';
export function stickVector(x:number,y:number,dead=.10){
 const n=Math.hypot(x,y);if(!Number.isFinite(n)||n<=dead)return {x:0,z:0};
 const scale=(Math.min(1,n)-dead)/(1-dead);return {x:x/n*scale,z:y/n*scale};
}
export const strikeLabels:Record<Strike,string>={jab:'Jab',cross:'Cross',leadElbow:'Lead elbow',rearElbow:'Rear elbow',hook:'Hook',uppercut:'Uppercut',shortPunch:'Short punch',knee:'Knee',leadKnee:'Lead knee',rearKnee:'Rear knee',leadKick:'Lead kick',rearKick:'Rear kick'};
export function contextualStrike(a:Exclude<Action,'clinch'>,close:boolean,clinch:boolean):Strike{
 if(close||clinch){if(a==='jab')return 'leadElbow';if(a==='cross')return 'rearElbow';if(a==='leadKick')return 'leadKnee';if(a==='rearKick')return 'rearKnee';}
 if(clinch&&a==='hook')return 'shortPunch';if(clinch&&a==='uppercut')return 'knee';return a;
}
export class Actions {
 mode:'free'|'entering'|'clinch'|'exiting'='free';
 punch:Strike|null=null;queued:Strike|null=null;time=0;modeTime=0;close=false;last='Ready';count=0;
 press(a:Action){
  if(a==='clinch'){
   this.punch=null;this.queued=null;this.time=0;this.modeTime=0;
   this.mode=this.mode==='free'?'entering':this.mode==='entering'||this.mode==='clinch'?'exiting':'entering';
   this.last=this.mode==='entering'?'Clinch entry':'Clinch exit';return;
  }
  if(this.mode!=='free'&&this.mode!=='clinch'){this.last='Wait for clinch transition';return;}
  const strike=contextualStrike(a,this.close,this.mode==='clinch');
  if(this.punch)this.queued=strike;else this.start(strike);
 }
 start(a:Strike){this.punch=a;this.time=0;this.count++;this.last=strikeLabels[a];}
 update(dt:number,gap:number,standing:boolean){
  this.modeTime+=dt;
  this.close=standing&&(this.close?gap<1.00:gap<=.91);
  if(!standing){this.mode='free';this.punch=null;this.queued=null;this.last='Reset to stand';return;}
  if(this.mode==='entering'&&gap<=1.04){this.mode='clinch';this.modeTime=0;this.last='Mutual right collar tie';}
  if(this.mode==='entering'&&this.modeTime>8){this.mode='free';this.last='Entry timed out';}
  if(this.mode==='clinch'&&gap>1.55){this.mode='free';this.punch=null;this.queued=null;this.last='Separated';}
  if(this.mode==='exiting'&&(gap>=1.55||this.modeTime>2.0)){this.mode='free';this.last='Separated';}
  if(this.punch){this.time+=dt;if(this.time>this.duration){const q=this.queued;this.queued=null;this.punch=null;if(q)this.start(q);}}
 }
 get duration(){return this.punch==='jab'?.46:this.punch==='cross'?.56:this.punch?.toLowerCase().includes('knee')?.72:this.punch?.toLowerCase().includes('kick')?.82:.55;}
 get envelope(){return this.punch?Math.sin(Math.PI*Math.min(1,this.time/this.duration)):0;}
 snapshot(){return {mode:this.mode,close:this.close,punch:this.punch,queued:this.queued,last:this.last,count:this.count};}
}
