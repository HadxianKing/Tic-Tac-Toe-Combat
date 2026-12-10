import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?diagnostics=1');
 await page.waitForFunction(()=>window.__TTTC_STATE__?.().ready,{},{timeout:30000});
 const state=()=>page.evaluate(()=>window.__TTTC_STATE__());
 assert.equal((await state()).orientation,'portrait');assert.ok((await state()).framed);
 for(const engine of ['cannon','rapier']){
  await page.selectOption('#engine',engine);
  await page.waitForFunction(e=>window.__TTTC_STATE__?.().ready&&window.__TTTC_STATE__().metrics.engine===e,engine,{timeout:30000});
  await page.selectOption('#camera','arcade');assert.equal((await state()).cameraMode,'arcade');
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
  await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===1&&window.__TTTC_STATE__().input.z<0);
  await page.waitForFunction(p=>window.__TTTC_STATE__().metrics.positions[0][2]<p-.02,simultaneousBefore[2],{timeout:10000});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0);
  await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===2);
  const wideDistance=(await state()).cameraDistance;
  await page.locator('#clinch').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='clinch',{},{timeout:30000});
  await page.waitForFunction(d=>window.__TTTC_STATE__().cameraDistance<d&&window.__TTTC_STATE__().framed,wideDistance,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#hook').textContent==='Short punch'&&document.querySelector('#uppercut').textContent==='Knee');
  await page.waitForFunction(()=>document.querySelector('#leadKick').textContent==='Lead knee'&&document.querySelector('#rearKick').textContent==='Rear knee'&&window.__TTTC_STATE__().metrics.clinchGrip.includes('mutual right collar tie'));
  await page.screenshot({path:'landscape-collar-tie.png'});
  await page.waitForFunction(()=>document.querySelector('#jab').textContent==='Lead elbow');
  await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='leadElbow');
  await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.punch==='rearElbow');
  await page.locator('#clinch').tap();await page.waitForFunction(()=>['exiting','free'].includes(window.__TTTC_STATE__().metrics.action.mode));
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
  await page.selectOption('#camera','arcade');assert.equal((await state()).cameraMode,'arcade');
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='portrait');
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
 assert.equal(await page.locator('#redSkin option').count(),10);assert.equal(await page.locator('#blueSkin option').count(),10);
 await page.selectOption('#redSkin','boxer');await page.selectOption('#blueSkin','topknot');
 await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.skins.join(',')==='boxer,topknot');
 await page.selectOption('#engine','cannon');await page.waitForFunction(()=>window.__TTTC_STATE__().ready&&window.__TTTC_STATE__().metrics.engine==='cannon'&&window.__TTTC_STATE__().metrics.skins.join(',')==='boxer,topknot');
 await page.screenshot({path:'landscape-skins.png'});
 await page.locator('#skinPanel').evaluate(e=>e.open=false);
 await page.locator('#motionPanel').evaluate(e=>e.open=true);
 await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('mapped joints'),{},{timeout:15000});
 await page.selectOption('#motionSelect','punch');await page.waitForFunction(()=>document.querySelector('#motionStatus').textContent.includes('mapped joints'),{},{timeout:15000});
 console.log('Imported VRMA preview loaded idle and punch clips.');
 assert.deepEqual(errors,[]);
 console.log('Browser acceptance: two simultaneous touch pointers, movement during jab, elbow buttons, portrait/landscape, both engines, framing, Arcade/Cinematic/fixed/orbit and side-lock controls; four-direction joystick no-scroll checks passed.');
}finally{await browser.close();}
