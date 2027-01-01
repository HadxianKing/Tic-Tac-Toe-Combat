// DEF-005 review: play the built game in a real browser with the player pulling back (guard)
// against an attacking AI, and save stills of slips, rolls, parries and blocks from all six
// cameras, at desktop and phone size. Writes avatar-evidence/defense-record.
// Needs `npm run preview -- --port 4173`.
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
const out='avatar-evidence/defense-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const log=[];const note=m=>{log.push(m);console.log(m);};
const CAMERAS=['arcade','cinematic','fixed','orbit','referee','firstperson'];
const SIZES=[['desktop',{viewport:{width:1280,height:720},deviceScaleFactor:1}],['phone',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]];
try{
 for(const [size,opts] of SIZES){
  const context=await browser.newContext({...opts,recordVideo:{dir:out+'/video-'+size,size:opts.viewport}});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:4173/?diagnostics=1');
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&Number(document.querySelector('#avatarLiveStatus')?.dataset.rosterVisible)>0,{},{timeout:90000});
   if(await page.locator('#matchTeams').isChecked().catch(()=>false))await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});
   await page.selectOption('#crowdCount','1',{force:true});
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.count===2,{},{timeout:60000});
   if(await page.locator('#referee').isChecked().catch(()=>false))await page.locator('#referee').uncheck({force:true});
   // A boxer opponent throws punches and rarely clinches, so the defense gets to work.
   await page.selectOption('#blueSkin','boxer',{force:true}).catch(e=>note('boxer skin: '+e.message));
   await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.count===2,{},{timeout:60000});
   await page.selectOption('#ai','hunt',{force:true});
   if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());
   // CTL-010 / KICK-010: phone-size before and after of the controls: the joystick where it was, then halfway closer to the
   // left edge; then back and up on the stick, which turns the kick buttons into head kicks.
   if(size==='phone'){await page.locator('#controller').scrollIntoViewIfNeeded();await page.evaluate(()=>{document.getElementById('joystick').style.left='0px';});await page.waitForTimeout(150);
    const area=async()=>{const a=await page.locator('#controller').boundingBox(),b=await page.locator('#actions').boundingBox(),v=await page.locator('#view').boundingBox();const top=Math.max(0,v.y+v.height-120),bottom=Math.max(a.y+a.height,b.y+b.height)+6;return {x:0,y:top,width:390,height:Math.min(844,bottom)-top};};
    await page.screenshot({path:`${out}/phone-controls-before.png`,clip:await area()});await page.evaluate(()=>dispatchEvent(new Event('resize')));await page.waitForTimeout(300);await page.screenshot({path:`${out}/phone-controls-after.png`,clip:await area()});
    const kt=await context.newCDPSession(page);for(let k=0;k<3&&!(await page.evaluate(()=>window.__TTTC_STATE__().metrics.lockOn));k++){await page.waitForTimeout(300);}
    const s=await page.evaluate(()=>{const t=window.__TTTC_STATE__();return {az:t.azimuth,p:t.metrics.positions};}),p0=s.p[0],q0=s.p[1],dx=q0[0]-p0[0],dz=q0[2]-p0[2],c=Math.cos(s.az),sn=Math.sin(s.az),tx=Math.sign(dx*c-dz*sn)||1,jr=await page.locator('#joystick').boundingBox();
    await kt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:jr.x+jr.width*(.5-tx*.28),y:jr.y+jr.height*(.5-.28),id:97}]});await page.waitForTimeout(350);
    const label=await page.locator('#leadKick').textContent();await page.screenshot({path:`${out}/phone-controls-headkick.png`,clip:await area()});await kt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await kt.detach();
    note(`phone back and up: lead kick button reads "${label}"`);if(!/high kick/i.test(label))throw new Error('KICK-010 back and up did not make the kick a head kick: '+label);}
   // Pull back: the lower diagonal (down + left) is the guard gesture.
   await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.down('s');await page.keyboard.down('a');
   for(const cam of CAMERAS){
    await page.selectOption('#camera',cam,{force:true});await page.waitForTimeout(1200);
    const shots={};const start=Date.now();
    let tiedSince=0;
    while(Date.now()-start<25000&&Object.keys(shots).length<3){
     const tied=await page.evaluate(()=>window.__TTTC_STATE__().metrics.ties?.[0]>=0);if(tied){tiedSince||=Date.now();if(Date.now()-tiedSince>1500){await page.locator('#clinch').click({force:true}).catch(()=>{});tiedSince=Date.now();}}else tiedSince=0;
     const d=await page.evaluate(()=>{const m=window.__TTTC_STATE__().metrics,a=m.defense?.player?.active??[],h=m.defense?.headShift?.[0];return {a,h:h?Math.hypot(...h):0,last:m.practice?.last??'',counts:m.defense?.player?.counts,outcomes:m.defense?.player?.outcomes};});
     const live=d.a.find(p=>p.success&&(p.kind==='slip'||p.kind==='roll'))&&d.h>.18?d.a.find(p=>p.success):d.a.find(p=>p.success&&(p.kind==='parry'||p.kind==='block'));
     if(live&&!shots[live.kind]){shots[live.kind]=true;const name=`${size}-${cam}-${live.kind}`;await page.screenshot({path:`${out}/${name}.png`});note(`${name}: ${live.combo??live.kind} vs ${live.strike} (read ${live.read}, head moved ${d.h.toFixed(2)} m) | ${d.last}`);}
     if(Math.random()<.04)await page.evaluate(()=>{const b=document.getElementById('jab');if(b&&!b.disabled){const o={button:0,pointerId:2,pointerType:'mouse',bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));setTimeout(()=>b.dispatchEvent(new PointerEvent('pointerup',o)),80);}});
     await page.waitForTimeout(40);
    }
    await page.screenshot({path:`${out}/${size}-${cam}-after.png`});
    const m=await page.evaluate(()=>window.__TTTC_STATE__().metrics.defense);note(`${size} ${cam} totals: ${JSON.stringify(m?.player?.counts)} ${JSON.stringify(m?.player?.outcomes)} | opponent: ${JSON.stringify(m?.fighters?.[1]?.reactive)} ${JSON.stringify(m?.fighters?.[1]?.outcomes)}`);
   }
   await page.keyboard.up('a');await page.keyboard.up('s');
   // DEF-010: on the phone, with the camera orbited to several angles, a touch 45 degrees either side of straight away from the opponent guards.
   if(size==='phone'){// A fresh match: the long recording can end the fight, and the match stats then cover the stick.
    await page.evaluate(()=>{const d=document.getElementById('statsPanel');if(d?.open)d.close();});await page.locator('#load').click({force:true});
    await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.count===2,{},{timeout:60000});
    await page.evaluate(()=>{const d=document.getElementById('statsPanel');if(d?.open)d.close();});if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());
    await page.selectOption('#ai','idle',{force:true});await page.selectOption('#camera','orbit',{force:true});await page.waitForTimeout(600);const touch=await context.newCDPSession(page);
    // Let go of any clinch with two quick taps on the knob, so the check starts standing free.
    const untie=async()=>{for(let k=0;k<8&&await page.evaluate(()=>window.__TTTC_STATE__().metrics.ties?.[0]>=0);k++){const b=await page.locator('#knob').boundingBox();for(let t=0;t<2;t++){await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:93}]});await page.waitForTimeout(60);await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(90);}await page.waitForTimeout(900);}};
    try{for(const az of [90,0,160]){for(const off of [45,-45,0]){
     await untie();
     // LOCK-001: the guard follows a locked-on opponent, and the last check may have backed out past 2.5 m, so walk back in first.
     for(let k=0;k<3&&!(await page.evaluate(()=>{const m=window.__TTTC_STATE__().metrics;return m.lockOn&&m.arenaGap<2.0;}));k++){const s=await page.evaluate(()=>{const t=window.__TTTC_STATE__();return {az:t.azimuth,p:t.metrics.positions};}),p=s.p[0],q=s.p[1],dx=q[0]-p[0],dz=q[2]-p[2],dd=Math.hypot(dx,dz),c=Math.cos(s.az),sn=Math.sin(s.az),jr=await page.locator('#joystick').boundingBox();
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:jr.x+jr.width*(.5+(dx*c-dz*sn)/dd*.40),y:jr.y+jr.height*(.5+(dx*sn+dz*c)/dd*.40),id:95}]});await page.waitForFunction(()=>{const t=window.__TTTC_STATE__();return t.metrics.lockOn&&t.metrics.arenaGap<1.9;},{},{timeout:6000}).catch(()=>{});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(300);}
     await page.evaluate(a=>window.__TTTC_VIEW__(a,3,1.3),az);await page.waitForTimeout(200);
     const a=(await page.evaluate(()=>window.__TTTC_STATE__().awayScreen)),q=Math.atan2(a.z,a.x)+off*Math.PI/180,r=await page.locator('#joystick').boundingBox();
     await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*(.5+Math.cos(q)*.40),y:r.y+r.height*(.5+Math.sin(q)*.40),id:92}]});
     try{await page.waitForFunction(()=>{const t=window.__TTTC_STATE__();return t.gesture==='guard'&&t.metrics.guarding===true;},{},{timeout:3000}).catch(async()=>{const t=await page.evaluate(()=>{const t=window.__TTTC_STATE__();return {g:t.gesture,a:t.awayScreen,input:t.input,guarding:t.metrics.guarding,tied:t.metrics.ties?.[0]};});const hit=await page.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?(e.id||e.className||e.tagName):'none';},[r.x+r.width*(.5+Math.cos(q)*.40),r.y+r.height*(.5+Math.sin(q)*.40)]);throw new Error(`DEF-010 phone camera ${az} offset ${off}: ${JSON.stringify(t)} touched ${hit}`);});
      note(`phone DEF-010 camera ${az} offset ${off}: guard`);if(az===90&&off===45)await page.screenshot({path:`${out}/phone-def010-guard.png`});}
     finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}await page.waitForTimeout(250);}}}finally{await touch.detach();}}
   note(size+' errors: '+(errors.join(' | ')||'none'));
   // LOCK-001: back out past 2.5 m until the lock drops, then walk back in until it locks again; the close camera stays calm.
   if(size==='phone'){await page.selectOption('#camera','fixed',{force:true});await page.waitForTimeout(500);const touch=await context.newCDPSession(page);
    const st=()=>page.evaluate(()=>{const t=window.__TTTC_STATE__();return {az:t.azimuth,lock:t.metrics.lockOn,away:t.awayScreen,p:t.metrics.positions,label:document.getElementById('targetName')?.textContent};});
    let s0=await st(),prev=s0.az,worst=0,dropped=false,relocked=false;const r=await page.locator('#joystick').boundingBox(),press=async(x,z)=>touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*(.5+x*.40),y:r.y+r.height*(.5+z*.40),id:94}]}),lift=()=>touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const watch=async(until,ms)=>{const t0=Date.now();while(Date.now()-t0<ms){await page.waitForTimeout(100);const s=await st();worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(s.az-prev),Math.cos(s.az-prev)))/0.1);prev=s.az;if(until(s))return s;}return null;};
    if(s0.lock){const a=s0.away;await press(a.x,a.z);dropped=!!(await watch(s=>s.lock===false,6000));await lift();}else dropped=true;
    const s1=await st();note(`phone lock-on dropped: ${dropped} (label "${s1.label}")`);await page.screenshot({path:`${out}/phone-lock-free.png`});
    {const p=s1.p[0],q=s1.p[1],dx=q[0]-p[0],dz=q[2]-p[2],d=Math.hypot(dx,dz),c=Math.cos(s1.az),sn=Math.sin(s1.az);await press((dx*c-dz*sn)/d,(dx*sn+dz*c)/d);relocked=!!(await watch(s=>s.lock===true,6000));await lift();}
    note(`phone lock-on came back: ${relocked}, fastest camera turn ${(worst*180/Math.PI).toFixed(0)} deg/s`);await touch.detach();
    if(!dropped||!relocked)throw new Error('LOCK-001 the lock did not drop and come back on the phone');if(worst>0.75)throw new Error('the close camera swung at '+(worst*180/Math.PI).toFixed(0)+' deg/s on a lock change');}
   // CAM-007: on the phone, the close camera in a six-fighter fight turns slowly and never swings.
   if(size==='phone'){await page.evaluate(()=>{const d=document.getElementById('statsPanel');if(d?.open)d.close();});await page.selectOption('#crowdCount','5',{force:true});
    await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.count===6,{},{timeout:90000});await page.selectOption('#ai','hunt',{force:true});await page.selectOption('#camera','fixed',{force:true});
    if(!(await page.evaluate(()=>window.__TTTC_STATE__().playing)))await page.evaluate(()=>document.getElementById('play').click());await page.waitForTimeout(1500);
    let prev=await page.evaluate(()=>window.__TTTC_STATE__().azimuth),worst=0,turned=0,targets=new Set();const t0=Date.now();
    while(Date.now()-t0<12000){await page.waitForTimeout(100);const s=await page.evaluate(()=>{const t=window.__TTTC_STATE__();return {az:t.azimuth,target:t.metrics.playerTarget};});const d=Math.abs(Math.atan2(Math.sin(s.az-prev),Math.cos(s.az-prev)));worst=Math.max(worst,d/0.1);turned+=d;prev=s.az;targets.add(s.target);}
    await page.screenshot({path:`${out}/phone-crowd-fixed-camera.png`});note(`phone crowd fixed camera: lock-on targets ${targets.size}, fastest turn ${(worst*180/Math.PI).toFixed(0)} deg/s, total turn ${(turned*180/Math.PI).toFixed(0)} deg in 12 s`);
    if(worst>0.75)throw new Error('the crowd camera swung at '+(worst*180/Math.PI).toFixed(0)+' deg/s');}
  }finally{await context.close();}
 }
}finally{await browser.close();await fs.writeFile(out+'/log.txt',log.join('\n')+'\n');}
