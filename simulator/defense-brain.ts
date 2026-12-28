// DEF-001..005: joystick defense. Pulling back (the guard gesture) keeps the joystick as the
// only control; this module picks how the fighter defends each incoming strike.
// Engine-free on purpose (no three.js) so the Unreal port can copy it line for line.
//
// Rules, in plain words:
// - Every defense can be tried against every strike, but the strike changes the odds:
//   straights favour slips and parries, hooks favour rolls, body shots and kicks favour blocks.
// - Nothing is automatic. A slip, roll or parry has a success chance that falls when the
//   strike arrives too fast to react, when the defender is already busy (combinations break
//   through), and when the guard has been held for a long time (a shell blocks, it rarely slips).
// - Pulling back just before or as the strike starts is a "read": slips, rolls and parries
//   become more likely and more reliable. This is the timing skill, with no extra button.
// - A failed slip or roll leaves the head moving late with the guard off the line, so the
//   strike lands clean. A failed parry swats air with one hand; the other hand still guards.
// - Back-to-back defenses chain into combined sequences (slip then roll, block then roll,
//   roll then slip, parry then slip) that are weighted up when a second strike follows quickly.
export type DefenseKind='block'|'parry'|'slip'|'roll';
export type StrikeFamily='straight'|'hook'|'overhand'|'uppercut'|'bodyShot'|'elbow'|'knee'|'highKick'|'bodyKick'|'lowKick';
export const DEFENSE_KINDS:DefenseKind[]=['block','parry','slip','roll'];

export function strikeFamily(s:string):StrikeFamily{
 if(/LowKick/.test(s))return 'lowKick';
 if(/BodyKick/.test(s)||/^(lead|rear)Kick$/.test(s))return 'bodyKick';
 if(/HighKick/.test(s))return 'highKick';
 if(/knee/i.test(s))return 'knee';
 if(/elbow/i.test(s))return 'elbow';
 if(/uppercut/i.test(s))return 'uppercut';
 if(/BodyPunch|BodyHook/.test(s))return 'bodyShot';
 if(/Overhand/.test(s))return 'overhand';
 if(/hook/i.test(s))return 'hook';
 return 'straight';
}

// Base preference for each defense against each kind of strike (rows sum to 1).
export const DEFENSE_WEIGHTS:Record<StrikeFamily,Record<DefenseKind,number>>={
 straight:{block:.30,parry:.25,slip:.35,roll:.10},
 hook:{block:.40,parry:.05,slip:.10,roll:.45},
 overhand:{block:.35,parry:.05,slip:.25,roll:.35},
 uppercut:{block:.60,parry:.15,slip:.20,roll:.05},
 bodyShot:{block:.80,parry:.10,slip:.05,roll:.05},
 elbow:{block:.65,parry:.05,slip:.10,roll:.20},
 knee:{block:.86,parry:.10,slip:.02,roll:.02},
 highKick:{block:.65,parry:.05,slip:.10,roll:.20},
 bodyKick:{block:.86,parry:.10,slip:.02,roll:.02},
 lowKick:{block:1,parry:0,slip:0,roll:0},
};
// How reliable each defense is when it is on time and the defender is fresh.
export const DEFENSE_BASE_SUCCESS:Record<DefenseKind,number>={block:.90,parry:.55,slip:.62,roll:.60};
// Seconds the defender needs between seeing the strike and the moment it arrives.
export const DEFENSE_REACTION:Record<DefenseKind,number>={block:.10,parry:.17,slip:.16,roll:.19};
// Combined sequences: a second defense soon after a first one.
export const DEFENSE_COMBOS:Partial<Record<`${DefenseKind}>${DefenseKind}`,number>>={
 'slip>roll':1.8,'block>roll':1.6,'roll>slip':1.4,'parry>slip':1.5,'slip>slip':1.25,'roll>block':1.2,'parry>block':1.2,'block>slip':1.3,
};
export const COMBO_WINDOW=.8;
export const READ_WINDOW=.40;// pull back at most this long before the strike starts to read it
export const SHELL_AFTER=1.2;// guard held this long before the strike = shell
export const CONTACT_FRACTION=.30;// strikes can first reach the target at about this share of their duration
const LOAD_DECAY=.9,LOAD_STEP=1,LOAD_PENALTY=.18,MIN_LOAD_FACTOR=.35,MAX_SUCCESS=.92;

export type Incoming={attacker:number;serial:number;strike:string;strikeStart:number;duration:number;now:number;
 /** +1 or -1: which side of the defender (along the defender's lateral axis) the striking arm or leg starts from. */
 armSide:number;
 /** 0..1 random numbers from a seeded source, so a match replays the same. */
 roll:()=>number;
 /** AI defenders have no stick timing; give them a chance to read the strike instead. */
 aiRead?:number;};
