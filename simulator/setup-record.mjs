// SETUP-001 review: a phone-size picture of the match setup with the Opponent's Style and Opponent skin menus. Never deploys.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/setup',port=process.env.PORT||'4173';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});await page.waitForTimeout(1500);
 await page.locator('#play').click().catch(()=>{});await page.waitForTimeout(2500);await page.screenshot({path:out+'/arena.png'});
 const ai=page.locator('label:has(#ai)');await ai.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/opponent-style.png'});
 const skin=page.locator('label:has(#blueSkin)');await page.locator('#skinPanel').evaluate(e=>e.open=true).catch(()=>{});await skin.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/opponent-skin.png'});
 const info={ai:await page.locator('#ai').inputValue(),aiLabel:await ai.innerText(),blueSkin:await page.locator('#blueSkin').inputValue(),skins:await page.evaluate(()=>window.__TTTC_STATE__().metrics.skins)};
 await fs.writeFile(out+'/info.json',JSON.stringify(info,null,1));console.log(JSON.stringify(info));
}finally{await browser.close();}
