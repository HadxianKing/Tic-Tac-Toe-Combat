import * as T from 'three';

// Full hierarchical humanoid skeleton (RIG-SKEL-001).
//
// One skeleton is the thing a fighter's body follows. It is built from the
// avatar's own 163-bone bind pose (MakeHuman CC0 layout: clavicles, scapulae,
// five spine joints, three neck joints, twist bones, metacarpals, fifteen
// finger joints and fourteen toe joints per side, jaw and eyes). Every joint
// has an anatomical frame and human range of motion; the hips are a free root,
// so flips, handstands and floor work are possible.
//
// Fighter space: +X forward, +Y up, +Z anatomical right (-Z left). Every
// joint's rest rotation is the identity in this space, so a local rotation is
// simply parentWorld^-1 * world.

export type Side='left'|'right'|null;

// Which body rig the anatomical skin uses: the Build 61 block glue (default)
// or this skeleton. Chosen in the game's fighter settings (or ?rig=skeleton).
export type RigMode='blocks'|'skeleton'|'likeness';
// RIG-STANCE-002: with a skeleton body chosen, fighters stand 7 cm taller in
// guard (knees about 25-45 degrees instead of 50-60), a natural MMA stance.
// The block rig keeps the published Build 61 stance (0).
export const STANCE_LIFT=.07;
let rigMode:RigMode='blocks';
export function getRigMode():RigMode{return rigMode;}
export function setRigMode(v:string):RigMode{rigMode=v==='skeleton'||v==='likeness'?v:'blocks';return rigMode;}
export type LimitKind=keyof typeof JOINT_LIMITS;
export type JointDef={name:string,native:string,parent:string|null,side:Side,limit:LimitKind,
 // Native bone that defines the bone direction from this joint (distal end).
 tip?:string,
 // Fighter-space direction this joint flexes toward at rest ('palm' and
 // 'sole' are resolved from the hand and foot frames).
 toward:[number,number,number]|'palm'|'sole'|'thumb'};

// Degrees. flex: positive = flexion; abd: positive = away from the midline
// (lateral bend to the right for the spine, elevation for the collarbone);
// twist: magnitudes [negative, positive] about the bone axis for the right side
// (positive is external rotation for arms and legs, inversion for the
// ankle), mirrored for the left; unsided joints use the same pair. Ranges are measured from the bind
// pose (arms in a relaxed A-pose), not from anatomical zero.
export const JOINT_LIMITS={
 root:{flex:[-180,180],abd:[-180,180],twist:[180,180]},
 fixed:{flex:[0,0],abd:[0,0],twist:[0,0]},
 lumbar:{flex:[-22,20],abd:[-11,11],twist:[6,6]},
 thoracic:{flex:[-12,14],abd:[-9,9],twist:[14,14]},
 neck:{flex:[-25,20],abd:[-15,15],twist:[27,27]},
 head:{flex:[-20,18],abd:[-10,10],twist:[12,12]},
 jaw:{flex:[0,30],abd:[-6,6],twist:[4,4]},
 eye:{flex:[-30,30],abd:[-35,35],twist:[0,0]},
 clavicle:{flex:[-22,25],abd:[-10,38],twist:[25,25]},
 scapula:{flex:[-10,10],abd:[-8,12],twist:[10,10]},
 shoulder:{flex:[-70,179],abd:[-80,140],twist:[95,90]},
 armTwist:{flex:[0,0],abd:[0,0],twist:[60,60]},
 elbow:{flex:[-5,150],abd:[-4,4],twist:[85,85]},
 wrist:{flex:[-70,80],abd:[-28,28],twist:[6,6]},
 metacarpal:{flex:[-5,12],abd:[-6,6],twist:[4,4]},
 fingerBase:{flex:[-30,90],abd:[-18,18],twist:[8,8]},
 fingerMid:{flex:[-2,110],abd:[-2,2],twist:[2,2]},
 fingerTip:{flex:[-8,85],abd:[-2,2],twist:[2,2]},
 thumbBase:{flex:[-45,55],abd:[-25,60],twist:[35,35]},
 thumbMid:{flex:[-10,65],abd:[-6,6],twist:[6,6]},
 thumbTip:{flex:[-15,85],abd:[-2,2],twist:[2,2]},
 hipBone:{flex:[0,0],abd:[0,0],twist:[0,0]},
 hip:{flex:[-45,140],abd:[-30,95],twist:[40,50]},
 legTwist:{flex:[0,0],abd:[0,0],twist:[30,30]},
 knee:{flex:[-5,155],abd:[-3,3],twist:[25,25]},
 ankle:{flex:[-50,40],abd:[-20,20],twist:[20,35]},
 toeBase:{flex:[-70,40],abd:[-10,10],twist:[4,4]},
 toeJoint:{flex:[-10,60],abd:[-2,2],twist:[2,2]},
} as const;

