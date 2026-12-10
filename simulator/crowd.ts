import * as T from 'three';
import * as C from 'cannon-es';
import {RagdollFighter} from './vendor/rfc/src/fighter/RagdollFighter.js';
import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import {SKINS,skinById,disposeVisual} from './skins';
import {Actions,contextualStrike,strikeLabels,leapingStrike,type Action,type Gesture,type Strike} from './actions';
import {sweptContact,type Sample} from './impact';
import {boundedInput,type Input} from './core';
import {ArenaMatch,RefereePolicy,arenaRadius,eligibleEnemy,turnDamageScale,type ArenaOptions} from './arena-rules';
import {profileFor,choice} from './profiles';
import {coupleClinch} from './clinch-motion';
export type CrowdMode='idle'|'hunt'|'clinch'|'nearest';
export const CROWD_MAX=19;
export function crowdRoster(count:number,skin:string,available:string[]=SKINS.map(s=>s.id)){const n=Math.max(1,Math.min(CROWD_MAX,Math.floor(count)||1)),pool=available.filter(s=>s!=='all');return Array.from({length:n},(_,i)=>skin==='all'?pool[i%pool.length]??'classic':skin);}
export function nearestTarget(i:number,positions:T.Vector3[],alive:boolean[],mode:CrowdMode,teams?:number[]){
 if(!alive[i])return -1;if(i!==0&&mode!=='nearest'&&!teams)return alive[0]?0:-1;
 let best=-1,d=Infinity;positions.forEach((p,j)=>{if(eligibleEnemy(i,j,alive,teams)){const dist=p.distanceToSquared(positions[i]);if(dist<d){d=dist;best=j;}}});return best;
}
const up=new T.Vector3(0,1,0),V=(v:any)=>new T.Vector3(v.x,v.y,v.z);
const radius=3.5;
function bound(p:T.Vector3,radius=3.5){const r=Math.hypot(p.x,p.z);if(r>radius){p.x*=radius/r;p.z*=radius/r;}return p;}
export function createCrowd(scene:T.Scene,count:number,skin:string,playerSkin:string,available:string[],initialMode:CrowdMode='hunt',options:ArenaOptions={}){
 const group=new T.Group();scene.add(group);const world=new C.World({gravity:new C.Vec3(0,-9.81,0)});
 const ids=[playerSkin,...crowdRoster(count,skin,available)],n=ids.length,fixed=1/30;
 let mode=initialMode,ticks=0,last='Ready',hits=0,guarding=false,playerTarget=1;const limit=arenaRadius(options.size??'medium'),match=new ArenaMatch(n,options),ref=options.referee?new RefereePolicy():null,profiles=ids.map(profileFor),rotating=ids.map(()=>0),tieAge=ids.map(()=>0),tieCooldown=ids.map(()=>0);
 const health=ids.map(()=>100),lastHit=ids.map(()=>-100),down=ids.map(()=>0),targets=ids.map(()=>-1),ties=ids.map(()=>-1),cooldown=ids.map((_,i)=>.25+i*.11),landed=ids.map(()=>false),actions=ids.map(()=>new Actions()),hitCount=ids.map(()=>0),koCount=ids.map(()=>0);
 const fighters=ids.map((id,i)=>{const s=skinById(id),angle=(i-1)*2*Math.PI/(n-1),r=Math.min(limit-.35,n>8?limit-.60:2.55),x=i?Math.cos(angle)*r:0,z=i?Math.sin(angle)*r:0;const f=new RagdollFighter(group,world,{name:i?'Opponent '+i:'Player',isPlayer:i===0,corner:i?'BLUE':'RED',startX:x,startZ:z,skinColor:s.skin,pantsColor:s.shorts,hairColor:s.hair,hairStyle:s.style,beardStyle:s.beard,shortsColor:s.shorts});f.arenaRadius=limit;f.reset(x,z);return f;});
 const markers=fighters.map((f,i)=>{const m=new T.Mesh(new T.RingGeometry(.29,.35,24),new T.MeshBasicMaterial({color:i===0?0xff685c:0x5d91c4,side:T.DoubleSide,transparent:true,opacity:.85}));m.rotation.x=-Math.PI/2;m.position.y=.025;group.add(m);return m;});
 const bars=fighters.map((_,i)=>{const g=new T.Group(),back=new T.Mesh(new T.PlaneGeometry(.48,.065),new T.MeshBasicMaterial({color:0x18232b,side:T.DoubleSide})),fill=new T.Mesh(new T.PlaneGeometry(.46,.045),new T.MeshBasicMaterial({color:i===0?0xff615a:0x7bd7a3,side:T.DoubleSide}));fill.position.z=.002;g.add(back,fill);group.add(g);return {g,fill};});
 const official=ref?new T.Group():null;if(official){const cloth=new T.MeshStandardMaterial({color:0x202329}),skinMat=new T.MeshStandardMaterial({color:0xb98158});const torso=new T.Mesh(new T.CapsuleGeometry(.17,.38,5,10),cloth),head=new T.Mesh(new T.SphereGeometry(.115,12,8),skinMat);torso.position.y=1.23;head.position.y=1.70;official.add(torso,head);for(const sign of [-1,1]){const leg=new T.Mesh(new T.CapsuleGeometry(.075,.64,4,8),cloth);leg.position.set(sign*.12,.48,0);official.add(leg);const arm=new T.Mesh(new T.CapsuleGeometry(.065,.48,4,8),skinMat);arm.name='arm'+sign;arm.position.set(sign*.24,1.22,0);official.add(arm);}group.add(official);}
 const pos=(i:number)=>fighters[Math.max(0,i)].rootPosition.clone(),alive=()=>down.map((v,i)=>v<=0&&!match.eliminated[i]);
 function unlink(i:number){const j=ties[i];ties[i]=-1;actions[i].mode='free';actions[i].extending=false;if(j>=0&&ties[j]===i){ties[j]=-1;actions[j].mode='free';actions[j].extending=false;}}
 function link(i:number,j:number){if(i===j||ties[i]>=0||ties[j]>=0||down[i]>0||down[j]>0)return false;ties[i]=j;ties[j]=i;tieAge[i]=tieAge[j]=0;actions[i].mode=actions[j].mode='clinch';actions[i].clinchRange=actions[j].clinchRange='extended';return true;}
 function direction(i:number,j:number){return pos(j).sub(pos(i)).setY(0).normalize();}
 function begin(i:number,s:Strike){actions[i].start(s);landed[i]=false;}
 function action(a:Action,g:Gesture='neutral',held=false){
  if(down[0]>0||match.eliminated[0]||match.done)return;const j=playerTarget;if(j<0)return;
  if(a==='clinch'){if(ties[0]>=0){unlink(0);tieCooldown[0]=1.6;last='Released clinch';}else if(pos(0).distanceTo(pos(j))<1.35){link(0,j);last='Collar tie';}else{actions[0].mode='entering';last='Clinch entry';}return;}
  if(!actions[0].punch)begin(0,contextualStrike(a,pos(0).distanceTo(pos(j))<.91,ties[0]>=0,g,held));
 }
 function poseStrike(i:number,j:number){
  const f=fighters[i],p=f.currentPoseTarget,a=actions[i],s=a.punch,w=a.envelope;if(!p)return;
  const dir=direction(i,j),lateral=new T.Vector3(-dir.z,0,dir.x),target=fighters[j].currentPoseTarget;if(!target)return;
  const arm=(side:string,goal:T.Vector3,elbowStrike=false)=>{const u=p[side+'UpperArm'],shoulder=u.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(u.q));const v=goal.clone().sub(shoulder);if(v.length()>.64)goal.copy(shoulder).add(v.setLength(.64));let elbow=solve2BoneIK(shoulder,goal,.35,.31,lateral.clone().multiplyScalar(side==='left'?-1:1).add(new T.Vector3(0,-.25,0)));if(elbowStrike){elbow=shoulder.clone().add(target.head.p.clone().sub(shoulder).setLength(.35));goal.copy(elbow).add(shoulder.clone().sub(elbow).setLength(.31));}p[side+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,dir,up)};p[side+'Forearm']={p:elbow.clone().lerp(goal,.5),q:safeLimbQuat(elbow,goal,dir,up)};p[side+'Glove'].p.copy(goal);};
  if(ties[i]===j){arm('right',target.neck.p.clone().addScaledVector(dir,-.08));arm('left',target.rightForearm.p.clone());}
  if(!s)return;const side=/^lead|^jab|^hook|^shortPunch/.test(s)?'left':'right';
  if(/kick|knee/i.test(s)){const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,side==='left'?-.15:.15).applyQuaternion(p.pelvis.q)),goal=/HighKick/.test(s)?target.head.p.clone():/knee/i.test(s)?target.abdomen.p.clone():/LowKick/.test(s)?target.leftShin.p.clone():target.abdomen.p.clone(),rest=p[side+'Foot'].p.clone(),v=goal.sub(hip);v.setLength(Math.min(.8,v.length()));const ankle=rest.lerp(hip.clone().add(v),w),off=ankle.clone().sub(hip);if(off.length()>.815)ankle.copy(hip).add(off.setLength(.815));const knee=solve2BoneIK(hip,ankle,.42,.40,up.clone());p[side+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,dir,up)};p[side+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,dir,up)};p[side+'Foot'].p.copy(ankle);return;}
  const goal=(/Body/.test(s)?target.abdomen.p:target.head.p).clone();if(/Extended/.test(s))goal.addScaledVector(lateral,(side==='left'?-1:1)*(.5-a.time/a.duration)*.7);if(/Hook/.test(s)){const sign=side==='left'?-1:1,phase=a.time/a.duration,theta=T.MathUtils.lerp(1.32,-.74,T.MathUtils.smoothstep(phase,.12,.78)),q=new T.Quaternion().setFromAxisAngle(up,-sign*.78*w),pivot=p.pelvis.p;for(const k of ['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove']){p[k].p.sub(pivot).applyQuaternion(q).add(pivot);p[k].q.premultiply(q);}const u=p[side+'UpperArm'],shoulder=u.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(u.q)),arc=shoulder.clone().addScaledVector(dir,.49*Math.cos(theta)).addScaledVector(lateral,sign*.49*Math.sin(theta));arc.y=goal.y;goal.copy(arc.lerp(goal,.4));const v=goal.clone().sub(shoulder);if(v.length()>.535)goal.copy(shoulder).add(v.setLength(.535));}
  arm(side,p[side+'Glove'].p.clone().lerp(goal,w),/Elbow/.test(s)&&w>.65);
 }
 function step(input:Input={x:0,z:0},_opponent?:string,_strength=.6,gesture:Gesture='neutral'){
  if(match.done)return;ticks++;const now=ticks*fixed;rotating.fill(0);
  for(let i=0;i<n;i++){if(match.eliminated[i])continue;tieCooldown[i]=Math.max(0,tieCooldown[i]-fixed);if(ties[i]>=0)tieAge[i]+=fixed;if(down[i]>0){down[i]=Math.max(0,down[i]-fixed);health[i]=Math.min(100,health[i]+(down[i]<=3?fixed*33.34:0));if(down[i]===0){health[i]=100;fighters[i].reset(pos(i).x,pos(i).z);}continue;}if(now-lastHit[i]>2)health[i]=Math.min(100,health[i]+24*fixed);cooldown[i]-=fixed;}
  const live=alive(),positions=fighters.map((_,i)=>pos(i));for(let i=0;i<n;i++)targets[i]=ties[i]>=0?ties[i]:actions[i].punch&&targets[i]>=0&&eligibleEnemy(i,targets[i],live,match.teams)?targets[i]:nearestTarget(i,positions,live,mode,match.teams);playerTarget=targets[0]>=0?targets[0]:1;
  guarding=(gesture==='guard'||gesture==='down')&&!actions[0].punch&&ties[0]<0;ref?.update(fixed,positions,down.map(v=>v>0),limit,match.eliminated);
  const velocities=positions.map(()=>new T.Vector3());
  for(let i=0;i<n;i++){
   if(!live[i])continue;const j=targets[i];if(j<0){if(i===0){const v=boundedInput(input.x,input.z);velocities[i].set(v.x,0,v.z); }continue;}const f=fighters[i],d=direction(i,j),gap=positions[i].distanceTo(positions[j]),a=actions[i];f.setOpponent(fighters[j]);f.setLockTarget(fighters[j]);const entering=a.mode==='entering';a.update(fixed,gap,true);if(entering&&ties[i]<0&&gap<=1.22){if(!link(i,j))a.mode='free';}
   if(i===0){const v=boundedInput(input.x,input.z);velocities[i].set(v.x,0,v.z).multiplyScalar(guarding?.45:1);if(gesture==='down'&&ties[0]<0)velocities[i].set(0,0,0);if(a.mode==='entering'){velocities[i].copy(d);if(gap<=1.22){if(!link(i,j))a.mode='free';}}}
   else if(mode!=='idle'){
    const profile=profiles[i],beat=Math.floor(now/1.6),defensive=health[i]<35&&profile.clinch<.2,style=mode==='nearest',wantTie=mode==='clinch'||style&&(defensive||choice(beat,i+41)<profile.clinch);
    const distance=mode==='clinch'?1.05:style?Math.min(1.28,profile.range):.92;
    if(ties[i]<0&&gap>distance)velocities[i].copy(d).multiplyScalar(.68);
    if(wantTie&&gap<1.25&&tieCooldown[i]===0&&tieCooldown[j]===0)link(i,j);
    if(ties[i]===j){if(gap>.81)velocities[i].copy(d).multiplyScalar(.85);
      if(style&&(defensive||profile.exit>.6)){velocities[i].set(-d.z,0,d.x).multiplyScalar(.9);if(tieAge[i]>2.1){unlink(i);tieCooldown[i]=tieCooldown[j]=2;velocities[i].copy(d).multiplyScalar(-.9);}}
    }
    if(cooldown[i]<=0&&!a.punch&&gap<1.36&&(!style||choice(beat,i+63)<profile.strike)){
     const seq:Strike[]=ties[i]>=0?(profile.body>.60?['leadBodyHook','rearBodyHook']:['leadElbow','rearHook','leadHook','rearElbow']):profile.body>.60?['jab','cross','leadHook','rearBodyHook']:['jab','cross','leadHook','rearHook','leadKick'];begin(i,seq[(i+Math.floor(now*2))%seq.length]);cooldown[i]=.65+(i%4)*.12;
    }
   }
   if(ties[i]>=0){velocities[i].multiplyScalar(.75);if(gap>1.48)unlink(i);}
   if(leapingStrike(a.punch)&&ties[i]<0&&a.time<.36)velocities[i].copy(d).multiplyScalar(1.6);if(/HighKick/.test(a.punch??''))velocities[i].set(0,0,0);
   f.setBlocking(i===0&&guarding);
  }
  for(let i=0;i<n;i++){const j=ties[i];if(j<=i)continue;const d=direction(i,j),p=coupleClinch({x:velocities[i].x,z:velocities[i].z},{x:velocities[j].x,z:velocities[j].z},d);const tangent=new T.Vector3(-d.z,0,d.x);rotating[i]=velocities[i].dot(tangent);rotating[j]=velocities[j].dot(tangent);velocities[i].set(p.red.x,0,p.red.z);velocities[j].set(p.blue.x,0,p.blue.z);}
  for(let i=0;i<n;i++){const retreat=ref?.retreat(i,positions,live);if(retreat){unlink(i);actions[i].punch=null;actions[i].queued=null;velocities[i].copy(retreat);}}
  // Pair separation uses positional repulsion, not a single opponent lock.
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(!live[i]||!live[j])continue;const d=positions[j].clone().sub(positions[i]);d.y=0;const len=d.length(),min=ties[i]===j?.76:.80;if(len<min){if(len<.001)d.set(1,0,0);else d.divideScalar(len);const push=(min-len)*3;velocities[i].addScaledVector(d,-push);velocities[j].addScaledVector(d,push);}}
  for(let i=0;i<n;i++){const f=fighters[i];if(!live[i])continue;const v=velocities[i];if(v.length()>(leapingStrike(actions[i].punch)?1.6:1))v.setLength(leapingStrike(actions[i].punch)?1.6:1);f.move(v.x*.76,v.z*.76);f.planReferencePose(fixed);bound(f.rootPosition,limit);const j=targets[i];if(j>=0)poseStrike(i,j);}
  for(let i=0;i<n;i++){const a=actions[i],j=targets[i];if(!live[i]||j<0||!live[j]||!a.punch||landed[i])continue;const t=a.time/a.duration;if(t<.28||t>.75)continue;const p=fighters[i].currentPoseTarget,q=fighters[j].currentPoseTarget,s=a.punch,side=/^lead|^jab|^hook|^shortPunch/.test(s)?'left':'right';if(!p||!q)continue;
   const point=/Elbow/.test(s)?p[side+'UpperArm'].p.clone().add(new T.Vector3(0,-.175,0).applyQuaternion(p[side+'UpperArm'].q)):/kick|knee/i.test(s)?p[side+'Foot'].p:p[side+'Glove'].p;
   const zone=/Body|knee/i.test(s)?'body':/LowKick/.test(s)?'leg':/kick/i.test(s)&&!/HighKick/.test(s)?'body':'head',target=zone==='head'?q.head.p:zone==='leg'?q.leftShin.p:q.abdomen.p;
   const sample:Sample={point,targets:[{zone,center:target,radius:zone==='head'?.145:.20}]};if(!sweptContact(sample,sample,.105))continue;
   landed[i]=true;hitCount[i]++;hits++;health[j]=Math.max(0,health[j]-(j===0&&guarding?5:s==='jab'||s==='leadLeap'?14:s==='cross'||s==='rearLeap'?18:20)*(ties[j]===i?turnDamageScale(rotating[j]):1));lastHit[j]=now;last=(i===0?'Player':'Opponent '+i)+' → '+(j===0?'Player':'Opponent '+j)+' · '+zone;
   if(health[j]===0){koCount[j]++;match.down(j,i);down[j]=match.eliminated[j]?Infinity:5;unlink(j);actions[j].punch=null;fighters[j].move(0,0);}
  }
 }
 function sync(){fighters.forEach((f,i)=>{f.updateMeshTransforms();markers[i].position.set(f.rootPosition.x,.025,f.rootPosition.z);markers[i].material.color.setHex(i===0?0xff685c:i===playerTarget?0xffd16a:match.teams?.[i]===0?0xff685c:0x5d91c4);bars[i].g.position.copy(f.rootPosition).add(new T.Vector3(0,2,0));bars[i].fill.scale.x=health[i]/100;bars[i].fill.position.x=-(1-health[i]/100)*.23;f.meshGroup.visible=!match.eliminated[i];bars[i].g.visible=!match.eliminated[i];markers[i].visible=!match.eliminated[i];if(down[i]>0){const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);for(const name of Object.keys(f.currentPoseTarget??{})){const mesh=f[name+'Mesh'];if(mesh){mesh.position.sub(f.rootPosition).applyQuaternion(q).add(f.rootPosition);mesh.position.y+=.20;mesh.quaternion.premultiply(q);}}}markers[i].material.opacity=down[i]>0?.25:.85;});if(official&&ref){official.position.copy(ref.position);official.lookAt(ref.target>=0?pos(ref.target):pos(0));for(const sign of [-1,1]){const arm=official.getObjectByName('arm'+sign)!;arm.rotation.z=ref.waving?sign*(2.5+.35*Math.sin(ticks*.25)):sign*.15;arm.position.y=ref.waving?1.64:1.22;}}}
 function faceBars(q:T.Quaternion){bars.forEach(b=>b.g.quaternion.copy(q));}
 function metrics(){const a=actions[0],j=playerTarget;return {engine:'cannon',crowd:true,count:n,opponents:n-1,crowdMode:mode,match:match.snapshot(),referee:ref?.snapshot()??null,profiles:profiles.map(p=>p.label),arenaRadius:limit,targets:targets.slice(),playerTarget,ties:ties.slice(),skins:ids.slice(),positions:fighters.map((_,i)=>pos(i).toArray()),finite:fighters.every(f=>Number.isFinite(f.rootPosition.x+f.rootPosition.z)),arenaGap:pos(0).distanceTo(pos(j)),guarding,action:{...a.snapshot(),close:pos(0).distanceTo(pos(j))<.91},practice:{health:[health[0],health[j]],hits:hitCount.slice(),knockdowns:koCount.slice(),last},allHealth:health.slice(),recovering:[down[0]>0&&!match.eliminated[0],down[j]>0&&!match.eliminated[j]],gettingUp:[false,false],recoveryPhase:['Recovering','Ready'],clinchInteraction:'neutral',activeTies:ties.filter(x=>x>=0).length/2,totalHits:hits};}
 function setSkin(i:number,id:string){if(i!==0)return;/* roster changes require reset to preserve shared mesh configuration */}
 function bodyPoints(){return fighters.flatMap((f,i)=>match.eliminated[i]?[]:down[i]>0?[pos(i)]:Object.values(f.currentPoseTarget??{}).map((p:any)=>p.p.clone()));}
 function dispose(){scene.remove(group);disposeVisual(group);}
 sync();return {engine:'cannon',crowd:true,fixed,step,sync,metrics,action,position:(i:number)=>pos(i===1?playerTarget:i),bodyPoints,isClinch:()=>ties[0]>=0,setSkin,faceBars,setMode:(m:CrowdMode)=>{if(mode===m)return;mode=m;for(let i=0;i<n;i++){unlink(i);targets[i]=-1;actions[i].punch=null;actions[i].queued=null;fighters[i].move(0,0);fighters[i].rootVelocity.set(0,0,0);}},dispose,pose:()=>{},release:()=>{},perturb:()=>{}};
}
