// Exports the built full skeleton (skeleton/rig.ts HumanoidRig) for both
// proportion profiles as plain text the engine-free C++ core can read
// (TTTCSkeleton.cpp RigData::parse). The rig's constructor (anatomical frames,
// joint ranges, proportion scales, skin attachments) runs here once, so the
// C++ side starts from exactly the same numbers.
// Run from simulator/:  npx tsx ../unreal/tools/export-rig.mts
import {writeFileSync} from 'node:fs';
import modelARest from '../../simulator/skeleton/model-a-rest.json' with {type:'json'};
import {HumanoidRig} from '../../simulator/skeleton/rig';

const OUT=new URL('../TTTCombat/Content/Data/',import.meta.url);
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):'nan';
const v=(x:{x:number,y:number,z:number})=>[x.x,x.y,x.z].map(n).join(' ');
const word=(s:string|undefined|null)=>s?s.replace(/\s/g,'_'):'-';
for(const proportions of ['combat','likeness'] as const){
 const rig=new HumanoidRig((modelARest as any).bones,proportions),L:string[]=[];
 L.push(`# Built by unreal/tools/export-rig.mts from simulator/skeleton/rig.ts (${proportions} proportions). Metres, web axes.`);
 L.push(['RIG',proportions,rig.joints.length,rig.attachments.length].join(' '));
 rig.joints.forEach((j,i)=>L.push(['J',word(j.def.name),j.parent,word(j.def.side),word(j.def.limit),n(j.bind),v(j.restPos),v(j.restOffset),v(j.frame.twist),v(j.frame.flex),v(j.frame.abd),
  ...j.range.flex.map(n),...j.range.abd.map(n),...j.range.twist.map(n),v(rig.nativeRestPos[i])].join(' ')));
 // Proportion scale of each joint's segment (three.js Matrix3, column-major).
 rig.joints.forEach((j,i)=>L.push(['S',i,...j.scale.elements.map(n)].join(' ')));
 for(const side of ['left','right'] as const){const f=rig.handFrames[side];L.push(['H',side,v(f.x),v(f.y),v(f.z)].join(' '));}
 for(const a of rig.attachments)L.push(['A',word(a.bone),a.joint,v(a.offset),...a.linear.elements.map(n)].join(' '));
 writeFileSync(new URL(`rig-${proportions}.txt`,OUT),L.join('\n')+'\n');
 console.log('wrote',`rig-${proportions}.txt`,rig.joints.length,'joints',rig.attachments.length,'skin bones');
}
