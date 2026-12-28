// Golden traces for clinch-motion.ts, melee-contact.ts, official-contact.ts and
// referee-blast.ts (TTTCClinchMotion, TTTCContacts). Run from simulator/:
//   npx tsx ../unreal/tools/golden-crowdparts.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {coupleClinch,ClinchContest,strikePhase} from '../../simulator/clinch-motion';
import {rearApproach,contactAgainstBody} from '../../simulator/melee-contact';
import {officialContact,officialSpacing} from '../../simulator/official-contact';
import {RefereeBlast} from '../../simulator/referee-blast';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x1b873593;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:readonly X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):(Number.isNaN(v)?'nan':v>0?'inf':'-inf');
const vec=(v:T.Vector3)=>[v.x,v.y,v.z].map(n).join(' ');
const rv=(r:number,y=0)=>new T.Vector3((rnd()*2-1)*r,y,(rnd()*2-1)*r);
const PARTS=['pelvis','abdomen','chest','head','leftThigh','rightThigh','leftShin','rightShin'];
const STRIKES=['jab','cross','leadHook','rearHook','leadExtended','rearBodyHook','leadBodyKick','rearHighKick','leadGazelleHook','rearOverhand','leadLeap','leadKick','rearLowKick','leadKnee','leadUppercut','teepKick'];
const L:string[]=[];
for(let k=0;k<400;k++){const r={x:rnd()*2-1,z:rnd()*2-1},b={x:rnd()*2-1,z:rnd()*2-1},a=rv(1,rnd()-.5);if(k%9===0){r.x=r.z=0;}const o=coupleClinch(r,b,a);L.push(['K',n(r.x),n(r.z),n(b.x),n(b.z),vec(a),'=',n(o.red.x),n(o.red.z),n(o.blue.x),n(o.blue.z),n(o.rotation),n(o.translation),o.interaction].join(' '));}
for(let k=0;k<40;k++){const t=rnd()*1.6-.3;L.push(['P',n(t),'=',n(strikePhase(t))].join(' '));}
for(let c=0;c<40;c++){const C=new ClinchContest(),ax=rv(1);const e0=pick([2/3,.5,1]),e1=pick([2/3,.4]);L.push(['C',vec(ax),n(e0),n(e1)].join(' '));let red={x:0,z:0},blue={x:0,z:0},ext=true;
 for(let k=0;k<90;k++){if(rnd()<.05){const d=ax.clone().setY(0).normalize(),g=rnd();red=g<.5?{x:-d.x*(.3+rnd()*.7),z:-d.z*(.3+rnd()*.7)}:{x:rnd()*2-1,z:rnd()*2-1};blue=rnd()<.5?{x:red.x*(.7+rnd()*.5),z:red.z*(.7+rnd()*.5)}:{x:rnd()*2-1,z:rnd()*2-1};}if(rnd()<.03)ext=!ext;const blk=rnd()<.03,dt=pick([1/30,1/60]);const o=C.step(dt,red,blue,ax,ext,blk,[e0,e1]);
  L.push(['c',n(dt),n(red.x),n(red.z),n(blue.x),n(blue.z),ext?1:0,blk?1:0,'=',o.release?1:0,o.drive,n(C.retreat),n(C.follow),n(C.angle),C.leader,C.changed?1:0,n(C.drive)].join(' '));}}
const pose=()=>Object.fromEntries(PARTS.map(p=>[p,{p:rv(.6,rnd()*1.7),q:new T.Quaternion()}]));
for(let k=0;k<200;k++){const a=rv(1.5),v=rv(1.5),f=rv(1,rnd()-.5);if(k%5===0)a.copy(v).addScaledVector(f.clone().setY(0).normalize(),-rnd()*1.2);L.push(['R',vec(a),vec(v),vec(f),'=',rearApproach(a,v,f)?1:0].join(' '));}
for(let k=0;k<300;k++){const P=pose(),pt=P[pick(PARTS)].p.clone().add(rv(.25,(rnd()-.5)*.4)),st=rnd()<.25?'':pick(STRIKES),gr=rnd()<.3,prev=rnd()<.6?{point:pt.clone().add(rv(.4,(rnd()-.5)*.4)),targets:[]}:undefined;
 const o=contactAgainstBody(pt,P as any,prev as any,.105,st||undefined,gr);L.push(['B',PARTS.map(p=>vec(P[p].p)).join(' '),vec(pt),prev?vec(prev.point):'-',st||'-',gr?1:0,'=',o.sample.targets.length,o.sample.targets.map(t=>t.zone+' '+vec(t.center)+' '+n(t.radius)).join(' '),o.hit?1:0,o.hit?o.hit.zone+' '+n(o.hit.distance)+' '+n(o.hit.time):''].join(' '));}
for(let k=0;k<200;k++){const at=rv(1),b=at.clone().add(rv(.6,rnd()*1.9)),a=b.clone().add(rv(.4,(rnd()-.5)*.5)),h=officialContact(b,a,at),f=at.clone().add(rv(.8));if(k%7===0)f.copy(at);const sp=officialSpacing(f,at);
 L.push(['O',vec(b),vec(a),vec(at),vec(f),'=',h?1:0,h?h.zone+' '+n(h.distance)+' '+n(h.time):'',vec(sp)].join(' '));}
for(let c=0;c<20;c++){const N=2+Math.floor(rnd()*5),B=new RefereeBlast(N),center=rv(2,rnd()),maxHP=Array.from({length:N},()=>pick([100,150,300])),health=maxHP.map(m=>rnd()<.3?rnd()*3:m*(.2+rnd()*.8)),pos=Array.from({length:N},()=>rv(4.5,rnd()));B.start(center,Math.floor(rnd()*N));const live=pos.map(()=>true);
 L.push(['X',N,vec(center),maxHP.map(n).join(' '),health.map(n).join(' '),pos.map(vec).join(' ')].join(' '));for(let k=0;k<100;k++){const dt=pick([1/30,1/60]);if(rnd()<.05)live[Math.floor(rnd()*N)]=false;for(const p of pos)p.add(rv(.05));const v=B.tick(dt,pos,health,maxHP,live);
  L.push(['x',n(dt),live.map(x=>x?1:0).join(' '),pos.map(vec).join(' '),'=',v.length,v.join(' '),health.map(n).join(' '),B.pending.map(n).join(' '),B.remaining.map(n).join(' '),B.hit.map(x=>x?1:0).join(' '),n(B.radius),B.visible?1:0].join(' '));}}
writeFileSync(new URL('crowdparts.txt',OUT),L.join('\n')+'\n');console.log('crowdparts',L.length);
