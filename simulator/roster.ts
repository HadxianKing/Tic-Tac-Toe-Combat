export const MAX_FIGHTERS=21;
export const maxHealth=(t:number)=>100*Math.max(1,Math.min(5,Number.isFinite(t)?t:1));
export function teamAssignments(n:number){return Array.from({length:n},(_,i)=>n%2===1&&i===n-1?1:i%2);}
// CAGE-001 (owner): 4 fighters or fewer small cage, 5 to 10 medium, more than 10 large.
export function cageFor(n:number):'small'|'medium'|'large'{return n<=4?'small':n<=10?'medium':'large';}
export function matchupLabel(n:number){return Math.floor(n/2)+' v '+Math.ceil(n/2);}
import type {Celebration} from './celebrations';
export type Slot={skin:string,toughness:number,celebrations?:Celebration[],/* LOOK-012: the team picked in Customize (0 red, 1 green); unset follows teamAssignments */team?:number};
// LOOK-012 (owner): Customize can move a fighter to the other team. You stay on Team 1, and each team keeps at least one fighter.
export function slotTeams(n:number,slots?:{team?:number}[]){const base=teamAssignments(n);if(!slots||slots.length!==n)return base;const t=base.map((b,i)=>i===0?0:slots[i].team===0||slots[i].team===1?slots[i].team!:b);return new Set(t).size<2?base:t;}
export function teamsLabel(teams:number[]){const a=teams.filter(t=>t===0).length;return a+' v '+(teams.length-a);}
export function mixedRoster(n:number,pool:string[],first?:string,random=Math.random):Slot[]{
 const available=[...new Set(pool.filter(s=>s!=='all'))];if(!available.length)available.push('classic');
 const out:Slot[]=first?[{skin:first,toughness:1}]:[];while(out.length<n){let bag=available.filter(s=>!out.some(x=>x.skin===s));if(!bag.length)bag=available.slice();for(let k=bag.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[bag[k],bag[j]]=[bag[j],bag[k]];}for(const skin of bag){if(out.length>=n)break;out.push({skin,toughness:1});}}return out;
}
