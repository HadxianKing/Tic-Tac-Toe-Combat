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
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Personal v1',{},{timeout:60000});
 const before=await page.evaluate(()=>window.__TTTC_STATE__().metrics);
 await page.locator('#fighterVisualPanel').evaluate(e=>e.open=true);
 if(bundled)await page.click('#selectVanguard');else await page.locator('#vanguardFile').setInputFiles(file);
 await page.waitForFunction(h=>document.querySelector('#avatarLiveStatus')?.dataset.modelHash===h,sha,{timeout:60000});
 assert.match(await page.locator('#avatarStatus').textContent(),/Vanguard: 1\/1 visible/);
 const after=await page.evaluate(()=>window.__TTTC_STATE__().metrics);
 assert.equal(after.runtime,before.runtime);assert.equal(after.count,before.count);assert.ok(after.finite);
 await fs.mkdir('avatar-evidence',{recursive:true});await page.screenshot({path:'avatar-evidence/vanguard-combat.png'});
 await page.click('#restoreAvatar');await page.waitForFunction(()=>document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Personal v1',{},{timeout:60000});
 assert.deepEqual(errors,[]);console.log('Vanguard asset import, native animation selection, combat overlay and restore passed; visual deformation review still required.');
}finally{await browser.close();}
