import {strikeLabels,type Action,type Strike} from './actions';
export const SECTORS=['R','DR','D','DL','L','UL','U','UR'] as const;
export type Sector=typeof SECTORS[number];
export const COMBO_BUTTONS=['jab','cross','leadHook','rearHook','leadKick','rearKick'] as const;
export type ComboButton=typeof COMBO_BUTTONS[number];
export type ComboStep=Strike|'takedown'|'get-up'|'clinch-entry'|'close-clinch';
export type Combo={id:string,name:string,directions:Sector[],button:ComboButton,steps:ComboStep[],relative?:boolean};
export const COMBO_STEPS:Record<ComboStep,string>={...strikeLabels,takedown:'Takedown','get-up':'Get up','clinch-entry':'Clinch entry','close-clinch':'Close clinch'};
export const SEQUENCE_WINDOW_MS=3000,FINAL_CHORD_MS=250;
export const DEFAULT_SEQUENCE:Combo={id:'tttc-default-jch-v1',name:'Jab Cross Hook',directions:['L','D','R'],button:'jab',steps:['jab','cross','leadHook'],relative:true};
export const mirrorSector=(d:Sector):Sector=>({R:'L',DR:'DL',D:'D',DL:'DR',L:'R',UL:'UR',U:'U',UR:'UL'} as const)[d];
export function triggerText(c:Pick<Combo,'directions'|'button'|'relative'>){const labels:Record<Sector,string>=c.relative?{L:'Back',DL:'Down-back',D:'Down',DR:'Down-forward',R:'Forward',UR:'Up-forward',U:'Up',UL:'Up-back'}:{L:'←',DL:'↙',D:'↓',DR:'↘',R:'→',UR:'↗',U:'↑',UL:'↖'};return c.directions.slice(0,-1).map(d=>labels[d]).concat(labels[c.directions.at(-1)!]+' + '+({jab:'Punch 1',cross:'Punch 2',leadHook:'Punch 3',rearHook:'Punch 4',leadKick:'Kick 1',rearKick:'Kick 2'} as const)[c.button]).join(' → ');}
export function validDirections(d:readonly Sector[]){return d.length>=2&&new Set(d).size>=2&&d.every(x=>SECTORS.includes(x));}
export function sector(x:number,z:number):Sector|null{if(Math.hypot(x,z)<.36)return null;return SECTORS[(Math.round(Math.atan2(z,x)/(Math.PI/4))+8)%8];}
export class GestureHistory{
 private edges:{dir:Sector,time:number}[]=[];private last:Sector|null=null;
 constructor(private maxAge=SEQUENCE_WINDOW_MS){}
 clear(){this.edges=[];this.last=null;}
 update(x:number,z:number,now:number){const d=sector(x,z);if(d!==this.last){this.last=d;if(d)this.edges.push({dir:d,time:now});}this.edges=this.edges.filter(e=>now-e.time<=this.maxAge).slice(-24);}
 sequence(){return this.edges.map(e=>e.dir);}
 capture(now:number,facing=1,relative=false){const e=this.edges.filter(e=>now-e.time<=this.maxAge),last=e.at(-1);const chord=!!last&&last.dir===this.last&&now-last.time<=FINAL_CHORD_MS&&now>=last.time;return {directions:e.map(x=>relative&&facing<0?mirrorSector(x.dir):x.dir),chord,withinRuntime:!!e.length&&now-e[0].time<=SEQUENCE_WINDOW_MS};}
 match(a:Action,now:number,combos:readonly Combo[],facing=1){return combos.filter(c=>{const {directions:seq,chord}=this.capture(now,facing,!!c.relative);return chord&&c.button===a&&validDirections(c.directions)&&c.directions.length<=seq.length&&c.directions.every((d,i)=>d===seq[seq.length-c.directions.length+i]);}).sort((a,b)=>b.directions.length-a.directions.length)[0];}
}
export function validateCombo(raw:unknown):Combo|null{if(!raw||typeof raw!=='object')return null;const c=raw as Combo;if(typeof c.id!=='string'||!c.id||!COMBO_BUTTONS.includes(c.button)||!Array.isArray(c.directions)||c.directions.length<2||c.directions.length>24||!validDirections(c.directions)||!Array.isArray(c.steps)||c.steps.length<1||c.steps.length>3||!c.steps.every(s=>Object.prototype.hasOwnProperty.call(COMBO_STEPS,s)))return null;return {...c,name:String(c.name||c.steps.map(s=>COMBO_STEPS[s]).join(' → ')).slice(0,100),directions:c.directions.slice(),steps:c.steps.slice(),relative:c.relative===true};}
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

export function sameTrigger(a:Pick<Combo,'directions'|'button'|'relative'>,b:Pick<Combo,'directions'|'button'|'relative'>){return a.button===b.button&&!!a.relative===!!b.relative&&a.directions.join()===b.directions.join();}

// A relative and an absolute binding can overlap when the opponent changes sides.
export function overlappingTrigger(a:Pick<Combo,'directions'|'button'|'relative'>,b:Pick<Combo,'directions'|'button'|'relative'>){if(a.button!==b.button)return false;if(a.directions.join()===b.directions.join())return true;return !!a.relative!==!!b.relative&&a.directions.map(mirrorSector).join()===b.directions.join();}
