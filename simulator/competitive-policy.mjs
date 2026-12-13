// Review candidate only; no runtime wiring. TTTC rules, not official UFC rules.
export const DIVISIONS=Object.freeze([
 ['strawweight',115],['flyweight',125],['bantamweight',135],['featherweight',145],['lightweight',155],['welterweight',170],['middleweight',185],['light-heavyweight',205],['heavyweight',265]
].map(([id,limitLb])=>Object.freeze({id,limitLb})));
export const COMPETITIVE_RULES=Object.freeze({roundSeconds:180,regularRounds:3,titleRounds:5,judgeCount:3,rankLimit:15,initialRating:1500,k:32});
// Separate league/division ratings. Stable fighter identities must not equal skin IDs.
export class DivisionRankings {
 constructor({league,division,rules=COMPETITIVE_RULES}){
  if(!league||!DIVISIONS.some(d=>d.id===division))throw Error('Invalid division');
  this.league=league;this.division=division;this.rules={...rules};this.fighters=new Map();this.matches=new Set();this.champion=null;
 }
 register(id){if(!id||this.fighters.has(id))throw Error('Duplicate fighter');this.fighters.set(id,{id,rating:this.rules.initialRating,wins:0,losses:0,draws:0,noContests:0,active:true,titleDefenses:0});}
 record({id,a,b,winner,method,ranked,title=false}){
  const x=this.fighters.get(a),y=this.fighters.get(b);
  if(!id||this.matches.has(id)||!x||!y||a===b||!x.active||!y.active||!['KO','TKO','submission','decision','draw','no-contest'].includes(method))throw Error('Invalid result');
  if(['draw','no-contest'].includes(method)?winner!==null:winner!==a&&winner!==b)throw Error('Invalid winner');
  if(!ranked||title&&this.champion!==null&&this.champion!==a&&this.champion!==b)throw Error('Ineligible ranked match');
  this.matches.add(id);
  if(method==='no-contest'){x.noContests++;y.noContests++;return;}
  const score=winner===null?.5:winner===a?1:0,expected=1/(1+10**((y.rating-x.rating)/400)),delta=this.rules.k*(score-expected);
  x.rating+=delta;y.rating-=delta;
  if(winner===null){x.draws++;y.draws++;}else{const w=winner===a?x:y,l=winner===a?y:x;w.wins++;l.losses++;if(title){if(this.champion===winner)w.titleDefenses++;else this.champion=winner;}}
 }
 standings(){return {league:this.league,division:this.division,champion:this.champion,contenders:[...this.fighters.values()].filter(f=>f.active&&f.id!==this.champion).sort((a,b)=>b.rating-a.rating||b.wins-a.wins||String(a.id).localeCompare(String(b.id))).slice(0,this.rules.rankLimit).map((f,i)=>({...f,rank:i+1}))};}
}
// Simulated time only. Adapter handles match completion, inter-round recovery and judges.
export function roundClock(elapsed,roundSeconds=180){if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(roundSeconds)||roundSeconds<=0)throw Error('Invalid time');return {remaining:Math.max(0,roundSeconds-elapsed),ended:elapsed>=roundSeconds};}
