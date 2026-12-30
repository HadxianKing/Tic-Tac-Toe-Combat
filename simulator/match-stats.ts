// STAT-001..005 (owner 2026-12-30): every match runs on a 5 minute clock, and ends sooner when the
// lives run out. Each fighter's numbers are kept through the match and shown on a stats screen at the
// end; a tally across matches shows which fighter style keeps winning and what it does better.
// Engine-free so the lab tests (and a later Unreal port) can use it as it is.
export const MATCH_SECONDS=300;
export type StrikeKind='punch'|'kick'|'knee'|'elbow';
export const strikeKind=(s:string):StrikeKind=>/elbow/i.test(s)?'elbow':/knee/i.test(s)?'knee':/kick/i.test(s)?'kick':'punch';
const kinds=():Record<StrikeKind,number>=>({punch:0,kick:0,knee:0,elbow:0});
export type FighterLine={
 fighter:number,style:string,team:number|null,
 thrown:Record<StrikeKind,number>,landed:Record<StrikeKind,number>,blocked:number,
 damageDealt:number,damageTaken:number,refHits:number,
 knockedDown:number,revives:number,
 takedowns:number,reversals:number,
 groundTop:number,groundBottom:number,dominant:number,clinch:number,
 defenses:number,defenseTries:number,
 eliminatedAt:number|null,eliminatedBy:number|null,lastAttacker:number,
};
export type MatchEnd='time'|'lives'|'player'|'running';/* player: the player was out of lives and skipped to the results (STAT-012) */
export type StatRow=FighterLine&{
 place:number,winner:boolean,livesRemaining:number|null,knockouts:number,finishes:number,
 survived:number,strikesThrown:number,strikesLanded:number,accuracy:number,eliminated:boolean,
};
export type MatchReport={end:MatchEnd,seconds:number,limit:number,lives:number,teams:boolean,winner:number|null,winnerTeam:number|null,rows:StatRow[]};
export type MatchSnapshot={playerOut?:boolean,lives:number,done:boolean,winner:number|null,teams:number[]|null,eliminated:boolean[],knockdowns:number[],scored:number[]};
export class MatchStats {
 readonly lines:FighterLine[];private seen:number[];private tops=new Map<string,number>();
 constructor(n:number,styles:string[]=[],teams:number[]|null=null){
  this.lines=Array.from({length:n},(_,i)=>({fighter:i,style:styles[i]??'',team:teams?.[i]??null,thrown:kinds(),landed:kinds(),blocked:0,damageDealt:0,damageTaken:0,refHits:0,knockedDown:0,revives:0,takedowns:0,reversals:0,groundTop:0,groundBottom:0,dominant:0,clinch:0,defenses:0,defenseTries:0,eliminatedAt:null,eliminatedBy:null,lastAttacker:-1}));
  this.seen=Array(n).fill(0);
 }
 /** A fighter's strike counter moved on: one more strike thrown. */
 observe(i:number,count:number,strike:string|null){if(count!==this.seen[i]){this.seen[i]=count;if(strike)this.lines[i].thrown[strikeKind(strike)]++;}}
 hit(i:number,j:number,strike:string,guarded:boolean,damage:number){const a=this.lines[i],b=this.lines[j];if(guarded)a.blocked++;else a.landed[strikeKind(strike)]++;a.damageDealt+=damage;b.damageTaken+=damage;b.lastAttacker=i;}
 refHit(i:number){this.lines[i].refHits++;}
 knockdown(j:number,attacker:number){this.lines[j].knockedDown++;if(attacker>=0&&attacker!==j)this.lines[j].lastAttacker=attacker;}
 revive(i:number){this.lines[i].revives++;}
 takedown(top:number){this.lines[top].takedowns++;}
 defense(j:number,worked:boolean){this.lines[j].defenseTries++;if(worked)this.lines[j].defenses++;}
 /** Ground pairs this tick, as [top, bottom, dominant]. A pair whose top fighter changed is a reversal. */
 ground(dt:number,pairs:{key:string,top:number,bottom:number,dominant:boolean}[]){const keys=new Set<string>();for(const p of pairs){keys.add(p.key);this.lines[p.top].groundTop+=dt;this.lines[p.bottom].groundBottom+=dt;if(p.dominant)this.lines[p.top].dominant+=dt;const was=this.tops.get(p.key);if(was!==undefined&&was!==p.top)this.lines[p.top].reversals++;this.tops.set(p.key,p.top);}for(const k of [...this.tops.keys()])if(!keys.has(k))this.tops.delete(k);}
 clinch(dt:number,i:number){this.lines[i].clinch+=dt;}
 eliminations(eliminated:boolean[],now:number){eliminated.forEach((e,i)=>{const l=this.lines[i];if(e&&l.eliminatedAt===null){l.eliminatedAt=now;l.eliminatedBy=l.lastAttacker>=0?l.lastAttacker:null;}});}
 report(m:MatchSnapshot,now:number,limit=MATCH_SECONDS):MatchReport{
  this.eliminations(m.eliminated,now);
  const end:MatchEnd=!m.done?'running':limit>0&&now>=limit-1e-6?'time':m.playerOut?'player':'lives';
  const finishes=this.lines.map(()=>0);for(const l of this.lines)if(l.eliminatedBy!==null)finishes[l.eliminatedBy]++;
  const winnerTeam=m.teams&&m.done?m.winner:null,winner=!m.teams&&m.done?m.winner:null;
  const rows:StatRow[]=this.lines.map((l,i)=>{const thrown=Object.values(l.thrown).reduce((a,b)=>a+b,0),landed=Object.values(l.landed).reduce((a,b)=>a+b,0);
   return {...l,thrown:{...l.thrown},landed:{...l.landed},place:0,winner:m.teams?winnerTeam!==null&&m.teams[i]===winnerTeam:winner===i,livesRemaining:m.lives?Math.max(0,m.lives-(m.knockdowns[i]??0)):null,knockouts:m.scored[i]??0,finishes:finishes[i],survived:Math.min(now,l.eliminatedAt??now),strikesThrown:thrown,strikesLanded:landed,accuracy:thrown?Math.min(1,landed/thrown):0,eliminated:!!m.eliminated[i]};});
  const order=rows.slice().sort((a,b)=>Number(b.winner)-Number(a.winner)||Number(a.eliminated)-Number(b.eliminated)||b.survived-a.survived||(b.livesRemaining??0)-(a.livesRemaining??0)||b.knockouts-a.knockouts||b.damageDealt-a.damageDealt||a.fighter-b.fighter);
  order.forEach((r,k)=>{const prev=order[k-1];r.place=prev&&!r.winner&&!prev.winner&&prev.eliminated===r.eliminated&&Math.abs(prev.survived-r.survived)<1e-6&&prev.livesRemaining===r.livesRemaining&&prev.knockouts===r.knockouts&&Math.abs(prev.damageDealt-r.damageDealt)<1e-6?prev.place:prev&&r.winner&&prev.winner?prev.place:k+1;});
  return {end,seconds:Math.min(now,limit>0?limit:now),limit,lives:m.lives,teams:!!m.teams,winner,winnerTeam,rows:order};
 }
}
export const clock=(s:number)=>{const t=Math.max(0,Math.ceil(s-1e-6));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};

