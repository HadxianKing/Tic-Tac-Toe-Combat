export const MAX_FIGHTERS=21;
export const maxHealth=(t:number)=>100*Math.max(1,Math.min(5,Number.isFinite(t)?t:1));
export function teamAssignments(n:number){return Array.from({length:n},(_,i)=>n%2===1&&i===n-1?1:i%2);}
// CAGE-001 (owner): 4 fighters or fewer small cage, 5 to 10 medium, more than 10 large.
export function cageFor(n:number):'small'|'medium'|'large'{return n<=4?'small':n<=10?'medium':'large';}
export function matchupLabel(n:number){return Math.floor(n/2)+' v '+Math.ceil(n/2);}
import type {Celebration} from './celebrations';
export type Slot={skin:string,toughness:number,celebrations?:Celebration[]};
export function mixedRoster(n:number,pool:string[],first?:string,random=Math.random):Slot[]{
 const available=[...new Set(pool.filter(s=>s!=='all'))];if(!available.length)available.push('classic');
 const out:Slot[]=first?[{skin:first,toughness:1}]:[];while(out.length<n){let bag=available.filter(s=>!out.some(x=>x.skin===s));if(!bag.length)bag=available.slice();for(let k=bag.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[bag[k],bag[j]]=[bag[j],bag[k]];}for(const skin of bag){if(out.length>=n)break;out.push({skin,toughness:1});}}return out;
}
