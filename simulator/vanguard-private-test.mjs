// Run against a LOCAL private Vite preview. Never commit or publish the input GLB.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const file=process.env.VANGUARD_LOCAL_GLB;
const bundled=process.env.TTTC_EXPECT_VANGUARD==='1';
const sha='dfb230fc1f942f259dd00281a1186953ad602fc5d69067ce63e24b2aa439736b';
if(!bundled){if(!file)throw Error('Set VANGUARD_LOCAL_GLB to the local fighter.glb');assert.equal(createHash('sha256').update(await fs.readFile(file)).digest('hex'),sha);}
const base=process.env.TTTC_LOCAL_URL||'http://127.0.0.1:4173/';
assert.match(base,/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//,'Use a local dev server only');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'character-studio.html');
 await page.waitForFunction(()=>document.querySelector('#studioStatus')?.dataset.ready==='true');
 if(!bundled)await page.locator('#vanguardStudioFile').setInputFiles(file);
 await page.waitForFunction(h=>document.querySelector('#vanguardMeta')?.dataset.modelHash===h,sha,{timeout:60000});
 const names=await page.locator('#clipName option').allTextContents();
 for(const name of ['Idle','Walk','Run','TPose'])assert.ok(names.some(n=>n.startsWith(name+' ·')));
 for(const name of ['Idle','Walk','Run','TPose']){
  const index=names.findIndex(n=>n.startsWith(name+' ·'));await page.selectOption('#clipName',String(index));await page.click('#clipPlay');
  await page.waitForFunction(n=>document.querySelector('#clipStatus')?.textContent.includes('Playing '+n),name);
  await page.waitForTimeout(250);await page.click('#clipStop');
 }
 await page.goto(base+'?diagnostics=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Model A · Hadxian',{},{timeout:60000});
 const before=await page.evaluate(()=>window.__TTTC_STATE__().metrics);
 await page.locator('#fighterVisualPanel').evaluate(e=>e.open=true);
 if(bundled)await page.click('#selectVanguard');else await page.locator('#vanguardFile').setInputFiles(file);
 await page.waitForFunction(h=>document.querySelector('#avatarLiveStatus')?.dataset.modelHash===h,sha,{timeout:60000});
 assert.match(await page.locator('#avatarStatus').textContent(),/Vanguard: 3\/3 visible/);
 const after=await page.evaluate(()=>window.__TTTC_STATE__().metrics);
 assert.equal(after.runtime,before.runtime);assert.equal(after.count,before.count);assert.ok(after.finite);
 await fs.mkdir('avatar-evidence',{recursive:true});await page.screenshot({path:'avatar-evidence/vanguard-combat.png'});
 await page.click('#restoreAvatar');await page.waitForFunction(()=>document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Model A · Hadxian',{},{timeout:60000});
 if(bundled){
  const personal='cbf638c189544ca9ad05bc383521606e1c5562bd70830336bd777f40e744f59d',baseHash='5e43cab4b91f8e456107cd4dbf2dd525a41896a59f51d0294564a89f294a2f48';
  const matchup=async(player,opponent)=>page.waitForFunction(([a,c])=>{const hud=document.querySelector('#avatarLiveStatus');return hud?.dataset.modelHash===a&&hud?.dataset.opponentModelHash===c&&Number(hud.dataset.rosterVisible)===window.__TTTC_STATE__().metrics.count;},[player,opponent],{timeout:60000});
  await page.click('#compareModels');await matchup(personal,sha);
  assert.equal(await page.locator('#avatarScope').inputValue(),'compare');
  assert.equal((await page.evaluate(()=>window.__TTTC_STATE__().metrics)).runtime,before.runtime);
  await page.screenshot({path:'avatar-evidence/model-a-vs-vanguard-combat.png'});
  await page.click('#swapModels');await matchup(sha,personal);
  await page.screenshot({path:'avatar-evidence/vanguard-vs-model-a-combat.png'});
  await page.selectOption('#modelAVariant','base');await page.click('#selectModelA');
  await page.waitForFunction(h=>document.querySelector('#avatarLiveStatus')?.dataset.modelHash===h,baseHash,{timeout:60000});
  assert.equal(await page.locator('#avatarScope').inputValue(),'player');
  await page.click('#restoreAvatar');await page.waitForFunction(()=>document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Model A · Hadxian',{},{timeout:60000});
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'?models=compare&diagnostics=1');
  await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:60000});await matchup(personal,sha);
  await page.locator('#fighterVisualPanel').evaluate(e=>e.open=false);
  await page.screenshot({path:'avatar-evidence/model-a-vanguard-mobile.png'});
  assert.ok((await page.evaluate(()=>window.__TTTC_STATE__().metrics)).finite);
  await page.goto(base+'?models=compare&review=1&diagnostics=1');
  await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:60000});await matchup(personal,sha);
  assert.equal(await page.locator('#crowdCount').inputValue(),'1');assert.equal(await page.locator('#ai').inputValue(),'idle');assert.equal(await page.locator('#referee').isChecked(),false);
  await page.locator('#play').click();await page.waitForFunction(()=>window.__TTTC_STATE__?.().metrics?.ticks>8);
  await page.locator('#play').click();await page.screenshot({path:'avatar-evidence/model-a-vanguard-clear-guard.png'});
  const state=()=>page.evaluate(()=>window.__TTTC_STATE__());
  await page.selectOption('#camera','fixed');const fixed=await state();assert.ok(fixed.framed&&fixed.cameraFocusPoints===34);await page.locator('#view').screenshot({path:'avatar-evidence/model-a-vanguard-fixed-mobile.png'});
  await page.selectOption('#camera','firstperson');const pov=await state();assert.equal(pov.cameraMode,'firstperson');assert.ok(pov.cameraFov>70);assert.ok(Math.hypot(...pov.cameraPosition.map((v,i)=>v-pov.headPosition[i]))<.30);await page.locator('#view').screenshot({path:'avatar-evidence/hadxian-pov-vanguard-mobile.png'});
  await page.click('#swapModels');await matchup(sha,personal);const swapped=await state();assert.equal(swapped.cameraMode,'firstperson');assert.ok(Math.hypot(...swapped.cameraPosition.map((v,i)=>v-swapped.headPosition[i]))<.30);await page.locator('#view').screenshot({path:'avatar-evidence/vanguard-pov-hadxian-mobile.png'});await page.selectOption('#camera','arcade');assert.equal((await state()).cameraFov,48);

 }
 assert.deepEqual(errors,[]);console.log('Vanguard asset, native animation selection, Model A player skin, two-model combat matchup, swap and restore passed; visual deformation review still required.');
}finally{await browser.close();}
