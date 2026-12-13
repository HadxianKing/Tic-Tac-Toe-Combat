import * as T from 'three';
import {sweptContact,type Sample} from './impact';
import type {BodyPose} from './recovery';
export function rearApproach(attacker:T.Vector3,victim:T.Vector3,forward:T.Vector3,maxRange=1.25){const d=attacker.clone().sub(victim).setY(0);return d.length()<=maxRange&&d.length()>.10&&forward.clone().setY(0).normalize().dot(d.normalize())<=-.65;}
export function bodyContactTargets(p:BodyPose){return [{zone:'head',center:p.head.p.clone(),radius:.145},{zone:'body:chest',center:p.chest.p.clone(),radius:.20},{zone:'body:abdomen',center:p.abdomen.p.clone(),radius:.20},{zone:'body:pelvis',center:p.pelvis.p.clone(),radius:.18},...['left','right'].flatMap(s=>[{zone:'leg:'+s+'Thigh',center:p[s+'Thigh'].p.clone(),radius:.13},{zone:'leg:'+s+'Shin',center:p[s+'Shin'].p.clone(),radius:.12}])];}
export function contactAgainstBody(point:T.Vector3,pose:BodyPose,previous?:Sample,radius=.105,strike?:string,ground=false){const sample:Sample={point:point.clone(),targets:strike?strikeBodyTargets(name=>pose[name].p.clone(),strike,ground):bodyContactTargets(pose)};return {sample,hit:sweptContact(previous??sample,sample,radius)};}

// Canonical strike target lanes copied from the duel. No broadened hit radii.
export function strikeBodyTargets(at:(name:string)=>T.Vector3,strike:string,ground=false):Sample['targets']{
 const targets=[{zone:'head',center:at('head'),radius:.145},{zone:'body',center:at('chest'),radius:.205},{zone:'abdomen',center:at('abdomen'),radius:.18}];
 if(!ground&&(/HighKick|Gazelle|Overhand|Leap/.test(strike)||/^(lead|rear)(Hook|Extended)$/.test(strike)))return targets.filter(t=>t.zone==='head');
 if(/BodyHook|BodyKick/.test(strike))return targets.filter(t=>t.zone!=='head');
 if(/kick/i.test(strike))for(const side of ['left','right'])for(const part of ['Thigh','Shin'])targets.push({zone:side+' '+part.toLowerCase(),center:at(side+part),radius:.13});return targets;
}
