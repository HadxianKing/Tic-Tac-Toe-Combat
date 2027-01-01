// PERF-003/004 look check: an opponent with the full body, the half body and the quarter body (with their
// baked paint), seen from 2.5 m, 6 m and 10 m, plus the 21-fighter game view with every body full and with the
// lighter bodies chosen by distance. Writes JPEGs to OUT. Never deploys.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/speed/look',base=process.env.BASE||'http://127.0.0.1:4173/';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const save=async(name,url)=>{if(!url)return;await fs.writeFile(`${out}/${name}.jpg`,Buffer.from(url.split(',')[1],'base64'));};
try{
 for(const [size,n] of [['1 v 1 · 2',2],['10 v 11 · 21',21]]){
  const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  await page.goto(base+'?diagnostics=1&perf=1&res=fixed'+(process.env.QUERY||''));
  await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_PERF__,{},{timeout:180000});
  await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
  await page.getByRole('button',{name:size+' · random opponents',exact:true}).click();
  await page.waitForFunction(n=>(window.__TTTC_STATE__().metrics?.skins||[]).length===n&&window.__TTTC_STATE__().ready,n,{timeout:180000});
  await page.locator('#gameMode').selectOption('watch');await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:180000});
  if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.locator('#play').click().catch(()=>{});
  await page.waitForTimeout(n>2?5000:2500);await page.locator('#stop').click().catch(()=>{});await page.waitForTimeout(800);
  if(n===2){
   for(const [dist,tag] of [[2.5,'2.5m'],[6,'6m'],[10,'10m']])for(const level of [0,1,2]){
    const url=await page.evaluate(([d,l])=>{__TTTC_PERF__.forceLod(l);return __TTTC_PERF__.snapshot(1,30,d,1.45,d>5?1.0:1.25);},[dist,level]);await save(`opponent-${tag}-level${level}`,url);}
   for(const level of [0,2]){const url=await page.evaluate(l=>{__TTTC_PERF__.forceLod(l);return __TTTC_PERF__.snapshot(1,30,1.1,1.68,1.62);},level);await save(`opponent-face-level${level}`,url);}
  }else{
   await page.evaluate(()=>__TTTC_PERF__.forceLod(null));await page.locator('#play').click().catch(()=>{});await page.waitForTimeout(400);await page.locator('#stop').click().catch(()=>{});await page.waitForTimeout(500);
   await save('crowd-lighter-by-distance',await page.evaluate(()=>__TTTC_PERF__.frame()));
   await save('crowd-all-full',await page.evaluate(()=>{__TTTC_PERF__.forceLod(0);return __TTTC_PERF__.frame();}));
  }
  await page.close();
 }
 console.log('Look pictures saved to '+out);
}finally{await browser.close();}
