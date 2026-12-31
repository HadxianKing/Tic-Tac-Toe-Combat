// LOOK-022 review: every style's sculpted look in the Customize preview at phone size (full body and the
// Face close-up), then a 21-fighter crowd for a frame-rate check. QUERY adds to the page address, so the
// workflow records the same build with ?noSculpt=1 (before) and without (after). Never deploys.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/sculpt-roster',port=process.env.PORT||'4173',query=process.env.QUERY||'';await fs.mkdir(out,{recursive:true});
const STYLES=['classic','boxer','muay-thai','kickboxer','bjj','wrestler','topknot','undercut','chinstrap','mustache'];
const SKIP_CROWD=!!process.env.SKIP_CROWD;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|WebGLProgram|VALIDATE_STATUS|ERROR: 0:/.test(m.text()))errors.push('shader: '+m.text().slice(0,3000));});
 await page.goto('http://127.0.0.1:'+port+'/?diagnostics=1'+query);
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4,{},{timeout:60000});
 const sel=page.locator('.rosterCard[data-slot="1"] select').first();
 for(const style of STYLES){
  await sel.selectOption(style);
  await page.locator('.rosterCard[data-slot="1"] .rosterName').click({position:{x:4,y:6}});
  await page.waitForFunction(s=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.skin===s&&st.dataset.slot==='1'&&!!st.dataset.identity;},style,{timeout:60000}).catch(async e=>{console.log('preview status:',await page.locator('#rosterPreviewStatus').evaluate(st=>JSON.stringify({text:st.textContent,...st.dataset})));throw e;});
  await page.waitForTimeout(1500);await page.locator('#rosterPreviewView').evaluate(e=>e.scrollIntoView({block:'center'}));await page.waitForTimeout(300);
  await page.locator('#rosterPreviewView').screenshot({path:`${out}/${style}-body.png`});
  await page.locator('#rosterFace').click();await page.waitForTimeout(500);await page.locator('#rosterPreviewView').evaluate(e=>e.scrollIntoView({block:'center'}));
  await page.locator('#rosterPreviewView').screenshot({path:`${out}/${style}-face.png`});
  await page.locator('#rosterSide').click();await page.waitForTimeout(400);await page.locator('#rosterPreviewView').screenshot({path:`${out}/${style}-face-side.png`});
  await page.locator('#rosterFace').click();log.push(style);
 }
 if(SKIP_CROWD){await fs.writeFile(out+'/log.json',JSON.stringify({log,errors},null,1));if(errors.some(e=>e.startsWith('shader')))throw Error('shader failed: '+errors.join(' | '));console.log('Recorded '+log.length+' styles to '+out);}else{
 await page.locator('#rosterPanel').evaluate(d=>d.close());
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:'10 v 11 · 21 · random opponents',exact:true}).click();
 await page.waitForFunction(()=>(window.__TTTC_STATE__().metrics.skins||[]).length===21&&window.__TTTC_STATE__().ready,{},{timeout:120000});
 await page.locator('#play').click().catch(()=>{});await page.waitForTimeout(6000);
 const fps=await page.evaluate(()=>new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<4000)requestAnimationFrame(f);else r(n/4);};requestAnimationFrame(f);}));
 await page.locator('#view').screenshot({path:`${out}/crowd.png`}).catch(()=>{});
 await fs.writeFile(out+'/log.json',JSON.stringify({log,errors,fps},null,1));
 if(errors.some(e=>e.startsWith('shader')))throw Error('shader failed: '+errors.join(' | '));
 console.log('Sculpt roster recording saved to '+out+': '+log.length+' styles, '+Math.round(fps)+' fps with 21 fighters in software rendering'+(errors.length?' · page errors: '+errors.join(' | '):''));
}
}finally{await browser.close();}
