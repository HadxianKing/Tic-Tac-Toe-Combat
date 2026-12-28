// Self-review pass: play the build at a phone's screen size and, at each key
// moment (every strike, the clinch, each takedown and ground position, each
// knockdown and get-up), pause and take a still from every camera view the
// game offers, with the fight state. Writes avatar-evidence/skeleton-record/review.
// Needs `npm run preview -- --port 4173`.
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
const out='avatar-evidence/skeleton-record/review';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const CAMS=['arcade','referee','cinematic','fixed','orbit','firstperson'];
const moments=[];const log=[];const note=(m)=>{log.push(m);console.log(m);};
// scenario:mode:opponent[:escape] - escape holds Up whenever the player is on the bottom, so
// every stage of getting back up is reached.
const scenarios=(process.env.TTTC_REVIEW||'strikes:play:idle,positions:play:idle:force:1,positions1v2:play:idle:force:2,grapple:play:grappler,escape:play:grappler:escape,groundpound:play:ground-pound,mma:play:profile:escape,watch:watch:profile').split(',').map(s=>s.split(':'));
const state=page=>page.evaluate(()=>{const s=window.__TTTC_STATE__?.(),m=s?.metrics??{};const g=m.grapple;
 return {g:g?{active:g.active,top:g.top,stage:g.stage,advanced:g.advanced}:null,mode:m.action?.mode??null,punch:m.action?.punch??null,downs:m.arenaEvents?.knockdowns??null,takedowns:m.arenaEvents?.takedowns??null,msg:(document.getElementById('status')?.textContent??'').slice(0,80)};});