const FWD:[number,number,number]=[1,0,0],BACK:[number,number,number]=[-1,0,0];
function sided(base:string,side:'left'|'right'){return base+(side==='left'?'.L':'.R');}
function cap(s:string){return s[0].toUpperCase()+s.slice(1);}

// Canonical joint list. Names follow the VRM 1.0 humanoid where one exists,
// so standard humanoid clips (VRMA, retargeted mocap) map by name.
export function humanoidJoints():JointDef[]{
 const j:JointDef[]=[
  {name:'hips',native:'root',parent:null,side:null,limit:'root',tip:'spine04',toward:FWD},
  {name:'spine',native:'spine05',parent:'hips',side:null,limit:'lumbar',tip:'spine04',toward:FWD},
  {name:'spine1',native:'spine04',parent:'spine',side:null,limit:'lumbar',tip:'spine03',toward:FWD},
  {name:'chest',native:'spine03',parent:'spine1',side:null,limit:'thoracic',tip:'spine02',toward:FWD},
  {name:'chest1',native:'spine02',parent:'chest',side:null,limit:'thoracic',tip:'spine01',toward:FWD},
  {name:'upperChest',native:'spine01',parent:'chest1',side:null,limit:'thoracic',tip:'neck01',toward:FWD},
  {name:'neck',native:'neck01',parent:'upperChest',side:null,limit:'neck',tip:'neck02',toward:FWD},
  {name:'neck1',native:'neck02',parent:'neck',side:null,limit:'neck',tip:'neck03',toward:FWD},
  {name:'neck2',native:'neck03',parent:'neck1',side:null,limit:'neck',tip:'head',toward:FWD},
  {name:'head',native:'head',parent:'neck2',side:null,limit:'head',toward:FWD},
  {name:'jaw',native:'jaw',parent:'head',side:null,limit:'jaw',toward:[0,-1,0]},
 ];
 for(const side of ['left','right'] as const){
  const s=(b:string)=>sided(b,side),p=(n:string)=>side+cap(n);
  j.push(
   {name:p('eye'),native:s('eye'),parent:'head',side,limit:'eye',toward:[0,-1,0]},
   {name:p('shoulder'),native:s('clavicle'),parent:'upperChest',side,limit:'clavicle',tip:s('shoulder01'),toward:FWD},
   {name:p('scapula'),native:s('shoulder01'),parent:p('shoulder'),side,limit:'scapula',tip:s('upperarm01'),toward:FWD},
   {name:p('upperArm'),native:s('upperarm01'),parent:p('scapula'),side,limit:'shoulder',tip:s('lowerarm01'),toward:FWD},
   {name:p('upperArmTwist'),native:s('upperarm02'),parent:p('upperArm'),side,limit:'armTwist',tip:s('lowerarm01'),toward:FWD},
   {name:p('lowerArm'),native:s('lowerarm01'),parent:p('upperArmTwist'),side,limit:'elbow',tip:s('wrist'),toward:FWD},
   {name:p('lowerArmTwist'),native:s('lowerarm02'),parent:p('lowerArm'),side,limit:'armTwist',tip:s('wrist'),toward:FWD},
   {name:p('hand'),native:s('wrist'),parent:p('lowerArmTwist'),side,limit:'wrist',tip:s('finger3-1'),toward:'palm'},
   {name:p('thumbMetacarpal'),native:s('finger1-1'),parent:p('hand'),side,limit:'thumbBase',tip:s('finger1-2'),toward:'thumb'},
   {name:p('thumbProximal'),native:s('finger1-2'),parent:p('thumbMetacarpal'),side,limit:'thumbMid',tip:s('finger1-3'),toward:'thumb'},
   {name:p('thumbDistal'),native:s('finger1-3'),parent:p('thumbProximal'),side,limit:'thumbTip',toward:'thumb'},
  );
  ['index','middle','ring','little'].forEach((finger,k)=>{
   const meta=p(finger+'Metacarpal'),n=k+2;
   j.push(
    {name:meta,native:s('metacarpal'+(k+1)),parent:p('hand'),side,limit:'metacarpal',tip:s('finger'+n+'-1'),toward:'palm'},
    {name:p(finger+'Proximal'),native:s('finger'+n+'-1'),parent:meta,side,limit:'fingerBase',tip:s('finger'+n+'-2'),toward:'palm'},
    {name:p(finger+'Intermediate'),native:s('finger'+n+'-2'),parent:p(finger+'Proximal'),side,limit:'fingerMid',tip:s('finger'+n+'-3'),toward:'palm'},
    {name:p(finger+'Distal'),native:s('finger'+n+'-3'),parent:p(finger+'Intermediate'),side,limit:'fingerTip',toward:'palm'},
   );
  });
  j.push(
   {name:p('hipBone'),native:s('pelvis'),parent:'hips',side,limit:'hipBone',tip:s('upperleg01'),toward:FWD},
   {name:p('upperLeg'),native:s('upperleg01'),parent:p('hipBone'),side,limit:'hip',tip:s('lowerleg01'),toward:FWD},
   {name:p('upperLegTwist'),native:s('upperleg02'),parent:p('upperLeg'),side,limit:'legTwist',tip:s('lowerleg01'),toward:FWD},
   {name:p('lowerLeg'),native:s('lowerleg01'),parent:p('upperLegTwist'),side,limit:'knee',tip:s('foot'),toward:BACK},
   {name:p('lowerLegTwist'),native:s('lowerleg02'),parent:p('lowerLeg'),side,limit:'legTwist',tip:s('foot'),toward:BACK},
   {name:p('foot'),native:s('foot'),parent:p('lowerLegTwist'),side,limit:'ankle',tip:s('toe3-1'),toward:[0,1,0]},
   {name:p('bigToeProximal'),native:s('toe1-1'),parent:p('foot'),side,limit:'toeBase',tip:s('toe1-2'),toward:'sole'},
   {name:p('bigToeDistal'),native:s('toe1-2'),parent:p('bigToeProximal'),side,limit:'toeJoint',toward:'sole'},
  );
  for(const n of [2,3,4,5]){
   const t=p('toe'+n);
   j.push(
    {name:t+'Proximal',native:s('toe'+n+'-1'),parent:p('foot'),side,limit:'toeBase',tip:s('toe'+n+'-2'),toward:'sole'},
    {name:t+'Intermediate',native:s('toe'+n+'-2'),parent:t+'Proximal',side,limit:'toeJoint',tip:s('toe'+n+'-3'),toward:'sole'},
    {name:t+'Distal',native:s('toe'+n+'-3'),parent:t+'Intermediate',side,limit:'toeJoint',toward:'sole'},
   );
  }
 }
 return j;
}

