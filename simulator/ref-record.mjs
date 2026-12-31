// REF-002 review: plays a 1 v 3 at phone size, knocks the player down next to an opponent and
// saves the stage once the referee has moved the others back, with how far they stand.
// Usage: node ref-record.mjs <url> <label>. Never deploys anything.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const [url,label]=process.argv.slice(2);const out='avatar-evidence/ref-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'?diagnostics=1');await page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});
 await page.locator('#matchTeams').evaluate(e=>{if(e.checked){e.checked=false;e.dispatchEvent(new Event('change'));}});await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:120000});
 await page.locator('#crowdCount').evaluate(e=>{e.value='3';e.dispatchEvent(new Event('change'));});
 await page.waitForFunction(()=>{const s=window.__TTTC_STATE__();return s.ready&&s.metrics.count===4;},{},{timeout:120000});
 await page.locator('#camera').evaluate(e=>{e.value='arcade';e.dispatchEvent(new Event('change'));});await page.locator('#play').click();
 const near=()=>page.evaluate(()=>{const m=window.__TTTC_STATE__().metrics,p=m.positions,d=k=>Math.hypot(p[k][0]-p[0][0],p[k][2]-p[0][2]);return Math.min(...[1,2,3].map(d));});
 await page.waitForFunction(()=>{const m=window.__TTTC_STATE__().metrics,p=m.positions;return Math.min(...[1,2,3].map(k=>Math.hypot(p[k][0]-p[0][0],p[k][2]-p[0][2])))<1.3;},{},{timeout:90000,polling:200});
 const before=await near();
 await page.evaluate(()=>window.__TTTC_KNOCK_PLAYER__());
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.referee?.waving,{},{timeout:30000,polling:100});
 const samples=[];for(let k=0;k<12;k++){await page.waitForTimeout(250);samples.push(await page.evaluate(()=>{const m=window.__TTTC_STATE__().metrics,p=m.positions;return {waving:!!m.referee?.waving,dist:[1,2,3].map(k=>Math.round(Math.hypot(p[k][0]-p[0][0],p[k][2]-p[0][2])*100)/100)};}));}
 await page.locator('#stage').screenshot({path:out+'/'+label+'.png'});
 const waving=samples.filter(s=>s.waving),closest=Math.min(...waving.map(s=>Math.min(...s.dist)));
 const settled=Math.min(...samples[samples.length-1].dist);const facts={label,url,nearestBeforeKnockdown:Math.round(before*100)/100,closestWhileRefereeWaves:closest,nearestAfter3s:settled,samples,errors};
 await fs.writeFile(out+'/'+label+'.json',JSON.stringify(facts,null,1));console.log('Referee recording '+label+': nearest fighter 3 s after the knockdown '+settled+' m');
}finally{await browser.close();}
