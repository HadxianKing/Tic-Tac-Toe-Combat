// LOOK-021 review: face close-ups in the Customize preview at phone size. QUERY adds to the page
// address, so the workflow records the same build with ?noFaceDetail=1 (before) and without (after).
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out=process.env.OUT||'avatar-evidence/face-record',port=process.env.PORT||'4173',query=process.env.QUERY||'';await fs.mkdir(out,{recursive:true});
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
 const styles={1:'boxer',2:'muay-thai',3:'wrestler'};
 for(const [slot,style] of Object.entries(styles)){await page.locator(`.rosterCard[data-slot="${slot}"] select`).first().selectOption(style);}
 for(const [slot,label] of [[0,'you'],[1,'boxer'],[2,'muay-thai'],[3,'wrestler']]){
  await page.locator(`.rosterCard[data-slot="${slot}"] .rosterName`).click({position:{x:4,y:6}}); // clear of the name edit button
  await page.waitForFunction(s=>{const st=document.querySelector('#rosterPreviewStatus');return st.dataset.slot===String(s)&&!!st.dataset.identity;},slot,{timeout:60000}).catch(async e=>{console.log('preview status:',await page.locator('#rosterPreviewStatus').evaluate(st=>JSON.stringify({text:st.textContent,...st.dataset})),'errors:',errors.join(' | '));throw e;});
  await page.waitForTimeout(2500);
  await page.locator('#rosterFace').click();await page.waitForTimeout(400);
  for(const [view,btn] of [['three-quarter',null],['side','#rosterSide']]){if(btn)await page.locator(btn).click();await page.locator('#rosterPreviewView').evaluate(e=>e.scrollIntoView({block:'center'}));await page.waitForTimeout(400);await page.locator('#rosterPreviewView').screenshot({path:`${out}/${label}-face-${view}.png`});log.push(label+'-'+view);}
  await page.locator('#rosterFace').click();
 }
 await fs.writeFile(out+'/log.json',JSON.stringify({log,errors},null,1));
 if(errors.some(e=>e.startsWith('shader')))throw Error('shader failed: '+errors.join(' | '));
 console.log('Face recording saved to '+out+': '+log.length+' views'+(errors.length?' · page errors: '+errors.join(' | '):''));
}finally{await browser.close();}
