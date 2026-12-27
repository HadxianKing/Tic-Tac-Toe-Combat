// Self-review pass: play the build at a phone's screen size with the game's
// own Arcade and Ref cam views, and save stills plus the fight state at each
// one, so bodies through each other or the mat and odd limbs can be found.
// Writes avatar-evidence/skeleton-record/review. Needs `npm run preview -- --port 4173`.
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
const out='avatar-evidence/skeleton-record/review';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[];const note=(m)=>{log.push(m);console.log(m);};
const scenarios=(process.env.TTTC_REVIEW||'watch:profile:arcade:50,watch:profile:referee:50,play:grappler:arcade:40,play:grappler:referee:40,play:ground-pound:arcade:40,play:profile:referee:40,play:clinch-attacker:arcade:30').split(',').map(s=>s.split(':'));
try{
 for(const [mode,ai,cam,secs] of scenarios){
  const name=`${mode}-${ai}-${cam}`;
  const context=await browser.newContext({viewport:{width:440,height:956},deviceScaleFactor:2,isMobile:true,hasTouch:true});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1&rig=likeness');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:90000});
   await page.selectOption('#gameMode',mode).catch(e=>note(name+' mode: '+e.message));
   await page.selectOption('#crowdCount','1').catch(()=>{});
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:60000});
   if(!(await page.locator('#referee').isChecked().catch(()=>true)))await page.locator('#referee').check().catch(()=>{});
   await page.selectOption('#ai',ai).catch(e=>note(name+' ai: '+e.message));
   await page.selectOption('#camera',cam).catch(e=>note(name+' camera: '+e.message));
   if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());
   await page.locator('#view').scrollIntoViewIfNeeded().catch(()=>{});
   const n=Math.round(Number(secs)/1.25);
   for(let k=0;k<n;k++){
    await page.waitForTimeout(1250);
    const st=await page.evaluate(()=>{const s=window.__TTTC_STATE__?.(),m=s?.metrics??{};const pick=(o,keys)=>Object.fromEntries(keys.filter(x=>o&&o[x]!==undefined).map(x=>[x,o[x]]));
     return JSON.stringify({g:m.grapple?pick(m.grapple,['active','top','stage','advanced']):null,a:m.action?pick(m.action,['mode','punch']):null,down:m.down??m.knockdowns??m.arenaEvents?.knockdowns,msg:document.querySelector('#status,#arenaStatus,#hud')?.textContent?.slice(0,60)});});
    const file=`${name}-${String(k).padStart(2,'0')}.jpg`;const box=await page.locator('#view').boundingBox();
    await page.screenshot({path:`${out}/${file}`,type:'jpeg',quality:70,clip:box??undefined});note(`${file} ${st}`);
   }
   note(name+' errors: '+(errors.join(' | ')||'none'));
  }finally{await context.close();}
 }
}finally{await browser.close();await fs.writeFile(out+'/log.txt',log.join('\n')+'\n');}
