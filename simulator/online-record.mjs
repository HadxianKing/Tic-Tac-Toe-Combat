// NET-005 review: two phone-size windows in headless Chrome play one Online fight. One hosts a room, the
// other opens the room link; the host starts the fight; the guest walks and jabs from their own window and
// the host's game must see it; both screens are saved with the numbers. Runs once over a link between the
// two windows (?net=local) and once over the real free internet service (PeerJS). Never deploys anything.
import {chromium} from 'playwright-core';import fs from 'node:fs/promises';
const out='avatar-evidence/online-record';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const facts={},log=[];const fail=m=>{throw new Error(m);};
const phone={viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2};
const base='http://127.0.0.1:4173/?diagnostics=1&countdown=1';
async function round(net){
 const errors=[],sharedCtx=net==='local'?await browser.newContext(phone):null;
 const ctxA=sharedCtx??await browser.newContext(phone),ctxB=sharedCtx??await browser.newContext(phone);
 const open=async(ctx,url,label)=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(label+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(label+' console: '+m.text());});await p.goto(url);await p.waitForFunction(()=>window.__TTTC_STATE__?.()?.ready,{},{timeout:120000});return p;};
 const net_=p=>p.evaluate(()=>window.__TTTC_NET__());const f={net};facts[net]=f;
 const A=await open(ctxA,base+'&net='+net+'&netname=Host','host');
 try{
  await A.locator('#gameMode').evaluate(e=>{e.value='online';e.dispatchEvent(new Event('change'));});
  await A.waitForSelector('#onlinePanel[open]');await A.locator('#onlineHost').click();
  await A.waitForFunction(()=>window.__TTTC_NET__().code.length===4,{},{timeout:60000});const code=(await net_(A)).code;f.code=code;
  await A.screenshot({path:`${out}/${net}-host-room.png`});log.push(net+'-host-room');
  const link=await A.locator('#onlineLink').inputValue();if(!link.includes('room='+code))fail('share link '+link);f.link=link.replace(/^https?:\/\/[^/]+/,'');
  const B=await open(ctxB,base+'&net='+net+'&netname=Guest&room='+code,'guest');
  await B.waitForFunction(()=>{const n=window.__TTTC_NET__();return n.role==='guest'&&/In room/.test(n.status);},{},{timeout:60000});
  await A.waitForFunction(()=>window.__TTTC_NET__().guests.length===1,{},{timeout:30000});
  await A.waitForFunction(()=>!document.querySelector('#onlineStart').disabled,{},{timeout:10000});
  await A.screenshot({path:`${out}/${net}-host-friend-joined.png`});await B.screenshot({path:`${out}/${net}-guest-waiting.png`});log.push(net+'-joined');
  await A.locator('#onlineStart').click();
  await B.waitForFunction(()=>{const n=window.__TTTC_NET__();return n.hasView&&n.received>10;},{},{timeout:120000});
  await A.waitForFunction(()=>window.__TTTC_STATE__().playing,{},{timeout:30000});
  const startA=await net_(A),startB=await net_(B);f.start={hostHumans:startA.fight?.humans,guestPerm:startB.perm,nodes:startB.nodes,mismatch:startB.mismatch};if(startB.mismatch)fail('guest says the game versions differ');if(JSON.stringify(startA.fight?.humans)!=='[0,1]')fail('host fight humans '+JSON.stringify(startA.fight?.humans));
  const before=startA.fight.positions[1];
  // the guest walks: hold a direction on the keyboard for 1.5 s in the guest's window
  await B.bringToFront();const t0=Date.now(),simBefore=startA.fight.ticks;await B.keyboard.down('ArrowLeft');/* hold until the host's game has the guest's fighter 0.5 m away (the CI machine draws two games slowly, so the time it takes varies) */await A.waitForFunction(b=>{const p=window.__TTTC_NET__().fight?.positions?.[1];return p&&Math.hypot(p[0]-b[0],p[2]-b[2])>.5;},before,{timeout:12000,polling:100}).catch(()=>{});await B.keyboard.up('ArrowLeft');await B.waitForTimeout(400);
  const afterWalk=await net_(A),moved=Math.hypot(afterWalk.fight.positions[1][0]-before[0],afterWalk.fight.positions[1][2]-before[2]);f.walk={before,after:afterWalk.fight.positions[1],moved:+moved.toFixed(3),heldMs:Date.now()-t0,hostSimSeconds:+((afterWalk.fight.ticks-simBefore)/30).toFixed(2),guestInput:afterWalk.guests[0]?.input};
  if(moved<.3)fail(net+': the guest\'s fighter moved only '+moved.toFixed(2)+' m on the host');
  const guestSees=await B.evaluate(()=>window.__TTTC_STATE__().metrics.positions[0]);const seenGap=Math.hypot(guestSees[0]-afterWalk.fight.positions[1][0],guestSees[2]-afterWalk.fight.positions[1][2]);f.walk.guestSees=guestSees;f.walk.seenGap=+seenGap.toFixed(3);if(seenGap>.5)fail(net+': the guest sees their fighter '+seenGap.toFixed(2)+' m from where the host has it');
  await A.screenshot({path:`${out}/${net}-host-fight.png`});await B.screenshot({path:`${out}/${net}-guest-fight.png`});log.push(net+'-fight');
  // the guest jabs
  const thrown0=(await net_(A)).fight.thrown?.[1]??0;for(let k=0;k<4;k++){await B.locator('#jab').tap();await B.waitForTimeout(450);}
  await A.waitForTimeout(600);const thrown=(await net_(A)).fight.thrown?.[1]??0;f.jabs={before:thrown0,after:thrown};if(thrown<=thrown0)fail(net+': the guest\'s jabs did not reach the host');
  await B.screenshot({path:`${out}/${net}-guest-jab.png`});await A.screenshot({path:`${out}/${net}-host-sees-jab.png`});log.push(net+'-jab');
  const nb=await net_(B),na=await net_(A);f.link_={ping:nb.ping,received:nb.received,frames:nb.frames,hostSentKB:+(na.sentBytes/1024).toFixed(1),guestHud:await B.evaluate(()=>({hp:document.querySelector('#hp0')?.textContent,target:document.querySelector('#targetName')?.textContent,bar:document.querySelector('#onlineBarText')?.textContent}))};
  // the guest leaves: the computer takes over on the host
  await B.close();await A.waitForFunction(()=>window.__TTTC_NET__().guests.length===0,{},{timeout:30000});const left=await net_(A);f.left={status:left.status,humans:left.fight?.humans};if(JSON.stringify(left.fight?.humans)!=='[0]')fail('after leaving, humans '+JSON.stringify(left.fight?.humans));
  await A.screenshot({path:`${out}/${net}-host-after-guest-left.png`});log.push(net+'-left');
  f.errors=errors.slice();if(errors.length)fail(net+' page errors: '+errors.join(' | '));
 }catch(e){f.error=String(e);try{await A.screenshot({path:`${out}/${net}-failure-host.png`});f.hostNet=await net_(A);}catch{}throw e;}
 finally{await fs.writeFile(out+'/facts.json',JSON.stringify({facts,log},null,1));await ctxA.close().catch(()=>{});if(!sharedCtx)await ctxB.close().catch(()=>{});}
}
let failed=null;
for(const net of ['local','peer']){try{await round(net);console.log(net+' round passed');}catch(e){console.log(net+' round failed: '+e);failed=failed??e;}}
await fs.writeFile(out+'/facts.json',JSON.stringify({facts,log},null,1));console.log(JSON.stringify(facts,null,1));
await browser.close();if(failed)throw failed;
