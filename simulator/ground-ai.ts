// GAI-001: varied ground decisions for computer fighters, top and bottom.
// Before this, every computer fighter on top always held the opponent down and every
// computer fighter underneath always tried to get up. The ground rules (grapple.ts) only
// open mount, knee on belly and back control when the bottom fighter stops getting up,
// and a sweep only when the bottom fighter drives one, so those were never reached.
// Each fighter now picks a short plan (one to three tactics, held for a random time),
// weighted by its style profile and the position. A seeded stream makes every pair in a
// crowd fight (20 v 20 included) choose differently, while a given seed repeats exactly.
import type {Profile} from './profiles';
import type {GroundDefense} from './grapple-policy';
import type {GroundStage} from './grapple';

export type GroundTactic='rise'|'sweep'|'stall'|'cover'|'hold'|'strike'|'pin'|'ride'|'standUp';
export type GroundStep={tactic:GroundTactic,seconds:number};
export type GroundRole='top'|'bottom';
export type GroundChoice={down:boolean,up:boolean,strike:boolean,pound?:boolean,groundDefense:GroundDefense,tactic:GroundTactic,advance:'mount'|'knee-on-belly'};
export type GroundContext={stage:GroundStage,role:GroundRole,canStrike:boolean,sweepOk:boolean,allowStrike:boolean,forceStrike:boolean,allowStandUp:boolean};

