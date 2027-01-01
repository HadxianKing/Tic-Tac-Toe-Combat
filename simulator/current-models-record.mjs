// CURRENT-001 review: in Customize, open Hadxian King's builder, tap another face and build, tap Hadxian King again
// and save phone-size stills, so the before (older build) and after show which model comes back. Also notes whether
// the imported-models panel shows on a normal page. Never deploys anything. PORT picks the build, OUT the folder.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const port=process.env.PORT||'4173',out=process.env.OUT||'avatar-evidence/current-models';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const facts={},errors=[];let page;
try{
 page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1');await page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:/^1 v 2 · 3.*customize$/}).first().click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open);
 await page.locator('#rosterCustomizeLook').click();
 const settled=async want=>{await page.waitForFunction(w=>{const s=document.getElementById('lookPreviewStatus');return !!s.dataset.identity&&(!w||s.dataset.skin?.startsWith(w)||s.dataset.skin===w);},want,{timeout:60000});await page.waitForTimeout(900);return page.evaluate(()=>({skin:document.getElementById('lookPreviewStatus').dataset.skin,identity:document.getElementById('lookPreviewStatus').dataset.identity}));};
 facts.opened=await settled();await page.screenshot({path:out+'/1-open-hadxian.png'});
 await page.locator('.lookOpt',{hasText:'Boxer'}).first().click();facts.boxer=await settled('you:');await page.screenshot({path:out+'/2-tapped-boxer.png'});
 await page.locator('.lookOpt',{hasText:'Hadxian King'}).click();await page.waitForTimeout(400);facts.back=await settled();await page.screenshot({path:out+'/3-back-to-hadxian.png'});
 await page.locator('#lookFace').click();await page.waitForTimeout(900);await page.screenshot({path:out+'/4-back-to-hadxian-face.png'});
 await page.goto('http://127.0.0.1:'+port+'/');await page.waitForTimeout(6000);facts.importedPanelShows=await page.locator('#fighterVisualPanel').isVisible();
 facts.errors=errors;await fs.writeFile(out+'/facts.json',JSON.stringify(facts,null,1));console.log(out+': '+JSON.stringify(facts));
}catch(e){try{await page?.screenshot({path:out+'/failure.png'});await fs.writeFile(out+'/failure.json',JSON.stringify({why:String(e),facts,errors},null,1));}catch{}throw e;}finally{await browser.close();}
