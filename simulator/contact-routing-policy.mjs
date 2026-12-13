// Pure arbitration candidates; consume actual swept shape contacts from shared physics adapter.
const validTime=t=>Number.isFinite(t)&&t>=0&&t<=1;
export function resolveGuardContact({targetTime=null,guardTime=null,guardRedirected=false,checked=false}){
 if(targetTime!==null&&!validTime(targetTime)||guardTime!==null&&!validTime(guardTime))throw Error('Invalid normalized contact time');
 if(guardTime!==null&&(targetTime===null||guardTime<=targetTime)){
  if(checked||guardRedirected||targetTime===null)return {outcome:'blocked',guardContact:true,targetContact:false};
  return {outcome:'landed-through-guard',guardContact:true,targetContact:true};
 }
 return targetTime===null?{outcome:'missed',guardContact:false,targetContact:false}:{outcome:'landed',guardContact:false,targetContact:true};
}
// Body-local heading, not target selection. Rear arc threshold provisional.
export function rearEligible({forward,offset,distance,maxRange,threshold=-.65}){
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(maxRange)||maxRange<=0||distance>maxRange)return false;
 const f=Math.hypot(forward.x,forward.z),o=Math.hypot(offset.x,offset.z);if(!f||!o)return false;
 return (forward.x*offset.x+forward.z*offset.z)/(f*o)<=threshold;
}
export function entryRoute(rear){return rear?{to:'turtle',clips:['rear-body-lock','rear-mat-return-to-turtle']}:{to:'side-control',clips:['existing-takedown-to-half-guard','half-guard-to-side']};}
export function nextBackDestination(favorites=[],opponentTurned=false){
 // A physical turn can force a change independently of preferences.
 if(opponentTurned)return {to:'mount',clips:['back-control-opponent-turn-to-mount'],forced:true};
 return favorites.slice(0,2).includes('mount')?{to:'mount',clips:['back-control-to-mount'],forced:false}:null;
}
