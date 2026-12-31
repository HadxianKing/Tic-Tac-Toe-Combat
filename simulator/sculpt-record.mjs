// SCULPT-001 review: the owner's fighter in the Customize preview (front, side, back, face) and in a
// match, at phone size. QUERY adds to the page address: the workflow records ?noKing=1 (before) too.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/sculpt',port=process.env.PORT||'4173',query=process.env.QUERY||'';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|WebGLProgram|VALIDATE_STATUS|ERROR: 0:/.test(m.text()))errors.push('shader: '+m.text().slice(0,3000));});
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1'+query);
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:'1 v 1 · 2 · customize',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===2,{},{timeout:60000});
 await page.locator('.rosterCard[data-slot="0"] .rosterName').click();
 // The You card's name opens the name form (U08); close it to look at the preview.
 await page.waitForTimeout(500);if(await page.locator('#namePanel').evaluate(d=>d.open))await page.locator('#closePlayerName').click();
 await page.waitForFunction(()=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.slot==='0'&&!!st.dataset.identity;},{},{timeout:60000});
 await page.waitForTimeout(3500);await page.locator('#rosterPreviewView').scrollIntoViewIfNeeded();
 for(const [view,btn] of [['front','#rosterFront'],['side','#rosterSide'],['back','#rosterBack']]){await page.locator(btn).click();await page.waitForTimeout(500);await page.locator('#rosterPreviewView').screenshot({path:`${out}/you-${view}.png`});log.push(view);}
 // Face close-up: the Face button where this build has it, otherwise Zoom in.
 const faceBtn=(await page.locator('#rosterFace').count())?'#rosterFace':'#rosterZoom';await page.locator(faceBtn).click();await page.waitForTimeout(500);
 for(const [view,btn] of [['front','#rosterFront'],['side','#rosterSide']]){await page.locator(btn).click();await page.waitForTimeout(500);await page.locator('#rosterPreviewView').screenshot({path:`${out}/you-face-${view}.png`});log.push('face-'+view);}
 await page.locator(faceBtn).click();
 await page.locator('#applyRoster').click();await page.waitForTimeout(800);
 await page.locator('#play').click();await page.waitForTimeout(4000);await page.locator('#view').screenshot({path:`${out}/match.png`});log.push('match');
 const fps=await page.evaluate(()=>new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(n/3);};requestAnimationFrame(f);}));
 await fs.writeFile(out+'/log.json',JSON.stringify({log,errors,fps},null,1));
 if(errors.some(e=>e.startsWith('shader')))throw Error('shader failed: '+errors.join(' | '));
 console.log('Sculpt recording saved to '+out+': '+log.length+' views, '+Math.round(fps)+' fps in software rendering'+(errors.length?' · page errors: '+errors.join(' | '):''));
}finally{await browser.close();}
