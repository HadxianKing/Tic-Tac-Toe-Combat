// LOOK-004 review: plays the looks branch in headless Chrome at phone size and
// saves stills of a 2 v 2 (twice, to show a new lineup), a 10 v 11, the Fighters
// sheet and close-ups of each opponent in Customize. Never deploys anything.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out='avatar-evidence/looks-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?diagnostics=1');
 const ready=n=>page.waitForFunction(n=>{const s=window.__TTTC_STATE__?.();const h=document.querySelector('#avatarLiveStatus');return s?.ready&&s.metrics.count===n&&Number(h?.dataset.rosterVisible)===n;},n,{timeout:120000});
 const settle=async()=>{await page.locator('#play').click();await page.waitForTimeout(2500);await page.locator('#stop').click();await page.waitForTimeout(300);};
 const shot=async name=>{await page.locator('#stage').screenshot({path:out+'/'+name+'.png'});log.push(name);};
 const pickSize=async(label,custom=false)=>{await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);if(!custom)await page.screenshot({path:out+'/fighters-sheet.png'});await page.getByRole('button',{name:label+(custom?' · customize':' · random opponents'),exact:true}).click();};
 await ready(3);
 await pickSize('2 v 2 · 4');await ready(4);await settle();await shot('2v2-first');
 const first=(await page.evaluate(()=>window.__TTTC_STATE__().metrics.skins));
 await page.locator('#load').click();await page.waitForFunction(f=>JSON.stringify(window.__TTTC_STATE__().metrics.skins)!==f,JSON.stringify(first));await ready(4);await settle();await shot('2v2-next-match');
 const second=(await page.evaluate(()=>window.__TTTC_STATE__().metrics.skins));
 await pickSize('2 v 2 · 4',true);await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4);
 await page.screenshot({path:out+'/customize-2v2.png'});
 for(const slot of [1,2,3]){await page.locator('.rosterCard[data-slot="'+slot+'"] .rosterName').click();await page.waitForFunction(i=>document.querySelector('#rosterPreviewStatus').dataset.slot===String(i)&&!!document.querySelector('#rosterPreviewStatus').dataset.identity,slot,{timeout:60000});await page.waitForTimeout(400);await page.locator('#rosterPreviewView').screenshot({path:out+'/preview-slot'+(slot+1)+'-body.png'});await page.locator('#rosterZoom').click();await page.waitForTimeout(300);await page.locator('#rosterPreviewView').screenshot({path:out+'/preview-slot'+(slot+1)+'-face.png'});await page.locator('#rosterZoom').click();}
 await page.locator('#closeRoster').click();
 await page.locator('#matchTeams').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change'))});await pickSize('3 v 3 · 6',true);await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard.team2').length===3);await page.screenshot({path:out+'/customize-teams-3v3.png'});await page.locator('#closeRoster').click();await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});await page.waitForTimeout(500);
 await pickSize('10 v 11 · 21');await ready(21);await settle();await shot('10v11');
 const big=(await page.evaluate(()=>window.__TTTC_STATE__().metrics.skins));
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'All skins · random opponents',exact:true}).click();await page.waitForFunction(()=>{const s=window.__TTTC_STATE__();const h=document.querySelector('#avatarLiveStatus');return s.ready&&s.metrics.count>=11&&Number(h?.dataset.rosterVisible)===s.metrics.count;},{},{timeout:120000});await settle();await shot('all-skins');const allSkins=(await page.evaluate(()=>window.__TTTC_STATE__().metrics.skins));
 await fs.writeFile(out+'/lineups.json',JSON.stringify({first,second,big,allSkins,errors},null,1));
 console.log('Looks recording saved: '+log.join(', ')+(errors.length?' · page errors: '+errors.join(' | '):''));
}finally{await browser.close();}
