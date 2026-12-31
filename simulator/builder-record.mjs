// BUILD-004 review: plays the builder branch in headless Chrome at phone size and saves stills of Customize matchup
// (★ You, Customize beside every picker), the builder on Hadxian King, one part changed, four Random fighters, an
// edited Boxer, a fight with the built look and the name check. Never deploys anything and never touches the live game.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out='avatar-evidence/builder-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const facts={looks:[]},errors=[],shaderErrors=[];const fail=m=>{throw new Error(m);};let page;
try{
 page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{const t=m.text();if(/shader|webgl|glsl/i.test(t)&&m.type()==='error')shaderErrors.push(t.slice(0,400));});
 await page.goto('http://127.0.0.1:4173/?diagnostics=1&clock=20');
 const ready=()=>page.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});await ready();
 await page.waitForFunction(()=>/ready/i.test(document.getElementById('avatarStatus')?.textContent??'')||document.getElementById('avatarLiveStatus')?.dataset.avatarIdentity,{},{timeout:120000}).catch(()=>{});
 // Customize matchup: the You card and a Customize button beside every picker.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 await page.getByRole('button',{name:/^1 v 2 · 3.*customize$/}).first().click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open);
 facts.card=(await page.locator('.rosterCard[data-slot="0"] .rosterName').textContent()).trim();if(!facts.card.startsWith('★ You'))fail('You card header: '+facts.card);
 facts.customizeButtons=await page.locator('.rosterCard .lookCustomize').count();if(facts.customizeButtons!==3)fail('Customize buttons: '+facts.customizeButtons);
 await page.locator('.rosterCard[data-slot="0"]').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/01-customize-matchup.png'});
 facts.celebrationLabel=await page.locator('.rosterCard[data-slot="0"] .rosterCelebration option').first().textContent();if(/^Style celebration$/.test(facts.celebrationLabel))fail('celebration picker still says Style celebration');
 await page.waitForTimeout(1500);await page.screenshot({path:out+'/01b-card-celebration.png'});await page.waitForTimeout(700);await page.screenshot({path:out+'/01c-card-celebration.png'});
 const settled=async()=>{await page.waitForFunction(()=>{const p=document.getElementById('lookPanel'),s=document.getElementById('lookPreviewStatus');return p.open&&s.dataset.skin===p.dataset.previewId&&!!s.dataset.identity;},{},{timeout:60000});await page.waitForTimeout(700);};
 const shot=async name=>{await settled();await page.screenshot({path:out+'/'+name+'.png'});const look=await page.evaluate(()=>({id:document.getElementById('lookPanel').dataset.lookId,step:document.getElementById('lookPanel').dataset.step,identity:document.getElementById('lookPreviewStatus').dataset.identity}));facts.looks.push({name,...look});return look;};
 // Builder on Hadxian King, as he is.
 await page.locator('#rosterCustomizeLook').click();await shot('02-builder-hadxian-default');
 // Change one thing: a mohawk on King.
 await page.locator('.lookStep',{hasText:'Haircut'}).click();await page.locator('.lookOpt',{hasText:'Mohawk'}).click();await shot('03-king-mohawk');
 await page.locator('#lookFace').click();await page.waitForTimeout(600);await page.screenshot({path:out+'/04-king-mohawk-face.png'});await page.locator('#lookFace').click();
 // Steps: skin and outfit.
 await page.locator('.lookStep',{hasText:'Skin tone'}).click();await shot('05-step-skin');
 await page.locator('.lookStep',{hasText:'Outfit'}).first().click();await page.locator('.lookOpt',{hasText:'Muay Thai shorts'}).click();await shot('06-step-outfit-thai');
 // Four Random fighters.
 for(let k=1;k<=4;k++){await page.locator('#lookRandom').click();await shot('07-random-'+k);await page.locator('#lookFace').click();await page.waitForTimeout(600);await page.screenshot({path:out+'/07-random-'+k+'-face.png'});await page.locator('#lookFace').click();}
 // Default puts King back.
 await page.locator('#lookDefault').click();const back=await shot('08-default-again');if(back.identity!=='Model A · Hadxian')fail('Default should preview his own sculpt, got '+back.identity);
 // Save a random look for You and play it.
 await page.locator('#lookRandom').click();const saved=await shot('09-random-to-save');await page.locator('#lookSave').click();await page.waitForFunction(()=>!document.querySelector('#lookPanel').open);
 facts.savedLook=saved.id;facts.stored=await page.evaluate(()=>localStorage.getItem('tttc-fighter-looks-v1'));if(!facts.stored||!facts.stored.includes(saved.id))fail('look not saved');
 await page.waitForTimeout(1500);await page.screenshot({path:out+'/10-customize-with-saved-look.png'});
 // Fighter 2 as a Boxer, customized: gold shorts.
 await page.getByLabel('Fighter 2 appearance',{exact:true}).selectOption('boxer');await page.locator('.rosterCard[data-slot="1"] .lookCustomize').click();
 await shot('11-builder-boxer');await page.locator('.lookStep',{hasText:'Outfit colour'}).click();await page.locator('#lookOptions .lookOpt').nth(3).click();await shot('12-boxer-edited');
 await page.locator('#lookSave').click();await page.waitForFunction(()=>!document.querySelector('#lookPanel').open);await page.waitForTimeout(1500);await page.screenshot({path:out+'/13-customize-boxer-edited.png'});
 await page.locator('#applyRoster').click();await ready();
 facts.matchSkins=await page.evaluate(()=>window.__TTTC_STATE__().metrics?.skins);if(!String(facts.matchSkins?.[0]).startsWith('you:1.')||!String(facts.matchSkins?.[1]).startsWith('you:1.boxer.'))fail('match skins '+JSON.stringify(facts.matchSkins));
 await page.locator('#play').click();await page.waitForTimeout(3500);await page.locator('#stage').screenshot({path:out+'/14-fight-built-looks.png'});await page.locator('#stop').click();
 // Name check: an offensive fight name is refused with a short message.
 await page.locator('#playerNameButton').click();await page.waitForFunction(()=>document.querySelector('#namePanel').open);await page.locator('#playerFight').fill('f u c k face');await page.locator('#savePlayerName').click();
 await page.waitForTimeout(300);facts.nameError=await page.locator('#playerNameError').textContent();if(!/another name/.test(facts.nameError??''))fail('offensive name accepted: '+facts.nameError);
 await page.screenshot({path:out+'/15-name-refused.png'});await page.locator('#closePlayerName').click();
 facts.errors=errors;facts.shaderErrors=shaderErrors;if(errors.length)fail('page errors: '+errors.join(' | '));if(shaderErrors.length)fail('shader errors: '+shaderErrors.join(' | '));
 await fs.writeFile(out+'/facts.json',JSON.stringify(facts,null,1));console.log('Builder recording saved: '+JSON.stringify(facts));
}catch(e){try{await page?.screenshot({path:out+'/failure.png'});await fs.writeFile(out+'/failure.json',JSON.stringify({why:String(e),facts,errors,shaderErrors},null,1));}catch{}throw e;}finally{await browser.close();}
