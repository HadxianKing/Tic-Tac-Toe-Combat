// One match configuration resolver. Preserve existing routing; no combat semantics change.
export type MatchSelection={count:number,allSkins:boolean,watch:boolean,teams:boolean,lives:number,arcadeReferee:boolean,ai:string,engine:string};
export function matchBackend(s:MatchSelection){return s.watch||s.teams||s.lives>0||s.arcadeReferee||s.count>1||s.allSkins||['hunt','nearest'].includes(s.ai)?'crowd':s.engine==='rapier'?'rapier':'duel';}
export type CrowdBehavior='idle'|'hunt'|'clinch'|'nearest'|'grappler'|'clinch-attacker'|'ground-pound'|'defensive';
export function crowdBehaviorFor(ai:string):CrowdBehavior{if(['nearest','profile','refhunt'].includes(ai))return 'nearest';if(ai==='seek')return 'clinch';if(ai==='idle')return 'idle';if(['grappler','clinch-attacker','ground-pound','defensive'].includes(ai))return ai as CrowdBehavior;return 'hunt';}
export const CROWD_AI_OPTIONS=['idle','seek','hunt','nearest','profile','refhunt','grappler','clinch-attacker','ground-pound','defensive'] as const;
export function supportedCrowdAI(ai:string){return (CROWD_AI_OPTIONS as readonly string[]).includes(ai);}