export type DefenseOutcome='pending'|'landed'|'blocked'|'parried'|'avoided';
export type DefensePlan={attacker:number;serial:number;strike:string;family:StrikeFamily;kind:DefenseKind;success:boolean;
 read:boolean;shell:boolean;chance:number;
 /** when the head or hand starts to move, and when the strike will be over */
 start:number;end:number;
 /** lateral sign the head moves to (slip) or finishes on (roll); the parrying hand's side for a parry */
 side:number;armSide:number;
 combo:string|null;label:string;outcome:DefenseOutcome;};

const ramp=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function defenseLabel(kind:DefenseKind,combo:string|null){const n={block:'Block',parry:'Parry',slip:'Slip',roll:'Roll'}[kind];return combo?combo:n;}

export class DefenseBrain{
 load=0;guardSince=-1;guarding=false;
 last:{kind:DefenseKind;time:number;side:number;attacker:number}|null=null;
 plans:DefensePlan[]=[];
 counts:Record<DefenseKind|'combo'|'failed',number>={block:0,parry:0,slip:0,roll:0,combo:0,failed:0};
 lastLabel='';
 update(dt:number,now:number,guarding:boolean){
  if(guarding&&!this.guarding)this.guardSince=now;
  if(!guarding)this.guardSince=-1;
  this.guarding=guarding;this.load=Math.max(0,this.load-dt*LOAD_DECAY);
  const done=this.plans.filter(p=>now>p.end);this.plans=this.plans.filter(p=>now<=p.end);return done;
 }
 has(attacker:number,serial:number){return this.plans.some(p=>p.attacker===attacker&&p.serial===serial);}
 plan(attacker:number,serial:number){return this.plans.find(p=>p.attacker===attacker&&p.serial===serial)??null;}
 reset(){this.plans=[];this.load=0;this.last=null;this.guardSince=-1;this.guarding=false;}
 /** Pick and roll a defense for a strike that is on its way. Returns null when it is already too late to do anything. */
 incoming(o:Incoming):DefensePlan|null{
  if(this.has(o.attacker,o.serial))return this.plan(o.attacker,o.serial);
  const family=strikeFamily(o.strike),contact=o.strikeStart+o.duration*CONTACT_FRACTION,available=contact-o.now;
  if(available<=.02)return null;
  const guardAge=this.guardSince<0?0:o.strikeStart-this.guardSince;
  const read=o.aiRead!==undefined?o.roll()<o.aiRead:guardAge<=READ_WINDOW;
  const shell=!read&&guardAge>=SHELL_AFTER;
  const loadFactor=Math.max(MIN_LOAD_FACTOR,1-LOAD_PENALTY*this.load);
  const timing=(k:DefenseKind)=>{const late=DEFENSE_REACTION[k]-(read?.07:0)-available;return late<=0?1:Math.max(0,1-late/.10);};
  const prev=this.last&&o.now-this.last.time<=COMBO_WINDOW?this.last:null;
  const w=DEFENSE_KINDS.map(k=>{let v=DEFENSE_WEIGHTS[family][k];if(k!=='block')v*=read?1.6:shell?.45:1;else if(shell)v*=1.3;
   if(prev)v*=DEFENSE_COMBOS[`${prev.kind}>${k}`]??1;if(timing(k)<.3)v*=.3;return v;});
  const total=w.reduce((a,b)=>a+b,0);let pick=o.roll()*total,kind:DefenseKind='block';
  for(let i=0;i<w.length;i++){pick-=w[i];if(pick<=0){kind=DEFENSE_KINDS[i];break;}}
  const chance=Math.min(MAX_SUCCESS,DEFENSE_BASE_SUCCESS[kind]*loadFactor*timing(kind)*(read?1.15:shell?.9:1));
  const success=o.roll()<chance;
  // Slips go to the outside of the arm most of the time; rolls finish on the outside of a hook.
  const side=kind==='slip'?(family==='hook'?-o.armSide:o.roll()<.65?o.armSide:-o.armSide):kind==='parry'?o.armSide:o.armSide;
  const combo=prev&&DEFENSE_COMBOS[`${prev.kind}>${kind}`]?`${defenseLabel(prev.kind,null)} then ${kind}`:null;
  // A good defense starts in time to be clear before contact; a failed one starts late.
  const lead=Math.min(available,DEFENSE_REACTION[kind]);
  const start=success?contact-lead-.04:contact-.01;
  const plan:DefensePlan={attacker:o.attacker,serial:o.serial,strike:o.strike,family,kind,success,read,shell,chance,start,end:o.strikeStart+o.duration+.12,side,armSide:o.armSide,combo,label:defenseLabel(kind,combo),outcome:'pending'};
  this.plans.push(plan);this.load+=LOAD_STEP;this.last={kind,time:o.now,side,attacker:o.attacker};
  this.counts[kind]++;if(combo)this.counts.combo++;if(!success)this.counts.failed++;this.lastLabel=plan.label;
  return plan;
 }
 /** Head offset in the defender's frame: lateral (+ along the lateral axis), down (metres), back (metres). */
 headOffset(now:number){let lateral=0,down=0,back=0;
  for(const p of this.plans){if(p.kind!=='slip'&&p.kind!=='roll')continue;const t=now-p.start;if(t<=0)continue;
   const into=ramp(t/.08),out=1-ramp((now-(p.end-.14))/.14),w=Math.min(into,out);if(w<=0)continue;
   if(p.kind==='slip'){lateral+=p.side*.30*w;down+=.07*w;back+=.04*w;}
   else{const u=ramp(t/.30);lateral+=p.side*(-.08+.24*u)*w;down+=.34*w;back+=.03*w;}}
  return {lateral,down,back};
 }
 /** 0..1 how far the parrying or covering hand is through its motion, per side (+1/-1). */
 handWork(now:number){const out:{side:number;kind:'parry'|'cover'|'elbow';w:number;sweep:number}[]=[];
  for(const p of this.plans){const t=now-p.start;if(t<=0)continue;const w=Math.min(ramp(t/.08),1-ramp((now-(p.end-.12))/.12));if(w<=0)continue;
   if(p.kind==='parry'&&p.success)out.push({side:p.side,kind:'parry',w,sweep:ramp(t/.16)});
   else if(p.kind==='block'&&p.success&&(p.family==='hook'||p.family==='overhand'||p.family==='highKick'||p.family==='elbow'))out.push({side:p.armSide,kind:'cover',w,sweep:0});
   else if(p.kind==='block'&&p.success&&(p.family==='bodyShot'||p.family==='bodyKick'||p.family==='knee'))out.push({side:p.armSide,kind:'elbow',w,sweep:0});}
  return out;
 }
 /** Whether the guard hands still stop this strike: a committed slip or roll moves the hands with the head. */
 guardCovers(attacker:number,serial:number){const p=this.plan(attacker,serial);if(!p)return {left:true,right:true,parried:false};
  // A slip or roll is head movement: the strike either misses the head or lands; the gloves travel with the head and are no shield.
  if(p.kind==='slip'||p.kind==='roll')return {left:false,right:false,parried:false};
  if(p.kind==='parry'&&!p.success)return {left:p.side>0,right:p.side<0,parried:false};
  return {left:true,right:true,parried:p.kind==='parry'&&p.success};
 }
 /** Damage multiplier for a clean hit that beat this defense: moving into the strike costs more. */
 cleanHitScale(attacker:number,serial:number){const p=this.plan(attacker,serial);if(!p||p.success)return 1;
  const into=(p.kind==='slip'&&(p.family==='hook'||p.family==='overhand')&&p.side===p.armSide)||(p.kind==='roll'&&(p.family==='knee'||p.family==='uppercut'||p.family==='bodyKick'));
  return into?1.2:1;}
}

