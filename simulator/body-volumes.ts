import * as T from 'three';
import type {BodyPose} from './recovery';
import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';

// VOL-001 (owner review 2026-12-27): body volumes that match the visible skin.
// Each shape was fitted to the likeness mesh's own vertices in a standing pose,
// grouped by the bone that carries them, in that body block's local frame
// (scripts: fit-volumes). Torso and head are ellipsoids; limbs are capsules
// along the block's long (local Y) axis. The game uses them to tell when one
// fighter's body part has gone into the other's, to report it as an overlap
// alarm, and to move hands, elbows, knees and feet back onto the surface.
type V3=[number,number,number];
export const BODY_ELLIPSOIDS:Record<string,{c:V3,s:V3}>={
 pelvis:{c:[.024,-.081,-.008],s:[.117,.075,.138]},
 abdomen:{c:[.030,-.098,0],s:[.110,.087,.153]},
 chest:{c:[-.018,-.022,.003],s:[.118,.152,.160]},
 neck:{c:[-.026,.012,-.012],s:[.055,.048,.077]},
 head:{c:[.021,-.050,-.038],s:[.075,.070,.075]},
};
export const LIMB_CAPSULES:Record<string,{a:V3,b:V3,r:number}>={};
for(const s of ['left','right']){
 LIMB_CAPSULES[s+'UpperArm']={a:[0,-.045,0],b:[0,.170,0],r:.072};
 LIMB_CAPSULES[s+'Forearm']={a:[0,-.110,0],b:[0,.063,0],r:.043};
 LIMB_CAPSULES[s+'Glove']={a:[0,-.012,-.020],b:[0,-.004,-.020],r:.049};
 LIMB_CAPSULES[s+'Thigh']={a:[0,-.130,0],b:[0,.085,0],r:.105};
 LIMB_CAPSULES[s+'Shin']={a:[0,-.113,0],b:[0,.130,0],r:.068};
 LIMB_CAPSULES[s+'Foot']={a:[0,0,0],b:[0,0,0],r:.058};
}
export const TORSO_PARTS=['pelvis','abdomen','chest','neck','head'] as const;
export const LIMB_PARTS=Object.keys(LIMB_CAPSULES);
const v=(a:V3)=>new T.Vector3(a[0],a[1],a[2]);
const world=(p:BodyPose,n:string,l:V3)=>v(l).applyQuaternion(p[n].q).add(p[n].p);
export function capsule(p:BodyPose,n:string){const c=LIMB_CAPSULES[n];return {a:world(p,n,c.a),b:world(p,n,c.b),r:c.r};}
// How far a sphere at `point` with radius `r` sits inside an ellipsoid of `body`,
// and the point on the grown surface along the ray from its centre.
export function ellipsoidDepth(body:BodyPose,part:string,point:T.Vector3,r:number){
 const e=BODY_ELLIPSOIDS[part],q=body[part].q,inv=q.clone().invert(),c=world(body,part,e.c);
 const local=point.clone().sub(c).applyQuaternion(inv),s=v(e.s).addScalar(r),u=new T.Vector3(local.x/s.x,local.y/s.y,local.z/s.z),d=u.length();
 if(d>=1)return {depth:0,surface:point.clone()};
 const out=d<1e-6?new T.Vector3(1,0,0).multiplyScalar(s.x):local.clone().divideScalar(d);
 return {depth:(1-d)*Math.min(s.x,s.y,s.z),surface:out.applyQuaternion(q).add(c)};
}
function segDist(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){
 let best=Infinity;for(let i=0;i<=6;i++){const p=a.clone().lerp(b,i/6);const cd=d.clone().sub(c),t=cd.lengthSq()<1e-9?0:T.MathUtils.clamp(p.clone().sub(c).dot(cd)/cd.lengthSq(),0,1);best=Math.min(best,p.distanceTo(c.clone().addScaledVector(cd,t)));}
 return best;
}
// Thick thighs and calves pressed together in a leg lock compress a little, so
// leg against leg is allowed a deeper touch before it counts as going through.
export const LEG_SQUEEZE=.05;
export type Overlap={part:string,into:string,depth:number,self?:boolean};
// The overlap alarm: every body part of fighter `a` that has gone into fighter `b`
// (torso and head volumes, and limb against limb) deeper than `tol` metres.
export function overlaps(a:BodyPose,b:BodyPose,tol=.02,limbTol=.035):Overlap[]{
 const out:Overlap[]=[];
 for(const n of LIMB_PARTS){if(!a[n])continue;const cp=capsule(a,n);
  for(const t of TORSO_PARTS){if(!b[t])continue;let d=0;for(let i=0;i<=4;i++)d=Math.max(d,ellipsoidDepth(b,t,cp.a.clone().lerp(cp.b,i/4),cp.r).depth);if(d>tol)out.push({part:n,into:t,depth:d});}
  for(const m of LIMB_PARTS){if(!b[m])continue;const cq=capsule(b,m),d=cp.r+cq.r-segDist(cp.a,cp.b,cq.a,cq.b),legs=/Thigh|Shin/.test(n)&&/Thigh|Shin/.test(m);if(d>(legs?LEG_SQUEEZE:limbTol))out.push({part:n,into:m,depth:d});}
 }
 for(const t of ['head','chest'])for(const u of TORSO_PARTS){if(!a[t]||!b[u])continue;const e=BODY_ELLIPSOIDS[t],d=ellipsoidDepth(b,u,world(a,t,e.c),Math.min(...e.s)*.8).depth;if(d>tol)out.push({part:t,into:u,depth:d});}
 return out;
}
// MAT-001: how far any body part of a pose reaches below the mat.
export function matDepth(a:BodyPose,floor=0){let d=0,part='';for(const n of LIMB_PARTS){if(!a[n])continue;const c=capsule(a,n),y=floor-(Math.min(c.a.y,c.b.y)-c.r);if(y>d){d=y;part=n;}}
 for(const t of TORSO_PARTS){if(!a[t])continue;const e=BODY_ELLIPSOIDS[t],c=world(a,t,e.c),y=floor-(c.y-Math.min(...e.s));if(y>d){d=y;part=t;}}return {depth:d,part};}