export type RestBone={name:string,parent:string|null,position:[number,number,number]};
// Native (bind) space to fighter space: forward is the face direction,
// right is the anatomical right.
export function nativeBasis(bones:RestBone[]){
 const k=(n:string)=>n.replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
 const at=(n:string)=>{const b=bones.find(b=>k(b.name)===k(n));if(!b)throw Error('Missing native bone '+n);return new T.Vector3(...b.position);};
 const up=new T.Vector3(0,1,0),left=at('upperleg01.L').sub(at('upperleg01.R')).setY(0).normalize();
 const forward=new T.Vector3().crossVectors(left,up).normalize(),right=new T.Vector3().crossVectors(forward,up).normalize();
 if(forward.lengthSq()<.9)throw Error('Invalid native axes');
 // Rows map a native vector into fighter (forward, up, right) components.
 const m=new T.Matrix3().set(forward.x,forward.y,forward.z,up.x,up.y,up.z,right.x,right.y,right.z);
 return {m,forward,up,right};
}

// Segment proportion profile. 'native' keeps the avatar's true bone lengths.
// 'combat' stretches limbs to the physics rig lengths (and bulks torso and
// limbs as the Build 61 calibration did), so contact volumes, reach and every
// gameplay number stay exactly as they are while the skeleton takes over.
// 'sculpt' (SCULPT-001): the sculpted owner model already carries his proportions in its bones, so
// torso and limbs stay native; only the hand fix (FIST-002) applies.
export type Proportions='native'|'combat'|'likeness'|'sculpt';
// 'likeness': the owner's proportions measured from the Dec 26 turnaround
// sheet (front, side and back views, ~7 heads tall), as length factors on the
// avatar's own bones and radial bulk. Estimates from one generated image,
// about +/-5%; arms are read from the back view where gloves hide less.
export const LIKENESS_LENGTH={upperArm:1.24,lowerArm:.865,upperLeg:1.064,lowerLeg:.88} as const;
export const LIKENESS_BULK={pelvis:[1.02,1,1.04],abdomen:[1.04,1,1.08],chest:[1,1,1],neck:[1,1,1],head:[1,1,1],upperArm:1.06,lowerArm:1.06,upperLeg:1.10,lowerLeg:1.10} as const;
export const COMBAT_SEGMENT_LENGTHS={upperArm:.35,lowerArm:.31,upperLeg:.42,lowerLeg:.40} as const;
// Torso scale in (forward, up, right); limb bulk is radial. Same values as
// the Build 61 anatomy calibration (anatomy-rig.ts).
export const COMBAT_BULK={pelvis:[1.18,.87,1.25],abdomen:[1.27,.87,1.12],chest:[1.32,.87,1.12],neck:[1,.90,1],head:[1,1,1],upperArm:1.15,lowerArm:1.12,upperLeg:1.10,lowerLeg:1.07} as const;
