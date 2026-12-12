import test from 'node:test';
import assert from 'node:assert/strict';
import {REVERSALS,TOP_EDGES,pairedGroundStep,planTopAdvance,soloGroundStep,reentryRule} from './ground-reversal-policy.mjs';
function runPolicyTests(){
 const d={down:true},u={up:true},idle={},strike={down:true,striking:true},cases=[];
 const check=(name,result)=>cases.push([name,!!result]);
 const s={top:0,position:"half-guard",sweep:0,sweepPosition:"half-guard",dominance:0};
 for(const [position,r] of Object.entries(REVERSALS)){
  const x={...s,position,sweepPosition:position};
  check(position+" before threshold",pairedGroundStep(x,[d,d],1.99).event==="sweep-progress");
  const y=pairedGroundStep({...x,sweep:1.99},[strike,d],.01);
  check(position+" fixed endpoint",y.event==="sweep"&&y.top===1&&y.position===r.route.at(-1)&&y.requiresAnimationCommit);
  check(position+" symmetric roles",pairedGroundStep({...x,top:1},[d,d],2).top===0);
  check(position+" early release",pairedGroundStep({...x,sweep:1.9},[u,d],.05).event==="release-top");
  check(position+" preference ignored",pairedGroundStep({...x,preferred:"north-south"},[d,d],2).position===r.route.at(-1));
 }
 check("interruption cancels",pairedGroundStep({...s,interrupted:true},[d,d],2).event==="cancel");
 check("release down resets",pairedGroundStep({...s,sweep:1.9},[d,idle],.1).sweep===0);
 check("position change resets",pairedGroundStep({...s,position:"mount",sweep:1.9},[d,d],.1).sweep===.1);
 check("animation locks duplicate reversal",pairedGroundStep({...s,transitionActive:true},[d,d],2).event==="transition-active");
 check("back cap",pairedGroundStep({...s,position:"back-control",dominance:9.9},[d,d],.1).event==="referee-reset");
 check("back release turtle",pairedGroundStep({...s,position:"back-control"},[u,idle],.1).posture==="turtle");
 check("half release supine",pairedGroundStep(s,[u,idle],.1).posture==="supine");
 check("north reversal chain",pairedGroundStep({...s,position:"north-south"},[d,d],2).route.join(",")==="side-control,mount");
 check("one-knee not auto sweep",pairedGroundStep({...s,position:"one-knee"},[d,d],2).event==="delegate");
 for(const hz of [60,120]){
  let x={...s},e;
  for(let i=0;i<hz*2;i++){e=pairedGroundStep(x,[d,d],1/hz);if(i<hz*2-1&&e.event!=="sweep-progress")break;x={...x,...e};}
  check("fixed step "+hz,e.event==="sweep");
 }
 const edges=Object.values(TOP_EDGES).flat().map(e=>e.id);
 check("half to north via side",planTopAdvance("half-guard","north-south",edges)?.route.map(e=>e.to).join(",")==="side-control,north-south");
 check("full to mount via half",planTopAdvance("full-guard","mount",edges)?.next.to==="half-guard");
 check("turtle default no jump",planTopAdvance("turtle","mount",edges)===null);
 check("optional turtle breakdown via side",planTopAdvance("turtle","mount",edges,{allowTurtleAdvance:true})?.route.map(e=>e.to).join(",")==="side-control,mount");
 check("turtle back take optional",planTopAdvance("turtle","back-control",edges,{allowTurtleAdvance:true})?.next.to==="back-control");
 check("no enabled transition",planTopAdvance("half-guard","mount",[])===null);
 check("no compulsory mount to back",planTopAdvance("mount","back-control",edges)===null);
 check("no action at preference",planTopAdvance("side-control","side-control",edges)===null);
 check("solo rise vulnerable",soloGroundStep("supine",u).damageImmune===false);
 check("solo turtle roll",soloGroundStep("turtle",d).posture==="supine");
 check("solo turtle rise",soloGroundStep("turtle",u).event==="voluntary-rise");
 check("solo scoot",soloGroundStep("supine",{move:true}).event==="scoot");
 check("supine reentry",reentryRule("standing","supine",true).position==="half-guard");
 check("turtle reentry",reentryRule("standing","turtle",true).position==="turtle");
 check("distance gate",reentryRule("standing","turtle",false).event==="reject");
 check("paired reentry rejected",reentryRule("standing","paired",true).event==="reject");
 return cases;
}
for(const [name,passed] of runPolicyTests())test(name,()=>assert.equal(passed,true));


import {SoloGroundBook} from './ground-reversal-policy.mjs';
test('independent passive recovery waits three untouched seconds; contact resets timer; rising stays vulnerable',()=>{const b=new SoloGroundBook();b.detach(1,'supine');assert.equal(b.step(1,2.9,{passive:true}).event,'stay');assert.equal(b.step(1,.2,{passive:true,touched:true}).idle,0);assert.equal(b.step(1,3,{passive:true}).event,'begin-rise');assert.equal(b.snapshot(1).damageImmune,false);assert.equal(b.step(1,1,{ko:true}).event,'knockout');});
test('clinch during rise reserves extended tie and waits for actual upright animation commit',()=>{const b=new SoloGroundBook();b.detach(1,'supine');b.step(1,3,{passive:true});assert.equal(b.request(0,1,true).event,'queue-extended-clinch');assert.equal(b.step(1,2.99,{animationComplete:true,pendingEligible:true}).event,'rising');assert.equal(b.step(1,.01,{animationComplete:false,pendingEligible:true}).event,'rising');assert.deepEqual(b.step(1,0,{animationComplete:true,pendingEligible:true}),{event:'attach-extended-clinch',attacker:0,target:1,range:'extended',damageImmune:false});});
test('solo reentry uses posture and reserves single opponent; invalid range cancels',()=>{const b=new SoloGroundBook();b.detach(1,'turtle');assert.equal(b.request(0,1,true).position,'turtle');assert.equal(b.request(2,1,true).event,'reject');assert.equal(b.commitReentry(0,1,true).position,'turtle');b.detach(1,'supine');assert.equal(b.request(0,1,true).position,'half-guard');assert.equal(b.commitReentry(0,1,false).event,'cancel');assert.equal(b.step(1,20,{}).event,'stay');assert.equal(b.step(1,0,{up:true}).damageImmune,false);});