// STAT-004: a running tally across matches, kept by fighter style (looks change every match, the style does not).
export type StyleTally={matches:number,wins:number,knockouts:number,finishes:number,survived:number,landed:number,thrown:number,takedowns:number,groundTop:number,defenses:number,damageTaken:number,damageDealt:number,revives:number};
export type Tally={matches:number,styles:Record<string,StyleTally>,last?:string};
export const emptyTally=():Tally=>({matches:0,styles:{}});
const blank=():StyleTally=>({matches:0,wins:0,knockouts:0,finishes:0,survived:0,landed:0,thrown:0,takedowns:0,groundTop:0,defenses:0,damageTaken:0,damageDealt:0,revives:0});
export function addToTally(t:Tally,r:MatchReport,id?:string):Tally{
 if(r.end==='running'||id&&t.last===id)return t;const next:Tally={matches:t.matches+1,styles:{...t.styles},last:id??t.last};
 for(const row of r.rows){const s={...(next.styles[row.style]??blank())};s.matches++;if(row.winner)s.wins++;s.knockouts+=row.knockouts;s.finishes+=row.finishes;s.survived+=row.survived;s.landed+=row.strikesLanded;s.thrown+=row.strikesThrown;s.takedowns+=row.takedowns;s.groundTop+=row.groundTop;s.defenses+=row.defenses;s.damageTaken+=row.damageTaken;s.damageDealt+=row.damageDealt;s.revives+=row.revives;next.styles[row.style]=s;}
 return next;
}
// What a style does better than the field, per match: the reason it keeps winning (or not).
export const EDGES:{key:string,label:string,value:(s:StyleTally)=>number,lowerBetter?:boolean}[]=[
 {key:'knockouts',label:'knockouts',value:s=>s.knockouts/s.matches},
 {key:'landed',label:'strikes landed',value:s=>s.landed/s.matches},
 {key:'accuracy',label:'accuracy',value:s=>s.thrown?s.landed/s.thrown:0},
 {key:'damage',label:'damage dealt',value:s=>s.damageDealt/s.matches},
 {key:'takedowns',label:'takedowns',value:s=>s.takedowns/s.matches},
 {key:'groundTop',label:'ground control',value:s=>s.groundTop/s.matches},
 {key:'defenses',label:'defense',value:s=>s.defenses/s.matches},
 {key:'damageTaken',label:'taking less damage',value:s=>s.damageTaken/s.matches,lowerBetter:true},
 {key:'survived',label:'staying alive',value:s=>s.survived/s.matches},
];
export type TallyRow={style:string,matches:number,wins:number,winRate:number,knockoutsPerMatch:number,survivedPerMatch:number,edges:string[]};
export function tallyRows(t:Tally):TallyRow[]{
 const list=Object.entries(t.styles).filter(([,s])=>s.matches>0);
 const avg=EDGES.map(e=>list.reduce((a,[,s])=>a+e.value(s),0)/Math.max(1,list.length));
 return list.map(([style,s])=>{const edges=EDGES.map((e,k)=>{const v=e.value(s),base=avg[k];const lift=base>1e-9?(e.lowerBetter?(base-v)/base:(v-base)/base):0;return {label:e.label,lift};}).filter(e=>e.lift>.12).sort((a,b)=>b.lift-a.lift).slice(0,3).map(e=>e.label);
  return {style,matches:s.matches,wins:s.wins,winRate:s.wins/s.matches,knockoutsPerMatch:s.knockouts/s.matches,survivedPerMatch:s.survived/s.matches,edges};})
  .sort((a,b)=>b.winRate-a.winRate||b.wins-a.wins||b.knockoutsPerMatch-a.knockoutsPerMatch||a.style.localeCompare(b.style));
}

