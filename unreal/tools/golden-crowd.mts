// Golden matches for crowd.ts (TTTCCrowd): the live game's fight engine, run headless
// on scripted player input. Each tick records the input, then the fighters' state.
// The web game's motion files are loaded, as the live game does before a match.
// Run from simulator/:
//   node --import tsx --import ../unreal/tools/node-hooks.mjs ../unreal/tools/golden-crowd.mts
import './serve-motions.mts';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {createCrowd} from '../../simulator/crowd';
import {setRigMode} from '../../simulator/skeleton/humanoid';
import {Grapple} from '../../simulator/grapple';
import {warmCelebrations} from '../../simulator/celebrations';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x2545f491;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:readonly X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(12):(Number.isNaN(v)?'nan':v>0?'inf':'-inf');
const exact=(v:number)=>Number.isFinite(v)?v.toPrecision(17):(Number.isNaN(v)?'nan':v>0?'inf':'-inf');  // inputs replay exactly
const ORDER=['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot'];
(Date as any).now=()=>1.7e12;
setRigMode('likeness');
await warmCelebrations();
const SKINS=['classic','boxer','muay-thai','kickboxer','bjj','wrestler','topknot','undercut','chinstrap','mustache','hadxian'];
const ACTIONS=['jab','cross','leadHook','rearHook','leadKick','rearKick','clinch'];
type Scenario={name:string,count:number,mode:string,ticks:number,roster:string[],options:any,player:'aggressive'|'passive'|'grappler'|'still'};
const SC:Scenario[]=[
 {name:'duel-profile',count:1,mode:'nearest',ticks:600,roster:['hadxian','boxer'],options:{size:'medium'},player:'aggressive'},
 {name:'duel-wrestler',count:1,mode:'nearest',ticks:600,roster:['classic','wrestler'],options:{size:'small',referee:true},player:'grappler'},
 {name:'duel-clinch',count:1,mode:'clinch-attacker',ticks:500,roster:['classic','muay-thai'],options:{size:'medium'},player:'grappler'},
 {name:'duel-grappler',count:1,mode:'grappler',ticks:600,roster:['bjj','bjj'],options:{size:'medium'},player:'passive'},
 {name:'duel-groundpound',count:1,mode:'ground-pound',ticks:500,roster:['classic','wrestler'],options:{size:'large'},player:'passive'},
 {name:'duel-defensive',count:1,mode:'defensive',ticks:400,roster:['kickboxer','undercut'],options:{size:'medium'},player:'aggressive'},
 {name:'duel-pressure',count:1,mode:'pressure',ticks:400,roster:['classic','chinstrap'],options:{size:'medium'},player:'still'},
 {name:'crowd-hunt-ref',count:3,mode:'hunt',ticks:500,roster:['classic','boxer','kickboxer','topknot'],options:{size:'large',referee:true,lives:2},player:'aggressive'},
 {name:'crowd-arcade',count:2,mode:'nearest',ticks:600,roster:['classic','mustache','bjj'],options:{size:'medium',referee:true,arcadeReferee:true,refHunt:true,lives:3,duration:300},player:'aggressive'},
 {name:'duel-celebrate',count:1,mode:'nearest',ticks:900,roster:['classic','kickboxer'],options:{size:'small'},player:'still'},
 {name:'crowd-celebrate',count:2,mode:'nearest',ticks:900,roster:['classic','wrestler','muay-thai'],options:{size:'small'},player:'still'},
 {name:'duel-victory',count:1,mode:'nearest',ticks:900,roster:['classic','boxer'],options:{size:'small',lives:1,celebrate:true},player:'aggressive'},
 {name:'crowd-player-out',count:2,mode:'hunt',ticks:1100,roster:['classic','muay-thai','kickboxer'],options:{size:'small',lives:1,celebrate:true},player:'still'},
 {name:'crowd-teams-watch',count:3,mode:'nearest',ticks:500,roster:['classic','boxer','wrestler','muay-thai'],options:{size:'large',teams:true,watch:true,lives:1},player:'still'},
];
const L:string[]=[];
for(const sc of SC){
 s=(s^0x9e3779b9)>>>0;(Grapple as any).seed=0x2f6b3c1d;
 const roster=sc.roster.map((skin,i)=>({skin,toughness:i===0?1:pick([.6,1,1.5])}));
 const options={...sc.options,roster,toughness:roster.map(r=>r.toughness)};
 const lab:any=createCrowd(new T.Scene(),sc.count,sc.roster[1],sc.roster[0],SKINS,sc.mode as any,options);
 L.push(['S',sc.name,sc.count,sc.mode,sc.ticks,options.size,options.lives??0,options.teams?1:0,options.referee?1:0,options.arcadeReferee?1:0,options.watch?1:0,options.refHunt?1:0,options.duration??0,options.celebrate?1:0,roster.map(r=>r.skin+' '+exact(r.toughness)).join(' ')].join(' '));
 let stick={x:0,z:0},gesture='neutral',hold=0;
 for(let k=0;k<sc.ticks;k++){
  const m=lab.metrics(),me=new T.Vector3(...m.positions[0]),them=new T.Vector3(...m.positions[m.playerTarget]??m.positions[1]),to=them.clone().sub(me).setY(0);const d=to.length();to.normalize();
  if(--hold<=0){hold=5+Math.floor(rnd()*25);const r=rnd();
   if(sc.player==='still'){stick={x:0,z:0};gesture='neutral';}
   else if(sc.player==='passive'){stick=rnd()<.5?{x:0,z:0}:{x:rnd()*2-1,z:rnd()*2-1};gesture=pick(['neutral','neutral','up','down','guard']);}
   else{const toward=d>.9?1:r<.3?-.6:.2;stick={x:to.x*toward+(rnd()-.5)*.6,z:to.z*toward+(rnd()-.5)*.6};gesture=sc.player==='grappler'?pick(['neutral','down','down','up']):pick(['neutral','neutral','guard','up','down']);}}
  const acts:string[]=[];
  if(sc.player!=='still'&&rnd()<(sc.player==='aggressive'?.12:.05)){const a=sc.player==='grappler'&&rnd()<.4?'clinch':pick(ACTIONS);acts.push(a+':'+gesture+':'+(rnd()<.2?1:0));}
  for(const a of acts){const [x,g,h]=a.split(':');lab.action(x,g,h==='1');}
  lab.step(stick,undefined,.6,gesture);
  const M=lab.metrics(),F=lab.avatarFighters();
  const fs=F.map((f:any,i:number)=>[n(f.rootPosition.x),n(f.rootPosition.z),n(f.facingAngle),n(M.allHealth[i]),M.targets[i],M.ties[i]].join(' '));
  const pose=k%10===0?F.map((f:any)=>ORDER.map(p=>{const q=f.currentPoseTarget[p];return [q.p.x,q.p.y,q.p.z,q.q.x,q.q.y,q.q.z,q.q.w].map(n).join(' ');}).join(' ')).join(' '):'-';
  const pts=k%10===0?lab.bodyPoints().map((p:T.Vector3)=>[p.x,p.y,p.z].map(n).join(' ')):[];
  L.push(['T',exact(stick.x),exact(stick.z),gesture,acts.length?acts.join(','):'-','=',M.ticks,M.playerTarget,M.arenaEvents.takedowns,M.arenaEvents.knockdowns,M.totalHits,M.refHits,M.rearEntries,M.groundPairs,M.activeTies,M.match.done?1:0,JSON.stringify(M.practice.last).replace(/ /g,'_'),fs.join(' '),k%10===0?1:0,pose,pts.length,pts.join(' ')].join(' '));
 }
 const M=lab.metrics();console.log(sc.name,'roam',JSON.stringify(M.roaming),'cel',JSON.stringify(M.celebrations),'takedowns',M.arenaEvents.takedowns,'kds',M.arenaEvents.knockdowns,'hits',M.totalHits,'refHits',M.refHits,'ground',M.groundPairs,'last',M.practice.last);
 lab.dispose();
}
writeFileSync(new URL('crowd.txt',OUT),L.join('\n')+'\n');console.log('crowd lines',L.length);
