// Measured headless scenario evidence. Not a visual acceptance test or automatic pass claim.
import * as T from 'three';
import {createLab} from './core';
import {createCrowd} from './crowd';
import {strikeLabels,type Strike} from './actions';
import {mkdirSync,writeFileSync} from 'node:fs';
type Backend='duel'|'crowd-1'|'crowd-2'|'crowd-20';
const rows:any[]=[];
async function run(backend:Backend,strike:Strike,desired:number){
 const scene=new T.Scene(),count=backend==='duel'?0:Number(backend.split('-')[1]),lab:any=count?createCrowd(scene,count,'classic','classic',['classic'],'idle',{referee:false}):await createLab('cannon',scene,'medium',false);
 try{
  const dt=lab.fixed;let elapsed=0;
  for(let i=0;i<Math.ceil(8/dt)&&lab.metrics().arenaGap>desired;i++){const d=lab.position(1).sub(lab.position(0)).setY(0).normalize();lab.step({x:d.x,z:d.z},'idle');}
  for(let i=0;i<Math.ceil(.2/dt);i++)lab.step({x:0,z:0},'idle');
  const before=lab.metrics(),gap=before.arenaGap,target=before.playerTarget??1,health=(before.allHealth??before.practice.health).slice(),hits=before.playerFighterHits??before.practice.hits[0];
  const accepted=lab.beginSequence()&&lab.sequenceStrike(strike);let first:any=null,peakDamage=0;
  if(accepted)for(let i=0;i<Math.ceil(.95/dt);i++){lab.step({x:0,z:0},'idle');elapsed+=dt;const m=lab.metrics(),hp=m.allHealth??m.practice.health,damage=health.map((h:number,k:number)=>Math.max(0,h-(hp[k]??h)));peakDamage=Math.max(peakDamage,damage[target]??0);if(!first&&(m.playerFighterHits??m.practice.hits[0])>hits)first={seconds:elapsed,message:m.practice.last,target:m.playerTarget??1,damage,positions:m.positions};}
  rows.push({backend,strike,desiredGap:desired,actualGap:gap,stepSeconds:dt,target,accepted,firstContact:first,peakTargetDamage:peakDamage,finalGap:lab.metrics().arenaGap,finite:lab.metrics().finite,comparableStart:Math.abs(gap-desired)<=.18});
 }catch(e){rows.push({backend,strike,desiredGap:desired,error:String(e)});}finally{lab.dispose();}
}
async function main(){for(const strike of Object.keys(strikeLabels) as Strike[])for(const backend of ['duel','crowd-1','crowd-2'] as Backend[])for(const gap of [1.15,1.65])await run(backend,strike,gap);for(const strike of ['jab','leadHook','leadHighKick','rearKick','rearKnee'] as Strike[])await run('crowd-20',strike,1.15);
 const comparisons=rows.filter(r=>r.backend==='duel'&&!r.error).flatMap(a=>rows.filter(r=>r.backend!=='duel'&&r.strike===a.strike&&r.desiredGap===a.desiredGap).map(b=>({strike:a.strike,backend:b.backend,desiredGap:a.desiredGap,actualGapDifference:Math.abs(a.actualGap-b.actualGap),comparable:a.comparableStart&&b.comparableStart&&Math.abs(a.actualGap-b.actualGap)<=.12,contactAgreement:!!a.firstContact===!!b.firstContact,damageDifference:b.peakTargetDamage-a.peakTargetDamage,contactTimeDifference:a.firstContact&&b.firstContact?b.firstContact.seconds-a.firstContact.seconds:null})));
 mkdirSync('parity-evidence',{recursive:true});writeFileSync('parity-evidence/strike-replay.json',JSON.stringify({schema:1,scope:'Standing exact-strike commands, passive opponents; actual gaps measured, not injected; no guard/ground/visual certification. All differences retained.',rows,comparisons},null,2));console.log('Parity replay',JSON.stringify({rows:rows.length,errors:rows.filter(r=>r.error).length,comparable:comparisons.filter(r=>r.comparable).length,contactDisagreements:comparisons.filter(r=>r.comparable&&!r.contactAgreement).length}));if(rows.some(r=>r.error||r.finite===false))process.exitCode=1;}
void main();
