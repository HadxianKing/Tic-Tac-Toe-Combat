// Review-only shared policy candidate. NOT wired into either runtime backend.
// Pure event decisions; adapters must enforce collision, legal contact, animation,
// atomic pair role swap, and existing KO/referee priorities. All times simulated seconds.
export const SWEEP_SECONDS=2, BACK_CONTROL_SECONDS=10;
export function pairedGroundStep(state, input, dt) {
  if(!Number.isFinite(dt)||dt<0)throw new RangeError("invalid simulation step");
  const top=state.top,bottom=1-top;
  const t=input[top],b=input[bottom];
  const reset={sweep:0,dominance:0};
  if(state.interrupted)return {...reset,event:"cancel"};
  // Voluntary departure wins if received before the reversal is committed.
  if(t.up)return {...reset,event:"release-top",standing:top,grounded:bottom,
    posture:state.position==="turtle"||state.position==="back-control"?"turtle":"supine"};
  const dominance=state.position==="back-control"?(state.dominance||0)+dt:0;
  if(state.position==="back-control"&&dominance>=BACK_CONTROL_SECONDS-1e-8)
    return {...reset,event:"referee-reset"};
  if(state.position==="half-guard"&&b.down){
    const sweep=(state.sweep||0)+dt;
    if(sweep>=SWEEP_SECONDS-1e-8)return {...reset,event:"sweep",top:bottom,bottom:top,position:"half-guard"};
    return {sweep,dominance,event:"sweep-progress",blockAdvance:true};
  }
  return {sweep:0,dominance,event:"delegate"};
}
export function soloGroundStep(posture,input) {
  if(posture!=="turtle"&&posture!=="supine")return {event:"delegate"};
  if(input.up)return {event:"voluntary-rise",damageImmune:false};
  if(posture==="turtle"&&input.down)return {event:"roll-supine",posture:"supine"};
  if(input.move)return {event:"scoot",posture};
  return {event:"stay",posture};
}
export function reentryRule(attacker,target,contactEligible) {
  if(attacker!=="standing"||!contactEligible)return {event:"reject"};
  if(target==="supine"||target==="turtle")return {event:"reenter",position:target==="turtle"?"turtle":"half-guard"};
  return {event:"reject"};
}
