export type Strike='jab'|'cross'|'leadElbow'|'rearElbow'|'hook'|'uppercut'|'shortPunch'|'knee';
export type Action='jab'|'cross'|'clinch'|'hook'|'uppercut';
export function stickVector(x:number,y:number,dead=.10){
 const n=Math.hypot(x,y);if(!Number.isFinite(n)||n<=dead)return {x:0,z:0};
 const scale=(Math.min(1,n)-dead)/(1-dead);return {x:x/n*scale,z:y/n*scale};
}
export class Actions {
 mode:'free'|'entering'|'clinch'|'exiting'='free';
 punch:Strike|null=null;queued:Strike|null=null;time=0;modeTime=0;last='Ready';count=0;
 press(a:Action){
  if(a==='clinch'){
   this.punch=null;this.queued=null;this.time=0;this.modeTime=0;
   this.mode=this.mode==='free'?'entering':this.mode==='entering'||this.mode==='clinch'?'exiting':'entering';
   this.last=this.mode==='entering'?'Clinch entry':'Clinch exit';return;
  }
  if(this.mode!=='free'&&this.mode!=='clinch'){this.last='Wait for clinch transition';return;}
  const strike:Strike=this.mode==='clinch'?(a==='jab'?'leadElbow':a==='cross'?'rearElbow':a==='hook'?'shortPunch':'knee'):a;
  if(this.punch)this.queued=strike;else this.start(strike);
 }
 start(a:Strike){this.punch=a;this.time=0;this.count++;this.last=({jab:'Jab',cross:'Cross',leadElbow:'Lead elbow',rearElbow:'Rear elbow',hook:'Hook',uppercut:'Uppercut',shortPunch:'Short punch',knee:'Knee'})[a];}
 update(dt:number,gap:number,standing:boolean){
  this.modeTime+=dt;
  if(!standing){this.mode='free';this.punch=null;this.queued=null;this.last='Reset to stand';return;}
  if(this.mode==='entering'&&gap<=1.04){this.mode='clinch';this.modeTime=0;this.last='Clinch pose';}
  if(this.mode==='entering'&&this.modeTime>8){this.mode='free';this.last='Entry timed out';}
  if(this.mode==='clinch'&&gap>1.55){this.mode='free';this.punch=null;this.queued=null;this.last='Separated';}
  if(this.mode==='exiting'&&(gap>=1.55||this.modeTime>2.0)){this.mode='free';this.last='Separated';}
  if(this.punch){this.time+=dt;if(this.time>this.duration){const q=this.queued;this.queued=null;this.punch=null;if(q)this.start(q);}}
 }
 get duration(){return this.punch==='jab'?.46:this.punch==='cross'?.56:this.punch==='knee'?.72:.55;}
 get envelope(){return this.punch?Math.sin(Math.PI*Math.min(1,this.time/this.duration)):0;}
 snapshot(){return {mode:this.mode,punch:this.punch,queued:this.queued,last:this.last,count:this.count};}
}
