import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
// SCULPT-001: the default fighter is the owner's sculpted model, so the expected hash is that file's own hash
const kingHash=createHash('sha256').update(await fs.readFile(new URL('./public/models/king-sculpt/king-sculpt.glb',import.meta.url))).digest('hex');
const out='avatar-evidence';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 for(const [label,count] of [['default-1v2','2'],['duel','1'],['crowd','5']]){
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,recordVideo:{dir:out,size:{width:844,height:390}}});const page=await context.newPage(),errors=[],events=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&document.querySelector('#avatarLiveStatus')?.dataset.rosterVisible==='3',{},{timeout:60000});
   assert.equal(await page.locator('#gameMode').inputValue(),'play');
   assert.equal(await page.locator('#crowdCount').inputValue(),'2');
   assert.equal(await page.locator('#matchTeams').isChecked(),true/* LOOK-013 (owner 12-30): Teams starts ticked */);
   const initial=await page.evaluate(()=>window.__TTTC_STATE__().metrics);
   assert.equal(initial.count,3);assert.deepEqual(initial.match.teams,[0,1,1]);
   assert.equal(await page.locator('#avatarScope').inputValue(),'roster');
   await page.waitForFunction(()=>document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Model A · Hadxian');
   assert.equal(await page.locator('#avatarLiveStatus').getAttribute('data-model-hash'),kingHash);
   if(label!=='default-1v2'){
    await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});
    await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&!window.__TTTC_STATE__().metrics.match.teams);
    await page.selectOption('#crowdCount',count);
    await page.waitForFunction(c=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.runtime==='unified-cannon'&&window.__TTTC_STATE__().metrics.count===Number(c)+1,count,{timeout:30000});
   }
   await page.waitForFunction(()=>Number(document.querySelector('#avatarLiveStatus').dataset.rosterVisible)===window.__TTTC_STATE__().metrics.count);
   assert.equal(await page.locator('#avatarScope').inputValue(),'roster');
   await page.waitForFunction(()=>document.querySelector('#avatarLiveStatus')?.dataset.avatarIdentity==='Model A · Hadxian');
   assert.equal(await page.locator('#avatarLiveStatus').getAttribute('data-model-hash'),kingHash);
   await page.locator('#referee').uncheck();await page.selectOption('#ai',label==='duel'?'idle':'hunt');
   const sample=async(action)=>events.push({action,ms:Date.now(),state:await page.evaluate(()=>window.__TTTC_STATE__())});
   await sample('start');if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.locator('#play').click();
   let attempted=0;
   for(const id of ['jab','cross','leadHook','rearHook','leadKick','rearKick','clinch']){const button=page.locator('#'+id);const caption=await button.textContent();if(!await button.isEnabled()){await sample(id+': unavailable ('+caption+')');continue;}try{if(id==='clinch'){/* CLN-001: clinch is a tap on the joystick knob */const b=await page.locator('#joystick').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(400);}else await button.tap({timeout:2500});attempted++;await page.waitForTimeout(700);await sample(id+': '+caption);}catch(e){if(await button.isEnabled())throw e;await sample(id+': became unavailable during transition');}}
   assert.ok(attempted>0,'No gameplay actions attempted');assert.ok(await page.evaluate(()=>window.__TTTC_STATE__().metrics.finite),'Non-finite combat state');assert.equal(Number(await page.locator('#avatarLiveStatus').getAttribute('data-roster-visible')),Number(count)+1,'Anatomical roster lost during play');
   assert.equal(await page.locator('#avatarLiveStatus').getAttribute('data-avatar-identity'),'Model A · Hadxian','Personal identity lost during play');
   await page.screenshot({path:out+'/'+label+'.png'});assert.equal(errors.length,0,errors.join('\n'));await fs.writeFile(out+'/'+label+'.json',JSON.stringify(events,null,2));
  }finally{await fs.writeFile(out+'/'+label+'-partial.json',JSON.stringify({events,errors},null,2));await context.close();}
 }
}finally{await browser.close();}
