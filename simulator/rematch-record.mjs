// STAT-013 review: plays a short 1 v 2 at phone size, then presses Close on the results and
// saves the stage right after, with the lineups before and after. Usage: node rematch-record.mjs <url> <label>.
// Never deploys anything.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const [url,label]=process.argv.slice(2);const out='avatar-evidence/rematch-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'?diagnostics=1&clock=8&countdown=1');await page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});
 await page.waitForFunction(()=>window.__TTTC_STATE__().playing,{},{timeout:30000});
 await page.waitForFunction(()=>document.querySelector('#statsPanel')?.open,{},{timeout:180000});await page.waitForTimeout(300);
 const first=await page.evaluate(()=>({skins:window.__TTTC_STATE__().metrics.skins,ticks:window.__TTTC_STATE__().metrics.ticks}));
 await page.screenshot({path:out+'/'+label+'-results.png'});
 await page.locator('#statsClose').click();await page.waitForTimeout(1500);
 const after=await page.evaluate(()=>({skins:window.__TTTC_STATE__().metrics.skins,ticks:window.__TTTC_STATE__().metrics.ticks,done:window.__TTTC_STATE__().metrics.match.done,count:document.querySelector('#matchCount')?.dataset.step??null,clock:document.querySelector('#matchClock')?.textContent,panel:document.querySelector('#statsPanel').open}));
 await page.locator('#stage').screenshot({path:out+'/'+label+'-after-close.png'});
 await page.waitForTimeout(4000);const playing=await page.evaluate(()=>({playing:window.__TTTC_STATE__().playing,ticks:window.__TTTC_STATE__().metrics.ticks}));
 const facts={label,first,after,sameLineup:JSON.stringify(first.skins)===JSON.stringify(after.skins),newMatch:!after.done&&after.ticks<first.ticks,laterPlaying:playing,errors};
 await fs.writeFile(out+'/'+label+'.json',JSON.stringify(facts,null,1));console.log('Rematch recording '+label+': '+JSON.stringify({sameLineup:facts.sameLineup,newMatch:facts.newMatch,count:after.count,clock:after.clock,playing}));
 if(label==='after'&&(!facts.sameLineup||!facts.newMatch||!playing.playing))throw new Error('Close did not replay the same match: '+JSON.stringify(facts));
}finally{await browser.close();}
