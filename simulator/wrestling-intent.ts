import {GRAPPLE_TIMING,type GroundDefense} from './grapple-policy';
// Shared standing wrestling arbitration. A shot must begin in close range;
// it may finish through brief range drift while a genuine tie remains.
export const SHOT_TIME=GRAPPLE_TIMING.shot;
export type WrestlingIntent={down:boolean,up:boolean,striking:boolean,away?:boolean,groundDefense?:GroundDefense,/** RBL-001: a clinch tap from the back in the rear body lock */release?:boolean};
export function wrestlingStep(dt:number,previous:readonly number[],tied:boolean,close:boolean,intents:readonly WrestlingIntent[],windows:readonly number[]=[2/3,2/3],allowed=true){
 const next=[0,0];if(!tied||!allowed)return {shot:next,winner:-1,stalemate:false};
 const wants=intents.map(x=>x.down&&!x.striking),defends=intents.map(x=>!x.striking&&(x.up||x.down||!!x.away));
 const committed=previous.findIndex((t,i)=>t>0&&t>=windows[i]-1e-8&&wants[i]);
 if(wants[0]&&wants[1]&&committed<0)return {shot:next,winner:-1,stalemate:true};
 for(let i=0;i<2;i++){if(!wants[i]||(!close&&previous[i]<=0)||committed>=0&&committed!==i)continue;const early=previous[i]<windows[i]-1e-8;if(defends[1-i]&&early)continue;next[i]=Math.min(SHOT_TIME,previous[i]+dt);}
 return {shot:next,winner:next.findIndex(t=>t>=SHOT_TIME-1e-8),stalemate:wants[0]&&wants[1]&&next.every(t=>t===0)};
}
export function wrestlingConsumesMovement(intent:WrestlingIntent,close:boolean,progress:number){return !intent.striking&&(intent.down&&(close||progress>0)||intent.up&&close);}
