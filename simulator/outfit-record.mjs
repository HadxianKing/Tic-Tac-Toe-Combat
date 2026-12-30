// LOOK-015 review: front and back pictures of every fighting style's outfit in the
// Customize preview, at phone size. OUT and PORT pick the folder and the served build,
// so the workflow can record the base build (before) and this branch (after). Never deploys.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/outfit-record',port=process.env.PORT||'4173';await fs.mkdir(out,{recursive:true});
const STYLES=['classic','boxer','muay-thai','kickboxer','bjj','wrestler','topknot','undercut','chinstrap','mustache'];
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|WebGLProgram|VALIDATE_STATUS/.test(m.text()))errors.push('shader: '+m.text().slice(0,1500));});
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.locator('#countRows .countCustom').first().click();
 await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length>=2,{},{timeout:60000});
 // LOOK-019: your own fighter first, close up front, back and side, for the gloves.
 await page.locator('.rosterCard[data-slot="0"] .rosterName').click();
 await page.waitForFunction(()=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.slot==='0'&&!!st.dataset.identity;},{},{timeout:60000});
 await page.waitForTimeout(1500);await page.locator('#rosterPreviewView').scrollIntoViewIfNeeded();await page.locator('#rosterZoom').click();
 for(const [view,btn] of [['front','#rosterFront'],['back','#rosterBack'],['side','#rosterSide']]){await page.locator(btn).click();await page.waitForTimeout(250);await page.locator('#rosterPreviewView').screenshot({path:`${out}/player-close-${view}.png`});log.push('player-'+view);}
 await page.locator('#rosterZoom').click();
 const sel=page.locator('.rosterCard[data-slot="1"] select').first();
 for(const style of STYLES){
  await sel.selectOption(style);
  await page.waitForFunction(s=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.skin===s&&!!st.dataset.identity;},style,{timeout:60000});
  await page.locator('#rosterPreviewView').scrollIntoViewIfNeeded();
  for(const [view,btn] of [['front','#rosterFront'],['back','#rosterBack']]){await page.locator(btn).click();await page.waitForTimeout(250);await page.locator('#rosterPreviewView').screenshot({path:`${out}/${style}-${view}.png`});log.push(style+'-'+view);}
  await page.locator('#rosterZoom').click();
  for(const [view,btn] of [['front','#rosterFront'],['back','#rosterBack'],['side','#rosterSide']]){await page.locator(btn).click();await page.waitForTimeout(250);await page.locator('#rosterPreviewView').screenshot({path:`${out}/${style}-close-${view}.png`});}
  await page.locator('#rosterZoom').click();
 }
 await fs.writeFile(out+'/log.json',JSON.stringify({log,errors},null,1));
 if(errors.some(e=>e.startsWith('shader')))throw Error('outfit shader failed: '+errors.join(' | '));
 console.log('Outfit recording saved to '+out+': '+log.length+' views'+(errors.length?' · page errors: '+errors.join(' | '):''));
}finally{await browser.close();}
