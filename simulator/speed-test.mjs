// PERF-005 speed check: fails when a change makes the biggest fight heavier to draw than the budgets below.
// Opens the built game at phone size, starts a 21-fighter Watch fight, pauses it and checks:
//  1. counts that do not depend on the computer: draw calls, triangles drawn, shader programs, and the
//     triangles in each fighter's body, hair and gloves;
//  2. drawing time, as a ratio: the paused 21-fighter frame against the same frame with the fighters hidden,
//     so a slower or faster test computer does not move the result (software drawing, not a phone).
// Raise a budget only on purpose, with the reason in the commit.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
export const BUDGET={
 drawCalls:300,            // whole frame, 21 fighters, audience, referee, life bars (about 260 now)
 trianglesDrawn:520000,    // whole frame as the camera sees the fight (about 430 to 450 thousand with the lighter far bodies, 696 thousand without)
 programs:22,              // different shaders compiled (16 now)
 bodyTriangles:28000,      // one full fighter body (27,036)
 kingHairTriangles:30000,  // the owner's hair (29,528 baked)
 gloveTriangles:3000,      // one glove mesh (2,579)
 fighterCostRatio:10,      // drawing the paused frame / drawing it with the fighters hidden (about 7 to 8 now, 12 to 15 before the lighter far bodies)
};
const port=process.env.PORT||'4173';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1&perf=1&res=fixed');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_PERF__,{},{timeout:180000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:'10 v 11 · 21 · random opponents',exact:true}).click();
 await page.waitForFunction(()=>(window.__TTTC_STATE__().metrics?.skins||[]).length===21&&window.__TTTC_STATE__().ready,{},{timeout:180000});
 await page.locator('#gameMode').selectOption('watch');await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:180000});
 if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.locator('#play').click().catch(()=>{});
 await page.waitForTimeout(5000);
 await page.locator('#stop').click().catch(()=>{});await page.waitForTimeout(800);
 const census=await page.evaluate(()=>__TTTC_PERF__.census());
 const bench=async()=>page.evaluate(()=>__TTTC_PERF__.bench(3));
 const rounds=[];for(let r=0;r<3;r++){const full=await bench();await page.evaluate(()=>__TTTC_PERF__.hide(['bodies','shorts','king-hair','gloves','hair-accessory']));const empty=await bench();await page.evaluate(()=>__TTTC_PERF__.hide([]));rounds.push({full,empty,ratio:full.ms/Math.max(1,empty.ms)});}
 rounds.sort((a,b)=>a.ratio-b.ratio);const mid=rounds[1];
 const largest=async kind=>Math.max(0,...(await page.evaluate(k=>__TTTC_PERF__.largest(k),kind)));
 const result={drawCalls:mid.full.calls,trianglesDrawn:mid.full.triangles,programs:(await page.evaluate(()=>__TTTC_PERF__.read())).programs,
  bodyTriangles:await largest('bodies'),kingHairTriangles:await largest('king-hair'),gloveTriangles:await largest('gloves'),
  fighterCostRatio:+mid.ratio.toFixed(2),drawMs:+mid.full.ms.toFixed(0),emptyMs:+mid.empty.ms.toFixed(0)};
 console.log('Speed check (software drawing, 21 fighters):',JSON.stringify(result));
 for(const [k,limit] of Object.entries(BUDGET))assert.ok(result[k]<=limit,`${k} ${result[k]} is over the budget of ${limit}`);
 assert.deepEqual(errors,[],'page errors: '+errors.join(' | '));
 console.log('Speed check passed');
}finally{await browser.close();}
