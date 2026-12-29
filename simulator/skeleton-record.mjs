// Play the built game in a real browser and record the fighter body from
// fixed angles: guard, jab, cross, kicks. Writes stills and videos to
// avatar-evidence/skeleton-record. Needs `npm run preview -- --port 4173`.
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
const out='avatar-evidence/skeleton-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[];const note=(m)=>{log.push(m);console.log(m);};
try{
 for(const rig of (process.env.TTTC_RIGS||'likeness,blocks').split(',')){
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,recordVideo:{dir:out+'/video-'+rig,size:{width:1280,height:720}}});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1&rig='+rig);
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&Number(document.querySelector('#avatarLiveStatus')?.dataset.rosterVisible)>0,{},{timeout:90000});
   if(await page.locator('#matchTeams').isChecked())await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});
   await page.selectOption('#crowdCount','1');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.count===2,{},{timeout:60000});
   await page.waitForFunction(()=>Number(document.querySelector('#avatarLiveStatus')?.dataset.rosterVisible)===2,{},{timeout:60000});
   if(await page.locator('#referee').isChecked())await page.locator('#referee').uncheck();
   await page.selectOption('#ai','idle');await page.selectOption('#camera','orbit');
   // Hide the side panels so the stage fills the frame.
   await page.addStyleTag({content:'#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:5}#view{width:100vw!important;height:100vh!important}#view canvas{width:100vw!important;height:100vh!important}'}).catch(()=>{});
   await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
   if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());
   const status=await page.locator('#avatarLiveStatus').textContent();note(rig+': '+status);
   for(const [view,az,dist,height] of [['front',20,3.2,1.3],['side',90,3.0,1.15],['three-quarter',45,3.0,1.25],['rear-side',140,3.0,1.25]]){
    await page.evaluate(([az,dist,height])=>{clearInterval(window.__recView);window.__recView=setInterval(()=>window.__TTTC_VIEW__(az,dist,height),30);},[az,dist,height]);
    await page.waitForTimeout(2500);await page.screenshot({path:`${out}/${rig}-${view}-guard.png`});
    for(const id of ['jab','cross','leadKick','rearKick']){
     const ok=await page.evaluate(async id=>{const b=document.getElementById(id);if(!b||b.disabled)return false;const o={button:0,pointerId:1,pointerType:'mouse',bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));await new Promise(r=>setTimeout(r,90));b.dispatchEvent(new PointerEvent('pointerup',o));return true;},id);if(!ok){note(`${rig} ${view}: ${id} not available`);continue;}
    await page.waitForTimeout(id.includes('Kick')?260:150);await page.screenshot({path:`${out}/${rig}-${view}-${id}.png`});await page.waitForTimeout(1100);
    }
   }
   // Grappling: a grappler opponent takes the fighter down; stills every
   // 1.5 s through the ground positions and the way back up (GRP review).
   if(process.env.TTTC_GRAPPLE!=='0'){
    await page.selectOption('#ai','grappler').catch(e=>note(rig+' grappler mode: '+e.message));
    for(const [view,az,dist,height] of [['side',90,3.2,1.0],['three-quarter',40,3.2,1.1]]){
     await page.evaluate(([az,dist,height])=>{clearInterval(window.__recView);window.__recView=setInterval(()=>window.__TTTC_VIEW__(az,dist,height),30);},[az,dist,height]);
     for(let k=0;k<12;k++){await page.waitForTimeout(1500);const m=await page.evaluate(()=>{const s=window.__TTTC_STATE__?.();return JSON.stringify(s?.metrics?.grapple??s?.metrics?.ground??null)?.slice(0,120);});note(`${rig} grapple ${view} ${k}: ${m}`);await page.screenshot({path:`${out}/${rig}-grapple-${view}-${String(k).padStart(2,'0')}.png`});}
    }
   }
   note(rig+' errors: '+(errors.join(' | ')||'none'));
  }finally{await context.close();}
 }
}finally{await browser.close();await fs.writeFile(out+'/log.txt',log.join('\n')+'\n');}
