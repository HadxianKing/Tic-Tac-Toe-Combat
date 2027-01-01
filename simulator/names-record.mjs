// NAME-004 review: plays the names branch in headless Chrome at phone size and saves stills of the default name
// (Hadxian "The Almighty" King) on the setup button and life bar, the name form, a renamed fighter in Customize,
// and the stats screen at the end of a short match. Never deploys anything and never touches the live game.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out='avatar-evidence/names-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const facts={},errors=[];const fail=m=>{throw new Error(m);};let page;
try{
 page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?diagnostics=1&clock=12');
 const ready=()=>page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});await ready();
 facts.defaultLabel=await page.locator('#playerNameButton').getAttribute('data-name');facts.defaultHud=await page.locator('#hudPlayerName').textContent();
 if(facts.defaultLabel!=='Hadxian "The Almighty" King')fail('default name '+facts.defaultLabel);if(facts.defaultHud!=='The Almighty')fail('life bar '+facts.defaultHud);
 await page.screenshot({path:out+'/phone-default-name.png'});
 // NAME-005: the top of the fight names the opponent you face (a style such as Kickboxer), and changes when the target changes
 facts.hudOpponent=await page.locator('#targetName').textContent();if(/^(Blue|Target \d+)$/.test(facts.hudOpponent))fail('opponent life bar still '+facts.hudOpponent);
 await page.locator('#healthhud').screenshot({path:out+'/phone-hud-names.png'});
 await page.locator('#playerNameButton').click();await page.waitForFunction(()=>document.querySelector('#namePanel').open);
 await page.screenshot({path:out+'/phone-name-form-default.png'});
 await page.locator('#playerFirst').fill('Mia');await page.locator('#playerLast').fill('Santos');await page.locator('#playerFight').fill('Storm');
 await page.screenshot({path:out+'/phone-name-form-renamed.png'});
 await page.locator('#savePlayerName').click();await page.waitForFunction(()=>!document.querySelector('#namePanel').open);
 facts.renamed=await page.locator('#playerNameButton').getAttribute('data-name');facts.renamedHud=await page.locator('#hudPlayerName').textContent();
 await page.screenshot({path:out+'/phone-renamed.png'});
 // Customize card 1 carries the name
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:/^1 v 2 · 3.*customize$/}).first().click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open);
 facts.card=await page.locator('.rosterCard[data-slot="0"] .rosterName').textContent();facts.cardTitle=await page.locator('.rosterCard[data-slot="0"] .rosterName').getAttribute('title');if(!(facts.card.startsWith('★ You')&&facts.card.includes('Storm'))||facts.cardTitle!=='Mia "Storm" Santos')fail('Customize card: '+facts.card+' / '+facts.cardTitle);
 await page.screenshot({path:out+'/phone-customize-card.png'});
 await page.locator('#closeRoster').click();await ready();
 // Back to the default, then play a short match to the stats screen
 await page.locator('#playerNameButton').click();await page.locator('#resetPlayerName').click();await page.locator('#closePlayerName').click();
 await page.locator('#speed').evaluate(e=>{e.value='4';e.dispatchEvent(new Event('change'));});await page.locator('#play').click();
 await page.waitForTimeout(2500);await page.locator('#stage').screenshot({path:out+'/phone-fight-life-bar.png'});
 await page.waitForFunction(()=>document.querySelector('#statsPanel')?.open,{},{timeout:240000});await page.waitForTimeout(300);
 facts.statsNames=await page.locator('#statsPanel .statsRow:not(.head) .who').allTextContents();
 if(!facts.statsNames.some(t=>t.includes('Hadxian "The Almighty" King (you)')))fail('stats names: '+facts.statsNames.join(' | '));
 facts.youRowWraps=await page.locator('#statsPanel .statsRow:not(.head) .who').evaluateAll(els=>{const e=els.find(x=>x.textContent.includes('(you)'));return e?getComputedStyle(e).whiteSpace!=='nowrap'&&e.scrollWidth<=e.clientWidth+1:false;});if(!facts.youRowWraps)fail('your name is cut off on the stats screen');
 await page.screenshot({path:out+'/phone-stats-screen.png'});
 facts.errors=errors;if(errors.length)fail('page errors: '+errors.join(' | '));
 await fs.writeFile(out+'/facts.json',JSON.stringify(facts,null,1));console.log('Names recording saved: '+JSON.stringify(facts));
}catch(e){try{await page?.screenshot({path:out+'/failure.png'});await fs.writeFile(out+'/failure.json',JSON.stringify({why:String(e),facts,errors},null,1));}catch{}throw e;}finally{await browser.close();}
