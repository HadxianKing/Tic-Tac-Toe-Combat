// Behavioral tendencies, NOT attribute or damage bonuses. Generic appearances
// without a named sport are assigned provisional fictional archetypes.
/* GAI-002: bottomGame says how a grappler fights off his back: 'guard' (BJJ) sweeps from the guard positions, 'scramble' (wrestling) switches and stands up from turtle, one knee and the rear body lock. */
/* GAI-004 (owner 2026-12-30): poundOnTop marks the grappling styles that keep the strikes coming once they are on top: they hit while they pin (every 1.3 to 1.8 s), not only in a strike plan, so their strikes come under 2 s apart and the fighter underneath never starts getting life back. */
export type Profile={label:string,clinch:number,shot:number,strike:number,range:number,body:number,guard:number,groundStrike:number,exit:number,bottomGame?:'guard'|'scramble',poundOnTop?:boolean};
// DEF-009 (owner 2026-12-28): guard is how often a fighter defends a strike. Boxers and counter strikers
// defend more (.70, .75); wrestlers less (.35), since they would rather take a shot to close the distance.
export const PROFILES:Record<string,Profile>={
 classic:{label:'Balanced MMA',clinch:.42,shot:.35,strike:.65,range:1.2,body:.35,guard:.35,groundStrike:.48,exit:.35},
 boxer:{label:'Boxing / punch first',clinch:.05,shot:0,strike:.92,range:1.12,body:.70,guard:.70,groundStrike:.25,exit:.92},
 'muay-thai':{label:'Muay Thai / clinch striker',clinch:.76,shot:.12,strike:.82,range:1.25,body:.42,guard:.48,groundStrike:.40,exit:.16},
 kickboxer:{label:'Kickboxing / outside striker',clinch:.12,shot:.04,strike:.88,range:1.55,body:.30,guard:.42,groundStrike:.34,exit:.82},
 bjj:{label:'BJJ / positional grappler',clinch:.84,shot:.68,strike:.35,range:1.4,body:.30,guard:.55,groundStrike:.22,exit:.15,bottomGame:'guard',poundOnTop:true},
 wrestler:{label:'Wrestling / entry and control',clinch:.94,shot:.95,strike:.14,range:1.55,body:.22,guard:.35,groundStrike:0,exit:.06,bottomGame:'scramble',poundOnTop:true},
 topknot:{label:'Counter striker',clinch:.20,shot:.15,strike:.60,range:1.6,body:.28,guard:.75,groundStrike:.30,exit:.70},
 undercut:{label:'Pressure boxer',clinch:.28,shot:.12,strike:.90,range:1.06,body:.62,guard:.38,groundStrike:.48,exit:.48},
 chinstrap:{label:'Control grappler',clinch:.86,shot:.85,strike:.30,range:1.35,body:.35,guard:.55,groundStrike:.28,exit:.10,bottomGame:'scramble',poundOnTop:true},
 mustache:{label:'Mixed counter grappler',clinch:.50,shot:.48,strike:.58,range:1.3,body:.45,guard:.50,groundStrike:.40,exit:.40,poundOnTop:true},
};
import {baseStyle} from './looks';
// MODE-003: the one style every computer fighter uses in a chosen mode other than Fight nearest / MMA.
export const MODE_STYLES:Record<string,Profile>={
 hunt:{label:'Approach + strike',clinch:0,shot:0,strike:.85,range:1.12,body:.40,guard:.40,groundStrike:.50,exit:.30},
};
export const profileFor=(id:string)=>PROFILES[baseStyle(id)]??PROFILES.classic;
// Deterministic variation allows reproducible practice and regression tests.
export function choice(t:number,salt=0){const x=Math.sin(t*127.1+salt*311.7)*43758.5453;return x-Math.floor(x);}
