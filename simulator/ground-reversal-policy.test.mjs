import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedGroundStep,soloGroundStep,reentryRule} from './ground-reversal-policy.mjs';
function runPolicyTests() {
 const down={down:true},up={up:true},idle={},strike={down:true,striking:true};
 const state={top:0,position:"half-guard",sweep:0,dominance:0};
 const cases=[
 ["both down before threshold",pairedGroundStep(state,[down,down],1.99).event==="sweep-progress"],
 ["both down at threshold",pairedGroundStep({...state,sweep:1.99},[down,down],.01).top===1],
 ["top strikes do not cancel sweep",pairedGroundStep({...state,sweep:1.9},[strike,down],.1).event==="sweep"],
 ["top releases early",pairedGroundStep({...state,sweep:1.9},[up,down],.05).event==="release-top"],
 ["release leaves bottom supine",pairedGroundStep(state,[up,idle],.1).posture==="supine"],
 ["release leaves bottom turtle",pairedGroundStep({...state,position:"turtle"},[up,idle],.1).posture==="turtle"],
 ["interruption cancels",pairedGroundStep({...state,interrupted:true},[down,down],2).event==="cancel"],
 ["releasing down resets sweep",pairedGroundStep({...state,sweep:1.9},[down,idle],.1).sweep===0],
 ["reversal works for either fighter",pairedGroundStep({...state,top:1},[down,down],2).top===0],
 ["mount not neutral sweep",pairedGroundStep({...state,position:"mount"},[down,down],2).event==="delegate"],
 ["back control timed reset",pairedGroundStep({...state,position:"back-control",dominance:9.9},[down,idle],.1).event==="referee-reset"],
 ["back control release to turtle",pairedGroundStep({...state,position:"back-control"},[up,idle],.1).posture==="turtle"],
 ["solo voluntary rise vulnerable",soloGroundStep("supine",up).damageImmune===false],
 ["solo turtle rolls supine",soloGroundStep("turtle",down).posture==="supine"],
 ["solo turtle stands fully",soloGroundStep("turtle",up).event==="voluntary-rise"],
 ["solo scoot",soloGroundStep("supine",{move:true}).event==="scoot"],
 ["supine reentry",reentryRule("standing","supine",true).position==="half-guard"],
 ["turtle reentry",reentryRule("standing","turtle",true).position==="turtle"],
 ["distant reentry rejected",reentryRule("standing","turtle",false).event==="reject"],
 ["paired target reentry rejected",reentryRule("standing","paired",true).event==="reject"]
 ];return cases;
}
for(const [name,passed] of runPolicyTests())test(name,()=>assert.equal(passed,true));
