// Exports the web game's tuned numbers as JSON for the Unreal build (Content/Data).
// Run from simulator/:  npx tsx ../unreal/tools/export-data.mts
// Values are copied as they are; units are the web game's (metres, +Y up, radians unless named deg).
import {writeFileSync,readFileSync} from 'node:fs';
import * as GP from '../../simulator/grapple-poses';
import * as H from '../../simulator/skeleton/humanoid';
import * as D from '../../simulator/skeleton/drive';
import * as RS from '../../simulator/rig-schema';
import * as BV from '../../simulator/body-volumes';
import {PROFILES} from '../../simulator/profiles';
import * as G from '../../simulator/grips';
import * as CB from '../../simulator/combinations';
import * as GPOL from '../../simulator/grapple-policy';
import * as GR from '../../simulator/grapple';
import * as AR from '../../simulator/arena-rules';
import * as REC from '../../simulator/recovery';

const OUT=new URL('../TTTCombat/Content/Data/',import.meta.url);
const plain=(v:any):any=>v&&typeof v==='object'?(typeof v.toArray==='function'?v.toArray():Array.isArray(v)?v.map(plain):Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x!=='function').map(([k,x])=>[k,plain(x)]))):v;
const save=(name:string,data:any)=>{writeFileSync(new URL(name,OUT),JSON.stringify({source:'simulator/ at the commit this file was exported from',...plain(data)},null,1)+'\n');console.log('wrote',name);};
const src=(p:string)=>JSON.parse(readFileSync(new URL('../../simulator/'+p,import.meta.url),'utf8'));

save('grapple-poses.json',{HGP:GP.HGP,KBP:GP.KBP,MBP:GP.MBP,OKP:GP.OKP});
save('skeleton.json',{STANCE_LIFT:H.STANCE_LIFT,JOINT_LIMITS:H.JOINT_LIMITS,joints:H.humanoidJoints(),LIKENESS_LENGTH:H.LIKENESS_LENGTH,LIKENESS_BULK:H.LIKENESS_BULK,COMBAT_SEGMENT_LENGTHS:H.COMBAT_SEGMENT_LENGTHS,COMBAT_BULK:H.COMBAT_BULK,
 LIFE:D.LIFE,HAND_SHAPES:D.HAND_SHAPES,STANCE_YAW:D.STANCE_YAW,RIG_LENGTHS:RS.RIG_LENGTHS,CANONICAL_BODY_PARTS:RS.CANONICAL_BODY_PARTS,RIG_SIDES:RS.RIG_SIDES});
save('model-a-rest.json',{rest:src('skeleton/model-a-rest.json')});
save('model-a-seams.json',{seams:src('skeleton/model-a-seams.json')});
save('body-volumes.json',{BODY_ELLIPSOIDS:BV.BODY_ELLIPSOIDS,LIMB_CAPSULES:BV.LIMB_CAPSULES,TORSO_PARTS:BV.TORSO_PARTS,LIMB_PARTS:BV.LIMB_PARTS,LEG_SQUEEZE:BV.LEG_SQUEEZE});
save('profiles.json',{PROFILES});
save('grips.json',{GRIPS:G.GRIPS,gripLabels:G.gripLabels,gripButtons:G.gripButtons,gripShort:G.gripShort,gripNotes:G.gripNotes,GRIP_HOLD_MS:G.GRIP_HOLD_MS,GRIP_TRAITS:G.GRIP_TRAITS});
save('combinations.json',{SECTORS:CB.SECTORS,COMBO_BUTTONS:CB.COMBO_BUTTONS,COMBO_STEPS:CB.COMBO_STEPS,SEQUENCE_WINDOW_MS:CB.SEQUENCE_WINDOW_MS,DEFAULT_SEQUENCE:CB.DEFAULT_SEQUENCE});
save('rules.json',{GRAPPLE_TIMING:GPOL.GRAPPLE_TIMING,GROUND_STAGES:GR.GROUND_STAGES,TAKEDOWN_SECONDS:GR.TAKEDOWN_SECONDS,ESCAPE_SECONDS:GR.ESCAPE_SECONDS,REGRESS_SECONDS:GR.REGRESS_SECONDS,
 arenaRadius:{small:AR.arenaRadius('small'),medium:AR.arenaRadius('medium'),large:AR.arenaRadius('large')},REF_CLEARANCE_RADIUS:AR.REF_CLEARANCE_RADIUS,GET_UP_DURATION:REC.GET_UP_DURATION});
