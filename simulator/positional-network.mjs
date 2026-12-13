// Review-only pure policy; no runtime integration yet. Seconds are provisional gameplay balance.
export const BASE='side-control';
export const POSITIONS=Object.freeze({
 'side-control':{escape:4,reversal:5,advance:2,escapeTo:'turtle',strike:'moderate'},
 mount:{escape:2,reversal:4,advance:2,escapeTo:'turtle',strike:'high'},
 turtle:{escape:2,reversal:3,advance:2,escapeTo:'facing-clinch',strike:'moderate'},
 'north-south':{escape:6,reversal:8,advance:2,escapeTo:'turtle',strike:'low'},
 'back-control':{escape:6,reversal:8,advance:2,escapeTo:'turtle',strike:'low'}
});
export const EDGES=Object.freeze({
 'side-control':{mount:['side-to-mount'],'north-south':['side-to-north-south'],turtle:['side-to-turtle']},
 turtle:{'back-control':['turtle-to-back']},
 mount:{'side-control':['mount-to-side']},
 'north-south':{'side-control':['north-to-side']},
 'back-control':{}
});
export const TRANSITION_CLIPS=Object.freeze({
 'takedown':['existing-takedown-to-half-guard','half-guard-to-side'],
 'escape:turtle':['turtle-to-rear-standing','rear-standing-to-facing-clinch'],
 'reverse:mount':['mount-bridge-roll-to-full-guard','open-guard-pass-to-side'],
 'reverse:back-control':['back-escape-to-top-guard','open-guard-pass-to-side'],
 'reverse:side-control':['side-control-reversal'],
 'reverse:turtle':['wrestling-switch-to-top-side'],
 'reverse:north-south':['north-south-reversal-to-side'],
 'escape:mount':['mount-escape-to-turtle'],
 'escape:side-control':['side-escape-to-turtle'],
 'escape:north-south':['north-escape-to-turtle'],
 'escape:back-control':['back-escape-to-turtle']
});
// Clip names are requirements, not claims of available or valid animations.
export function validateTiming(config=POSITIONS){
 for(const p of Object.keys(POSITIONS)){
  const t=config[p];if(!t||![t.escape,t.reversal,t.advance].every(x=>Number.isFinite(x)&&x>0)||t.reversal<=t.escape)throw Error('Invalid timing '+p);
 }return true;
}
export function newGround(top,bottom,position=BASE){
 if(top===bottom||!POSITIONS[position])throw Error('Invalid ground pair');
 return {top,bottom,position,advance:0,escape:0,reversal:0};
}
export function advanceDestination(position,favorites=[]){
 return favorites.slice(0,2).find(p=>EDGES[position]?.[p])??null;
}
export function resetShot(dt,progress,attacking,resisting,striking,seconds=1){
 if(!Number.isFinite(dt)||dt<0||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid duration');
 return attacking&&!resisting&&!striking?Math.min(seconds,progress+dt):0;
}
export function stepGround(state,dt,top={},bottom={},favorites=[],config=POSITIONS){
 if(!Number.isFinite(dt)||dt<0)throw Error('Invalid dt');
 validateTiming(config);
 if(!POSITIONS[state.position])throw Error('Invalid state');
 const t=config[state.position],p=state.position;
 const bUp=!!bottom.up&&!bottom.down&&!bottom.striking;
 const bDown=!!bottom.down&&!bottom.up&&!bottom.striking;
 const resist=bUp||bDown||!!bottom.hold||!!bottom.striking;
 const dst=advanceDestination(p,favorites);
 const a=!!top.down&&!top.up&&!top.striking&&!resist&&dst?state.advance+dt:0;
 const e=bUp?state.escape+dt:0;
 const r=bDown?state.reversal+dt:0;
 const next={...state,advance:a,escape:e,reversal:r};
 const emit=(kind,to,clips,swap=false)=>{
  const event={kind,from:p,to,clips,swap,actor:kind==='advance'?state.top:state.bottom,topBefore:state.top,bottomBefore:state.bottom};
  return {state:POSITIONS[to]?newGround(swap?state.bottom:state.top,swap?state.top:state.bottom,to):null,event};
 };
 if(r+1e-8>=t.reversal)return emit('reversal',BASE,TRANSITION_CLIPS['reverse:'+p],true);
 if(e+1e-8>=t.escape)return emit('escape',POSITIONS[p].escapeTo,TRANSITION_CLIPS['escape:'+p]);
 if(dst&&a+1e-8>=t.advance)return emit('advance',dst,EDGES[p][dst]);
 return {state:next,event:null};
}
