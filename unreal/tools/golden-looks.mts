// Records looks.ts output (LOOK-001..004) for the Unreal port's test.
// Run from simulator/:  npx tsx ../unreal/tools/golden-looks.mts
import {writeFileSync} from 'node:fs';
import {lookAppearance,lookId,parseLook,baseStyle,resolveLineup,shuffledStyles,mulberry32,STYLE_IDS,RANDOM} from '../../simulator/looks';
const L:string[]=[];const hex=(v:number|undefined)=>v===undefined?'-':v.toString(16);
const r=mulberry32(12345);for(let k=0;k<40;k++)L.push('R '+r().toPrecision(17));
for(const style of STYLE_IDS)for(const seed of [0,1,7,99,12345,0x7fffffff,2654435761,987654321]){const id=lookId(style,seed),l=lookAppearance(id)!;
 L.push(['L',id,parseLook(id)!.seed,baseStyle(id),l.gear,hex(l.skin),hex(l.shorts),hex(l.hair),l.style,l.beard,hex(l.trim),hex(l.glove),hex(l.wraps),hex(l.shoes),hex(l.eye),l.face!.jaw,l.face!.chin,l.face!.nose,l.face!.brow,l.face!.cheek].join(' '));}
for(const bad of ['look:robot:1','look:bjj:','look:bjj:12345678','classic','look:BJJ:1'])L.push('B '+bad+' '+(parseLook(bad)?1:0)+' '+baseStyle(bad));
for(const seed of [1,2,3]){const rr=mulberry32(seed);L.push('S '+shuffledStyles(23,STYLE_IDS,rr).join(','));
 const rl=mulberry32(seed*7);L.push('U '+resolveLineup(['hadxian',RANDOM,'boxer',RANDOM,RANDOM],STYLE_IDS,rl).join(','));
 const re=mulberry32(seed*11);L.push('E '+resolveLineup(['hadxian',RANDOM,RANDOM,RANDOM],STYLE_IDS,re,'bjj').join(','));}
writeFileSync(new URL('../core-tests/golden/looks.txt',import.meta.url),L.join('\n')+'\n');console.log('looks',L.length);
