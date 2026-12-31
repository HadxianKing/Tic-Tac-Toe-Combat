import * as T from 'three';
import {humanoidJoints,nativeBasis,JOINT_LIMITS,COMBAT_SEGMENT_LENGTHS,COMBAT_BULK,LIKENESS_LENGTH,LIKENESS_BULK,type JointDef,type RestBone,type Proportions,type Side} from './humanoid';

const DEG=Math.PI/180;
const HINGES=new Set(['elbow','knee','fingerBase','fingerMid','fingerTip','thumbMid','thumbTip','toeJoint']);

export type JointFrame={twist:T.Vector3,flex:T.Vector3,abd:T.Vector3};
export type JointRange={flex:[number,number],abd:[number,number],twist:[number,number]};
type Joint={def:JointDef,index:number,parent:number,children:number[],restPos:T.Vector3,restOffset:T.Vector3,frame:JointFrame,range:JointRange,scale:T.Matrix3,dir:T.Vector3,bind:number};
export type NativeAttachment={bone:string,joint:number,offset:T.Vector3,linear:T.Matrix4};

// Swing-twist decomposition about a unit axis. Returns the twist angle and
// the swing rotation vector (perpendicular to the axis).
export function swingTwist(q:T.Quaternion,axis:T.Vector3){
 const proj=q.x*axis.x+q.y*axis.y+q.z*axis.z;
 let twist=new T.Quaternion(axis.x*proj,axis.y*proj,axis.z*proj,q.w);
 if(twist.lengthSq()<1e-12)twist=new T.Quaternion();else twist.normalize();
 if(twist.w<0)twist.set(-twist.x,-twist.y,-twist.z,-twist.w);
 const sign=Math.sign(twist.x*axis.x+twist.y*axis.y+twist.z*axis.z)||1;
 const twistAngle=2*Math.atan2(Math.hypot(twist.x,twist.y,twist.z),twist.w)*sign;
 const swing=q.clone().multiply(twist.clone().invert());
 if(swing.w<0)swing.set(-swing.x,-swing.y,-swing.z,-swing.w);
 const s=Math.hypot(swing.x,swing.y,swing.z),angle=2*Math.atan2(s,swing.w);
 const rotvec=s<1e-9?new T.Vector3():new T.Vector3(swing.x,swing.y,swing.z).multiplyScalar(angle/s);
 return {twistAngle,rotvec};
}
function fromRotvec(v:T.Vector3){const a=v.length();return a<1e-9?new T.Quaternion():new T.Quaternion().setFromAxisAngle(v.clone().multiplyScalar(1/a),a);}
// Rotation taking the frame (dirA, refA) onto (dirB, refB); refs need not be
// orthogonal to the directions.
export function alignFrames(dirA:T.Vector3,refA:T.Vector3,dirB:T.Vector3,refB:T.Vector3){
 const basis=(d:T.Vector3,r:T.Vector3)=>{const y=d.clone().normalize(),x=r.clone().addScaledVector(y,-r.dot(y));if(x.lengthSq()<1e-10)x.set(1,0,0).addScaledVector(y,-y.x);if(x.lengthSq()<1e-10)x.set(0,0,1).addScaledVector(y,-y.z);x.normalize();const z=new T.Vector3().crossVectors(x,y);return new T.Matrix4().makeBasis(x,y,z);};
 const a=basis(dirA,refA),b=basis(dirB,refB);
 return new T.Quaternion().setFromRotationMatrix(b.multiply(a.transpose()));
}

