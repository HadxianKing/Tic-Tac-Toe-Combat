import * as T from 'three';
import {sweptContact,type Sample} from './impact';
export function officialSample(point:T.Vector3,at:T.Vector3):Sample{return {point:point.clone(),targets:[{zone:'referee head',center:at.clone().add(new T.Vector3(0,1.69,0)),radius:.13},{zone:'referee body',center:at.clone().add(new T.Vector3(0,1.24,0)),radius:.21},{zone:'referee leg',center:at.clone().add(new T.Vector3(0,.44,0)),radius:.18}]};}
export function officialContact(before:T.Vector3,after:T.Vector3,at:T.Vector3){return sweptContact(officialSample(before,at),officialSample(after,at),.105);}
export function officialSpacing(fighter:T.Vector3,official:T.Vector3){const d=fighter.clone().sub(official).setY(0),r=d.length();if(r>=.63)return new T.Vector3();return (r<.001?d.set(1,0,0):d.divideScalar(r)).multiplyScalar((.63-r)*1.4);}
