// PERF-001: where a fight's frame time goes. Opens the built game at phone size (430 x 932, pixel ratio
// capped at 1.5 as in the game) in headless Chrome with software drawing (SwiftShader: the graphics run on
// the computer's processor, so every number is far below a real phone's; compare numbers with each other,
// not with a phone). For each fight size it measures the frame rate, the time each part of a frame takes,
// the draw calls and triangles, then hides one kind of thing at a time (your hair, gloves, the audience,
// the referee...) or gives the fighters a plain material, to see what each part costs.
// Writes OUT/report.json and OUT/<size>.png. BASE is the game's address, PROFILE=1 also records a
// processor profile of the biggest fight (best run against the dev server, so each file shows by name).
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/speed',base=process.env.BASE||'http://127.0.0.1:4173/',profileOnly=!!process.env.PROFILE;
const SIZES=(process.env.SIZES||'1 v 1 · 2,10 v 11 · 21').split(',');
const SECONDS=Number(process.env.SECONDS||4);
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-vsync','--disable-frame-rate-limit']});
const report={when:new Date().toISOString(),note:'Software drawing in headless Chrome on a cloud computer, not a phone. Compare rows with each other.',sizes:{},pages:{}};
const errors=[];
async function open(query){
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?diagnostics=1&perf=1&res=fixed'+query);
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_PERF__,{},{timeout:180000});
 return page;
}
async function fight(page,size){
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:size+' · random opponents',exact:true}).click();
 const n=Number(size.split('·')[1]);
 await page.waitForFunction(n=>(window.__TTTC_STATE__().metrics?.skins||[]).length===n&&window.__TTTC_STATE__().ready,n,{timeout:180000});
 await page.locator('#gameMode').selectOption('watch');
 await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:180000});
 await page.waitForTimeout(1500);
 if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.locator('#play').click().catch(()=>{});
 await page.waitForTimeout(3000);
 return n;
}
async function measure(page,setup,seconds=SECONDS){
 await page.evaluate(setup);await page.waitForTimeout(1200);
 await page.evaluate(()=>window.__TTTC_PERF__.reset());await page.waitForTimeout(seconds*1000);
 return page.evaluate(()=>window.__TTTC_PERF__.read());
}
const VARIANTS={
 'as live':()=>{},
 'no king hair':()=>__TTTC_PERF__.hide(['king-hair']),
 'no gloves':()=>__TTTC_PERF__.hide(['gloves']),
 'no audience':()=>__TTTC_PERF__.hide(['audience']),
 'no arena or audience':()=>__TTTC_PERF__.hide(['arena','audience']),
 'no referee':()=>__TTTC_PERF__.hide(['referee']),
 'no life bars or rings':()=>__TTTC_PERF__.hide(['markers']),
 'no per-pixel hair and beards':()=>__TTTC_PERF__.uniform('uSculptHair',0),
 'no face and skin detail':()=>__TTTC_PERF__.uniform('uFdOn',0),
 'plain fighter materials':()=>__TTTC_PERF__.plainMaterials(true),
 'fighters hidden':()=>__TTTC_PERF__.hide(['bodies','shorts','king-hair','gloves','hair-accessory']),
 'pixel ratio 1':()=>__TTTC_PERF__.setPixelRatio(1),
};
const reset=()=>{__TTTC_PERF__.hide([]);__TTTC_PERF__.plainMaterials(false);__TTTC_PERF__.uniform('uSculptHair',null);__TTTC_PERF__.uniform('uFdOn',null);__TTTC_PERF__.setPixelRatio(Math.min(devicePixelRatio,1.5));};
const ROUNDS=Number(process.env.ROUNDS||2),FRAMES=Number(process.env.FRAMES||3);
const save=()=>fs.writeFile(out+(profileOnly?'/profile.json':'/report.json'),JSON.stringify({...report,errors},null,1));
async function benchAll(page,variants){
 // The fight is paused, so every variant draws the same frame; rounds alternate the variants and the median is kept.
 const runs={};for(let r=0;r<ROUNDS;r++)for(const [name,setup] of Object.entries(variants)){await page.evaluate(setup);await page.waitForTimeout(150);const b=await page.evaluate(f=>__TTTC_PERF__.bench(f),FRAMES);await page.evaluate(reset);await page.waitForTimeout(100);(runs[name]??=[]).push(b);}
 const out={};for(const [name,list] of Object.entries(runs)){const ms=list.map(b=>b.ms).sort((a,b)=>a-b);out[name]={ms:ms[Math.floor(ms.length/2)],runs:ms,calls:list[0].calls,triangles:list[0].triangles};}
 return out;
}
async function pause(page){await page.locator('#stop').click().catch(()=>{});await page.waitForFunction(()=>!window.__TTTC_STATE__().playing,{},{timeout:20000}).catch(()=>{});await page.waitForTimeout(500);}
try{
 if(profileOnly){
  const page=await open('');const size=SIZES.at(-1);await fight(page,size);
  const cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');
  await page.waitForTimeout(SECONDS*2000);const {profile}=await cdp.send('Profiler.stop');
  await fs.writeFile(out+'/profile.cpuprofile',JSON.stringify(profile));
  const self=new Map(),byFile=new Map(),total=profile.samples.length;const nodes=new Map(profile.nodes.map(n=>[n.id,n]));const counts=new Map();for(const s of profile.samples)counts.set(s,(counts.get(s)??0)+1);
  for(const [id,c] of counts){const n=nodes.get(id),f=n.callFrame,file=(f.url||'(native)').replace(/^.*\/(simulator\/)?/,'').replace(/\?.*$/,'');const key=(f.functionName||'(anonymous)')+' '+file+':'+(f.lineNumber+1);self.set(key,(self.get(key)??0)+c);byFile.set(file,(byFile.get(file)??0)+c);}
  const top=(m,k)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,k).map(([name,c])=>({name,percent:+(100*c/total).toFixed(1)}));
  report.profile={size,seconds:SECONDS*2,samples:total,byFile:top(byFile,30),functions:top(self,50)};
  await page.close();
 }else{
  const page=await open('');
  for(const size of SIZES){
   const n=await fight(page,size);
   const row=report.sizes[size]={fighters:n,census:await page.evaluate(()=>__TTTC_PERF__.census()),skins:await page.evaluate(()=>__TTTC_STATE__().metrics.skins)};
   row.playing=await measure(page,()=>{},SECONDS);console.log(size,'playing',Math.round(row.playing.fps*10)/10,'fps');
   await page.locator('#view').screenshot({path:`${out}/${n}-fighters.png`}).catch(()=>{});
   await pause(page);row.drawMs=await benchAll(page,VARIANTS);
   for(const [k,v] of Object.entries(row.drawMs))console.log(size,'·',k,'·',Math.round(v.ms),'ms to draw');await save();
  }
  await page.close();
  // Switches that need a fresh page (opponents are random, so each page is compared with its own 'as live').
  for(const [name,query] of Object.entries({'every fighter full body (lighter bodies off)':'&lod=0','lighter bodies without baked paint':'&lod=shader','lighter bodies from closer':'&lod=near','block fighters (no skins)':'&rig=blocks','earlier opponent looks (no sculpt)':'&noSculpt=1','king old braids':'&hair=braids','king 3x twists (not baked)':'&hair=m3'})){
   const page=await open(query);const size=SIZES.at(-1);const n=await fight(page,size);
   report.pages[name]={fighters:n,census:await page.evaluate(()=>__TTTC_PERF__.census()),playing:await measure(page,()=>{},SECONDS)};await pause(page);
   report.pages[name].drawMs=await benchAll(page,{'as live':VARIANTS['as live'],'fighters hidden':VARIANTS['fighters hidden']});console.log(name,Math.round(report.pages[name].drawMs['as live'].ms),'ms to draw');await save();
   await page.close();
  }
 }
}finally{report.errors=errors;await fs.writeFile(out+(profileOnly?'/profile.json':'/report.json'),JSON.stringify(report,null,1));await browser.close();}
console.log('Speed report saved to '+out+(errors.length?' · page errors: '+errors.slice(0,5).join(' | '):''));
