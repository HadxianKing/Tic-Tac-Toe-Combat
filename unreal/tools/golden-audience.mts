// Golden crowd reactions (arena-audio.ts AudienceReaction). Run from simulator/:
//   npx tsx ../unreal/tools/golden-audience.mts
import {writeFileSync} from 'node:fs';
import {AudienceReaction} from '../../simulator/arena-audio';
let s=0x51ed270b;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const n=(v:number)=>v.toPrecision(17);const L:string[]=[];
for(let c=0;c<30;c++){const A=new AudienceReaction(),N=2+Math.floor(rnd()*4),maxHP=Array.from({length:N},()=>[100,150,300][Math.floor(rnd()*3)]),health=maxHP.slice();let td=0,kd=0;L.push(['A',N,maxHP.map(n).join(' ')].join(' '));
 for(let k=0;k<200;k++){const dt=Math.min(.25,rnd()<.1?rnd()*.4:1/60);if(rnd()<.02)td++;if(rnd()<.012)kd++;for(let i=0;i<N;i++){if(rnd()<.08)health[i]=Math.max(0,health[i]-rnd()*30);if(rnd()<.03)health[i]=Math.min(maxHP[i],health[i]+rnd()*60);}
  const r=A.step({takedowns:td,knockdowns:kd,health:health.slice(),maxHP:maxHP.slice()},dt);L.push(['a',n(dt),td,kd,health.map(n).join(' '),'=',n(r.energy),r.kind.replace(' ','_'),n(A.hold)].join(' '));}}
writeFileSync(new URL('../core-tests/golden/audience.txt',import.meta.url),L.join('\n')+'\n');console.log('audience',L.length);
