import {stickVector,type Action} from './actions';
export const PAD_ACTIONS=['jab','cross','leadHook','rearHook','leadKick','rearKick','clinch'] as const;
export type PadBindings=Record<Action,number>;
export const DEFAULT_PAD:PadBindings={jab:2,cross:3,leadHook:4,rearHook:5,leadKick:0,rearKick:1,clinch:6};
export const PAD_NAMES=['A / Cross','B / Circle','X / Square','Y / Triangle','LB / L1','RB / R1','LT / L2','RT / R2','Back / Share','Start / Options','Left stick click','Right stick click','D-pad up','D-pad down','D-pad left','D-pad right','Home'];
export function padMotion(axes:readonly number[]){return stickVector(axes[0]??0,axes[1]??0,.16);}
export class PadEdges{
 private down=new Set<number>();private primed=false;
 reset(){this.down.clear();this.primed=false;}
 update(buttons:readonly boolean[]){const next=new Set(buttons.flatMap((b,i)=>b?[i]:[]));const pressed=this.primed?[...next].filter(i=>!this.down.has(i)):[],released=this.primed?[...this.down].filter(i=>!next.has(i)):[];this.down=next;this.primed=true;return {pressed,released};}
}
