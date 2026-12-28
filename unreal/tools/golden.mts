// Writes golden traces from the web game's own code, for unreal/core-tests to replay
// against the C++ port. Run from simulator/:  npx tsx ../unreal/tools/golden.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {Grapple} from '../../simulator/grapple';
import {wrestlingStep} from '../../simulator/wrestling-intent';
import {ArenaMatch,RefereePolicy,clearanceDirection,selectRoamTarget} from '../../simulator/arena-rules';
import * as C from '../../simulator/camera';
import {grapplePose,blendPose} from '../../simulator/grapple-poses';
import {recoveryFrames,recoveryPose,recoveryStage} from '../../simulator/recovery';
import {overlaps,matDepth,selfOverlaps,settlePair,keepInsideCage} from '../../simulator/body-volumes';
import * as CANNON from 'cannon-es';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';
import {Actions,stickVector,stickGesture,attackGesture,contextualStrike} from '../../simulator/actions';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x9e3779b9;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):'nan';
const b=(v:boolean)=>v?'1':'0';
const vec=(v:T.Vector3)=>[v.x,v.y,v.z].map(n).join(' ');
const rv=(r=3,y=false)=>new T.Vector3((rnd()*2-1)*r,y?rnd()*2:0,(rnd()*2-1)*r);

// Grapple traces
{const L:string[]=[];const defs=['none','cover','hold'] as const;
 for(let c=0;c<60;c++){const g=new Grapple();L.push('case');
  const steps=40+Math.floor(rnd()*200);
  for(let k=0;k<steps;k++){const r=rnd();let line:string,ret:any=0;
   const it=()=>{const v={down:rnd()<.45,up:rnd()<.35,striking:rnd()<.12,away:rnd()<.1,groundDefense:pick([...defs])};return v;};
   const fmt=(v:any)=>[b(v.down),b(v.up),b(v.striking),b(v.away),defs.indexOf(v.groundDefense)].join(' ');
   const dt=pick([1/120,1/60,1/30,.1,.25,.45,.85]);
   if(r<.03){const t=rnd()<.5?0:1;line='F '+t;g.forceTakedown(t);}
   else if(r<.05){const a=rnd()<.5?'mount':'knee-on-belly';line='A '+(a==='mount'?0:1);g.setAdvanced(a as any);}
   else if(r<.07){line='H';g.noteBottomHit();}
   else if(r<.08){const t=rnd()<.5?0:1;line='R '+t;g.startRear(t);}
   else if(r<.09){line='M';g.matReturn();}
   else if(!g.active){const close=rnd()<.8,tied=rnd()<.85,a=it(),bb=it();line=`S ${n(dt)} ${b(close)} ${b(tied)} ${fmt(a)} ${fmt(bb)}`;ret=g.updateStanding(dt,close,[a,bb],tied);}
   else{const dmg=rnd()<.3,wall=pick([1,1,1,2]),pas=rnd()<.15,a=it(),bb=it();line=`U ${n(dt)} ${b(dmg)} ${wall} ${b(pas)} ${fmt(a)} ${fmt(bb)}`;ret=g.updateGround(dt,[a,bb],dmg,wall,pas);}
   const sn=g.snapshot();
   L.push(line);L.push(['=',b(!!ret),g.top,g.stage,n(g.progress),n(g.sweep),n(g.shot[0]),n(g.shot[1]),n(g.quiet),n(g.transition),n(g.cooldown),n(g.passive),n(g.contested),n(g.regress),g.side,b(g.hitOpening),defs.indexOf(g.defense),sn.stage??'-',n(g.damageScale(0)),n(g.damageScale(1)),b(g.canStrike(0)),b(g.canStrike(1)),JSON.stringify(g.last).replace(/ /g,'_')].join(' '));
  }}
 writeFileSync(new URL('grapple.txt',OUT),L.join('\n')+'\n');}

// Wrestling
{const L:string[]=[];for(let c=0;c<1500;c++){const it=()=>({down:rnd()<.5,up:rnd()<.3,striking:rnd()<.15,away:rnd()<.15});const p=[rnd()<.4?0:rnd(),rnd()<.4?0:rnd()],a=it(),bb=it(),dt=pick([1/60,.1,.3,.6]),tied=rnd()<.85,close=rnd()<.7,w=[pick([2/3,.5,.8]),pick([2/3,.5,.8])],al=rnd()<.9;
 const r=wrestlingStep(dt,p,tied,close,[a,bb],w,al);const f=(v:any)=>[b(v.down),b(v.up),b(v.striking),b(v.away)].join(' ');
 L.push([n(dt),n(p[0]),n(p[1]),b(tied),b(close),f(a),f(bb),n(w[0]),n(w[1]),b(al),'=',n(r.shot[0]),n(r.shot[1]),r.winner,b(r.stalemate)].join(' '));}
 writeFileSync(new URL('wrestling.txt',OUT),L.join('\n')+'\n');}

