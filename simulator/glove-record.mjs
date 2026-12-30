// LOOK-020 review: close-ups of the gloves in the Customize preview at phone size, with Teams on
// (you and a Team 1 fighter, a Team 2 fighter) and with Teams off. OUT and PORT pick the folder and
// the served build, so the workflow can record the base build (before) and this branch (after). Never deploys.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/glove-record',port=process.env.PORT||'4173';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|WebGLProgram|VALIDATE_STATUS/.test(m.text()))errors.push('shader: '+m.text().slice(0,1500));});
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});
 async function open(teams){
  if(await page.locator('#rosterPanel').evaluate(d=>d.open))await page.locator('#rosterPanel').evaluate(d=>d.close());
  await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
  if(await page.locator('#matchTeams').isChecked()!==teams){await page.locator('#matchTeams').click();await page.waitForFunction(w=>document.querySelector('#matchTeams').checked===w,teams);}
  await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4,{},{timeout:60000});
 }
 async function shoot(slot,label){
  await page.locator(`.rosterCard[data-slot="${slot}"] .rosterName`).click();
  await page.waitForFunction(s=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.slot===String(s)&&!!st.dataset.identity;},slot,{timeout:60000});
  await page.waitForTimeout(1200);await page.locator('#rosterPreviewView').scrollIntoViewIfNeeded();await page.locator('#rosterZoom').click();
  for(const [view,btn] of [['front','#rosterFront'],['side','#rosterSide']]){await page.locator(btn).click();await page.waitForTimeout(300);await page.locator('#rosterPreviewView').screenshot({path:`${out}/${label}-${view}.png`});log.push(label+'-'+view);}
 }
 await open(true);await shoot(0,'teams-you');await shoot(2,'teams-green');await shoot(1,'teams-red');
 await open(false);await shoot(0,'solo-you');await shoot(1,'solo-opponent');
 await fs.writeFile(out+'/log.json',JSON.stringify({log,errors},null,1));
 if(errors.some(e=>e.startsWith('shader')))throw Error('shader failed: '+errors.join(' | '));
 console.log('Glove recording saved to '+out+': '+log.length+' views'+(errors.length?' · page errors: '+errors.join(' | '):''));
}finally{await browser.close();}
