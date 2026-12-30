// BRAIN-001 (owner 2026-12-28): one full fighter brain, tuned per style.
// Built from the decision model of the vendored RFC FighterAI (vendor/rfc/src/ai/FighterAI.js,
// MIT licence, see vendor-manifest.json): strikes picked by range, distance kept per style,
// counters on the opponent's strikes, an exit angle after striking, swarming a hurt opponent,
// and backing off to circle when tired. This game has no stamina, so (owner) backing off
// happens when the fighter's own life is low. Range habits per style follow STYLE-BRAINS.md.
// Pure policy: no three.js, no engine state, seeded, so the Unreal port can copy it exactly.
import type {Strike} from './actions';
import {GroundRandom} from './ground-ai';

export type Band='outside'|'kicking'|'boxing'|'pocket'|'clinch';
// Pelvis-to-pelvis gaps in this game's metres. Punches reach about 1.0 to 1.27 (STRIKE_REACH),
// kicks a little further; the clinch is its own state.
export const BAND_EDGES={kicking:1.65,boxing:1.30,pocket:1.02};
export function bandOf(gap:number,tied:boolean):Band{return tied?'clinch':gap>BAND_EDGES.kicking?'outside':gap>BAND_EDGES.boxing?'kicking':gap>BAND_EDGES.pocket?'boxing':'pocket';}

type W<T extends string>=[T,number][];
export type ClinchMove='knee'|'elbow'|'punch'|'drive'|'shoot'|'break';
export type StyleBrain={
 prefer:Band;// where this style wants the fight
 strikes:Record<Exclude<Band,'clinch'>,W<Strike>>;// what it throws at each range
 clinch:W<ClinchMove>;// what it does once tied up
 tie:number;// chance per decision to grab a clinch when in reach
 shoot:number;// chance per decision to go for a takedown when tied close
 counter:number;// chance to answer an opponent's strike with a counter
 exit:number;// chance to take an angle out after striking
 combo:number;// most strikes in one burst
 output:number;// chance per decision to strike when in range (work rate)
 recover:number;// own life fraction under which it backs off and circles (RFC stamina rule)
 counterStrikes:W<Strike>;
 clinchOutput?:number;// BRAIN-002: chance per decision to strike while holding a knee / elbow / punch plan in the clinch (default: output)
};