// Small seeded generator (mulberry32). Same seed, same sequence, in any engine.
export class GroundRandom{
 constructor(public state:number){this.state=state>>>0;}
 next(){this.state=(this.state+0x6d2b79f5)>>>0;let t=this.state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
 range(a:number,b:number){return a+(b-a)*this.next();}
 fork(){return new GroundRandom(Math.floor(this.next()*4294967296));}
}

// How long each tactic is held before the next one (seconds, min and max).
export const TACTIC_SECONDS:Record<GroundTactic,[number,number]>={rise:[.7,1.8],sweep:[1.2,2.6],stall:[.7,1.9],cover:[.8,2.0],hold:[1.0,2.4],strike:[.5,1.3],pin:[1.0,2.8],ride:[.4,1.1],standUp:[.7,.9]};

type Plan={steps:GroundTactic[],weight:number};
const clamp=(v:number)=>Math.max(0,v);

// Weighted plans per role. Weights lean on the style profile: grapplers (shot, clinch)
// sweep and pin more, strikers (groundStrike) strike more, outside fighters (exit) get up
// and stand more. Every plan keeps some weight so no profile is locked into one answer.
export function groundPlans(profile:Profile,ctx:GroundContext):Plan[]{
 const grap=(profile.shot+profile.clinch)/2,strk=ctx.forceStrike?1:profile.groundStrike,exit=profile.exit;
 const s=ctx.allowStrike&&ctx.canStrike,plans:Plan[]=[];
 if(ctx.role==='bottom'){
  // GAI-002 (owner 2026-12-29): grapplers go for reversals from the bottom as well as getting up.
  // A BJJ fighter (bottomGame 'guard') sweeps hardest from half guard, knee on belly, mount and back
  // control; a wrestler ('scramble') switches from turtle, one knee and the rear body lock and stands up
  // everywhere. A failed reversal can turn straight into getting up, and the other way round.
  const guardSpot=['half-guard','knee-on-belly','mount','back-control'].includes(ctx.stage),scrambleSpot=['turtle','one-knee','rear-body-lock'].includes(ctx.stage);
  const bottomGame=profile.bottomGame==='guard'?(guardSpot?1.6:.6):profile.bottomGame==='scramble'?(scrambleSpot?1.6:.4):0;
  const rise=(.9+exit*1.2)*(profile.bottomGame==='scramble'?1.25:1),stall=.55+(1-exit)*.35,sweep=ctx.sweepOk?(.45+grap*1.1)*(1+bottomGame):0,strike=s?.25+strk*1.0:0;
  if(sweep&&bottomGame>0)plans.push({steps:['sweep','rise'],weight:sweep*.25*bottomGame},{steps:['rise','sweep','rise'],weight:sweep*.15*bottomGame});
  plans.push({steps:['rise'],weight:rise},{steps:['stall'],weight:stall*.8},{steps:['cover'],weight:stall*.6});
  // Holding the top fighter close only applies where the bottom fighter faces him.
  if(ctx.stage==='half-guard'||ctx.stage==='knee-on-belly'||ctx.stage==='mount')plans.push({steps:['hold'],weight:.35+grap*.4},{steps:['hold','sweep'],weight:sweep*.5});
  if(sweep){plans.push({steps:['sweep'],weight:sweep},{steps:['rise','sweep'],weight:sweep*.45},{steps:['stall','sweep'],weight:sweep*.35});}
  if(strike){plans.push({steps:['strike'],weight:strike},{steps:['strike','rise'],weight:strike*.8},{steps:['strike','strike'],weight:strike*.4});if(sweep)plans.push({steps:['strike','sweep'],weight:Math.min(strike,sweep)*.5});}
  plans.push({steps:['cover','rise'],weight:.3+exit*.3},{steps:['stall','rise'],weight:.3});
 }else{
  const pin=.9+grap*1.2,strike=s?(ctx.forceStrike?3:.3+strk*1.6):0,ride=.35+(1-grap)*.3,stand=ctx.allowStandUp?.04+exit*.18:0;
  plans.push({steps:['pin'],weight:pin},{steps:['ride'],weight:ride});
  if(strike)plans.push({steps:['strike'],weight:strike},{steps:['strike','pin'],weight:strike*.8},{steps:['pin','strike'],weight:strike*.7},{steps:['strike','strike','pin'],weight:strike*.4},{steps:['ride','strike'],weight:strike*.3});
  if(stand)plans.push({steps:['standUp'],weight:stand});
 }
 return plans.filter(p=>p.weight>0);
}

export function pickPlan(rng:GroundRandom,plans:Plan[]){const total=plans.reduce((a,p)=>a+p.weight,0);let r=rng.next()*total;for(const p of plans){r-=p.weight;if(r<=0)return p.steps;}return plans[plans.length-1].steps;}

export class GroundBrain{
 queue:GroundStep[]=[];current:GroundStep|null=null;elapsed=0;stage:GroundStage|null=null;role:GroundRole|null=null;advance:'mount'|'knee-on-belly'='knee-on-belly';
 constructor(readonly rng:GroundRandom){}
 private plan(profile:Profile,ctx:GroundContext){this.queue=pickPlan(this.rng,groundPlans(profile,ctx)).map(tactic=>{const [a,b]=TACTIC_SECONDS[tactic];return {tactic,seconds:this.rng.range(a,b)};});}
 // A new position or role (sweep, escape, advance) throws the plan away: fighters react.
 step(dt:number,profile:Profile,ctx:GroundContext):GroundChoice{
  if(ctx.stage!==this.stage||ctx.role!==this.role){this.stage=ctx.stage;this.role=ctx.role;this.queue=[];this.current=null;/* which advance the top fighter goes for from half guard: strikers lean to mount */if(ctx.stage==='half-guard')this.advance=this.rng.next()<.4+profile.groundStrike*.3?'mount':'knee-on-belly';}
  if(this.current&&this.elapsed>=this.current.seconds)this.current=null;
  if(!this.current){if(!this.queue.length)this.plan(profile,ctx);this.current=this.queue.shift()!;this.elapsed=0;}
  this.elapsed+=dt;let t=this.current.tactic;
  if(t==='strike'&&!(ctx.allowStrike&&ctx.canStrike))t=ctx.role==='top'?'pin':'rise';
  if(t==='sweep'&&!ctx.sweepOk)t='rise';
  /* GAI-004/005 (owner 2026-12-30): a grappler on top strikes at one steady pace, every 1.5 to 1.9 s, so the fighter underneath never goes the 2 s that starts the life refill, but one takedown on a full-life fighter who fights to get up costs about half the life bar, not all of it. It keeps hitting while it pins once it holds mount, knee on belly, back control or one knee; from half guard, turtle and the rear body lock it pins without striking, because a strike stops it moving up */const pound=!!profile.poundOnTop&&ctx.role==='top'&&(t==='strike'||t==='pin'&&!['half-guard','turtle','rear-body-lock'].includes(ctx.stage))&&ctx.allowStrike&&ctx.canStrike;
  return {tactic:t,down:t==='pin'||t==='sweep'||t==='strike'&&ctx.role==='top',up:t==='rise'||t==='standUp',strike:t==='strike'||pound,pound,groundDefense:t==='hold'?'hold':t==='cover'?'cover':'none',advance:this.advance};
 }
}

// Counts how often crowd fights reach each ground position (QA for GAI-001).
export class GroundTally{
 entries:Record<string,number>={};seconds:Record<string,number>={};endings:Record<string,number>={};sweeps=0;pairs=0;
 enter(position:string){this.entries[position]=(this.entries[position]??0)+1;}
 time(position:string,dt:number){this.seconds[position]=(this.seconds[position]??0)+dt;}
 end(label:string){const k=label.includes('Stood up')?'stood up':label.includes('Inactivity')?'inactivity reset':label.includes('clinch')?'back to clinch':label;this.endings[k]=(this.endings[k]??0)+1;}
 snapshot(){return {entries:{...this.entries},seconds:Object.fromEntries(Object.entries(this.seconds).map(([k,v])=>[k,Math.round(v*10)/10])),endings:{...this.endings},sweeps:this.sweeps,pairs:this.pairs};}
}
