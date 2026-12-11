// Review-only policy. Not wired into duel/crowd runtime. Animation and collision adapter required.
// Route outputs are proposed animation contracts, not claims of verified motion or real-world success rates.
export const SWEEP_SECONDS=2, BACK_CONTROL_SECONDS=10;
export const REVERSALS=Object.freeze({
  "half-guard": {
    "id": "old-school",
    "route": [
      "half-guard"
    ]
  },
  "full-guard": {
    "id": "hip-bump",
    "route": [
      "mount"
    ]
  },
  "mount": {
    "id": "bridge-roll",
    "route": [
      "full-guard"
    ]
  },
  "side-control": {
    "id": "side-bridge-roll",
    "route": [
      "side-control"
    ]
  },
  "knee-on-belly": {
    "id": "leg-control-reversal",
    "route": [
      "half-guard"
    ]
  },
  "north-south": {
    "id": "arm-trap-roll-to-mount",
    "route": [
      "side-control",
      "mount"
    ]
  },
  "turtle": {
    "id": "wrestling-switch",
    "route": [
      "turtle"
    ]
  },
  "back-control": {
    "id": "turn-in-reversal",
    "route": [
      "half-guard"
    ]
  }
});
export const TOP_EDGES={
  "full-guard": [
    {
      "to": "half-guard",
      "id": "guard-open-to-half"
    }
  ],
  "half-guard": [
    {
      "to": "side-control",
      "id": "half-pass-side"
    },
    {
      "to": "mount",
      "id": "half-pass-mount"
    }
  ],
  "side-control": [
    {
      "to": "mount",
      "id": "side-to-mount"
    },
    {
      "to": "knee-on-belly",
      "id": "side-to-knee"
    },
    {
      "to": "north-south",
      "id": "side-to-north"
    }
  ],
  "knee-on-belly": [
    {
      "to": "mount",
      "id": "knee-to-mount"
    },
    {
      "to": "side-control",
      "id": "knee-to-side"
    }
  ],
  "north-south": [
    {
      "to": "side-control",
      "id": "north-to-side"
    }
  ],
  "mount": [],
  "turtle": [
    {
      "to": "back-control",
      "id": "turtle-back-take"
    },
    {
      "to": "side-control",
      "id": "turtle-breakdown-side"
    }
  ],
  "back-control": []
};
export function planTopAdvance(position,preferred,availableEdges=[],options={}){
 // Only reviewed, enabled animations can be traversed. No universal teleport.
 if(position===preferred||!preferred)return null;
 // Default recovery policy: remain in turtle unless a chosen supported branch is explicitly enabled.
 if(position==="turtle"&&!options.allowTurtleAdvance)return null;
 if(position==="back-control"||position==="mount")return null;
 const enabled=new Set(availableEdges),q=[{p:position,path:[]}],seen=new Set([position]);
 while(q.length){const x=q.shift();for(const e of TOP_EDGES[x.p]??[]){
  if(!enabled.has(e.id)||seen.has(e.to))continue;
  const path=[...x.path,e];if(e.to===preferred)return {next:path[0],route:path};
  seen.add(e.to);q.push({p:e.to,path});
 }}return null;
}
export function pairedGroundStep(state,input,dt){
 if(!Number.isFinite(dt)||dt<0)throw new RangeError("invalid simulation step");
 const top=state.top,bottom=1-top,t=input[top],b=input[bottom],reset={sweep:0,dominance:0,sweepPosition:null};
 if(state.interrupted)return {...reset,event:"cancel"};
 if(state.transitionActive)return {sweep:0,dominance:state.dominance||0,sweepPosition:null,event:"transition-active"};
 if(t.up)return {...reset,event:"release-top",standing:top,grounded:bottom,posture:state.position==="turtle"||state.position==="back-control"?"turtle":"supine"};
 const dominance=state.position==="back-control"?(state.dominance||0)+dt:0;
 if(state.position==="back-control"&&dominance>=BACK_CONTROL_SECONDS-1e-8)return {...reset,event:"referee-reset"};
 const reversal=REVERSALS[state.position];
 if(reversal&&b.down){
  // A changed position resets the old attempt. Prior adapters must supply sweepPosition.
  const sweep=(state.sweepPosition===state.position?(state.sweep||0):0)+dt;
  if(sweep>=SWEEP_SECONDS-1e-8){
   // Reserve the pair and start animation; adapter commits ownership at validated contact landmark.
   return {...reset,event:"sweep",top:bottom,bottom:top,position:reversal.route.at(-1),route:[...reversal.route],reversalId:reversal.id,requiresAnimationCommit:true};
  }
  return {sweep,dominance,sweepPosition:state.position,event:"sweep-progress",blockAdvance:true};
 }
 return {sweep:0,dominance,sweepPosition:null,event:"delegate"};
}
export function soloGroundStep(posture,input){if(posture!=="turtle"&&posture!=="supine")return {event:"delegate"};if(input.up)return {event:"voluntary-rise",damageImmune:false};if(posture==="turtle"&&input.down)return {event:"roll-supine",posture:"supine"};if(input.move)return {event:"scoot",posture};return {event:"stay",posture};}
export function reentryRule(attacker,target,contactEligible){if(attacker!=="standing"||!contactEligible)return {event:"reject"};if(target==="supine"||target==="turtle")return {event:"reenter",position:target==="turtle"?"turtle":"half-guard"};return {event:"reject"};}
