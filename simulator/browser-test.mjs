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
  const before=(await state()).metrics.positions[0];
  const touch=await page.context().newCDPSession(page);
  const box=await page.locator('#joystick').boundingBox();assert.ok(box);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height*.12}]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().input.z<0);
  await page.waitForFunction(p=>window.__TTTC_STATE__().metrics.positions[0][0]>p+.12,before[0],{timeout:15000});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>window.__TTTC_STATE__().input.z===0);
  await page.locator('#jab').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===1);
  await page.locator('#cross').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.count===2);
  await page.locator('#clinch').tap();await page.waitForFunction(()=>window.__TTTC_STATE__().metrics.action.mode==='entering'||window.__TTTC_STATE__().metrics.action.mode==='clinch');
  await page.locator('#clinch').tap();await page.waitForFunction(()=>['exiting','free'].includes(window.__TTTC_STATE__().metrics.action.mode));
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='landscape'&&!window.__TTTC_STATE__().playing);
  assert.ok((await state()).framed);
  const layout=await page.evaluate(()=>{const v=document.querySelector('#view').getBoundingClientRect(),c=document.querySelector('#controller').getBoundingClientRect();return {side:c.right<=v.left+1,within:v.bottom<=innerHeight+1&&c.bottom<=innerHeight+1&&document.querySelector('#actions').getBoundingClientRect().left>=v.right-1,overflow:document.documentElement.scrollWidth>innerWidth};});
  assert.ok(layout.side&&layout.within&&!layout.overflow,JSON.stringify(layout));
  await page.screenshot({path:'landscape-'+engine+'.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>window.__TTTC_STATE__().orientation==='portrait');
  assert.ok((await state()).framed);
  await touch.detach();
 }
 assert.deepEqual(errors,[]);
 console.log('Browser acceptance: portrait/landscape, two engines, real Chromium touch input, advance, release, pause-on-rotation, framing and side-by-side layout passed.');
}finally{await browser.close();}