/** Seeded 0..1 numbers for one defense decision. */
export function defenseRandom(seed:number,defender:number,attacker:number,serial:number){let h=(seed^Math.imul(defender+1,0x9e3779b1)^Math.imul(attacker+7,0x85ebca6b)^Math.imul(serial+13,0xc2b2ae35))>>>0;
 return ()=>{h=(h+0x6d2b79f5)>>>0;let t=h;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}

// DEF-007: how often AI fighters defend a strike in each opponent mode. Fight nearest (and MMA,
// which maps to it) plays each fighter's own style, so it uses the style profile's guard number;
// every other mode gives all fighters one style (MODE-003, owner 2026-12-28) and uses these levels.
export const MODE_GUARD:Record<string,number>={
 idle:0,// Passive: a practice dummy that never defends
 defensive:1,// Defensive / evasive: guard up for every strike
 hunt:.40,// Approach + strike: one striking style for every opponent (MODE_STYLES.hunt)
 clinch:.40,// Approach + clinch and Active clinch: covers up on the way in
 grappler:.45,// Grappler: covers up to set up the shot
 'clinch-attacker':.35,
 'ground-pound':.30,
 pressure:.30,// Pressure: walks through strikes
};
/** The chance an AI fighter defends one strike: the mode's level where the mode overrides the style, otherwise the style's own guard. */
export function aiGuardChance(mode:string,styleGuard:number){return mode in MODE_GUARD?MODE_GUARD[mode]:styleGuard;}
