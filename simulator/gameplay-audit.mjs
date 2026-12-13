// Independent event ledger candidate. Adapters must emit from authoritative resolution, never visual guesses.
const outcomes=new Set(['landed','blocked','missed','cancelled']);
const zones=new Set(['head','body','leg','other']);
const phases=new Set(['standing','clinch','ground','transition','recovery']);
export class GameplayAudit {
 constructor(meta){
  for(const k of ['matchId','build','runtime','seed','configVersion','roster'])if(meta[k]==null)throw Error('Missing '+k);
  this.meta=structuredClone(meta);this.events=[];this.attempts=new Map();this.contacts=new Set();this.clock=0;this.fighters=new Map();this.activeTime=0;
  for(const f of meta.roster){if(this.fighters.has(f.id))throw Error('Duplicate fighter');this.fighters.set(f.id,{attempts:0,landed:0,blocked:0,missed:0,cancelled:0,damage:0,byStrike:{},byZone:{},opponents:{},phaseSeconds:{},positionSeconds:{},controlSeconds:0});}
 }
 fighter(id){const f=this.fighters.get(id);if(!f)throw Error('Unknown fighter '+id);return f;}
 event(type,at,data={}){
  if(!Number.isFinite(at)||at<this.clock-1e-8)throw Error('Nonmonotonic event clock');
  this.clock=Math.max(at,this.clock);const e={seq:this.events.length+1,at,type,...data};this.events.push(e);return e;
 }
 attempt(at,{id,actor,strike,target=null,phase}){
  if(this.attempts.has(id))throw Error('Duplicate attempt');
  const f=this.fighter(actor);if(target!==null)this.fighter(target);if(!phases.has(phase))throw Error('Unknown phase');
  this.event('strike-attempt',at,{id,actor,strike,target,phase});
  this.attempts.set(id,{actor,strike,phase,ended:false,hits:0});f.attempts++;
  (f.byStrike[strike]??={attempts:0,landed:0,blocked:0}).attempts++;
 }
 contact(at,{id,victim,zone,outcome,damage=0}){
  const a=this.attempts.get(id);if(!a||a.ended)throw Error('Unknown or finished attempt');
  if(a.actor===victim||!zones.has(zone)||!['landed','blocked'].includes(outcome)||!Number.isFinite(damage)||damage<0)throw Error('Invalid contact');
  this.fighter(victim);const key=JSON.stringify([id,victim]);if(this.contacts.has(key))return false;
  this.event('strike-contact',at,{id,actor:a.actor,victim,strike:a.strike,phase:a.phase,zone,outcome,damage});this.contacts.add(key);a.hits++;
  const f=this.fighter(a.actor);f[outcome]++;f.damage+=damage;f.byStrike[a.strike][outcome]++;
  const o=f.opponents[victim]??={landed:0,blocked:0,damage:0};o[outcome]++;o.damage+=damage;
  if(outcome==='landed')f.byZone[zone]=(f.byZone[zone]??0)+1;
  return true;
 }
 finish(at,id,outcome){
  const a=this.attempts.get(id);if(!a||a.ended||!outcomes.has(outcome))throw Error('Invalid finish');
  if((a.hits===0)!==(['missed','cancelled'].includes(outcome)))throw Error('Outcome/contact mismatch');
  this.event('strike-end',at,{id,outcome});a.ended=true;if(outcome==='missed'||outcome==='cancelled')this.fighter(a.actor)[outcome]++;
 }
 // One authoritative simulated interval per fighter; transitions are separate from position dwell.
 interval(at,dt,states){
  if(!Number.isFinite(dt)||dt<0||at+1e-8<this.activeTime+dt)throw Error('Invalid simulation interval');
  const seen=new Set();
  for(const s of states){this.fighter(s.id);if(seen.has(s.id)||!phases.has(s.phase)||s.control&&!(s.phase==='ground'||s.phase==='clinch'||s.phase==='transition'))throw Error('Invalid interval state');seen.add(s.id);}
  this.event('interval',at,{dt,states:structuredClone(states)});this.activeTime+=dt;
  for(const s of states){const f=this.fighter(s.id);f.phaseSeconds[s.phase]=(f.phaseSeconds[s.phase]??0)+dt;if(s.position&&s.phase!=='transition')f.positionSeconds[s.position]=(f.positionSeconds[s.position]??0)+dt;if(s.control)f.controlSeconds+=dt;}
 }
 report(){return {meta:structuredClone(this.meta),activeTime:this.activeTime,fighters:Object.fromEntries([...this.fighters].map(([id,f])=>[id,structuredClone(f)])),openAttempts:[...this.attempts].filter(([,a])=>!a.ended).map(([id])=>id),eventCount:this.events.length};}
 export(){return {schema:'tttc-audit-v1',...this.report(),events:structuredClone(this.events)};}
}
// Round-robin manifest; actual runner/seed control still needed in both runtimes.
export function roundRobin(ids,seeds=[1],runtimes=['duel','crowd']){
 if(new Set(ids).size!==ids.length)throw Error('Duplicate fighter IDs');
 const jobs=[];for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(const seed of seeds)for(const runtime of runtimes)for(const pair of [[ids[i],ids[j]],[ids[j],ids[i]]])jobs.push({fighters:pair,seed,runtime});return jobs;
}
