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
 if(!state.passiveOpponent&&state.position==="back-control"&&dominance>=BACK_CONTROL_SECONDS-1e-8)return {...reset,event:"referee-reset"};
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

// Independent per-fighter posture lifecycle. Review-only adapter contract, not live physics.
// Time begins after a pair is released. Registered contact resets idle time; recovery is vulnerable.
export class SoloGroundBook {
 constructor({idleSeconds=3,riseSeconds=3}={}){if(!(idleSeconds>0&&riseSeconds>0))throw RangeError('invalid timer');this.idleSeconds=idleSeconds;this.riseSeconds=riseSeconds;this.states=new Map();}
 detach(id,posture){if(!['supine','turtle'].includes(posture))throw RangeError('invalid solo posture');this.cancelAttacker(id);this.states.set(id,{posture,idle:0,rise:0,pending:null});return this.snapshot(id);}
 snapshot(id){const s=this.states.get(id);return s?{...s,pending:s.pending?{...s.pending}:null,damageImmune:false}:{posture:'standing',idle:0,rise:0,pending:null,damageImmune:false};}
 cancelAttacker(attacker){for(const s of this.states.values())if(s.pending?.attacker===attacker)s.pending=null;}
 cancelTarget(id){const s=this.states.get(id);if(s)s.pending=null;}
 request(attacker,target,eligible){const s=this.states.get(target);if(!eligible||attacker===target||this.states.has(attacker)||!s||s.pending||[...this.states.values()].some(x=>x.pending?.attacker===attacker))return {event:'reject'};if(s.posture==='rising'){s.pending={attacker,kind:'extended-clinch'};return {event:'queue-extended-clinch',attacker,target};}if(s.posture==='supine'||s.posture==='turtle'){s.pending={attacker,kind:'reentry',position:s.posture==='turtle'?'turtle':'half-guard'};return {event:'reserve-reentry',attacker,target,position:s.pending.position};}return {event:'reject'};}
 commitReentry(attacker,target,eligible){const s=this.states.get(target);if(!s||s.pending?.attacker!==attacker||s.pending.kind!=='reentry')return {event:'reject'};if(!eligible){s.pending=null;return {event:'cancel'};}const position=s.pending.position;this.states.delete(target);return {event:'reenter',attacker,target,position};}
 step(id,dt,{passive=false,touched=false,up=false,down=false,move=false,ko=false,animationComplete=false,pendingEligible=false}={}){
 if(!Number.isFinite(dt)||dt<0)throw RangeError('invalid simulation step');const s=this.states.get(id);if(!s)return {event:'standing',damageImmune:false};
 if(ko){this.states.delete(id);this.cancelAttacker(id);return {event:'knockout',damageImmune:false};}
 if(s.pending?.kind==='reentry')return {event:'reentry-reserved',...this.snapshot(id)};
 if(s.posture==='rising'){s.rise=Math.min(this.riseSeconds,s.rise+dt);if(s.rise>=this.riseSeconds-1e-8&&animationComplete){const p=s.pending;this.states.delete(id);return p?.kind==='extended-clinch'&&pendingEligible?{event:'attach-extended-clinch',attacker:p.attacker,target:id,range:'extended',damageImmune:false}:{event:'standing',damageImmune:false};}return {event:'rising',...this.snapshot(id),progress:s.rise/this.riseSeconds};}
 if(touched||move||up||down)s.idle=0;else s.idle+=dt;
 if(up||passive&&s.idle>=this.idleSeconds-1e-8){s.posture='rising';s.rise=0;return {event:'begin-rise',...this.snapshot(id)};}
 if(s.posture==='turtle'&&down){s.posture='supine';return {event:'roll-supine',...this.snapshot(id)};}
 return {event:move?'scoot':'stay',...this.snapshot(id)};
 }
}
