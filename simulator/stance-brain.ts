// STANCE-001..003: orthodox and southpaw stance.
// Everyone starts orthodox (owner direction 2026-12-28). The player switches stance from the knob
// menu (Standing section). Computer fighters switch mid-fight when it suits them, more often for
// switch-hitting styles. Engine-free so the Unreal port can copy it line for line.
export type Stance='ORTHODOX'|'SOUTHPAW';
export const DEFAULT_STANCE:Stance='ORTHODOX';
export const otherStance=(s:Stance):Stance=>s==='ORTHODOX'?'SOUTHPAW':'ORTHODOX';

// How readily each style switches stance (0..1). Counter strikers and kickboxers switch the most,
// grapplers the least. Keyed by the base style id (looks.ts baseStyle).
export const STANCE_SWITCH:Record<string,number>={
 topknot:.55,kickboxer:.45,'muay-thai':.35,mustache:.30,classic:.28,undercut:.22,boxer:.18,bjj:.15,chinstrap:.12,wrestler:.10,
};
export const stanceSwitchTendency=(style:string)=>STANCE_SWITCH[style]??.25;

// A computer fighter looks at switching once per WINDOW seconds, only while standing free, not
// striking, out of the clinch and outside punching range, so a switch never happens mid-exchange.
export const STANCE_WINDOW=2;
export const STANCE_MIN_GAP=.95,STANCE_MAX_GAP=3.2;
export const STANCE_COOLDOWN=4;
// "As needed": three clean hits taken within four seconds is a reason to change the angle.
export const HURT_HITS=3,HURT_SECONDS=4;

export type StanceContext={now:number;free:boolean;gap:number;tendency:number;
 /** seconds-ago list is not needed: pass the times of clean hits taken */ cleanHits:number[];
 /** the opponent's current stance, when known */ opponent?:Stance;
 /** 0..1 seeded random number for this decision */ roll:number;};

export class StanceBrain{
 stance:Stance=DEFAULT_STANCE;lastSwitch=-100;lastLook=-100;reason='';
 reset(){this.stance=DEFAULT_STANCE;this.lastSwitch=-100;this.lastLook=-100;this.reason='';}
 /** Returns the stance the fighter wants now. */
 step(c:StanceContext):Stance{
  if(!c.free||c.gap<STANCE_MIN_GAP||c.gap>STANCE_MAX_GAP||c.now-this.lastSwitch<STANCE_COOLDOWN)return this.stance;
  const hurt=c.cleanHits.filter(t=>c.now-t<=HURT_SECONDS).length>=HURT_HITS;
  if(!hurt&&c.now-this.lastLook<STANCE_WINDOW)return this.stance;
  this.lastLook=c.now;
  // Base chance per look, more when being hit, and a little more when the stances are mismatched
  // (open stance), where the lead hands fight for the outside angle.
  let chance=c.tendency*.45;if(hurt)chance=Math.max(chance,c.tendency*.9);
  if(c.opponent&&c.opponent!==this.stance)chance*=1.25;
  if(c.roll<chance){this.stance=otherStance(this.stance);this.lastSwitch=c.now;this.reason=hurt?'hurt':'switch';}
  return this.stance;
 }
}