const fingerLength=(d:JointDef)=>/(Index|Middle|Ring|Little)Proximal$/.test(d.name)?1.15:/ThumbMetacarpal$/.test(d.name)?1.25:/ThumbProximal$/.test(d.name)?.75:1;
export class HumanoidRig{
 readonly joints:Joint[]=[];
 readonly index=new Map<string,number>();
 readonly attachments:NativeAttachment[]=[];
 readonly basis:T.Matrix3;
 readonly hipsHeight:number;
 // Bind-pose joint positions in fighter space before any proportion change
 // (the avatar standing on the floor at y = 0).
 readonly nativeRestPos:T.Vector3[];
 // Pose state. local[i] is relative to the parent's world rotation.
 readonly local:T.Quaternion[]=[];
 readonly world:T.Quaternion[]=[];
 readonly position:T.Vector3[]=[];
 readonly rootPosition=new T.Vector3();
 readonly handFrames:Record<'left'|'right',{x:T.Vector3,y:T.Vector3,z:T.Vector3}>;
 constructor(readonly rest:RestBone[],readonly proportions:Proportions='combat'){
  // Loaders may strip '.' from bone names (three.js sanitises node names).
  const key=(n:string)=>n.replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
  const byName=new Map(rest.map(b=>[key(b.name),b]));
  const {m}=nativeBasis(rest);this.basis=m;
  const toFighter=(v:[number,number,number])=>new T.Vector3(...v).applyMatrix3(m);
  const native=(n:string)=>{const b=byName.get(key(n));if(!b)throw Error('Missing native bone '+n);return toFighter(b.position);};
  const defs=humanoidJoints();
  // Hand frames from the bind pose: y wrist to middle knuckle, z = back of hand.
  const hand=(side:'left'|'right')=>{const s=side==='left'?'.L':'.R',wrist=native('wrist'+s),y=native('finger3-1'+s).sub(wrist).normalize(),across=native('finger5-1'+s).sub(native('finger2-1'+s));
   const z=new T.Vector3().crossVectors(y,across).multiplyScalar(side==='left'?1:-1);z.addScaledVector(y,-z.dot(y)).normalize();
   // Fighter-space handedness differs from native: keep the dorsal side away from the body midline when the arm hangs.
   const x=new T.Vector3().crossVectors(y,z).normalize();return {x,y,z};};
  this.handFrames={left:hand('left'),right:hand('right')};
  const nativeRest=defs.map(d=>native(d.native));
  this.nativeRestPos=nativeRest.map(v=>v.clone());
  // Bone directions at rest.
  const dirs=defs.map((d,i)=>{
   if(d.name==='head')return new T.Vector3(0,1,0);
   if(d.limit==='jaw'||d.limit==='eye')return new T.Vector3(1,0,0);
   if(d.tip){const v=native(d.tip).sub(nativeRest[i]);if(v.lengthSq()>1e-8)return v.normalize();}
   const p=d.parent?defs.findIndex(x=>x.name===d.parent):-1;
   if(p>=0){const v=nativeRest[i].clone().sub(nativeRest[p]);if(v.lengthSq()>1e-8)return v.normalize();}
   return new T.Vector3(0,1,0);
  });
  // Proportion profile.
  const torsoPart=(d:JointDef)=>({hips:'pelvis',spine:'pelvis',spine1:'pelvis',chest:'abdomen',chest1:'abdomen',upperChest:'chest',neck:'neck',neck1:'neck',neck2:'neck',head:'head',jaw:'head'} as Record<string,keyof typeof COMBAT_BULK>)[d.name]??(d.limit==='hipBone'?'pelvis':d.limit==='clavicle'||d.limit==='scapula'?'chest':d.limit==='eye'?'head':null);
  const limbOf=(d:JointDef)=>{const r=d.name.replace(/^(left|right)/,''),n=r[0].toLowerCase()+r.slice(1);return n.startsWith('upperArm')?'upperArm':n.startsWith('lowerArm')?'lowerArm':n.startsWith('upperLeg')?'upperLeg':n.startsWith('lowerLeg')?'lowerLeg':null;};
  const scaleOf=(d:JointDef,i:number):T.Matrix3=>{
   if(proportions==='native')return new T.Matrix3();
   const part=torsoPart(d);
   if(proportions==='sculpt'&&(part||limbOf(d)))return new T.Matrix3();
   const bulk=proportions==='likeness'?LIKENESS_BULK:COMBAT_BULK;
   if(part){const s=bulk[part] as readonly number[];return new T.Matrix3().set(s[0],0,0,0,s[1],0,0,0,s[2]);}
   const limb=limbOf(d);
   if(limb){
    const side=d.side==='left'?'left':'right',start=defs.findIndex(x=>x.name===side+limb[0].toUpperCase()+limb.slice(1)),endName=limb==='upperArm'?'lowerArm':limb==='lowerArm'?'hand':limb==='upperLeg'?'lowerLeg':'foot';
    const end=defs.findIndex(x=>x.name===side+endName[0].toUpperCase()+endName.slice(1));
    const axis=nativeRest[end].clone().sub(nativeRest[start]),len=axis.length();axis.normalize();
    const k=proportions==='likeness'?LIKENESS_LENGTH[limb]:COMBAT_SEGMENT_LENGTHS[limb]/len,r=bulk[limb] as number;
    // r*I + (k-r) * axis axis^T
    const a=axis;return new T.Matrix3().set(r+(k-r)*a.x*a.x,(k-r)*a.x*a.y,(k-r)*a.x*a.z,(k-r)*a.y*a.x,r+(k-r)*a.y*a.y,(k-r)*a.y*a.z,(k-r)*a.z*a.x,(k-r)*a.z*a.y,r+(k-r)*a.z*a.z);
   }
   // FIST-002 (owner review 2026-12-30: the thumbs looked too big, the fingers small): measured against
   // adult hand proportions (palm about 10.5 cm, middle proximal phalanx about 4.5 cm, thumb metacarpal
   // about 4.5 cm, thumb proximal phalanx about 3.2 cm), the finger proximal phalanges were 15% short and
   // the thumb's proximal phalanx 30% long while its metacarpal was 25% short. Lengths change along each
   // bone only, so the fingers keep their thickness.
   const fl=fingerLength(d);let lengthen:T.Matrix3|null=null;
   if(fl!==1){const ci=defs.findIndex(x=>x.parent===d.name);if(ci>=0){const a=nativeRest[ci].clone().sub(nativeRest[i]).normalize(),k=fl;lengthen=new T.Matrix3().set(1+(k-1)*a.x*a.x,(k-1)*a.x*a.y,(k-1)*a.x*a.z,(k-1)*a.y*a.x,1+(k-1)*a.y*a.y,(k-1)*a.y*a.z,(k-1)*a.z*a.x,(k-1)*a.z*a.y,1+(k-1)*a.z*a.z);}}
   if(proportions==='likeness'||proportions==='sculpt')return lengthen??new T.Matrix3();
   if(d.side&&(d.limit==='wrist'||/thumb|index|middle|ring|little/i.test(d.name))){
    const f=this.handFrames[d.side],basis=new T.Matrix3().set(f.x.x,f.y.x,f.z.x,f.x.y,f.y.y,f.z.y,f.x.z,f.y.z,f.z.z);
    const m=basis.clone().multiply(new T.Matrix3().set(.94,0,0,0,.85,0,0,0,.94)).multiply(basis.clone().transpose());return lengthen?lengthen.multiply(m):m;
   }
   if(d.limit==='ankle'||/Toe|toe/.test(d.name))return new T.Matrix3().set(.82,0,0,0,.90,0,0,0,.90);
   return new T.Matrix3();
  };
  defs.forEach((d,i)=>{
   if(this.index.has(d.name))throw Error('Duplicate joint '+d.name);
   const parent=d.parent?this.index.get(d.parent):-1;if(parent===undefined)throw Error('Joint '+d.name+' before its parent');
   const scale=scaleOf(d,i);
   const restOffset=parent<0?nativeRest[i].clone():nativeRest[i].clone().sub(nativeRest[defs.findIndex(x=>x.name===d.parent)]).applyMatrix3(this.joints[parent].scale);
   const restPos=parent<0?restOffset.clone():this.joints[parent].restPos.clone().add(restOffset);
   this.index.set(d.name,i);
   this.joints.push({def:d,index:i,parent,children:[],restPos,restOffset,frame:{twist:new T.Vector3(),flex:new T.Vector3(),abd:new T.Vector3()},range:{flex:[0,0],abd:[0,0],twist:[0,0]},scale,dir:dirs[i].clone().applyMatrix3(scale).normalize(),bind:0});
   if(parent>=0)this.joints[parent].children.push(i);
  });
  // Anatomical frames and ranges.
  for(const j of this.joints){
   const d=j.def,t=j.dir.clone(),lateral=new T.Vector3(0,0,d.side==='left'?-1:1);
   let toward:T.Vector3;
   if(d.toward==='palm')toward=this.handFrames[d.side!].z.clone().negate();
   else if(d.toward==='thumb')toward=this.handFrames[d.side!].z.clone().negate().addScaledVector(this.handFrames[d.side!].x,.6*(d.side==='left'?1:-1)).normalize();
   else if(d.toward==='sole')toward=new T.Vector3(0,-1,0);
   else toward=new T.Vector3(...d.toward);
   let flex=new T.Vector3().crossVectors(t,toward);
   const parentDir=j.parent>=0?this.joints[j.parent].dir:null;
   if(d.limit==='elbow'&&parentDir){const k=new T.Vector3().crossVectors(parentDir,t);if(k.length()>.2)flex=k;}
   if(flex.lengthSq()<1e-6)flex.set(0,0,-1).addScaledVector(t,t.z);
   flex.normalize();
   const abdRef=d.limit==='clavicle'||d.limit==='scapula'?new T.Vector3(0,1,0):lateral;
   let abd=new T.Vector3().crossVectors(t,flex).normalize();
   if(new T.Vector3().crossVectors(abd,t).dot(abdRef)<0)abd.negate();
   j.frame={twist:t,flex,abd};
   const base=JOINT_LIMITS[d.limit];
   let flexRange:[number,number]=[base.flex[0]*DEG,base.flex[1]*DEG];
   // Hinge ranges are anatomical (0 = straight); shift by the bind bend.
   if(HINGES.has(d.limit)&&parentDir){
    const p=parentDir.clone().addScaledVector(flex,-parentDir.dot(flex)).normalize(),c=t.clone().addScaledVector(flex,-t.dot(flex)).normalize();
    const bind=Math.atan2(new T.Vector3().crossVectors(p,c).dot(flex),p.dot(c));
    flexRange=[flexRange[0]-bind,flexRange[1]-bind];j.bind=bind;
   }
   const tw=base.twist as readonly number[];
   const twist:[number,number]=d.side==='left'?[-tw[1]*DEG,tw[0]*DEG]:[-tw[0]*DEG,tw[1]*DEG];
   j.range={flex:flexRange,abd:[base.abd[0]*DEG,base.abd[1]*DEG],twist};
  }
  // Root height above the floor for clip root motion scaling.
  this.hipsHeight=this.joints[0].restPos.y;
  // Every native bone is owned by its own joint or its nearest jointed ancestor.
  const owner=new Map<string,number>();defs.forEach((d,i)=>owner.set(key(d.native),i));
  const ownerOf=(name:string):number=>{let b=byName.get(key(name));while(b){const o=owner.get(key(b.name));if(o!==undefined)return o;b=b.parent?byName.get(key(b.parent)):undefined;}throw Error('Unowned native bone '+name);};
  const mm=new T.Matrix4().setFromMatrix3(m);
  for(const b of rest){
   const o=ownerOf(b.name),j=this.joints[o],nativeOwner=native(defs[o].native);
   const offset=toFighter(b.position).sub(nativeOwner).applyMatrix3(j.scale);
   const linear=new T.Matrix4().setFromMatrix3(j.scale).multiply(mm);
   this.attachments.push({bone:b.name,joint:o,offset,linear});
  }
  for(let i=0;i<this.joints.length;i++){this.local.push(new T.Quaternion());this.world.push(new T.Quaternion());this.position.push(this.joints[i].restPos.clone());}
  this.rootPosition.copy(this.joints[0].restPos);
  this.forward();
 }
 get(name:string){const i=this.index.get(name);if(i===undefined)throw Error('Unknown joint '+name);return i;}
 has(name:string){return this.index.has(name);}
 frame(i:number){return this.joints[i].frame;}
 range(i:number){return this.joints[i].range;}
 restPose(){for(const q of this.local)q.identity();this.rootPosition.copy(this.joints[0].restPos);this.forward();}
 // Forward kinematics for the whole skeleton, or from one joint down.
 forward(from=0){
  const order=from===0?this.joints:this.subtree(from);
  for(const j of order){
   if(j.parent<0){this.world[j.index].copy(this.local[j.index]);this.position[j.index].copy(this.rootPosition);continue;}
   const pw=this.world[j.parent];
   this.world[j.index].copy(pw).multiply(this.local[j.index]);
   this.position[j.index].copy(j.restOffset).applyQuaternion(pw).add(this.position[j.parent]);
  }
 }
 private subtreeCache=new Map<number,Joint[]>();
 subtree(i:number){let s=this.subtreeCache.get(i);if(!s){s=[];const walk=(k:number)=>{s!.push(this.joints[k]);for(const c of this.joints[k].children)walk(c);};walk(i);this.subtreeCache.set(i,s);}return s;}
 // Set a joint's world rotation (parent must be current); its local is derived.
 setWorld(i:number,q:T.Quaternion,clamp=true){
  const j=this.joints[i];
  const parent=j.parent<0?new T.Quaternion():this.world[j.parent];
  this.local[i].copy(parent).invert().multiply(q).normalize();
  if(clamp)this.clamp(i);
  this.world[i].copy(parent).multiply(this.local[i]);
  if(j.parent>=0)this.position[i].copy(j.restOffset).applyQuaternion(parent).add(this.position[j.parent]);
 }
 // Joint limits in the joint's anatomical frame (rest space).
 clamp(i:number){
  const j=this.joints[i];if(j.def.limit==='root')return false;
  const q=this.local[i];if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);
  const {twistAngle,rotvec}=swingTwist(q,j.frame.twist),r=j.range;
  const f=rotvec.dot(j.frame.flex),a=rotvec.dot(j.frame.abd);
  const cf=T.MathUtils.clamp(f,r.flex[0],r.flex[1]),ca=T.MathUtils.clamp(a,r.abd[0],r.abd[1]),ct=T.MathUtils.clamp(twistAngle,r.twist[0],r.twist[1]);
  const changed=Math.abs(cf-f)>1e-6||Math.abs(ca-a)>1e-6||Math.abs(ct-twistAngle)>1e-6;
  if(!changed)return false;
  const sv=j.frame.flex.clone().multiplyScalar(cf).addScaledVector(j.frame.abd,ca);
  if(sv.length()>Math.PI*.995)sv.setLength(Math.PI*.995);
  q.copy(fromRotvec(sv)).multiply(new T.Quaternion().setFromAxisAngle(j.frame.twist,ct)).normalize();
  return true;
 }
 // Anatomical angles of a joint's current local rotation, in radians.
 angles(i:number){const j=this.joints[i],{twistAngle,rotvec}=swingTwist(this.local[i].clone(),j.frame.twist);return {flex:rotvec.dot(j.frame.flex),abd:rotvec.dot(j.frame.abd),twist:twistAngle};}
 // Local rotation from anatomical angles (radians), clamped to the range.
 setAngles(i:number,flex:number,abd=0,twist=0){
  const j=this.joints[i];
  this.local[i].copy(fromRotvec(j.frame.flex.clone().multiplyScalar(flex).addScaledVector(j.frame.abd,abd))).multiply(new T.Quaternion().setFromAxisAngle(j.frame.twist,twist));
  this.clamp(i);
 }
 // Anatomical flexion (0 = straight for hinges), abduction and twist, in radians.
 setAnatomical(i:number,flex:number,abd=0,twist=0){this.setAngles(i,flex-this.joints[i].bind,abd,twist);}
 anatomicalFlex(i:number){return this.angles(i).flex+this.joints[i].bind;}
 // Rest-space vector between two joints (in the active proportions).
 restVector(from:number,to:number){return this.joints[to].restPos.clone().sub(this.joints[from].restPos);}
 // World matrix (fighter space) of every native bone, in rest order, for the skin.
 nativeMatrices(out:T.Matrix4[]=[]){
  const r=new T.Matrix4(),p=new T.Vector3();
  this.attachments.forEach((a,k)=>{
   const q=this.world[a.joint];
   p.copy(a.offset).applyQuaternion(q).add(this.position[a.joint]);
   const m=out[k]??(out[k]=new T.Matrix4());
   m.makeRotationFromQuaternion(q).multiply(a.linear).setPosition(p);
  });
  return out;
 }
 // Snapshot of the pose (local rotations and root), to hand a pose from the
 // game simulation to the skin's own skeleton (same joint layout).
 snapshot(){return {root:this.rootPosition.toArray() as [number,number,number],local:this.local.flatMap(q=>[q.x,q.y,q.z,q.w])};}
 load(s:{root:[number,number,number],local:number[]}){if(s.local.length!==this.local.length*4)throw Error('Pose snapshot does not match skeleton');this.rootPosition.fromArray(s.root);this.local.forEach((q,i)=>q.fromArray(s.local,i*4).normalize());this.forward();}
 // Every rotation, position and joint finite.
 finite(){return this.world.every(q=>[q.x,q.y,q.z,q.w].every(Number.isFinite))&&this.position.every(v=>[v.x,v.y,v.z].every(Number.isFinite));}
 // Bone length from a joint to its (first) child, in the active proportions.
 boneLength(i:number){const c=this.joints[i].children[0];return c===undefined?0:this.joints[c].restOffset.length();}
 sideOf(i:number):Side{return this.joints[i].def.side;}
 jointNames(){return this.joints.map(j=>j.def.name);}
}