// A fighter's own hands and lower legs must stay out of his own torso too.
export function selfOverlaps(a:BodyPose,tol=.025):Overlap[]{
 const out:Overlap[]=[];
 for(const s of ['left','right'])for(const [n,ts] of [[s+'Glove',['chest','abdomen','pelvis','head']],[s+'Forearm',['abdomen','pelvis','head']],[s+'Shin',['chest','abdomen']],[s+'Foot',['chest','abdomen','pelvis']]] as [string,string[]][]){
  if(!a[n])continue;const cp=capsule(a,n);for(const t of ts){let d=0;for(let i=0;i<=4;i++)d=Math.max(d,ellipsoidDepth(a,t,cp.a.clone().lerp(cp.b,i/4),cp.r).depth);if(d>tol)out.push({part:n,into:t,depth:d,self:true});}
 }
 return out;
}
const L={UpperArm:.175,Forearm:.155,Thigh:.21,Shin:.20};
function pushPoint(point:T.Vector3,r:number,bodies:BodyPose[],limbs=true,margin=.006,skip:string[]=[]){
 let moved=false;for(let k=0;k<4;k++){let hit=false;
  for(const b of bodies){for(const t of TORSO_PARTS){if(!b[t]||skip.includes(t))continue;const e=ellipsoidDepth(b,t,point,r);if(e.depth>0){point.copy(e.surface).addScaledVector(e.surface.clone().sub(world(b,t,BODY_ELLIPSOIDS[t].c)).normalize(),margin);hit=moved=true;}}
   if(limbs)for(const m of LIMB_PARTS){if(!b[m])continue;const c=capsule(b,m),ab=c.b.clone().sub(c.a),t=ab.lengthSq()<1e-9?0:T.MathUtils.clamp(point.clone().sub(c.a).dot(ab)/ab.lengthSq(),0,1),q=c.a.clone().addScaledVector(ab,t),d=point.distanceTo(q),need=r+c.r;
    if(d<need-.012){const dir=d<1e-6?new T.Vector3(0,1,0):point.clone().sub(q).divideScalar(d);point.copy(q).addScaledVector(dir,need+margin-.012);hit=moved=true;}}}
  if(!hit)break;}
 return moved;
}
// VOL-002: move a fighter's hands, elbows, knees and feet out of the other fighter's
// torso and head (and his own), re-solving each limb so its bones keep their length.
export function settleLimbs(a:BodyPose,others:BodyPose[],forward:T.Vector3,keep:string[]=[]){
 const up=new T.Vector3(0,1,0),F=forward.clone().setY(0).normalize();let fixes=0;
 const own=[a];
 for(const s of ['left','right']){
  for(const [u,l,e,len] of [['UpperArm','Forearm','Glove',[L.UpperArm,L.Forearm]],['Thigh','Shin','Foot',[L.Thigh,L.Shin]]] as [string,string,string,number[]][]){
   if(keep.includes(s+(u==='UpperArm'?'Arm':'Leg')))continue; // GRD-003: a landing strike holds its line; the defender's limbs give way
   const U=a[s+u],D=a[s+l],E=a[s+e];if(!U||!D||!E)continue;
   const start=U.p.clone().add(new T.Vector3(0,len[0],0).applyQuaternion(U.q)),mid=U.p.clone().add(new T.Vector3(0,-len[0],0).applyQuaternion(U.q));
   const arm=u==='UpperArm',end=arm?E.p.clone():D.p.clone().add(new T.Vector3(0,-len[1],0).applyQuaternion(D.q)),endOld=end.clone(),midOld=mid.clone();
   const er=arm?LIMB_CAPSULES[s+'Glove'].r:LIMB_CAPSULES[s+'Foot'].r,mr=arm?LIMB_CAPSULES[s+'Forearm'].r:LIMB_CAPSULES[s+'Shin'].r;
   const endMoved=pushPoint(end,er,others)||(arm&&pushPoint(end,er,own,false,.006,['neck']));
   // sample the two bones and push the middle joint out with whatever sits inside
   let midMoved=pushPoint(mid,arm?mr+.01:mr*.75,others,arm)||(!arm&&pushPoint(mid,mr+.01,others,true,.006,[...TORSO_PARTS]))||(arm&&pushPoint(mid,mr,own,false,.006,['chest','neck','head']));
   for(const t of [.25,.5,.75]){const p1=start.clone().lerp(mid,t),p2=mid.clone().lerp(end,t);const q1=p1.clone(),q2=p2.clone();
    if(pushPoint(q1,LIMB_CAPSULES[s+u].r*.8,others)){mid.add(q1.sub(p1).multiplyScalar(1/t));midMoved=true;}
    if(pushPoint(q2,mr*.9,others)){const dl=q2.sub(p2);if(!arm&&end.y<.085)mid.add(dl.multiplyScalar(1/(1-t)));else{mid.add(dl);end.add(dl);}midMoved=true;}}
   if(!endMoved&&!midMoved)continue;fixes++;
   const reach=len[0]*2+len[1]*2-.005,off=end.clone().sub(start);if(off.length()>reach)end.copy(start).add(off.setLength(reach));
   const center=start.clone().lerp(end,.5),hint=mid.clone().sub(center);if(hint.lengthSq()<1e-8)hint.copy(midOld).sub(center);
   const m2=solve2BoneIK(start,end,len[0]*2,len[1]*2,hint.normalize());
   U.p.copy(start).lerp(m2,.5);U.q.copy(safeLimbQuat(start,m2,F,up));D.p.copy(m2).lerp(end,.5);D.q.copy(safeLimbQuat(m2,end,F,up));
   const shift=end.clone().sub(endOld);if(arm)E.p.copy(end);else{E.p.add(shift);}
  }
 }
 return fixes;
}
// Both fighters of a pair: settle each against the other, twice, so a fix on one
// side cannot push the other side back in.
export function settlePair(a:BodyPose,b:BodyPose,forward:T.Vector3,keepA:string[]=[],keepB:string[]=[]){let n=0;for(let k=0;k<6;k++){n+=settleLimbs(a,[b],forward,keepA);n+=settleLimbs(b,[a],forward.clone().negate(),keepB);}return n;}
// CAGE-001: a ground pair never passes through the fence. If any body part of either
// fighter sits past `cap` from the cage centre, slide both fighters (and their anchor)
// straight back toward the centre by the overshoot. Returns how far it moved them.
export function keepInsideCage(poses:BodyPose[],anchor:T.Vector3,cap:number){
 let worst=0,dir=new T.Vector3();
 for(const p of poses)for(const v of Object.values(p)){const r=Math.hypot(v.p.x,v.p.z);if(r-cap>worst){worst=r-cap;dir.set(v.p.x,0,v.p.z).normalize();}}
 if(worst<=0)return 0;
 const shift=dir.multiplyScalar(-(worst+.01));for(const p of poses)for(const v of Object.values(p))v.p.add(shift);anchor.add(shift);
 // a second pass catches a part on the far side after the slide
 return worst+keepInsideCage(poses,anchor,cap);
}

// GRD-001: where a strike lands. From the striker's shoulder toward the target part, the first
// point where a glove (or elbow) of radius r just touches the part's surface.
export function strikeContact(target:BodyPose,part:'head'|'chest'|'abdomen',from:T.Vector3,r:number){
 const e=BODY_ELLIPSOIDS[part],c=world(target,part,e.c);let lo=0,hi=1;const at=(t:number)=>c.clone().lerp(from,t);
 if(ellipsoidDepth(target,part,at(1),r).depth>0)return at(1);
 for(let i=0;i<24;i++){const m=(lo+hi)/2;if(ellipsoidDepth(target,part,at(m),r).depth>0)lo=m;else hi=m;}
 return at(hi);}
