import * as T from 'three';
import {sweptContact,type Sample} from './impact';
import type {BodyPose} from './recovery';
export function rearApproach(attacker:T.Vector3,victim:T.Vector3,forward:T.Vector3,maxRange=1.25){const d=attacker.clone().sub(victim).setY(0);return d.length()<=maxRange&&d.length()>.10&&forward.clone().setY(0).normalize().dot(d.normalize())<=-.65;}
export function bodyContactTargets(p:BodyPose){return [{zone:'head',center:p.head.p.clone(),radius:.145},{zone:'body:chest',center:p.chest.p.clone(),radius:.20},{zone:'body:abdomen',center:p.abdomen.p.clone(),radius:.20},{zone:'body:pelvis',center:p.pelvis.p.clone(),radius:.18},...['left','right'].flatMap(s=>[{zone:'leg:'+s+'Thigh',center:p[s+'Thigh'].p.clone(),radius:.13},{zone:'leg:'+s+'Shin',center:p[s+'Shin'].p.clone(),radius:.12}])];}
export function contactAgainstBody(point:T.Vector3,pose:BodyPose,previous?:Sample,radius=.105){const sample:Sample={point:point.clone(),targets:bodyContactTargets(pose)};return {sample,hit:sweptContact(previous??sample,sample,radius)};}
