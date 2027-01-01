import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|WebGLProgram|VALIDATE_STATUS/.test(m.text()))errors.push('shader: '+m.text().slice(0,600));});
 await page.goto('http://127.0.0.1:4173/?diagnostics=1&legacyDuel=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:30000});
 const state=()=>page.evaluate(()=>window.__TTTC_STATE__());
 // CLN-001: clinch is tapped on the joystick's centre knob (1 tap: shown action, 2: clinch or let go, 3: grip or ground menu).
 async function knob(n=1){const b=await page.locator('#joystick').boundingBox(),o={pointerType:'touch',button:0,bubbles:true,clientX:b.x+b.width/2,clientY:b.y+b.height/2};for(let i=0;i<n;i++){await page.locator('#joystick').dispatchEvent('pointerdown',{...o,pointerId:300+i});await page.waitForTimeout(40);await page.locator('#joystick').dispatchEvent('pointerup',{...o,pointerId:300+i});await page.waitForTimeout(70);}await page.waitForTimeout(400);}
 // CLN-007: while the ring shows (clinch range or in a clinch) a tap anywhere on the joystick counts as a knob tap.
 async function edgeKnob(n=1){const b=await page.locator('#joystick').boundingBox(),o={pointerType:'touch',button:0,bubbles:true,clientX:b.x+b.width*.86,clientY:b.y+b.height*.5};for(let i=0;i<n;i++){await page.locator('#joystick').dispatchEvent('pointerdown',{...o,pointerId:400+i});await page.waitForTimeout(40);await page.locator('#joystick').dispatchEvent('pointerup',{...o,pointerId:400+i});await page.waitForTimeout(70);}await page.waitForTimeout(360);}
 async function approachClinch(){
  await page.evaluate(()=>document.activeElement?.blur());const touch=await page.context().newCDPSession(page);
  try{for(let attempt=0;attempt<16;attempt++){const s=await state();if(s.metrics.arenaGap<=1.22)return;const p=s.metrics.positions[0],q=s.metrics.positions[1],dx=q[0]-p[0],dz=q[2]-p[2],d=Math.hypot(dx,dz),cos=Math.cos(s.azimuth),sin=Math.sin(s.azimuth),x=(dx*cos-dz*sin)/d,z=(dx*sin+dz*cos)/d;const r=await page.locator('#joystick').boundingBox();await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*(.5+x*.44),y:r.y+r.height*(.5+z*.44),id:87}]});try{await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.arenaGap<=1.22,{},{timeout:800});}catch{}await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}assert.ok((await state()).metrics.arenaGap<=1.25,JSON.stringify(await state()));}finally{await touch.detach();}
 }

 await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready);await page.selectOption('#matchLives','0');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.match?.lives!==3);await page.selectOption('#crowdCount','1');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.crowd);await page.locator('#referee').uncheck();await page.selectOption('#ai','idle');
 assert.equal((await state()).orientation,'portrait');assert.ok((await state()).framed);
 assert.deepEqual(await page.locator('.action-buttons button').evaluateAll(es=>es.map(e=>e.id)),['jab','cross','leadHook','rearHook']);assert.equal(await page.locator('#knob > #clinch').count(),1,'clinch sits on the joystick knob');assert.equal(await page.locator('#clinch').textContent(),'Clinch');assert.equal(await page.locator('#leadHook').textContent(),'Lead hook');assert.equal(await page.locator('#rearHook').textContent(),'Rear hook');
 for(const engine of ['cannon','rapier']){
  await page.selectOption('#engine',engine);
  await page.waitForFunction(e=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.engine===e,engine,{timeout:30000});
  await page.locator('#presetPanel').evaluate(e=>e.open=true);await page.selectOption('#preGrip','classic');await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.preferredGrip==='classic');await page.locator('#presetPanel').evaluate(e=>e.open=false);
  await page.selectOption('#camera','arcade');assert.equal((await state()).cameraMode,'arcade');
  const refBefore=await state();await page.locator('#referee').check();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.referee.visible);const refAfter=await state();assert.equal(refAfter.metrics.engine,engine);assert.equal(refAfter.metrics.ticks,refBefore.metrics.ticks);assert.deepEqual(refAfter.metrics.positions,refBefore.metrics.positions);assert.equal(refAfter.cameraMode,'arcade');await page.selectOption('#camera','referee');assert.equal((await state()).cameraMode,'referee');await page.selectOption('#camera','firstperson');const pov=await state();assert.equal(pov.cameraMode,'firstperson');assert.ok(pov.cameraFov>70);assert.ok(Math.hypot(...pov.cameraPosition.map((v,i)=>v-pov.headPosition[i]))<.30);assert.ok(pov.cameraForward.reduce((v,x,i)=>v+x*pov.headForward[i],0)>.90);assert.ok(await page.locator('#lockSides').isDisabled());assert.equal(pov.metrics.ticks,refBefore.metrics.ticks);await page.selectOption('#camera','arcade');assert.equal((await state()).cameraFov,48);await page.locator('#referee').uncheck();await page.waitForFunction(()=>!window.__TTTC_STATE__().metrics.referee.visible);
  const before=(await state()).metrics.positions[0];
  const touch=await page.context().newCDPSession(page);
  const box=await page.locator('#joystick').boundingBox();assert.ok(box);
  const j={x:box.x+box.width/2,y:box.y+box.height*.12,id:1};
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[j]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().input.z<0);
  await page.waitForFunction(p=>window.__TTTC_STATE__().metrics.positions[0][2]<p-.12,before[2],{timeout:15000});
  const jab=await page.locator('#jab').boundingBox();assert.ok(jab);
  const simultaneousBefore=(await state()).metrics.positions[0];
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[j,{x:jab.x+jab.width/2,y:jab.y+jab.height/2,id:2}]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===1&&window.__TTTC_STATE__().input.z<0&&window.__TTTC_STATE__().metrics.action.punch==='leadLeap');
  await page.waitForFunction(p=>window.__TTTC_STATE__().metrics.positions[0][2]<p-.02,simultaneousBefore[2],{timeout:10000});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0);
  await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===2);
  const wideDistance=(await state()).cameraDistance;
  await approachClinch();
  await knob(2);await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='clinch',{},{timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#joystick').classList.contains('clinch-active'));
  await page.waitForFunction(d=>window.__TTTC_STATE__().cameraDistance<d&&window.__TTTC_STATE__().framed,wideDistance,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#leadHook').textContent==='Lead hook'&&document.querySelector('#rearHook').textContent==='Rear hook');
  await page.waitForFunction(()=>document.querySelector('#leadKick').textContent==='Lead knee'&&document.querySelector('#rearKick').textContent==='Rear knee'&&window.__TTTC_STATE__().metrics.clinchGrip.includes('mutual right collar tie'));
  await page.screenshot({path:'landscape-collar-tie.png'});
  await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.clinchRange==='extended');
  await page.waitForFunction(()=>document.querySelector('#jab').textContent==='Lead elbow'&&document.querySelector('#cross').textContent==='Rear elbow');
  const stickBox=await page.locator('#joystick').boundingBox();
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stickBox.x+stickBox.width*.91,y:stickBox.y+stickBox.height*.5,id:8}]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.clinchRange==='close',{},{timeout:20000});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>document.querySelector('#jab').textContent==='Lead elbow'&&document.querySelector('#clinch').textContent==='Push off');
  // Grip mode must intercept long clinch presses without starting a release.
  await knob(3);await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Grip mode');
  assert.equal((await state()).metrics.action.mode,'clinch');const gripCount=(await state()).metrics.action.count;
  await page.locator('#leadHook').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.clinchGrip==='Double collar tie');assert.equal((await state()).metrics.action.count,gripCount);
  await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Push off'&&!document.querySelector('#actions').classList.contains('grip-select'));
  assert.equal((await state()).metrics.action.mode,'clinch');assert.equal((await state()).metrics.action.extending,false);
  const occupiedCount=(await state()).metrics.action.count;await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.last.includes('Grip occupies'));assert.equal((await state()).metrics.action.count,occupiedCount);await page.locator('#leadKick').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='leadKnee');await page.waitForFunction(()=>!window.__TTTC_STATE__().metrics.action.punch&&window.__TTTC_STATE__().metrics.gripCooldown<=0);
  await knob(3);await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Grip mode');await page.locator('#rearKick').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.clinchGrip.includes('mutual right collar'));await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='leadElbow');
  await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='rearElbow');
  await knob(1);await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.clinchRange==='extended'&&!window.__TTTC_STATE__().metrics.action.extending,{},{timeout:20000});assert.equal((await state()).metrics.action.mode,'clinch');await edgeKnob(1);await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='free',{},{timeout:15000});await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Clinch');
  // MENU-001 / STANCE-001: standing, the knob menu opens on Standing (stance); the tabs switch to Clinch and Ground and back.
  await knob(3);await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Stance'&&!document.querySelector('#menuTabs').hidden);
  if((await state()).metrics.stance){await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.stance[0]==='SOUTHPAW');await knob(3);await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Stance');}
  else assert.ok(await page.locator('#cross').isDisabled(),'stance needs the unified engine; the legacy duel shows it disabled');
  await page.locator('#menuGround').tap();await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Ground mode');
  await page.locator('#menuClinch').tap();await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Grip mode');await page.locator('#menuStand').tap();await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Stance');
  if((await state()).metrics.stance){await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.stance[0]==='ORTHODOX'&&document.querySelector('#menuTabs').hidden);}
  else{await knob(3);await page.waitForFunction(()=>document.querySelector('#menuTabs').hidden);}
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='landscape'&&!window.__TTTC_STATE__().playing);
  assert.ok((await state()).framed);
  const layout=await page.evaluate(()=>{const v=document.querySelector('#view').getBoundingClientRect(),c=document.querySelector('#controller').getBoundingClientRect();return {side:c.right<=v.left+1,within:v.bottom<=innerHeight+1&&c.bottom<=innerHeight+1&&document.querySelector('#actions').getBoundingClientRect().left>=v.right-1,overflow:document.documentElement.scrollWidth>innerWidth};});
  assert.ok(layout.side&&layout.within&&!layout.overflow,JSON.stringify(layout));
  await page.screenshot({path:'landscape-'+engine+'.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='portrait');
  assert.ok((await state()).framed);
  // All modes and lock setting remain selectable, including after a rotation.
  await page.selectOption('#camera','cinematic');assert.equal((await state()).cameraMode,'cinematic');
  await page.locator('#lockSides').uncheck();assert.equal((await state()).lockSides,false);
  await page.setViewportSize({width:844,height:390});await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='landscape');
  assert.equal((await state()).cameraMode,'cinematic');assert.equal((await state()).lockSides,false);assert.ok((await state()).framed);
  await page.locator('#lockSides').check();assert.equal((await state()).lockSides,true);
  await page.selectOption('#camera','fixed');assert.equal((await state()).cameraMode,'fixed');assert.ok(await page.locator('#lockSides').isDisabled());
  await page.selectOption('#camera','orbit');assert.equal((await state()).cameraMode,'orbit');
  // DEF-010: with the camera orbited to several angles, 45 degrees either side of straight away from the opponent guards, straight away backs off.
  {const touch=await page.context().newCDPSession(page);try{for(const az of [90,0,45,160]){await page.evaluate(a=>window.__TTTC_VIEW__(a,3,1.3),az);await page.waitForTimeout(150);
   for(const [off,want] of [[45,'guard'],[-45,'guard'],[0,'guard']]){await page.locator('#joystick').scrollIntoViewIfNeeded();const s=await state(),a=s.awayScreen,q=Math.atan2(a.z,a.x)+off*Math.PI/180,r=await page.locator('#joystick').boundingBox();
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*(.5+Math.cos(q)*.40),y:r.y+r.height*(.5+Math.sin(q)*.40),id:91}]});
    try{await page.waitForFunction(w=>window.__TTTC_STATE__().gesture===w,want,{timeout:3000}).catch(async e=>{const t=await state();const hit=await page.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?(e.id||e.className||e.tagName):'none';},[r.x+r.width*(.5+Math.cos(q)*.40),r.y+r.height*(.5+Math.sin(q)*.40)]);throw new Error(`DEF-010 camera ${az} offset ${off}: wanted ${want}, got ${t.gesture} (away ${JSON.stringify(t.awayScreen)}, input ${JSON.stringify(t.input)}, touched ${hit}, joystick ${JSON.stringify(r)}, viewport ${JSON.stringify(page.viewportSize())})`);});await page.waitForTimeout(400);/* held past a knob tap, so three checks never read as a triple tap that opens the menu */}finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0&&window.__TTTC_STATE__().input.x===0);await page.waitForTimeout(350);}}}finally{await touch.detach();}}
  await page.selectOption('#camera','arcade');assert.equal((await state()).cameraMode,'arcade');
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='portrait');
  // CTL-010: in portrait the joystick sits halfway closer to the left edge than its column would put it.
  {await page.waitForTimeout(200);const j=await page.evaluate(()=>{const e=document.getElementById('joystick'),r=e.getBoundingClientRect(),inset=parseFloat(getComputedStyle(document.body).paddingLeft)||0,shift=parseFloat(e.style.left)||0;return {now:r.left-inset,was:r.left-inset-shift};});
   assert.ok(j.was>8,'the joystick had a gap to close '+JSON.stringify(j));assert.ok(Math.abs(j.now-j.was/2)<2,'the gap to the left edge is halved '+JSON.stringify(j));}
  // CTL-011: two quick taps on the fight area do not zoom the page.
  {const zt=await page.context().newCDPSession(page),h=await page.locator('#knobHint').boundingBox();for(let k=0;k<3;k++){await zt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:h.x+h.width/2,y:h.y+h.height/2,id:96}]});await zt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(60);}
   await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.visualViewport?.scale??1),1,'quick taps never zoom the page');await zt.detach();}
  // Make settings scrollable, then drag the joystick beyond its hit area in all four directions.
  await page.locator('#physicsPanel').evaluate(e=>e.open=true);
  await page.evaluate(()=>document.querySelector('main').scrollTop=0);
  const scrollBefore=await page.evaluate(()=>[scrollX,scrollY,document.querySelector('main').scrollTop]);
  const r=await page.locator('#joystick').boundingBox();assert.ok(r);
  const center={x:r.x+r.width/2,y:r.y+r.height/2,id:4};
  for(const [dx,dy] of [[0,-100],[0,100],[-100,0],[100,0]]){
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.max(2,Math.min(388,center.x+dx)),y:Math.max(2,Math.min(842,center.y+dy)),id:4}]});
   await page.waitForFunction(()=>Math.hypot(window.__TTTC_STATE__().input.x,window.__TTTC_STATE__().input.z)>.1);
   assert.deepEqual(await page.evaluate(()=>[scrollX,scrollY,document.querySelector('main').scrollTop]),scrollBefore);
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>!document.body.classList.contains('game-touch')&&Math.hypot(window.__TTTC_STATE__().input.x,window.__TTTC_STATE__().input.z)===0);
  }
  // Reproduce lost capture / release outside the joystick and WebKit touch fallback.
  await page.evaluate(()=>{
   const joy=document.querySelector('#joystick'),r=joy.getBoundingClientRect();
   const start=(id)=>joy.dispatchEvent(new PointerEvent('pointerdown',{pointerId:id,pointerType:'touch',clientX:r.right-1,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));
   const input=()=>window.__TTTC_STATE__().input;
   const check=(ok,msg)=>{if(!ok)throw new Error(msg);};
   start(500);check(input().x>.5,'joystick starts right');
   window.dispatchEvent(new PointerEvent('pointerup',{pointerId:501,pointerType:'touch'}));check(input().x>.5,'other finger does not release joystick');
   window.dispatchEvent(new PointerEvent('pointerup',{pointerId:500,pointerType:'touch'}));check(input().x===0&&input().z===0,'outside release clears joystick');
   start(502);window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:502,pointerType:'touch'}));check(input().x===0,'global cancel clears');
   start(503);joy.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:503,pointerType:'touch'}));check(input().x===0,'lost capture clears');
   start(504);
   const t=new Touch({identifier:70,target:joy,clientX:r.right-1,clientY:r.top+r.height/2});
   const other=new Touch({identifier:71,target:document.querySelector('#jab')});
   joy.dispatchEvent(new TouchEvent('touchstart',{touches:[t],changedTouches:[t],bubbles:true}));
   document.querySelector('#jab').dispatchEvent(new TouchEvent('touchend',{touches:[t],changedTouches:[other],bubbles:true}));check(input().x>.5,'other touch ends while joystick remains');
   joy.dispatchEvent(new TouchEvent('touchcancel',{touches:[other],changedTouches:[t],bubbles:true}));check(input().x===0&&input().z===0,'touch cancel fallback clears active joystick');
   check(!document.body.classList.contains('game-touch'),'touch lock cleared');
   check(document.querySelector('#knob').style.transform==='translate(-50%, -50%)','knob centered');
   start(505);window.dispatchEvent(new PointerEvent('pointerup',{pointerId:505,pointerType:'touch'}));check(input().x===0,'next gesture works');
  });
  await page.locator('#physicsPanel').evaluate(e=>e.open=false);
  await touch.detach();
 }
 await page.locator('#skinPanel').evaluate(e=>e.open=true);
 assert.equal(await page.locator('#redSkin option').count(),11);assert.equal(await page.locator('#blueSkin option').count(),12,'ten styles, All skins and Random mix');
 await page.selectOption('#redSkin','boxer');await page.selectOption('#blueSkin','topknot');
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.skins.join(',')==='boxer,topknot');
 await page.selectOption('#engine','cannon');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.engine==='cannon'&&window.__TTTC_STATE__().metrics.skins.join(',')==='boxer,topknot');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#avatarLiveStatus').dataset.rosterIdentities??'[]').join(',')==='Model A · Boxer,Model A · Counter striker');
 await page.screenshot({path:'landscape-skins.png'});
 await page.selectOption('#customSide','0');await page.locator('#customTone').fill('#8d5538');await page.selectOption('#customStyle','SAMURAI_TOPKNOT');await page.locator('#applyCustom').click();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.skins[0]==='custom-0');assert.equal(await page.locator('#redSkin').inputValue(),'custom-0');
 await page.screenshot({path:'landscape-custom-skin.png'});
 await page.locator('#skinPanel').evaluate(e=>e.open=false);
 // Exercise the actual staged recovery in the browser, with a known knockdown.
 await page.locator('#load').click();
 await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 await page.evaluate(()=>window.__TTTC_PERTURB__());
 await page.locator('#play').click();
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.recovering[1]&&window.__TTTC_STATE__().metrics.practice.health[1]===0&&!document.querySelector('#jab').disabled);
 await page.waitForFunction(()=>{const m=window.__TTTC_STATE__().metrics;return m.gettingUp[1]&&m.practice.health[1]>0&&m.practice.health[1]<100;},{},{timeout:30000});
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.recoveryPhase[1]==='Post hand & lift hips');
 await page.screenshot({path:'landscape-technical-getup.png'});
 await page.waitForFunction(()=>!window.__TTTC_STATE__().metrics.recovering[1]&&!document.querySelector('#jab').disabled,{},{timeout:20000});
 await page.locator('#stop').click();
 await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 /* CAGE-001: a two-fighter match starts in the small cage; walking 4.4 m away needs the medium cage */await page.selectOption('#arenaSize','medium');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.arenaRadius===3.5,{},{timeout:30000});
 await page.selectOption('#ai','idle');await page.locator('#play').click();/* the retreat opponent mode was removed (owner 2026-12-28): walk away from a passive opponent */
 const wideTouch=await page.context().newCDPSession(page),wideBox=await page.locator('#joystick').boundingBox(),wideBase=(await state()).cameraDistance;
 await wideTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:wideBox.x+wideBox.width*.08,y:wideBox.y+wideBox.height*.5,id:9}]});
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.arenaGap>4.4&&window.__TTTC_STATE__().framed,{},{timeout:25000});
 assert.ok((await state()).cameraDistance>wideBase);
 await page.screenshot({path:'arena-full-separation.png'});
 await wideTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wideTouch.detach();await page.locator('#stop').click();await page.selectOption('#ai','idle');
 // Verify real mobile controls exercise both new pressure outcomes.
 await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 await page.selectOption('#ai','pressure');await page.locator('#play').click();
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='clinch',{},{timeout:20000});
 const pt=await page.context().newCDPSession(page),pb=await page.locator('#joystick').boundingBox();
 await pt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pb.x+pb.width*.92,y:pb.y+pb.height*.5,id:10}]});
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.clinchInteraction==='stalemate',{},{timeout:12000});
 await page.waitForFunction(()=>document.querySelector('#rangeStatus').textContent==='Pressure stalemate');
 await pt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.selectOption('#ai','idle');/* pulling back against an opponent who no longer pushes lets go of the tie */
 await pt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pb.x+pb.width*.08,y:pb.y+pb.height*.5,id:11}]});
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='free',{},{timeout:15000});
 await pt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pt.detach();await page.locator('#stop').click();await page.selectOption('#ai','idle');
 // Tap and long press are mutually exclusive, with cancellation and no duplicate strike.
 await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 const ht=await page.context().newCDPSession(page);
 for(const [button,expected] of [['jab','leadExtended'],['cross','rearExtended']]){
  const b=await page.locator('#'+button).boundingBox(),before=(await state()).metrics.action.count;
  await ht.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:12}]});
  await page.waitForFunction(s=>window.__TTTC_STATE__().metrics.action.punch===s,expected,{timeout:15000});
  await ht.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch===null);
  assert.equal((await state()).metrics.action.count,before+1);
 }
 /* A press at close range fires at once by design (no long press there), so the cancel check starts from a fresh reset at range: the two extended strikes above can carry the fighters into close range. */
 await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.action.close);
 /* A press held past the 220 ms long press throws the held strike by design. Sent through the browser's test channel,
    the cancel reaches the page 170 ms or more after the press on the build machines, which races that 220 ms, so the
    press and its cancel are sent inside the page, one straight after the other, as a phone delivers a cancelled touch. */
 {const held=(await state()).metrics.action.count;// the same in-page press, held, does throw the held strike, so the events reach the button
  await page.evaluate(()=>{const b=document.getElementById('jab'),o={pointerId:78,pointerType:'touch',button:0,isPrimary:true,bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));setTimeout(()=>b.dispatchEvent(new PointerEvent('pointerup',o)),400);});
  await page.waitForFunction(n=>window.__TTTC_STATE__().metrics.action.count===n+1,held,{timeout:5000});await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch===null);
  await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.action.close);}
 {const before=(await state()).metrics.action.count;
  await page.evaluate(()=>{const b=document.getElementById('jab'),o={pointerId:77,pointerType:'touch',button:0,isPrimary:true,bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));b.dispatchEvent(new PointerEvent('pointercancel',o));});
  await page.waitForTimeout(350);const a=(await state()).metrics.action;assert.equal(a.count,before,'a cancelled press threw a strike: '+JSON.stringify(a));}
 await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='jab');await ht.detach();await page.locator('#stop').click();
 // Mobile ground-control sequence: down in close clinch, hold then release.
 await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 await page.selectOption('#ai','idle');await approachClinch();await knob(2);
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='clinch',{},{timeout:20000});
 const gt=await page.context().newCDPSession(page),gb=await page.locator('#joystick').boundingBox();
 const touchAt=async(x,y)=>gt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gb.x+gb.width*x,y:gb.y+gb.height*y,id:15}]});
 const releaseG=async()=>gt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await touchAt(.92,.5);await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.clinchRange==='close',{},{timeout:20000});await releaseG();
 // FEAT: the green takedown load ring shows while pulling down, also when the thumb starts on the clinch knob and slides down.
 await touchAt(.5,.5);await page.waitForTimeout(120);await gt.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:gb.x+gb.width*.5,y:gb.y+gb.height*.75,id:15}]});await page.waitForTimeout(60);await gt.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:gb.x+gb.width*.5,y:gb.y+gb.height*.92,id:15}]});
 await page.waitForFunction(()=>!document.querySelector('#grappleRing').hidden&&window.__TTTC_STATE__().metrics.grappleFeedback.kind==='attack',{},{timeout:10000});await page.screenshot({path:'takedown-ring.png'});await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.grapple.stage==='half-guard',{},{timeout:20000});await releaseG();
 await page.screenshot({path:'ground-half-guard.png'});assert.ok((await page.locator('#hitmsg').textContent()).startsWith('Half guard'),'status names the ground position: Half guard');assert.equal((await state()).metrics.practice.health[1],100);
 await knob(3);await page.waitForFunction(()=>document.querySelector('#clinch').textContent==='Ground mode');await page.locator('#jab').dispatchEvent('pointerdown',{pointerId:95,pointerType:'touch',button:0,bubbles:true});await page.locator('#jab').dispatchEvent('pointerup',{pointerId:95,pointerType:'touch',button:0,bubbles:true});await page.waitForFunction(()=>!document.querySelector('#actions').classList.contains('grip-select')&&window.__TTTC_STATE__().metrics.preferredGround==='knee-on-belly');assert.equal((await state()).metrics.grapple.stage,'half-guard');
 await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0);await page.waitForTimeout(1400);assert.equal((await state()).metrics.grapple.stage,'half-guard');assert.equal((await state()).metrics.grapple.quiet,0);assert.equal((await state()).metrics.referee.breaking,false);await touchAt(.5,.92);await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.grapple.stage==='knee-on-belly',{},{timeout:15000});await releaseG();await page.screenshot({path:'ground-passive-advance.png'});
 await gt.detach();await page.locator('#stop').click();await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 // Separate crowd mode must use all character meshes and preserve the duel lab.
 await page.selectOption('#arenaSize','large');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.arenaRadius===5.15);
 await page.selectOption('#crowdCount','19');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===20,{},{timeout:30000});
 await page.locator('#matchTeams').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.match.teams?.length===20);
 await page.selectOption('#matchLives','3');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.match.lives===3);
 await page.locator('#referee').check();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!!window.__TTTC_STATE__().metrics.referee);
 await page.locator('#play').click();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.totalHits>0&&window.__TTTC_STATE__().framed,{},{timeout:120000})/* 20 fighters can run at about 1.5 steps a second in the CI browser */.catch(async e=>{const st=await page.evaluate(()=>{const s=window.__TTTC_STATE__(),m=s.metrics;const P=m.positions||[];let near=9;for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)near=Math.min(near,Math.hypot(P[i][0]-P[j][0],P[i][2]-P[j][2]));return {framed:s.framed,ready:s.ready,playing:s.playing,totalHits:m.totalHits,simSeconds:m.simSeconds,count:m.count,groundPairs:m.groundPairs,activeTies:m.activeTies,crowdMode:m.crowdMode,aiValue:document.querySelector('#ai')?.value,nearest:near,targets:(m.targets||[]).slice(0,8),match:m.match&&{teams:(m.match.teams||[]).slice(0,6),lives:m.match.lives,done:m.match.done,countdown:m.match.countdown},p0:P[0],p1:P[1]};});console.log('20-fighter team match stalled:',JSON.stringify(st),'page errors:',JSON.stringify(errors.slice(-5)));throw e;});
 await page.screenshot({path:'arena-20-team-referee.png'});await page.locator('#stop').click();
 await page.locator('#referee').uncheck();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.referee);
 await page.selectOption('#matchLives','0');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.match.lives===0);
 await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.match.teams);
 await page.selectOption('#arenaSize','medium');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.arenaRadius===3.5);
 await page.selectOption('#crowdCount','12');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===13,{},{timeout:30000});
 await page.selectOption('#ai','nearest');await page.locator('#play').click();
 await page.waitForFunction(()=>{const m=window.__TTTC_STATE__().metrics;return m.totalHits>0&&m.targets.slice(1).some(t=>t>0)&&window.__TTTC_STATE__().framed;},{},{timeout:40000});
 await page.screenshot({path:'crowd-free-for-all.png'});
 await page.locator('#stop').click();await page.selectOption('#crowdCount','2');
 await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===3);
 await page.selectOption('#ai','clinch-attacker');await page.locator('#play').click();
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.activeTies>0,{},{timeout:25000});
 await page.screenshot({path:'crowd-clinch.png'});
 await page.locator('#stop').click();await page.selectOption('#crowdCount','1');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.crowd);
 await page.selectOption('#ai','idle');
 await page.locator('#motionPanel').evaluate(e=>e.open=true);
 await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('mapped joints'),{},{timeout:15000});
 await page.selectOption('#motionSelect','punch');await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('mapped joints'),{},{timeout:15000});
 console.log('Imported VRMA preview loaded idle and punch clips.');
 await page.selectOption('#motionSelect','dance');await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('actual imported CC0'),{},{timeout:15000});await page.selectOption('#motionSelect','cheer');await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('core joints mapped'),{},{timeout:15000});

 await page.locator('#motionRetarget').check();await page.waitForFunction(()=>document.querySelector('#retargetStatus').textContent.includes('Canonical full-body preview'),{},{timeout:15000});await page.locator('#motionRetarget').uncheck();
 // Simulate a standard connected controller through the actual browser input path.
 await page.locator('#motionPanel').evaluate(e=>e.open=false);
 await page.selectOption('#engine','cannon');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.engine==='cannon');
 await page.evaluate(()=>{window.fakePad={id:'Mock Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.fakePad]});});
 await page.waitForFunction(()=>document.querySelector('#padStatus').textContent.includes('Mock Xbox'));
 const initial=(await state()).metrics.action.count;
 await page.evaluate(()=>{window.fakePad.axes[1]=-1;window.fakePad.buttons[2]={pressed:true,value:1};});
 await page.waitForFunction(c=>{const s=window.__TTTC_STATE__();return s.input.z<-.9&&s.metrics.action.count>c&&s.metrics.action.punch==='leadLeap';},initial);
 await page.evaluate(()=>{window.fakePad.axes[1]=0;window.fakePad.buttons[2]={pressed:false,value:0};});
 await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0);
 await page.evaluate(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
 await page.locator('#stop').click();await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 await page.locator('#presetPanel').evaluate(e=>e.open=true);
 await page.locator('#moveBindings select').first().selectOption('rearUppercut');
 await page.locator('#presetName').fill('Regression fighter');await page.locator('#savePreset').click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('tttc-fighter-presets-v1')));
 assert.equal(saved.find(p=>p.name==='Regression fighter').moves['jab:tap'],'rearUppercut');
 await page.locator('#resetMoves').click();await page.locator('#fighterPreset').selectOption('0');await page.waitForFunction(()=>window.__TTTC_STATE__().ready);
 await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='rearUppercut');
 console.log('Simulated gamepad directional attack and persisted custom fighter loadout passed.');
 await page.locator('#stop').click();await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready);await page.locator('#presetPanel').evaluate(e=>e.open=true);await page.locator('#comboPanel').evaluate(e=>e.open=true);await page.locator('#comboDirections').fill('L D UL');await page.selectOption('#comboButton','jab');await page.selectOption('#comboStep1','jab');await page.selectOption('#comboStep2','cross');await page.locator('#saveCombo').click();assert.ok((await page.locator('#comboStatus').textContent()).includes('Saved'));const beforeSequence=(await state()).metrics,oldCount=beforeSequence.action.count;await page.locator('#tryCombo').click();await page.waitForFunction(n=>window.__TTTC_STATE__().metrics.action.count>=n+2,oldCount,{timeout:20000});await page.waitForFunction(()=>document.querySelector('#comboStatus').textContent==='Sequence complete.',{},{timeout:15000});const afterSequence=(await state()).metrics;assert.ok(afterSequence.arenaGap<beforeSequence.arenaGap-.05,'sequence advances toward opponent');console.log('Saved custom sequence executed two actions while pursuing opponent.');
 await page.locator('#techniqueLibrary').click();await page.locator('#techniqueSearch').fill('right elbow');await page.getByRole('button',{name:'Add favorite: Rear elbow'}).click();assert.ok(await page.getByRole('button',{name:'Remove favorite: Rear elbow'}).isVisible());await page.getByRole('button',{name:'Close',exact:true}).click();assert.ok(await page.locator('#comboStep1 optgroup[label="★ Favorites"] option[value="rearElbow"]').count());
 // Real browser controller path: verify mismatched capture, matching capture and local trigger HUD.
 await page.evaluate(()=>{window.fakePad={id:'Sequence test pad',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.fakePad]});});
 await page.waitForFunction(()=>document.querySelector('#padStatus').textContent.includes('Sequence test pad'));
 const neutralPad=async()=>{await page.evaluate(()=>{window.fakePad.axes=[0,0,0,0];window.fakePad.buttons[2]={pressed:false,value:0};});await page.waitForTimeout(120);};
 const axis=async(x,z)=>{await page.evaluate(([x,z])=>{window.fakePad.axes[0]=x;window.fakePad.axes[1]=z;},[x,z]);await page.waitForFunction(([x,z])=>{const v=window.__TTTC_STATE__().input;return (x===0?Math.abs(v.x)<.1:Math.sign(v.x)===Math.sign(x))&&(z===0?Math.abs(v.z)<.1:Math.sign(v.z)===Math.sign(z));},[x,z]);};
 const chord=async(x,z)=>page.evaluate(([x,z])=>{window.fakePad.axes[0]=x;window.fakePad.axes[1]=z;window.fakePad.buttons[2]={pressed:true,value:1};},[x,z]);
 await neutralPad();await page.locator('#confirmCombo').click();await page.waitForTimeout(150);await axis(-1,0);await chord(0,1);
 await page.waitForFunction(()=>document.querySelector('#comboStatus').textContent.includes('did not match'));assert.ok((await page.locator('#captureSecond').textContent()).includes('Punch 1'));
 await neutralPad();await page.locator('#confirmCombo').click();await page.waitForTimeout(150);await axis(-1,0);await axis(0,1);await chord(-.8,-.8);
 await page.waitForFunction(()=>document.querySelector('#comboStatus').textContent.includes('Saved and confirmed'));
 await neutralPad();await page.locator('#testCombo').click();await page.waitForFunction(()=>!document.querySelector('#sequencePractice').hidden);assert.ok((await page.locator('#practicePrompt').textContent()).includes('Punch 1'));await page.waitForTimeout(150);
 await axis(-1,0);await axis(0,1);await chord(-.8,-.8);await page.waitForFunction(()=>document.querySelector('#practiceResult').textContent.includes('Registered'));assert.ok((await page.locator('#sequenceBanner').textContent()).includes('activated'));await neutralPad();await page.locator('#endPractice').click();assert.ok(await page.locator('#sequencePractice').isHidden());await page.evaluate(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
 console.log('Shared favorites, two-pass controller confirmation, practice registration and local activation HUD passed.');


 await page.locator('#academyPanel').evaluate(e=>e.open=true);await page.waitForFunction(()=>document.querySelector('#guideText').textContent.includes('standing striking-range'));await page.locator('#guideNext').click();await page.waitForFunction(()=>document.querySelector('#guideText').textContent.includes('Button 1'));await page.locator('#guideStop').click();assert.ok((await page.locator('#guideStatus').textContent()).includes('stopped'));await page.locator('#lessonStart').click();await page.waitForFunction(()=>!document.querySelector('#lessonHud').hidden);await page.locator('#lessonEnd').click();assert.ok(await page.locator('#lessonHud').isHidden());
 const arenaState=(await state()).arena;assert.equal(arenaState.panels,8);assert.equal(arenaState.paddedPosts,8);assert.equal(arenaState.topPads,8);assert.equal(arenaState.spectators,480);await page.locator('#arenaPanel').evaluate(e=>e.open=true);await page.locator('#arenaAudience').uncheck();assert.equal((await state()).arena.audience,false);await page.locator('#arenaAudience').check();assert.equal((await state()).arena.audience,true);await page.locator('#arenaSound').check();await page.waitForFunction(()=>window.__TTTC_STATE__().audience.sound||document.querySelector('#arenaSoundStatus').textContent.includes('unavailable'));await page.locator('#arenaSound').uncheck();await page.locator('#fighterVisualPanel').evaluate(e=>e.open=true);const beforeStyle=(await state()).metrics;await page.selectOption('#fighterVisual','athletic');await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.visualStyle==='athletic');assert.deepEqual((await state()).metrics.positions,beforeStyle.positions);await page.screenshot({path:'original-athletic-fighter-preview.png'});await page.selectOption('#fighterVisual','arcade');await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.visualStyle==='arcade');assert.deepEqual(errors,[]);
 // LOOK-003 Fighters sheet: each size has its own Customize; a tap on any card shows that fighter.
 await page.locator('#skinPanel').evaluate(e=>e.open=true);await page.selectOption('#blueSkin','random');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.skins.slice(1).every(id=>id.startsWith('look:')),{},{timeout:60000});await page.locator('#skinPanel').evaluate(e=>e.open=false);
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open&&document.querySelectorAll('#countRows .countRow').length===21);
 // LOOK-005 Teams sits at the top of the Fighters list: ticked = attack only the other team, unticked = free-for-all.
 {const was=await page.locator('#matchTeams').isChecked();await page.locator('.countTeams').click();await page.waitForFunction(w=>document.querySelector('#matchTeams').checked!==w&&document.querySelector('#countPanel').open,was);{const txt=await page.locator('#countPicker').textContent();assert.equal(txt.includes('Teams'),!was);assert.ok(!/free-for-all/i.test(txt),'LOOK-011 no free-for-all wording');}await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:60000});if(was){await page.locator('.countTeams').click();await page.waitForFunction(()=>document.querySelector('#matchTeams').checked);}await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:60000});}
 await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#countPanel').open&&document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4);
 assert.equal(await page.locator('#crowdCount').inputValue(),'3');assert.equal(await page.getByLabel('Fighter 2 appearance',{exact:true}).inputValue(),'random');
 await page.locator('.rosterCard[data-slot="2"] .rosterName').click();await page.waitForFunction(()=>document.querySelector('.rosterCard[data-slot="2"]').classList.contains('selected')&&document.querySelector('#rosterPreviewStatus').dataset.slot==='2');
 await page.locator('#closeRoster').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===4,{},{timeout:60000});
 {const m=(await state()).metrics;assert.ok(m.skins.slice(1).every(id=>id.startsWith('look:')),'random lineup');assert.equal(new Set(m.skins.slice(1)).size,3);}
 // LOOK-006 team colours in Customize: with Teams ticked, team 1 cards are red and team 2 cards green.
 await page.locator('#matchTeams').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!!window.__TTTC_STATE__().metrics.match?.teams,{},{timeout:60000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4);
 {const cards=await page.evaluate(()=>[...document.querySelectorAll('.rosterCard')].map(c=>({slot:c.dataset.slot,team:c.dataset.team,red:c.classList.contains('team1'),green:c.classList.contains('team2')})));const want=[1,2,1,2];for(const c of cards){assert.equal(Number(c.team),want[Number(c.slot)]);assert.equal(c.red,want[Number(c.slot)]===1);assert.equal(c.green,want[Number(c.slot)]===2);}
  assert.deepEqual(await page.locator('.rosterSide > strong').allTextContents(),['Team 1 · green · 2','Team 2 · red · 2']);await page.screenshot({path:'avatar-evidence/customize-teams.png'}).catch(()=>{});}
 await page.locator('#closeRoster').click();await page.waitForFunction(()=>!document.querySelector('#rosterPanel').open&&window.__TTTC_STATE__().ready,{},{timeout:60000});
 await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&!window.__TTTC_STATE__().metrics.match?.teams,{},{timeout:60000});
 // LOOK-007 every fighter looked the same in a 10 v 11: picks applied for one size must not copy fighter 2 into every other size, and All skins draws every style with its own look.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===4);
 await page.getByLabel('Fighter 2 appearance',{exact:true}).selectOption('wrestler');await page.locator('#applyRoster').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===4&&window.__TTTC_STATE__().metrics.skins[1]==='wrestler',{},{timeout:60000});
 assert.equal(await page.locator('#blueSkin').inputValue(),'random');
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'10 v 11 · 21 · random opponents',exact:true}).click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===21,{},{timeout:90000});
 assert.equal(await page.locator('#arenaSize').inputValue(),'large','CAGE-001 21 fighters get the large cage');{const k=(await state()).metrics.skins.slice(1);assert.equal(new Set(k).size,20,'twenty different fighters');assert.equal(new Set(k.map(id=>id.split(':')[1])).size,10,'every style');}
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'All skins · random opponents',exact:true}).click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count>=11,{},{timeout:90000});
 {const k=(await state()).metrics.skins.slice(1);assert.ok(k.every(id=>id.startsWith('look:')),'All skins gives each fighter its own look');assert.ok(new Set(k.map(id=>id.split(':')[1])).size>=10,'All skins draws every style');}
 // LOOK-008 Customize columns: odd-numbered fighters left (You are 1), even right, and the You card keeps its normal size.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'10 v 11 · 21 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===21);
 {const cols=await page.evaluate(()=>[...document.querySelectorAll('.rosterSide')].map(c=>[...c.querySelectorAll('.rosterCard')].map(r=>Number(r.dataset.slot))));assert.ok(cols[0].every(i=>i%2===0)&&cols[0].length===11,'odd numbers left');assert.ok(cols[1].every(i=>i%2===1)&&cols[1].length===10,'even numbers right');
  const h=await page.evaluate(()=>{const c=[...document.querySelectorAll('.rosterCard')];return [c.find(x=>x.dataset.slot==='0').getBoundingClientRect().height,c.find(x=>x.dataset.slot==='2').getBoundingClientRect().height];});assert.ok(h[0]<h[1]*1.3,'You card not stretched '+JSON.stringify(h));}
 await page.locator('#closeRoster').click();await page.waitForFunction(()=>!document.querySelector('#rosterPanel').open&&window.__TTTC_STATE__().ready,{},{timeout:90000});
 // CAGE-001 the cage follows the count, and a size picked afterwards stays for that match.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'2 v 2 · 4 · random opponents',exact:true}).click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===4,{},{timeout:60000});assert.equal(await page.locator('#arenaSize').inputValue(),'small');
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'3 v 3 · 6 · random opponents',exact:true}).click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.count===6,{},{timeout:60000});assert.equal(await page.locator('#arenaSize').inputValue(),'medium');
 await page.selectOption('#arenaSize','large');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.arenaRadius===5.15,{},{timeout:60000});await page.locator('#load').click();await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.arenaRadius===5.15,{},{timeout:60000});
 // LOOK-010 a finger on a button in the Fighters list can scroll it, even with a joystick touch left behind.
 await page.evaluate(()=>{const j=document.querySelector('#joystick'),r=j.getBoundingClientRect();j.dispatchEvent(new PointerEvent('pointerdown',{pointerId:77,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));});
 await page.locator('#countPicker').evaluate(b=>b.click());await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 {const r=await page.evaluate(()=>{const b=document.querySelector('#countRows .countPick'),t=new Touch({identifier:5,target:b,clientX:10,clientY:10}),e=new TouchEvent('touchmove',{touches:[t],targetTouches:[t],changedTouches:[t],bubbles:true,cancelable:true});b.dispatchEvent(e);return {blocked:e.defaultPrevented,action:getComputedStyle(b).touchAction,list:getComputedStyle(document.querySelector('#countPanel')).touchAction};});
  assert.equal(r.blocked,false,'touchmove on a list button is not blocked');assert.notEqual(r.action,'none','list buttons can pan');assert.equal(r.list,'pan-y');}
 await page.locator('#closeCount').click();
 // LOOK-011 Customize says only whether Teams is ticked, never free-for-all.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'2 v 2 · 4 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open);
 {const f=await page.locator('#rosterFormat').textContent();assert.ok(/Teams (on|off)/.test(f)&&!/free-for-all|solo/i.test(f),f);}
 await page.locator('#closeRoster').click();await page.waitForFunction(()=>!document.querySelector('#rosterPanel').open&&window.__TTTC_STATE__().ready,{},{timeout:60000});
 // LOOK-012 with Teams on, the Team switch moves a fighter to the other team and the match uses the new sizes: in a 3 v 3, moving fighters 3 and 5 makes it 1 v 5.
 await page.locator('#matchTeams').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:60000});
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'3 v 3 · 6 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open&&document.querySelectorAll('.rosterCard').length===6);
 assert.equal(await page.locator('.rosterCard[data-slot="0"] .teamSwitch').count(),0,'You have no switch');
 // LOOK-014 Team 1 (left) is green and Team 2 (right) is red.
 assert.deepEqual(await page.evaluate(()=>['0','1'].map(k=>getComputedStyle(document.querySelector(`.rosterCard[data-slot="${k}"]`)).borderLeftColor)),['rgb(123, 215, 163)','rgb(255, 97, 90)']);
 {const g=await page.evaluate(()=>{const c=document.querySelector('.rosterCard[data-slot="1"]'),w=c.querySelector('.teamSwitch').getBoundingClientRect(),r=c.getBoundingClientRect(),n=c.querySelector('.rosterName'),range=document.createRange();range.selectNodeContents(n);const t=range.getBoundingClientRect();return {w:w.width,left:w.left,right:w.right,cardRight:r.right,cardWidth:r.width,textRight:t.right};});
  assert.ok(g.w<=110,'Team switch is a small pill '+JSON.stringify(g));assert.ok(g.cardRight-g.right<=12,'pill sits in the top right corner');assert.ok(g.textRight<=g.left+1,'the card heading is not covered '+JSON.stringify(g));}
 const pickBefore=await page.locator('.rosterCard[data-slot="2"] select').first().inputValue();
 await page.locator('.rosterCard[data-slot="2"] .teamSwitch').click();await page.locator('.rosterCard[data-slot="4"] .teamSwitch').click();
 {const cols=await page.evaluate(()=>[...document.querySelectorAll('.rosterSide')].map(c=>[...c.querySelectorAll('.rosterCard')].map(r=>Number(r.dataset.slot))));assert.deepEqual(cols[0],[0],'only You on Team 1');assert.deepEqual(cols[1].slice().sort(),[1,2,3,4,5]);
  assert.match(await page.locator('#rosterFormat').textContent(),/^1 v 5 · /);assert.equal(await page.locator('.rosterCard[data-slot="2"] select').first().inputValue(),pickBefore,'the fighter keeps its pick');
  assert.equal(await page.locator('.rosterCard[data-slot="2"] .rosterName').textContent().then(t=>t.startsWith('Fighter 3 · Team 2')),true,'the fighter keeps its number');}
 await page.locator('#applyRoster').click();await page.waitForFunction(()=>{const m=window.__TTTC_STATE__().metrics;return window.__TTTC_STATE__().ready&&m.count===6&&JSON.stringify(m.match?.teams)==='[0,1,1,1,1,1]';},{},{timeout:90000});
 assert.match(await page.locator('#countPicker').textContent(),/^1 v 5 · 6 · Teams/);
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);await page.getByRole('button',{name:'3 v 3 · 6 · customize',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#rosterPanel').open);
 await page.locator('.rosterCard[data-slot="2"] .teamSwitch').click();await page.locator('.rosterCard[data-slot="4"] .teamSwitch').click();assert.match(await page.locator('#rosterFormat').textContent(),/^3 v 3 · /);
 await page.locator('#applyRoster').click();await page.waitForFunction(()=>{const m=window.__TTTC_STATE__().metrics;return window.__TTTC_STATE__().ready&&JSON.stringify(m.match?.teams)==='[0,1,0,1,0,1]';},{},{timeout:90000});
 await page.locator('#matchTeams').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change'))});await page.waitForFunction(()=>window.__TTTC_STATE__().ready,{},{timeout:60000});
 console.log('Team switch: 3 v 3 became 1 v 5 and back');
 // LOOK-009 the Fighters list scrolls right away: while it is open the game behind it is not stepped, and a 21 fighter lineup's bodies attach over several frames.
 await page.locator('#countPicker').click();await page.waitForFunction(()=>document.querySelector('#countPanel').open);
 {const t=await page.evaluate(()=>new Promise(r=>{const p=document.querySelector('#countPanel');const t0=performance.now();p.scrollTop=400;requestAnimationFrame(()=>requestAnimationFrame(()=>r({ms:performance.now()-t0,top:p.scrollTop})));}));assert.ok(t.top>0,'list scrolls');assert.ok(t.ms<1000,'no long freeze '+JSON.stringify(t));}
 await page.locator('#closeCount').click();
 /* SETUP-001 Setup defaults */{const p2=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true});await p2.goto('http://127.0.0.1:4173/?diagnostics=1');await p2.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:120000});assert.equal(await p2.locator('#ai').inputValue(),'nearest');assert.match(await p2.locator('label:has(#ai)').innerText(),/^Opponent's Style/);assert.equal(await p2.locator('#blueSkin').inputValue(),'all');const st=await p2.evaluate(()=>window.__TTTC_STATE__().metrics.skins);assert.ok(st.length>=2,'default lineup '+st.length);await p2.close();console.log('Setup defaults: Opponent\'s Style starts on Characters Default style, Opponent skin on All skins');}
 console.log('Fighters sheet: per-size Customize, card tap selects the fighter, random lineup passed.');
 // NAME-001..003: your fighter's name, Hadxian "The Almighty" King by default, renamed on the phone and kept after a reload.
 const fullName=()=>page.locator('#playerNameButton').getAttribute('data-name');
 assert.equal(await fullName(),'Hadxian "The Almighty" King');assert.equal(await page.locator('#hudPlayerName').textContent(),'The Almighty');
 {/* NAME-005: the life bar names the opponent by who they are */const t=await page.locator('#targetName').textContent();assert.ok(t&&!/^(Blue|Target \d+)$/.test(t),'opponent life bar name: '+t);}
 await page.locator('#playerNameButton').click();await page.waitForFunction(()=>document.querySelector('#namePanel').open);
 await page.locator('#playerFirst').fill('');await page.locator('#savePlayerName').click();assert.equal(await page.locator('#playerNameError').isVisible(),true,'an empty first name is refused');
 await page.locator('#playerFirst').fill('Mia');await page.locator('#playerLast').fill('Santos<b>');await page.locator('#playerFight').fill('"Storm"');
 assert.equal(await page.locator('#playerNamePreview').textContent(),'Mia "Storm" Santos b');
 await page.locator('#playerLast').fill('Santos');await page.locator('#savePlayerName').click();await page.waitForFunction(()=>!document.querySelector('#namePanel').open);
 assert.equal(await fullName(),'Mia "Storm" Santos');
 assert.equal(await page.locator('#hudPlayerName').textContent(),'Storm','the life bar shows the fight name');
 await page.reload();await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:60000});
 assert.equal(await fullName(),'Mia "Storm" Santos','the name stays after a reload');
 await page.locator('#playerNameButton').click();await page.locator('#resetPlayerName').click();await page.locator('#closePlayerName').click();
 assert.equal(await fullName(),'Hadxian "The Almighty" King');
 console.log('Fighter name: default, rename, refused empty name, kept after reload, back to default passed.');
 console.log('Browser acceptance: two simultaneous touch pointers, movement during jab, elbow buttons, portrait/landscape, both engines, framing, Arcade/Cinematic/fixed/orbit and side-lock controls; four-direction joystick no-scroll checks passed.');
}finally{await browser.close();}
