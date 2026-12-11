import {strikeLabels,type Action,type Strike} from './actions';
export const SECTORS=['R','DR','D','DL','L','UL','U','UR'] as const;
export type Sector=typeof SECTORS[number];
export const COMBO_BUTTONS=['jab','cross','leadHook','rearHook','leadKick','rearKick'] as const;
export type ComboButton=typeof COMBO_BUTTONS[number];
export type ComboStep=Strike|'takedown'|'get-up'|'clinch-entry'|'close-clinch';
export type Combo={id:string,name:string,directions:Sector[],button:ComboButton,steps:ComboStep[]};
export const COMBO_STEPS:Record<ComboStep,string>={...strikeLabels,takedown:'Takedown','get-up':'Get up','clinch-entry':'Clinch entry','close-clinch':'Close clinch'};
const MAX_AGE=3000;
export function sector(x:number,z:number):Sector|null{if(Math.hypot(x,z)<.36)return null;return SECTORS[(Math.round(Math.atan2(z,x)/(Math.PI/4))+8)%8];}
export class GestureHistory{
 private edges:{dir:Sector,time:number}[]=[];private last:Sector|null=null;
 clear(){this.edges=[];this.last=null;}
 update(x:number,z:number,now:number){const d=sector(x,z);if(d!==this.last){this.last=d;if(d)this.edges.push({dir:d,time:now});}this.edges=this.edges.filter(e=>now-e.time<=MAX_AGE).slice(-24);}
 sequence(){return this.edges.map(e=>e.dir);}
 match(a:Action,now:number,combos:readonly Combo[]){const seq=this.edges.filter(e=>now-e.time<=MAX_AGE).map(e=>e.dir);return combos.filter(c=>c.button===a&&c.directions.length>=2&&c.directions.length<=seq.length&&c.directions.every((d,i)=>d===seq[seq.length-c.directions.length+i])).sort((a,b)=>b.directions.length-a.directions.length)[0];}
}
export function validateCombo(raw:unknown):Combo|null{if(!raw||typeof raw!=='object')return null;const c=raw as Combo;if(typeof c.id!=='string'||!c.id||!COMBO_BUTTONS.includes(c.button)||!Array.isArray(c.directions)||c.directions.length<2||c.directions.length>24||!c.directions.every(d=>SECTORS.includes(d))||!Array.isArray(c.steps)||c.steps.length<1||c.steps.length>3||!c.steps.every(s=>Object.prototype.hasOwnProperty.call(COMBO_STEPS,s)))return null;return {...c,name:String(c.name||c.steps.map(s=>COMBO_STEPS[s]).join(' → ')).slice(0,100),directions:c.directions.slice(),steps:c.steps.slice()};}
export type ComboContext={ground:boolean,top:boolean,tied:boolean,close:boolean,gap:number};
export function planComboStep(s:ComboStep,c:ComboContext):'approach'|'enter'|'close'|'shot'|'rise'|'hold'|'strike'|'skip'{if(s==='get-up')return c.ground&&!c.top?'rise':'skip';if(s==='takedown'){if(c.ground)return c.top?'hold':'skip';if(c.tied)return c.close?'shot':'close';return c.gap<=1.25?'enter':'approach';}if(s==='clinch-entry')return c.ground||c.tied?'skip':c.gap<=1.25?'enter':'approach';if(s==='close-clinch')return c.tied&&!c.ground?'close':c.ground?'skip':c.gap<=1.25?'enter':'approach';return c.ground?'skip':'strike';}
export function comboName(steps:ComboStep[]){return steps.map(s=>COMBO_STEPS[s]).join(' → ');}

// A sequence requests the actual universal technique, independent of button assignments.
// Existing paired-position restrictions remain; no silent technique substitution.
export function sequenceStrikeAllowed(s:Strike,mode:string,ground:boolean,canGroundStrike:boolean){
 if(!Object.prototype.hasOwnProperty.call(strikeLabels,s))return false;
 if(ground)return canGroundStrike&&(s==='leadHook'||s==='rearHook');
 if(mode==='free')return true;
 if(mode==='clinch')return ['leadElbow','rearElbow','leadKnee','rearKnee','leadHook','rearHook','leadBodyHook','rearBodyHook'].includes(s);
 return false;
}
