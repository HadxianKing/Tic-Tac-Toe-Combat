// Serves http://motions.local/... from simulator/public for the golden scripts (see node-hooks.mjs).
import {readFileSync} from 'node:fs';
const PUBLIC=new URL('../../simulator/public/',import.meta.url);
const real=globalThis.fetch;
// three.js reports download progress with the browser's ProgressEvent.
(globalThis as any).ProgressEvent??=class extends Event{constructor(type:string,o:any={}){super(type);Object.assign(this,o);}};
globalThis.fetch=(async(input:any,init?:any)=>{const url=typeof input==='string'?input:input.url;
 if(url.startsWith('http://motions.local/')){const b=readFileSync(new URL(url.slice('http://motions.local/'.length),PUBLIC));return new Response(b,{status:200});}
 return real(input,init);}) as typeof fetch;
