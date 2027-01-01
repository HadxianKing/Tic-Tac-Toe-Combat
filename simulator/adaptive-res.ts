// PERF-006: the picture's sharpness follows the phone's pace. The game draws at up to 1.5 pixels per screen
// point; when frames keep taking longer than a smooth pace allows, it steps down (1.5, 1.25, 1.0) and steps
// back up once there is room again. Each step waits a couple of seconds so the picture never flickers.
// ?res=fixed keeps the full sharpness (for before and after pictures and the speed check).
export const RES_STEPS=[1.5,1.25,1];
// Test pages (?diagnostics) keep full sharpness too unless they ask for ?res=auto, since software drawing is always slow.
export function adaptiveResOn(){try{const q=new URLSearchParams(globalThis.location?.search??'');const r=q.get('res');return r==='auto'||(r!=='fixed'&&!q.has('diagnostics'));}catch{return true;}}
export function createAdaptiveRes(max:number,apply:(ratio:number)=>void){
 const steps=RES_STEPS.map(s=>Math.min(s,max)).filter((s,i,a)=>a.indexOf(s)===i);
 let step=0,avg=16.7,held=0,lastChange=0;const on=adaptiveResOn();
 return {
  /** Call once per drawn frame with the time it took (ms) and the clock (ms). */
  frame(ms:number,now:number){if(!on||!Number.isFinite(ms))return;avg+=(Math.min(ms,100)-avg)*.08;
   const slow=avg>24,fast=avg<13;held=slow||fast?held+1:0;
   if(held<45||now-lastChange<2500)return;
   if(slow&&step<steps.length-1){step++;apply(steps[step]);lastChange=now;held=0;}
   else if(fast&&step>0){step--;apply(steps[step]);lastChange=now;held=0;}},
  ratio:()=>steps[step],
 };
}