// Arena match
{const L:string[]=[];for(let c=0;c<200;c++){const count=2+Math.floor(rnd()*12),lives=pick([0,1,2,3]),teams=rnd()<.5;const m=new ArenaMatch(count,{lives,teams});L.push(`case ${count} ${lives} ${b(teams)}`);
 const ops=1+Math.floor(rnd()*25);for(let k=0;k<ops;k++){if(rnd()<.06){L.push('T');m.finishByTime();}else{const ids=Array.from({length:1+Math.floor(rnd()*3)},()=>Math.floor(rnd()*count));const at=Math.floor(rnd()*(count+1))-1;L.push(`D ${at} ${ids.length} ${ids.join(' ')}`);m.downMany(ids,at);}
  const sn=m.snapshot();L.push(['=',b(m.done),m.winner??'-',m.knockdowns.join(' '),m.scored.join(' '),m.eliminated.map(b).join(' '),sn.standings.map(s=>s.fighter).join(' ')].join(' '));}}
 writeFileSync(new URL('arena.txt',OUT),L.join('\n')+'\n');}

// Referee
{const L:string[]=[];for(let c=0;c<25;c++){const r=new RefereePolicy();const N=2+Math.floor(rnd()*6);const radius=pick([2.65,3.5,5.15]);if(rnd()<.6)r.view=new T.Vector3((rnd()*2-1)*6,0,(rnd()*2-1)*6);
 L.push(`case ${N} ${n(radius)} ${r.view?'1 '+vec(r.view):'0'}`);let p=Array.from({length:N},()=>rv(radius*.8));let down=p.map(()=>rnd()<.3);
 for(let k=0;k<120;k++){if(rnd()<.05)down=down.map(d=>rnd()<.15?!d:d);p=p.map(v=>v.clone().add(rv(.03)));const el=p.map(()=>rnd()<.05),hp=p.map(()=>rnd()<.3?rnd()*30:50+rnd()*50),rec=rnd()<.3?p.map(()=>Math.floor(rnd()*10)):[];
  const dt=pick([1/60,1/30]);r.update(dt,p,down,radius,el,hp,rec);const live=p.map((_,i)=>!down[i]);const ret=r.retreat(Math.floor(rnd()*N),p,live,radius);
  L.push([n(dt),p.map(vec).join(' '),down.map(b).join(' '),el.map(b).join(' '),hp.map(n).join(' '),rec.length,rec.join(' '),'=',vec(r.position),r.target,b(r.waving),n(r.arrivalTime)].join(' '));}}
 writeFileSync(new URL('referee.txt',OUT),L.join('\n')+'\n');}

// Clearance and roam
{const L:string[]=[];for(let c=0;c<800;c++){const self=rv(3),pr=rv(3),of=rv(3),radius=pick([2.65,3.5,5.15]),others=Array.from({length:Math.floor(rnd()*5)},()=>rv(3));const d=clearanceDirection(self,pr,of,radius,others);
 L.push(['C',vec(self),vec(pr),vec(of),n(radius),others.length,others.map(vec).join(' '),'=',vec(d)].join(' '));
 const N=2+Math.floor(rnd()*8),pos=Array.from({length:N},()=>rv(3)),live=pos.map(()=>rnd()<.8),tm=rnd()<.5?pos.map(()=>rnd()<.5?0:1):undefined,i=Math.floor(rnd()*N),roll=rnd(),ar=rnd()<.4,w=1+Math.floor(rnd()*4);
 L.push(['R',N,live.map(b).join(' '),tm?'1 '+tm.join(' '):'0',i,n(roll),b(ar),w,'=',selectRoamTarget(i,pos,live,tm,roll,ar,w)].join(' '));}
 writeFileSync(new URL('clearance.txt',OUT),L.join('\n')+'\n');}