// Research summary per style (sources in STYLE-BRAINS.md). Weights are relative.
export const STYLE_BRAINS:Record<string,StyleBrain>={
 // Balanced MMA (owner): a little of every style, striking, clinching and wrestling evenly spread.
 classic:{prefer:'boxing',tie:.30,shoot:.33,counter:.30,exit:.40,combo:3,output:.60,recover:.30,
  strikes:{outside:[['leadLeap',1],['leadLowKick',1]],kicking:[['rearLowKick',2],['rearBodyKick',2],['leadKick',1],['rearHighKick',1],['jab',1]],boxing:[['jab',3],['cross',3],['leadHook',2],['leadBodyPunch',1],['rearLowKick',1]],pocket:[['leadHook',2],['rearHook',2],['leadUppercut',1],['rearUppercut',1],['leadBodyHook',1],['leadKnee',1]]},
  clinch:[['knee',2],['elbow',2],['punch',2],['drive',2],['shoot',3],['break',3]],counterStrikes:[['cross',2],['leadHook',2],['rearUppercut',1]]},
 // Boxing: jab to set range, straight shots mid-range, hooks / uppercuts / body inside; no kicks;
 // in the clinch short body punches, then breaks; never shoots.
 boxer:{prefer:'boxing',tie:.04,shoot:0,counter:.45,exit:.55,combo:4,output:.70,recover:.30,
  strikes:{outside:[['leadLeap',1]],kicking:[['leadLeap',1],['rearLeap',1],['jab',2]],boxing:[['jab',4],['cross',3],['leadHook',2],['leadBodyPunch',2],['rearBodyPunch',1]],pocket:[['leadHook',3],['rearHook',2],['leadUppercut',2],['rearUppercut',2],['leadBodyHook',2],['rearBodyHook',2]]},
  clinch:[['punch',3],['break',5],['drive',1]],counterStrikes:[['cross',3],['leadHook',2],['rearUppercut',1]]},
 // Pressure boxer (swarmer): walks into the pocket, punches in bunches, body work; smothers in the clinch.
 undercut:{prefer:'pocket',tie:.15,shoot:.05,counter:.20,exit:.20,combo:5,output:.85,recover:.20,
  strikes:{outside:[['leadLeap',1],['rearOverhand',1]],kicking:[['jab',2],['leadLeap',1]],boxing:[['jab',2],['cross',2],['leadHook',2],['leadBodyHook',2]],pocket:[['leadHook',3],['rearHook',3],['leadBodyHook',3],['rearBodyHook',2],['leadUppercut',2],['rearUppercut',2]]},
  clinch:[['punch',4],['drive',2],['break',3]],counterStrikes:[['leadHook',2],['leadBodyHook',2]]},
 // Muay Thai: teep and round kicks at range, kick after punches mid-range, elbows close,
 // then the plum clinch: knees, elbows, off-balancing.
 'muay-thai':{prefer:'clinch',tie:.70,shoot:.08,counter:.30,exit:.30,combo:3,output:.65,recover:.25,
  strikes:{outside:[['leadKick',2],['rearBodyKick',1]],kicking:[['rearBodyKick',3],['rearLowKick',2],['leadKick',2],['rearHighKick',2]],boxing:[['jab',2],['cross',2],['rearBodyKick',2],['rearKnee',1]],pocket:[['leadElbow',3],['rearElbow',3],['rearKnee',2],['leadKnee',1]]},
  /* BRAIN-002 (owner 2026-12-30): more knees and elbows in the plum clinch */clinch:[['knee',7],['elbow',4],['drive',1],['break',.5]],clinchOutput:.95,counterStrikes:[['rearBodyKick',2],['rearElbow',1],['cross',1]]},
 // Kickboxing: keeps you at kicking range (low, body and head kicks, jab-cross-kick), angles out;
 // if you get close it throws hooks, uppercuts and knees, and knees in the clinch, then breaks.
 kickboxer:{prefer:'kicking',tie:.10,shoot:.03,counter:.35,exit:.60,combo:3,output:.70,recover:.30,
  strikes:{outside:[['leadKick',2],['leadLeap',1]],kicking:[['rearLowKick',3],['leadLowKick',2],['rearBodyKick',2],['rearHighKick',2],['leadHighKick',1],['jab',1]],boxing:[['jab',2],['cross',2],['leadHook',1],['rearLowKick',2]],pocket:[['leadHook',2],['rearUppercut',2],['rearKnee',3],['leadKnee',2]]},
  clinch:[['knee',5],['break',4],['punch',1]],clinchOutput:.85/* BRAIN-002: kickboxers knee more before they break */,counterStrikes:[['rearLowKick',2],['cross',2],['leadHook',1]]},
 // Counter striker: waits at the edge of range, lets the opponent come, pivots, check hook and
 // pull counter, low output, angles out after landing.
 topknot:{prefer:'kicking',tie:.10,shoot:.08,counter:.75,exit:.75,combo:2,output:.30,recover:.30,
  strikes:{outside:[['leadKick',1]],kicking:[['jab',2],['leadLowKick',1],['rearBodyKick',1]],boxing:[['jab',2],['cross',1]],pocket:[['leadHook',3],['rearUppercut',1]]},
  clinch:[['break',6],['elbow',1],['knee',1]],counterStrikes:[['leadHook',3],['cross',3],['rearUppercut',1]]},
 // BJJ: poor striking, enters behind a jab to clinch or takedown, happy on the ground (the ground
 // brain sweeps, gets up or climbs to mount and the back from its profile).
 /* BRAIN-003 (owner 2026-12-30): grapplers strike enough on their feet to defend themselves, still below every striker */bjj:{prefer:'clinch',tie:.75,shoot:.55,counter:.15,exit:.15,combo:2,output:.50,recover:.25,
  strikes:{outside:[['jab',1]],kicking:[['jab',2],['cross',1],['leadLowKick',1]],boxing:[['jab',3],['cross',2],['leadHook',1]],pocket:[['leadHook',2],['rearHook',1],['leadKnee',1]]},
  clinch:[['shoot',5],['drive',2],['knee',1]],counterStrikes:[['jab',1]]},
 // Wrestling: punches to hide the level change, shoots double / single, chains to a body lock,
 // pins on the cage; on top it holds down and hits (ground brain).
 /* BRAIN-003 */wrestler:{prefer:'clinch',tie:.85,shoot:.85,counter:.20,exit:.10,combo:2,output:.50,recover:.20,
  strikes:{outside:[['jab',1]],kicking:[['jab',2],['cross',1]],boxing:[['jab',2],['cross',2],['leadHook',1],['leadBodyPunch',1]],pocket:[['leadHook',2],['rearHook',1],['rearUppercut',1]]},
  clinch:[['shoot',6],['drive',3],['punch',1]],counterStrikes:[['cross',1]]},
 // Control grappler: clinch first, cage control, takedowns from the body lock.
 /* BRAIN-003 */chinstrap:{prefer:'clinch',tie:.85,shoot:.70,counter:.20,exit:.15,combo:2,output:.50,recover:.25,
  strikes:{outside:[['jab',1]],kicking:[['jab',2],['cross',1],['leadLowKick',1]],boxing:[['jab',2],['cross',2],['leadHook',1],['leadBodyPunch',1]],pocket:[['leadKnee',1],['leadHook',2],['rearHook',1]]},
  clinch:[['drive',4],['shoot',4],['knee',3],['punch',1]],clinchOutput:.75/* BRAIN-002: the control grappler knees more from the body lock */,counterStrikes:[['cross',1]]},
 // Mixed counter grappler: counters strikes and shoots under them when the opponent commits.
 mustache:{prefer:'boxing',tie:.45,shoot:.50,counter:.55,exit:.45,combo:2,output:.45,recover:.30,
  strikes:{outside:[['leadKick',1]],kicking:[['jab',2],['rearLowKick',1]],boxing:[['jab',2],['cross',2],['leadHook',1]],pocket:[['leadHook',2],['rearUppercut',1],['leadKnee',1]]},
  clinch:[['shoot',4],['knee',2],['elbow',1],['drive',2],['break',2]],counterStrikes:[['cross',2],['leadHook',2]]},
};
export const brainFor=(id:string)=>STYLE_BRAINS[id]??STYLE_BRAINS.classic;
export function pickWeighted<T extends string>(rng:GroundRandom,list:W<T>):T{const total=list.reduce((a,[,w])=>a+w,0);let r=rng.next()*total;for(const [v,w] of list){r-=w;if(r<=0)return v;}return list[list.length-1][0];}

