import {contextualStrike,strikeLabels,type Action,type Strike,type Gesture} from './actions';
export const LOADOUT_BUTTONS=['jab','cross','leadHook','rearHook','leadKick','rearKick'] as const;
export const LOADOUT_MODES=['tap','hold','up','down'] as const;
export type LoadoutMode=typeof LOADOUT_MODES[number];
export type Loadout=Record<string,Strike>;
import type {Celebration} from './celebrations';
import type {Grip} from './grips';
import type {AdvancedGround} from './grapple';
export type FighterPreset={name:string,skin:string,toughness:number,moves:Loadout,grip?:Grip,ground?:AdvancedGround,comboIds?:string[],celebrations?:Celebration[]};
export const loadoutKey=(a:Action,g:Gesture,held:boolean)=>a+':'+(g==='up'||g==='upForward'?'up':g==='down'?'down':held?'hold':'tap');
export function defaultLoadout():Loadout{const out:Loadout={};for(const a of LOADOUT_BUTTONS)for(const m of LOADOUT_MODES)out[a+':'+m]=contextualStrike(a,false,false,m==='up'?'up':m==='down'?'down':'neutral',m==='hold');return out;}
export function customStrike(moves:Loadout,a:Action,g:Gesture,held:boolean,free:boolean):Strike|undefined{const s=moves[loadoutKey(a,g,held)];return free&&a!=='clinch'&&s&&s in strikeLabels?s:undefined;}
export function cleanLoadout(raw:unknown){const out=defaultLoadout();if(raw&&typeof raw==='object')for(const k of Object.keys(out)){const s=(raw as Loadout)[k];if(s&&s in strikeLabels)out[k]=s;}return out;}