// Camera
{const L:string[]=[];const modes=['arcade','cinematic'] as const;
 for(let c=0;c<700;c++){const p=rv(3),o=rnd()<.05?p.clone():rv(3),fb=(rnd()*2-1)*4,cur=(rnd()*2-1)*7,goal=(rnd()*2-1)*7,dt=rnd()*.2,inp={x:rnd()*2-1,z:rnd()*2-1},az=(rnd()*2-1)*4,cin=rnd()<.5,locked=rnd()<.5,side=rnd()<.5?1:-1,anchor=(rnd()*2-1)*3,prev=pick([0,1,-1]);
  const g=['neutral','guard','up','down'][Math.floor(rnd()*4)],top=rnd()<.5,fw=rnd()<.05?new T.Vector3():rv(1),tied=rnd()<.5,lock=pick([0,1,-1]);
  const sm=C.screenMovement(inp,az),cl=C.clinchScreenMovement(inp,p,o,side as 1|-1),cm=C.combatMovement(inp,p,o,tied,az,lock?lock as 1|-1:undefined),gm=C.groundScreenMovement(inp,fw,top,g,az,lock?lock as 1|-1:undefined);
  L.push(['M',vec(p),vec(o),n(fb),n(cur),n(goal),n(dt),n(inp.x),n(inp.z),n(az),b(cin),b(locked),side,n(anchor),prev,g,b(top),vec(fw),b(tied),lock,'=',
   n(C.combatAzimuth(p,o,fb)),n(C.smoothAzimuth(cur,goal,dt)),vec(C.cameraDirection(az)),n(sm.x),n(sm.z),C.sideForView(cur,goal),C.clinchSideForView(cur,goal,prev?prev as 1|-1:null),
   n(C.followGoal(cur,cin?'cinematic':'arcade',locked,side as 1|-1,anchor)),n(C.trackingYaw(cur,goal,dt,cin?'cinematic':'arcade')),n(cl.x),n(cl.z),n(cm.x),n(cm.z),n(gm.x),n(gm.z)].join(' '));
  const pts=Array.from({length:1+Math.floor(rnd()*8)},()=>rv(3,true)),asp=.4+rnd()*2,fov=30+rnd()*60,dir=rv(1,true).normalize(),mar=rnd()*.4;const fr=C.combatFrame(pts,asp,fov,dir,mar);
  L.push(['F',pts.length,pts.map(vec).join(' '),n(asp),n(fov),vec(dir),n(mar),'=',vec(fr.center),n(fr.distance)].join(' '));
  const q=new T.Quaternion(rnd()*2-1,rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize(),hp=rv(2,true);hp.y*=.9;const fbv=rnd()<.1?new T.Vector3():rv(1),ht=rnd()<.4?rv(2,true):undefined;
  const e=C.fighterEyeView({position:hp,rotation:q,fallback:fbv,target:ht});
  L.push(['E',vec(hp),[q.x,q.y,q.z,q.w].map(n).join(' '),vec(fbv),ht?'1 '+vec(ht):'0','=',vec(e.eye),vec(e.direction),vec(e.focus)].join(' '));}
 writeFileSync(new URL('camera.txt',OUT),L.join('\n')+'\n');}
// Buttons, stick and clinch entry
{const L:string[]=[];const acts=['jab','cross','clinch','leadHook','rearHook','leadKick','rearKick'],gs=['neutral','up','down','guard','upForward'];
 for(let c=0;c<1500;c++){const x=rnd()*2.4-1.2,y=rnd()*2.4-1.2,dead=pick([.1,.1,.05,.2]),sv=stickVector(x,y,dead),a=pick(acts.filter(a=>a!=='clinch')),close=rnd()<.5,cl=rnd()<.3,g=pick(gs),h=rnd()<.4,ts=pick([1,-1]);
  L.push(['V',n(x),n(y),n(dead),a,b(close),b(cl),g,b(h),ts,'=',n(sv.x),n(sv.z),stickGesture(x,y),attackGesture(x,y,ts),contextualStrike(a as any,close,cl,g as any,h)].join(' '));}
 for(let c=0;c<120;c++){const A=new Actions();L.push('case');let gap=.6+rnd()*1.4;
  for(let k=0;k<150;k++){const r=rnd();if(r<.25){const a=pick(acts),g=pick(gs),h=rnd()<.3,ov=rnd()<.15?pick(['leadLeap','rearOverhand','leadHighKick']):'';L.push(['P',a,g,b(h),ov||'-'].join(' '));A.press(a as any,g as any,h,ov?ov as any:undefined);}
   else{gap=Math.max(.3,Math.min(2.2,gap+(rnd()-.5)*.25));const dt=pick([1/60,1/30,.1,.3]),st=rnd()<.95,cs=rnd()<.8,pr=rnd()<.2;L.push(['U',n(dt),n(gap),b(st),b(cs),b(pr)].join(' '));A.update(dt,gap,st,cs,pr);}
   if(rnd()<.05){L.push('K');A.noteHighKickContact();}
   L.push(['=',A.mode,A.punch??'-',A.queued??'-',n(A.time),n(A.modeTime),b(A.close),A.clinchRange,b(A.extending),JSON.stringify(A.last).replace(/ /g,'_'),A.count,n(A.duration),n(A.envelope),n(A.highKickTurnWeight)].join(' '));}}
 writeFileSync(new URL('actions.txt',OUT),L.join('\n')+'\n');}
// Paired ground positions (grapple-poses.ts, Cannon rig)
{const L:string[]=[];const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
 const rq=()=>new T.Quaternion(rnd()*2-1,rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize();
 const pose=()=>Object.fromEntries(NAMES.map(n=>[n,{p:rv(1.5,true),q:rq()}])) as any;
 const fmtPose=(P:any)=>NAMES.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
 for(let c=0;c<250;c++){const base=pose(),anchor=rv(2),fw=rv(1),stage=Math.floor(rnd()*6),top=rnd()<.5,strike=rnd()<.4?0:rnd(),hand=rnd()<.5?0:1,tg=rnd()<.6?pose():undefined,crawl=rnd()<.6?0:rnd()*6,adv=rnd()<.5?'mount':'knee-on-belly',side=rnd()<.5?1:-1,elbow=rnd()<.3;
  const out=grapplePose(base,anchor,fw,stage,top,'cannon',strike,hand,tg,crawl,adv as any,side as 1|-1,elbow);
  L.push(['G',fmtPose(base),vec(anchor),vec(fw),stage,b(top),n(strike),hand,tg?'1 '+fmtPose(tg):'0',n(crawl),b(adv==='knee-on-belly'),side,b(elbow),'=',fmtPose(out)].join(' '));
  const t=rnd()*1.4-.2,bl=blendPose(base,out,t);L.push(['B',n(t),'=',fmtPose(bl)].join(' '));}
 writeFileSync(new URL('grapple-poses.txt',OUT),L.join('\n')+'\n');}
// Get-up (recovery.ts, Cannon)
{const L:string[]=[];const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
 const rq=()=>new T.Quaternion(rnd()*2-1,rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize();
 const pose=()=>Object.fromEntries(NAMES.map(n=>[n,{p:rv(1.5,true),q:rq()}])) as any;
 const fmtPose=(P:any)=>NAMES.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
 for(let c=0;c<120;c++){const st=pose(),start=pose(),fw=rv(1);const fr=recoveryFrames(st,fw,'cannon');L.push(['F',fmtPose(st),fmtPose(start),vec(fw),'=',fr.map(fmtPose).join(' ')].join(' '));
  for(let k=0;k<3;k++){const e=rnd()*3.4-.2;L.push(['P',n(e),'=',JSON.stringify(recoveryStage(e)).replace(/ /g,'_'),fmtPose(recoveryPose(start,fr,e))].join(' '));}}
 writeFileSync(new URL('recovery.txt',OUT),L.join('\n')+'\n');}
// Body volumes on real ground pairs (body-volumes.ts)
{const L:string[]=[];const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
 const fmtPose=(P:any)=>NAMES.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
 const world=new CANNON.World();const mk=(x:number,player:boolean)=>{const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:player,startX:x,startZ:0});return Object.fromEntries(f.bodies.map((b:any)=>[b.partName,{p:new T.Vector3(b.position.x,b.position.y,b.position.z),q:new T.Quaternion(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w)}]));};
 const stand=[mk(-.45,true),mk(.45,false)];
 const cl=(P:any)=>Object.fromEntries(Object.entries(P).map(([k,v]:any)=>[k,{p:v.p.clone(),q:v.q.clone()}]));
 const fmtO=(o:any[])=>o.length+' '+o.map(x=>x.part+' '+x.into+' '+n(x.depth)).join(' ');
 for(let c=0;c<160;c++){const anchor=rv(3.2),fw=rv(1).normalize(),stage=Math.floor(rnd()*6),top=rnd()<.5?0:1,adv=rnd()<.5?'mount':'knee-on-belly',side=rnd()<.5?1:-1,strike=rnd()<.5?0:rnd();
  const g=[0,1].map(i=>grapplePose(stand[i],anchor,fw,stage,i===top,'cannon',0,0,undefined,0,adv as any,side as 1|-1));
  const P=[0,1].map(i=>grapplePose(stand[i],anchor,fw,stage,i===top,'cannon',strike,i,g[1-i],0,adv as any,side as 1|-1));
  const A=cl(P[0]),B=cl(P[1]);L.push(['V',fmtPose(A),fmtPose(B),vec(fw),'=',fmtO(overlaps(A,B)),fmtO(overlaps(B,A)),n(matDepth(A).depth),matDepth(A).part||'-',fmtO(selfOverlaps(B))].join(' '));
  const cnt=settlePair(A,B,fw);const an=anchor.clone(),cap=pick([2.3,2.8,3.4]);const moved=keepInsideCage([A,B],an,cap);
  L.push(['=',cnt,vec(anchor),n(cap),n(moved),vec(an),fmtPose(A),fmtPose(B)].join(' '));}
 writeFileSync(new URL('body-volumes.txt',OUT),L.join('\n')+'\n');}
console.log('golden traces written');
