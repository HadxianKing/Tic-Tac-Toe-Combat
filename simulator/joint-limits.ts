import * as T from 'three';
// JNT-001 (owner review 2026-12-29): no knee bends backward and no ankle twists or folds
// the way a human ankle can't. Works on block poses ({p,q} per segment, local +Y toward the
// proximal end, foot local +X the toes and +Y the laces).
const end=(p:any,seg:string,h:number)=>new T.Vector3(0,-h,0).applyQuaternion(p[seg].q).add(p[seg].p);
export type JointFault={joint:string,why:string,value:number};
export function jointFaults(p:any,thigh=.21,shin=.20):JointFault[]{
 const out:JointFault[]=[];const fwd=new T.Vector3(1,0,0).applyQuaternion(p.pelvis.q);
 for(const s of ['left','right']){
  const h=end(p,s+'Thigh',-thigh),k=end(p,s+'Thigh',thigh),a=end(p,s+'Shin',shin),ax=a.clone().sub(h).normalize();
  const off=k.clone().sub(h);off.addScaledVector(ax,-off.dot(ax));const bent=off.length()>.03,clearBend=off.length()>.07;
  // Knee: the kneecap side of a bent knee faces the way the hips face.
  const kf=bent?off.clone().normalize():fwd.clone();
  if(bent&&kf.dot(fwd)<-.15)out.push({joint:s+' knee',why:'bends backward',value:kf.dot(fwd)});
  // Ankle: the foot turns only about the ankle hinge. Toes stay in the plane of the shin and
  // the kneecap, never point back behind the calf, and the laces never face the calf.
  const sd=a.clone().sub(k).normalize(),front=kf.clone().addScaledVector(sd,-kf.dot(sd));if(front.lengthSq()<1e-6||!clearBend)continue; // a nearly straight leg turns freely at the hipfront.normalize();
  const n=new T.Vector3().crossVectors(sd,front),toe=new T.Vector3(1,0,0).applyQuaternion(p[s+'Foot'].q),laces=new T.Vector3(0,1,0).applyQuaternion(p[s+'Foot'].q);
  if(Math.abs(toe.dot(n))>.55)out.push({joint:s+' ankle',why:'toes twisted sideways off the shin',value:toe.dot(n)});
  if(toe.dot(front)<-.3)out.push({joint:s+' ankle',why:'toes point back behind the calf',value:toe.dot(front)});
  if(laces.dot(front)<-.55&&toe.dot(sd)>.3)out.push({joint:s+' ankle',why:'laces face the calf',value:laces.dot(front)});
 }
 return out;}
// JNT-002: settle each foot inside the ankle's range. A foot twisted more than the shin
// allows turns back toward the shin's plane, and a foot folded with its laces against the
// calf rolls over so the laces face the way the kneecap does.
export function limitJoints(p:any,thigh=.21,shin=.20,maxTwist=.5){
 const fwd=new T.Vector3(1,0,0).applyQuaternion(p.pelvis.q);
 for(const s of ['left','right']){
  const h=end(p,s+'Thigh',-thigh),k=end(p,s+'Thigh',thigh),a=end(p,s+'Shin',shin),ax=a.clone().sub(h).normalize();
  const off=k.clone().sub(h);off.addScaledVector(ax,-off.dot(ax));if(off.length()<=.07)continue;
  const kf=off.normalize(),sd=a.clone().sub(k).normalize(),front=kf.clone().addScaledVector(sd,-kf.dot(sd));if(front.lengthSq()<1e-6)continue;front.normalize();void fwd;
  const n=new T.Vector3().crossVectors(sd,front),q=p[s+'Foot'].q;
  let toe=new T.Vector3(1,0,0).applyQuaternion(q),laces=new T.Vector3(0,1,0).applyQuaternion(q);
  if(laces.dot(front)<-.55&&toe.dot(sd)>.3){q.premultiply(new T.Quaternion().setFromAxisAngle(toe,Math.PI));laces.negate();}
  const tw=toe.dot(n);if(Math.abs(tw)>maxTwist){const flat=toe.clone().addScaledVector(n,-tw).normalize(),want=flat.multiplyScalar(Math.sqrt(1-maxTwist*maxTwist)).addScaledVector(n,Math.sign(tw)*maxTwist);q.premultiply(new T.Quaternion().setFromUnitVectors(toe,want));toe=want;}
  if(toe.dot(front)<-.3){const want=toe.clone().addScaledVector(front,-.3-toe.dot(front)).normalize();q.premultiply(new T.Quaternion().setFromUnitVectors(toe,want));}
 }
 return p;}
