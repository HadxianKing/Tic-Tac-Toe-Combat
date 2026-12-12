import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out='avatar-evidence';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 for(const [label,count] of [['duel','1'],['crowd','5']]){
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,recordVideo:{dir:out,size:{width:844,height:390}}});const page=await context.newPage(),errors=[],events=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&document.querySelector('#avatarStatus')?.textContent.includes('1/1 visible'),{},{timeout:60000});
   await page.locator('#matchTeams').uncheck();await page.selectOption('#crowdCount',count);await page.waitForFunction(c=>window.__TTTC_STATE__?.().ready&&!!window.__TTTC_STATE__().metrics.crowd===(c!=='1'),count,{timeout:30000});
   await page.waitForFunction(()=>document.querySelector('#avatarStatus').textContent.includes('1/1 visible'));
   assert.equal(await page.locator('#avatarScope').inputValue(),'player');
   const sample=async(action)=>events.push({action,ms:Date.now(),state:await page.evaluate(()=>window.__TTTC_STATE__())});
   await sample('start');if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.locator('#play').click();
   for(const id of ['jab','cross','leadHook','rearHook','leadKick','rearKick','clinch']){await page.locator('#'+id).tap();await page.waitForTimeout(700);await sample(id);}
   await page.screenshot({path:out+'/'+label+'.png'});assert.equal(errors.length,0,errors.join('\n'));await fs.writeFile(out+'/'+label+'.json',JSON.stringify(events,null,2));
  }finally{await context.close();}
 }
}finally{await browser.close();}