export type BrainInput={gap:number,tied:boolean,close:boolean,canStrike:boolean,opponentStriking:boolean,opponentStruckAt:number,now:number,ownLife:number,opponentLife:number,atFence:boolean};
export type BrainOutput={along:number,side:number,strike:Strike|null,tie:boolean,shoot:boolean,breakTie:boolean,drive:boolean,defend:boolean,state:'engage'|'recover'|'swarm'|'exit'|'counter'};

export class FighterBrain{
 circle:1|-1=1;circleUntil=0;exitUntil=0;combo=0;lastStrikeEnd=0;counterAt=-1;counteredFor=-1;nextDecision=0;clinchMove:ClinchMove='drive';clinchUntil=0;lastOpponentStrike=-1;nextTie=0;
 constructor(readonly style:StyleBrain,readonly rng:GroundRandom){this.circle=rng.next()<.5?1:-1;}
 step(x:BrainInput):BrainOutput{
  const s=this.style,r=this.rng,out:BrainOutput={along:0,side:0,strike:null,tie:false,shoot:false,breakTie:false,drive:false,defend:false,state:'engage'};
  if(x.now>=this.circleUntil){this.circle=r.next()<.5?1:-1;this.circleUntil=x.now+r.range(1.8,4);}
  const band=bandOf(x.gap,x.tied),hurt=x.opponentLife<.30,tired=x.ownLife<s.recover&&!hurt;
  // Clinch: a held plan of knees, elbows, short punches, driving, a takedown or a break.
  if(x.tied){out.state='engage';if(x.now>=this.clinchUntil){this.clinchMove=pickWeighted(r,tired?[['break',3],...s.clinch.filter(([m])=>m!=='shoot')] as W<ClinchMove>:s.clinch);this.clinchUntil=x.now+(this.clinchMove==='shoot'?r.range(2,3.2)/* pull in, then a full one-second shot */:r.range(.7,1.6));}
   const m=this.clinchMove;out.drive=m==='drive';out.breakTie=m==='break';/* hips back and hands fighting while driving or breaking; striking in the clinch leaves the legs open to a shot */out.defend=m==='drive'||m==='break';out.shoot=m==='shoot';/* holding the takedown pulls the tie in close first (CLN-005) */
   if((m==='knee'||m==='elbow'||m==='punch')&&x.canStrike&&r.next()<(s.clinchOutput??s.output))out.strike=m==='knee'?(r.next()<.5?'rearKnee':'leadKnee'):m==='elbow'?(r.next()<.5?'leadElbow':'rearElbow'):pickWeighted(r,[['leadBodyHook',2],['rearBodyHook',2],['leadUppercut',1],['rearUppercut',1]]);
   return out;}
  // Recover (RFC stamina rule, here life): back off with the hands up, circle, jab or teep if rushed.
  if(tired){out.state='recover';if(x.gap<1.7){out.along=-.9;out.side=.35*this.circle;}else{out.side=.65*this.circle;}
   if(x.gap<1.35&&x.canStrike&&r.next()<.25){const kick=s.strikes.kicking.find(([k])=>/Kick/.test(k));out.strike=kick&&r.next()<.5?kick[0]:'jab';}return out;}
  // Swarm a hurt opponent: close fast, power shots.
  if(hurt){out.state='swarm';out.along=x.gap>1.25?1.25:.25;if(x.gap<1.3&&x.canStrike)out.strike=pickWeighted(r,[['cross',3],['rearOverhand',2],['leadHook',2],['rearUppercut',2]]);if(band==='pocket'&&x.now>=this.nextTie){this.nextTie=x.now+1;if(r.next()<s.tie*.5)out.tie=true;}return out;}
  // Counter: the opponent just threw; answer once per strike, a beat later.
  if(x.opponentStriking&&x.opponentStruckAt!==this.lastOpponentStrike){this.lastOpponentStrike=x.opponentStruckAt;if(x.gap<1.35&&r.next()<s.counter)this.counterAt=x.now+.10;}
  if(this.counterAt>0&&x.now>=this.counterAt){this.counterAt=-1;if(x.canStrike&&x.gap<1.35){out.state='counter';out.strike=pickWeighted(r,s.counterStrikes);out.side=.5*this.circle;return out;}}
  // Exit angle after a burst: step off the line.
  if(x.now<this.exitUntil){out.state='exit';out.side=.9*this.circle;out.along=-.2;return out;}
  // Distance: move to the style's preferred band, then hold it with light circling.
  const want=s.prefer,order:Band[]=['pocket','boxing','kicking','outside'],wi=want==='clinch'?0:order.indexOf(want),bi=order.indexOf(band as Band);
  if(bi>wi){out.along=x.gap>2.4?.85:.7;}else if(bi<wi){out.along=x.atFence?0:-.55;out.side=.45*this.circle;}else{out.side=.35*this.circle;out.along=(r.next()-.5)*.3;}
  // A clinch grab is a decision, rolled about once a second in reach, not every tick.
  if(x.gap<=1.25&&x.now>=this.nextTie){this.nextTie=x.now+r.range(.7,1.2);if(r.next()<(want==='clinch'?s.tie:s.tie*.6))out.tie=true;}
  // Strikes for the band it is in; a burst of up to `combo` strikes, then maybe an exit angle.
  if(x.canStrike&&band!=='outside'||x.canStrike&&band==='outside'&&x.gap<2.0){if(this.combo>0||x.now>=this.nextDecision){if(this.combo>0||r.next()<s.output){const list=s.strikes[band as Exclude<Band,'clinch'>];out.strike=pickWeighted(r,list);this.combo=this.combo>0?this.combo-1:Math.floor(r.next()*s.combo);if(this.combo===0&&r.next()<s.exit)this.exitUntil=x.now+r.range(.35,.6);}this.nextDecision=x.now+r.range(.25,.6);}}
  return out;
 }
}
