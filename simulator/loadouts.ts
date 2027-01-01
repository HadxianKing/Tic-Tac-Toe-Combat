import {contextualStrike,strikeLabels,type Action,type Strike,type Gesture} from './actions';
export const LOADOUT_BUTTONS=['jab','cross','leadHook','rearHook','leadKick','rearKick'] as const;
export const LOADOUT_MODES=['tap','hold','up','down'] as const;
export type LoadoutMode=typeof LOADOUT_MODES[number];
export type Loadout=Record<string,Strike|'none'>;
import type {Celebration} from './celebrations';
import type {Grip} from './grips';
import type {AdvancedGround} from './grapple';
export type FighterPreset={name:string,skin:string,toughness:number,moves:Loadout,grip?:Grip,ground?:AdvancedGround,comboIds?:string[],celebrations?:Celebration[]};
/* KICK-010 (owner 2027-01-01): back and up reads as up for the kick buttons only, so it picks each kick's up move (the head kick) */
export const loadoutKey=(a:Action,g:Gesture,held:boolean)=>a+':'+(g==='up'||g==='upForward'||g==='upBack'&&(a==='leadKick'||a==='rearKick')?'up':g==='down'?'down':held?'hold':'tap');
export function defaultLoadout():Loadout{const out:Loadout={};for(const a of LOADOUT_BUTTONS)for(const m of LOADOUT_MODES)out[a+':'+m]=contextualStrike(a,false,false,m==='up'?'up':m==='down'?'down':'neutral',m==='hold');return out;}
export function customStrike(moves:Loadout,a:Action,g:Gesture,held:boolean,free:boolean):Strike|undefined{const s=moves[loadoutKey(a,g,held)];return free&&a!=='clinch'&&s&&s!=='none'&&Object.prototype.hasOwnProperty.call(strikeLabels,s)?s:undefined;}
export function cleanLoadout(raw:unknown){const out=defaultLoadout();if(raw&&typeof raw==='object')for(const k of Object.keys(out)){const s=(raw as Loadout)[k];if(s==='none'||s&&Object.prototype.hasOwnProperty.call(strikeLabels,s))out[k]=s;}return out;}

export function unassignedBinding(moves:Loadout,a:Action,g:Gesture,held:boolean){return a!=='clinch'&&moves[loadoutKey(a,g,held)]==='none';}