const keyOf=s=>[s.g?.active?s.g.stage+'/'+s.g.top:'standing',s.mode,s.downs,s.takedowns].join('|');
async function shoot(page,scn,label){
 const st=await state(page);const id=`${scn}-${String(moments.filter(m=>m.scenario===scn).length).padStart(2,'0')}`;
 const wasPlaying=await page.evaluate(()=>window.__TTTC_STATE__().playing);if(wasPlaying)await page.evaluate(()=>document.getElementById('play').click());
 const files={};
 for(const cam of CAMS){await page.selectOption('#camera',cam).catch(()=>{});await page.waitForTimeout(650);const box=await page.locator('#view').boundingBox();const f=`${id}-${cam}.jpg`;await page.screenshot({path:`${out}/${f}`,type:'jpeg',quality:72,clip:box??undefined});files[cam]=f;}
 await page.selectOption('#camera','arcade').catch(()=>{});
 if(wasPlaying)await page.evaluate(()=>document.getElementById('play').click());
 moments.push({scenario:scn,id,label,state:st,files});note(`${id} ${label} ${JSON.stringify(st)}`);
}
const press=(page,id)=>page.evaluate(async id=>{if(id==='clinch'){/* CLN-001: double tap the joystick knob */const j=document.getElementById('joystick'),r=j.getBoundingClientRect(),o={button:0,pointerType:'touch',bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2};if(document.getElementById('clinch').disabled)return false;for(let i=0;i<2;i++){j.dispatchEvent(new PointerEvent('pointerdown',{...o,pointerId:60+i}));await new Promise(r=>setTimeout(r,40));j.dispatchEvent(new PointerEvent('pointerup',{...o,pointerId:60+i}));await new Promise(r=>setTimeout(r,80));}return true;}const b=document.getElementById(id);if(!b||b.disabled||b.offsetParent===null)return false;const o={button:0,pointerId:1,pointerType:'touch',bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));await new Promise(r=>setTimeout(r,90));b.dispatchEvent(new PointerEvent('pointerup',o));return true;},id);
try{
 for(const [scn,mode,ai,flag,count] of scenarios){
  const context=await browser.newContext({viewport:{width:440,height:956},deviceScaleFactor:2,isMobile:true,hasTouch:true});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1&rig=likeness');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:90000});
   await page.selectOption('#gameMode',mode).catch(e=>note(scn+' mode: '+e.message));
   await page.selectOption('#crowdCount',count||'1').catch(()=>{});
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:60000});
   if(!(await page.locator('#referee').isChecked().catch(()=>true)))await page.locator('#referee').check().catch(()=>{});
   await page.selectOption('#ai',ai).catch(e=>note(scn+' ai: '+e.message));
   await page.selectOption('#camera','arcade').catch(()=>{});
   if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());
   await page.locator('#view').scrollIntoViewIfNeeded().catch(()=>{});
   await page.waitForTimeout(2500);
   if(scn==='strikes'){
    await shoot(page,scn,'guard');
    for(const [id,hold] of [['jab',170],['cross',190],['leadHook',200],['rearHook',210],['leadKick',280],['rearKick',300],['clinch',900]]){
     await page.waitForTimeout(900);const ok=await press(page,id);if(!ok){note(`${scn} ${id} not available`);continue;}
     await page.waitForTimeout(hold);await shoot(page,scn,id);await page.waitForTimeout(1200);
    }
   }else if(flag==='force'){
    // QA-001: take every ground position (and both half guard sides) through the
    // review-only switch, since a live opponent rarely reaches them all.
    // Walk in and let the review switch take the opponent down (an idle opponent never escapes, so every still shows the position it names).
    let down=false;for(let t=0;t<40&&!down;t++){await page.waitForTimeout(400);down=!!(await page.evaluate(()=>window.__TTTC_GROUND__?.(0,undefined,1,true)))&&!!(await state(page)).g?.active;}
    if(!down){note(scn+' no takedown reached');}
    else for(const [stage,adv,side,label] of [[0,null,1,'half guard, left leg trapped'],[0,null,-1,'half guard, right leg trapped'],[1,null,null,'turtle'],[2,null,null,'one knee'],[3,null,null,'rear body lock'],[4,'mount',null,'mount'],[4,'knee-on-belly',1,'knee on belly, left knee'],[4,'knee-on-belly',-1,'knee on belly, right knee'],[5,null,null,'back control']]){
     const ok=await page.evaluate(([a,b,c])=>window.__TTTC_GROUND__?.(a,b??undefined,c??undefined,true),[stage,adv,side]);if(!ok){note(scn+' could not set '+label);continue;}
     await page.waitForTimeout(1100);await shoot(page,scn,label);
     // Strikes from the top too: hands must land on the body, never inside it.
     const hit=label==='mount'?'leadHook':label.startsWith('knee on belly')||label.startsWith('half guard')?'jab':null;
     if(hit&&await press(page,hit)){await page.waitForTimeout(230);await shoot(page,scn,label+(hit==='leadHook'?' · lead elbow':' · lead ground strike'));}
     if(label==='mount'&&await press(page,'jab')){await page.waitForTimeout(230);await shoot(page,scn,'mount · lead punch');}
    }
    // Owner review 2026-12-28: the same positions with the player underneath.
    if(down)for(const [stage,adv,side,label] of [[0,null,1,'you under · half guard, left leg trapped'],[0,null,-1,'you under · half guard, right leg trapped'],[4,'mount',null,'you under · mount'],[4,'knee-on-belly',1,'you under · knee on belly, left knee'],[4,'knee-on-belly',-1,'you under · knee on belly, right knee']]){
     const ok=await page.evaluate(([a,b,c])=>window.__TTTC_GROUND__?.(a,b??undefined,c??undefined,false),[stage,adv,side]);if(!ok){note(scn+' could not set '+label);continue;}
     await page.waitForTimeout(1100);await shoot(page,scn,label);
    }
   }else{
    let last=keyOf(await state(page)),lastShot=Date.now(),holding=false;const end=Date.now()+Number(process.env.TTTC_REVIEW_SECONDS||110)*1000;await shoot(page,scn,'start');
    while(Date.now()<end&&moments.filter(m=>m.scenario===scn).length<14){
     await page.waitForTimeout(250);const s=await state(page),k=keyOf(s);
     const bottom=!!(s.g?.active&&s.g.top===1);if(flag==='escape'&&bottom!==holding){holding=bottom;if(holding)await page.keyboard.down('w');else await page.keyboard.up('w');}
     if(k!==last){last=k;await page.waitForTimeout(500);await shoot(page,scn,'change: '+k);lastShot=Date.now();}
     else if(Date.now()-lastShot>12000){await shoot(page,scn,'periodic: '+k);lastShot=Date.now();}
    }
   }
   note(scn+' errors: '+(errors.join(' | ')||'none'));
  }finally{await context.close();}
 }
}finally{await browser.close();await fs.writeFile(out+'/log.txt',log.join('\n')+'\n');await fs.writeFile(out+'/moments.json',JSON.stringify(moments,null,1));}
