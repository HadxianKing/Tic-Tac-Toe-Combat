// STAT-006 review: plays the stats branch in headless Chrome at phone size (Watch, All skins) and desktop size
// (2 v 2 Teams, STAT-007 team totals) on a short
// diagnostics clock (?clock=), and saves stills of the match clock, the stats screen at the end of a
// match, a fighter's details, the tally across matches and a back-to-back run. Never deploys anything.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out='avatar-evidence/stats-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[],facts={};
const fail=m=>{throw new Error(m);};
let current=null;let errors=[];const dump=async why=>{if(!current)return;try{await current.screenshot({path:out+'/failure.png'});const s=await current.evaluate(()=>{const st=window.__TTTC_STATE__?.();return {status:document.querySelector('#status')?.textContent,clock:document.querySelector('#matchClock')?.textContent,panelOpen:document.querySelector('#statsPanel')?.open,playing:st?.playing,ready:st?.ready,remaining:st?.metrics?.remainingSeconds,ticks:st?.metrics?.ticks,done:st?.metrics?.match?.done,count:st?.metrics?.count,speed:document.querySelector('#speed')?.value,trace:window.__TTTC_STATS_LOG__??null};});s.errors=errors;await fs.writeFile(out+'/failure.json',JSON.stringify({why:String(why),state:s,log},null,1));console.log('Failure state: '+JSON.stringify(s));}catch(e){console.log('dump failed '+e);}};
try{
 for(const [label,vp] of [['phone',{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}],['desktop',{width:1280,height:900}]]){
  const {width,height,...rest}=vp;const page=await browser.newPage({viewport:{width,height},...rest});
  errors=[];page.on('pageerror',e=>errors.push(e.message));current=page;page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push('console: '+m.text());});
  const clock=label==='phone'?14:10;
  await page.goto('http://127.0.0.1:4173/?diagnostics=1&clock='+clock+(label==='phone'?'&countdown=1':''));
  const ready=()=>page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});await ready();
  const set=async(id,value)=>{await page.locator('#'+id).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change'));},value);};
  if(label==='phone'){/* free-for-all: Teams is now ticked by default */await page.locator('#matchTeams').evaluate(e=>{if(e.checked){e.checked=false;e.dispatchEvent(new Event('change'));}});await ready();await set('gameMode','watch');await ready();await set('blueSkin','all');await ready();/* All skins no longer sets the size by itself */await set('crowdCount','all');}
  else{await set('crowdCount','3');await ready();await page.locator('#matchTeams').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change'));});await ready();}
  await page.waitForFunction(()=>{const s=window.__TTTC_STATE__();return s.ready&&s.metrics.remainingSeconds!==null&&s.metrics.count>=(document.querySelector('#crowdCount').value==='all'?11:Number(document.querySelector('#crowdCount').value)+1);},{},{timeout:120000});
  await set('speed','4');
  const clockText=await page.locator('#matchClock').textContent();if(clockText!=='0:'+String(clock).padStart(2,'0'))fail(label+' clock shows '+clockText);
  if(label==='phone'){/* STAT-008: Watch starts by itself after 3, 2, 1 */await page.waitForFunction(()=>document.querySelector('#matchCount')?.dataset.step==='2',{},{timeout:30000});await page.locator('#stage').screenshot({path:out+'/phone-countdown.png'});log.push('phone-countdown');await page.waitForFunction(()=>window.__TTTC_STATE__().playing,{},{timeout:30000});const sim=await page.evaluate(()=>window.__TTTC_STATE__().metrics.ticks);facts.countdown={startedBySelf:true,ticksWhenStarted:sim};}
  else await page.locator('#play').click();
  await page.waitForTimeout(2500);
  await page.locator('#stage').screenshot({path:out+'/'+label+'-clock-running.png'});log.push(label+'-clock-running');
  await page.waitForFunction(()=>document.querySelector('#statsPanel')?.open,{},{timeout:240000});await page.waitForTimeout(300);
  const first=await page.evaluate(()=>({rows:document.querySelectorAll('#statsPanel .statsRow:not(.head)').length,title:document.querySelector('#statsTitle').textContent,sub:document.querySelector('#statsPanel .statsSub').textContent,playing:window.__TTTC_STATE__().playing,count:window.__TTTC_STATE__().metrics.count}));
  first.teamCards=await page.locator('#statsPanel .teamCard').count();first.rowTouch=await page.locator('#statsPanel .statsRow:not(.head)').first().evaluate(e=>getComputedStyle(e).touchAction);if(first.rowTouch!=='pan-y')fail(label+': rows block scrolling ('+first.rowTouch+')');await page.locator('#statsPanel .statsRow:not(.head)').last().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/'+label+'-stats-bottom.png'});log.push(label+'-stats-bottom');if(label==='desktop'&&first.teamCards!==2)fail('desktop team match shows '+first.teamCards+' team cards');if(label==='phone'&&first.teamCards!==0)fail('free-for-all shows team cards');
  if(first.rows!==first.count)fail(label+': '+first.rows+' rows for '+first.count+' fighters');if(first.playing)fail(label+': still playing after the match ended');
  facts[label]={first};
  await page.screenshot({path:out+'/'+label+'-stats-screen.png'});log.push(label+'-stats-screen');
  await page.locator('#statsPanel .statsRow:not(.head)').first().click();await page.waitForSelector('#statsPanel .statsDetail');await page.screenshot({path:out+'/'+label+'-stats-detail.png'});log.push(label+'-stats-detail');
  await page.locator('#statsPanel [data-sort="knockouts"]').click();await page.waitForTimeout(150);await page.screenshot({path:out+'/'+label+'-stats-by-knockouts.png'});log.push(label+'-stats-by-knockouts');
  await page.locator('#statsPanel [data-tab="tally"]').click();await page.waitForTimeout(150);await page.screenshot({path:out+'/'+label+'-tally.png'});log.push(label+'-tally');
  // Back to back: tick the box, the next match starts by itself after the countdown and ends with a second stats screen.
  await page.locator('#statsAutoRun').check();
  await page.waitForFunction(()=>!document.querySelector('#statsPanel').open&&window.__TTTC_STATE__().playing,{},{timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#statsPanel')?.open,{},{timeout:240000});
  await page.locator('#statsPanel [data-tab="tally"]').click();await page.waitForTimeout(150);
  const tally=await page.evaluate(()=>JSON.parse(localStorage.getItem('tttc-match-tally-v1')||'{}'));if(tally.matches!==2)fail(label+': tally has '+tally.matches+' matches');
  facts[label].tally=tally;
  await page.screenshot({path:out+'/'+label+'-tally-after-two.png'});log.push(label+'-tally-after-two');
  await page.locator('#statsAutoRun').uncheck();await page.locator('#statsClose').click();
  facts[label].errors=errors;if(errors.length)fail(label+' page errors: '+errors.join(' | '));
  await page.close();
 }
 {/* STAT-012: Play 1 v 2, the player loses every life, the fight goes on with Skip to results; tapping it ends the match there. */
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});errors=[];page.on('pageerror',e=>errors.push(e.message));current=page;
  await page.goto('http://127.0.0.1:4173/?diagnostics=1&clock=120');await page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});
  await page.locator('#matchTeams').evaluate(e=>{if(e.checked){e.checked=false;e.dispatchEvent(new Event('change'));}});await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:120000});
  await page.locator('#speed').evaluate(e=>{e.value='4';e.dispatchEvent(new Event('change'));});await page.locator('#play').click();
  await page.waitForFunction(()=>{const s=window.__TTTC_STATE__();if(s.metrics.match.eliminated[0])return true;window.__TTTC_KNOCK_PLAYER__();return false;},{},{timeout:150000,polling:500});
  await page.waitForFunction(()=>!document.querySelector('#skipResults').hidden,{},{timeout:20000});await page.waitForTimeout(1500);
  const going=await page.evaluate(()=>({done:window.__TTTC_STATE__().metrics.match.done,playing:window.__TTTC_STATE__().playing,ticks:window.__TTTC_STATE__().metrics.ticks}));if(going.done||!going.playing)fail('the fight stopped after the player was out');
  await page.locator('#stage').screenshot({path:out+'/play-out-skip-button.png'});log.push('play-out-skip-button');
  await page.locator('#skipResults').click();await page.waitForFunction(()=>document.querySelector('#statsPanel')?.open,{},{timeout:20000});
  const sub=await page.locator('#statsPanel .statsSub').textContent();if(!/skipped to the results/.test(sub))fail('skip subtitle: '+sub);
  await page.screenshot({path:out+'/play-skipped-stats.png'});log.push('play-skipped-stats');facts.skip={going,sub,errors:errors.slice()};if(errors.length)fail('skip page errors: '+errors.join(' | '));await page.close();}
 await fs.writeFile(out+'/facts.json',JSON.stringify(facts,null,1));
 console.log('Stats recording saved: '+log.join(', '));
}catch(e){await dump(e);throw e;}finally{await browser.close();}
