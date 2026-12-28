// Golden values for the browser's own sin, cos, tan, atan, atan2, asin and acos (TTTCJsMath),
// as bit patterns. Run from simulator/:  npx tsx ../unreal/tools/golden-jsmath.mts
import {writeFileSync} from 'node:fs';
let s=0x3c6ef372;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const hex=(v:number)=>{const b=new DataView(new ArrayBuffer(8));b.setFloat64(0,v);return b.getBigUint64(0).toString(16).padStart(16,'0');};
const L:string[]=[];const F:Record<string,(x:number)=>number>={sin:Math.sin,cos:Math.cos,tan:Math.tan,atan:Math.atan,asin:Math.asin,acos:Math.acos};
for(const [k,f] of Object.entries(F))for(let i=0;i<3000;i++){const r=rnd()*2-1,x=k==='asin'||k==='acos'?r:i%4===0?r*400:i%4===1?r*1e-6:r*8;L.push(k+' '+hex(x)+' '+hex(f(x)));}
for(const x of [0,-0,1,-1,Math.PI,Math.PI/2,-Math.PI/4,1e-300,Infinity,-Infinity,NaN])for(const [k,f] of Object.entries(F))L.push(k+' '+hex(x)+' '+hex(f(x)));
for(let i=0;i<3000;i++){const y=(rnd()*2-1)*(i%3?5:1e-3),x=(rnd()*2-1)*(i%5?5:1e3);L.push('atan2 '+hex(y)+' '+hex(x)+' '+hex(Math.atan2(y,x)));}
for(const y of [0,-0,1,-1,Infinity,-Infinity])for(const x of [0,-0,1,-1,Infinity,-Infinity])L.push('atan2 '+hex(y)+' '+hex(x)+' '+hex(Math.atan2(y,x)));
writeFileSync(new URL('../core-tests/golden/jsmath.txt',import.meta.url),L.join('\n')+'\n');console.log('jsmath',L.length);
