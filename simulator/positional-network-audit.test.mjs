import test from 'node:test';
import assert from 'node:assert/strict';
import {newGround,stepGround,resetShot,validateTiming,POSITIONS} from './positional-network.mjs';
import {GameplayAudit,roundRobin} from './gameplay-audit.mjs';
test('default holds; favorite advances only unresisted',()=>{
 const s=newGround('a','b');assert.equal(stepGround(s,10,{down:true}).event,null);
 const a=stepGround(s,1,{down:true},{},['mount']).state;
 assert.equal(a.advance,1);const b=stepGround(a,.1,{down:true},{up:true},['mount']).state;
 assert.equal(b.advance,0);assert.equal(stepGround(b,2,{down:true},{},['mount']).event.to,'mount');
});
test('reversal role swap and connected guard clips',()=>{
 const r=stepGround(newGround('a','b','mount'),4,{}, {down:true});
 assert.equal(r.state.top,'b');assert.equal(r.state.position,'side-control');assert.equal(r.event.clips.length,2);
});
test('bottom strike interrupts reversal',()=>{
 const s=stepGround(newGround('a','b','turtle'),2,{}, {down:true}).state;
 assert.equal(stepGround(s,.1,{}, {down:true,striking:true}).state.reversal,0);
});
test('back escape then turtle escape: eight seconds, no referee',()=>{
 const e=stepGround(newGround('a','b','back-control'),6,{down:true},{up:true});
 assert.equal(e.state.position,'turtle');const s=stepGround(e.state,2,{down:true},{up:true});
 assert.equal(s.event.to,'facing-clinch');assert.equal(s.state,null);
});
test('resistance resets takedown; reversal always longer than escape',()=>{
 assert.equal(resetShot(.1,.9,true,true,false),0);assert.throws(()=>validateTiming({...POSITIONS,mount:{...POSITIONS.mount,reversal:2}}));
});
test('multi-victim attribution and deduplication, independent position clocks',()=>{
 const a=new GameplayAudit({matchId:'m',build:'candidate',runtime:'crowd',seed:1,configVersion:'v1',roster:[{id:'a'},{id:'b'},{id:'c'}]});
 a.attempt(0,{id:'1',actor:'a',strike:'kick',target:'b',phase:'standing'});
 assert.equal(a.contact(.1,{id:'1',victim:'b',zone:'body',outcome:'landed',damage:5}),true);
 assert.equal(a.contact(.1,{id:'1',victim:'b',zone:'body',outcome:'landed',damage:5}),false);
 a.contact(.1,{id:'1',victim:'c',zone:'leg',outcome:'blocked',damage:1});a.finish(.2,'1','landed');
 a.interval(1,1,[{id:'a',phase:'ground',position:'side-control',control:true},{id:'b',phase:'ground',position:'side-control'},{id:'c',phase:'standing'}]);
 const r=a.report();assert.equal(r.fighters.a.attempts,1);assert.equal(r.fighters.a.landed,1);assert.equal(r.fighters.a.blocked,1);assert.equal(r.fighters.a.opponents.c.damage,1);assert.equal(r.fighters.a.controlSeconds,1);assert.equal(r.openAttempts.length,0);
});
test('round robin counts and swapped sides',()=>{
 assert.equal(roundRobin(Array.from({length:10},(_,i)=>i),[1],['duel']).length,90);
 assert.equal(roundRobin(Array.from({length:20},(_,i)=>i),[1,2],['duel','crowd']).length,1520);
});
