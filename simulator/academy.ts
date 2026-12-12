import {LOADOUT_BUTTONS,LOADOUT_MODES,type Loadout} from './loadouts';
import {strikeLabels} from './actions';
import {triggerText,COMBO_STEPS,type Combo} from './combinations';
import {gripLabels,gripNotes,type Grip} from './grips';
import {groundLabels,type AdvancedGround} from './grapple';
import {PAD_NAMES,type PadBindings} from './gamepad';
export type GuideItem={id:string,title:string,text:string};
export function buildControlGuide(moves:Loadout,combos:readonly Combo[],grip:Grip,ground:AdvancedGround,pad:PadBindings):GuideItem[]{
 const list:GuideItem[]=[{id:'intro',title:'Striking controls',text:'Move with the joystick. The following are your standing striking-range assignments. Inside range, clinch and ground controls remain contextual.'}];
 for(const [i,a] of LOADOUT_BUTTONS.entries())for(const mode of LOADOUT_MODES){const key=a+':'+mode,move=moves[key],label=move==='none'||!move?'Unassigned':strikeLabels[move];list.push({id:key,title:'Button '+(i+1)+' · '+mode,text:'Button '+(i+1)+', '+PAD_NAMES[pad[a]]+', '+mode+': '+label+'.'});}
 for(const c of combos)list.push({id:'sequence:'+c.id,title:c.name,text:'Custom sequence '+c.name+'. '+triggerText(c)+'. Executes '+c.steps.map(x=>COMBO_STEPS[x]).join(', then ')+'. Contact is not guaranteed.'});
 list.push({id:'clinch',title:'Clinch controls',text:'Enter within clinch reach. Hold down to attempt a takedown; hold up to defend. Current grip: '+gripLabels[grip]+'. '+gripNotes[grip]},{id:'ground',title:'Ground controls',text:'Current advanced top position: '+groundLabels[ground]+'. Hold down on top to advance when unopposed. Bottom up attempts a stand-up escape. Down-away diagonal covers, down-toward diagonal holds. Protection is provisional and depends on position.'});return list;
}
export const LESSONS=[
 {id:'striking',title:'1. Striking · register contact',prompt:'Approach the passive opponent and use any assigned strike. The lesson completes only when the engine registers contact against a fighter.'},
 {id:'clinch',title:'2. Clinch · establish a tie',prompt:'From standing range, approach the opponent and use the clinch button. Establish a standing clinch; move into close range before the next lesson.'},
 {id:'grappling',title:'3. Grappling · complete a takedown',prompt:'From the clinch, hold down until the actual ground position begins with you on top. The progress ring shows the attempt, not a guaranteed result.'}
] as const;
export type LessonId=typeof LESSONS[number]['id'];
export type LessonState={id:LessonId,startHits:number,seenFree:boolean,seenStanding:boolean,done:boolean};
type Metrics={practice?:{hits?:number[]};action?:{mode?:string};grapple?:{active?:boolean;top?:number};referee?:{breaking?:boolean};recovering?:boolean[];refHits?:number;playerFighterHits?:number};
export function beginLesson(id:LessonId,m:Metrics):LessonState{return {id,startHits:(m.playerFighterHits??Math.max(0,(m.practice?.hits?.[0]??0)-(m.refHits??0))),seenFree:m.action?.mode==='free'&&!m.grapple?.active,seenStanding:!m.grapple?.active,done:false};}
export function updateLesson(state:LessonState,m:Metrics):LessonState{if(state.done)return state;const next={...state,seenFree:state.seenFree||m.action?.mode==='free'&&!m.grapple?.active,seenStanding:state.seenStanding||!m.grapple?.active};if(m.referee?.breaking||m.recovering?.[0])return next;next.done=state.id==='striking'?(m.playerFighterHits??Math.max(0,(m.practice?.hits?.[0]??0)-(m.refHits??0)))>state.startHits:state.id==='clinch'?next.seenFree&&m.action?.mode==='clinch'&&!m.grapple?.active:next.seenStanding&&!!m.grapple?.active&&m.grapple.top===0;return next;}
export function speakGuide(text:string){if(typeof window==='undefined'||!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return false;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.rate=.95;window.speechSynthesis.speak(u);return true;}
export function stopGuide(){if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();}