// STAT-007 (owner 2026-12-30): with Teams on, the stats screen also adds the numbers up by team.
export type TeamRow={team:number,winner:boolean,fighters:number,stillIn:number,livesRemaining:number|null,knockouts:number,finishes:number,revives:number,strikesLanded:number,strikesThrown:number,damageDealt:number,damageTaken:number,takedowns:number,groundTop:number,defenses:number,survived:number,best:number|null};
export function teamRows(r:MatchReport):TeamRow[]{
 if(!r.teams)return [];const teams=[...new Set(r.rows.map(x=>x.team).filter((t):t is number=>t!==null))].sort((a,b)=>a-b);
 return teams.map(team=>{const m=r.rows.filter(x=>x.team===team),sum=(f:(x:StatRow)=>number)=>m.reduce((a,x)=>a+f(x),0);
  const best=m.slice().sort((a,b)=>b.knockouts-a.knockouts||b.damageDealt-a.damageDealt||a.fighter-b.fighter)[0];
  return {team,winner:r.winnerTeam===team,fighters:m.length,stillIn:m.filter(x=>!x.eliminated).length,livesRemaining:r.lives?sum(x=>x.livesRemaining??0):null,knockouts:sum(x=>x.knockouts),finishes:sum(x=>x.finishes),revives:sum(x=>x.revives),strikesLanded:sum(x=>x.strikesLanded),strikesThrown:sum(x=>x.strikesThrown),damageDealt:sum(x=>x.damageDealt),damageTaken:sum(x=>x.damageTaken),takedowns:sum(x=>x.takedowns),groundTop:sum(x=>x.groundTop),defenses:sum(x=>x.defenses),survived:sum(x=>x.survived),best:best&&(best.knockouts>0||best.damageDealt>0)?best.fighter:null};})
  .sort((a,b)=>Number(b.winner)-Number(a.winner)||b.stillIn-a.stillIn||(b.livesRemaining??0)-(a.livesRemaining??0)||b.knockouts-a.knockouts||a.team-b.team);
}
