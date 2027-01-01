// STAT-003..005 (owner 2026-12-30): the match clock on the stage, the stats screen at the end of a
// match (main numbers for everyone, tap a fighter for the details), and the tally across matches
// with back-to-back running. Builds its own elements so the page markup stays as it is.
import {clock,addToTally,emptyTally,tallyRows,teamRows,type MatchReport,type StatRow,type Tally} from './match-stats';
const TALLY_KEY='tttc-match-tally-v1',AUTO_KEY='tttc-match-autorun',AUTO_SECONDS=10;
const CSS=`#matchClock{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;font:700 20px/1 system-ui,sans-serif;color:#fff;background:#0b141dcc;border:1px solid #61758a;border-radius:10px;padding:5px 11px;letter-spacing:.5px;font-variant-numeric:tabular-nums}
#matchCount{position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;pointer-events:none;font:800 min(28vw,150px)/1 system-ui,sans-serif;color:#fff;text-shadow:0 4px 18px #000c}
#matchCount.go{color:#79e5a1;font-size:min(16vw,90px)}
#skipResults{position:absolute;right:10px;bottom:12px;z-index:8;min-height:44px;padding:0 16px;border-radius:6px;border:1px solid #ffffffaa;background:#000000b8;color:#fff;font:600 16px system-ui,sans-serif;touch-action:manipulation;cursor:pointer}
#skipResults[hidden]{display:none}
#matchClock.low{color:#ffd16a;border-color:#ffd16a}
#statsPanel{color:#eaf0f5;background:#141e29;border:1px solid #61758a;border-radius:14px;width:min(96vw,760px);max-width:96vw;max-height:92dvh;padding:0;overflow:auto;overscroll-behavior:contain}
#statsPanel::backdrop{background:#000b}
#statsPanel,#statsPanel *{touch-action:pan-y}
#statsPanel{-webkit-overflow-scrolling:touch}
#statsPanel header{position:sticky;top:0;z-index:2;background:#141e29;padding:12px 12px 8px;border-bottom:1px solid #2c3b4b}
#statsPanel h2{margin:0;font-size:19px}#statsPanel h3{margin:12px 12px 6px;font-size:15px}
#statsPanel .statsSub{margin:3px 0 0;color:#b7c5d3;font-size:13px}
#statsPanel .statsTabs,#statsPanel .statsSort,#statsPanel .statsActions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
#statsPanel button{min-height:36px;border-radius:9px;border:1px solid #61758a;background:#1f2d3b;color:#eaf0f5;padding:0 11px;font-size:14px}
#statsPanel button.on{background:#ffd16a;color:#111;border-color:#ffd16a}
#statsPanel button.primary{background:#79e5a1;color:#0b141d;border-color:#79e5a1;font-weight:700}
#statsPanel .statsList{padding:6px 8px 10px}
#statsPanel .statsRow{display:grid;grid-template-columns:minmax(0,1fr) 48px 40px 40px 46px;align-items:center;gap:4px;width:100%;min-height:44px;text-align:left;padding:4px 6px;margin:0 0 4px;font-size:14px;background:#1a2734}
#statsPanel .statsRow.head{background:none;border:0;min-height:24px;color:#9fb0c1;font-size:11px;text-transform:uppercase}
#statsPanel .statsRow .n{text-align:center;font-variant-numeric:tabular-nums}
#statsPanel .statsRow .who{overflow:hidden;overflow-wrap:anywhere;white-space:normal}
#statsPanel .statsRow .who small{display:block;color:#9fb0c1;font-size:11px}
#statsPanel .statsRow.win{border-color:#ffd16a}#statsPanel .statsRow.out .who{opacity:.75}
#statsPanel .statsRow.team0{box-shadow:inset 4px 0 #ff615a}#statsPanel .statsRow.team1{box-shadow:inset 4px 0 #7bd7a3}
#statsPanel .statsDetail{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:4px 12px;margin:-2px 0 8px;padding:8px 10px;background:#101922;border-radius:9px;font-size:13px}
#statsPanel .statsDetail span{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid #22303e;padding:3px 0}
#statsPanel .statsDetail b{font-variant-numeric:tabular-nums;white-space:nowrap}
#statsPanel .tallyRow{display:grid;grid-template-columns:minmax(0,1fr) 44px 48px 48px;gap:4px;align-items:center;padding:7px 8px;margin:0 8px 4px;background:#1a2734;border-radius:9px;font-size:14px}
#statsPanel .tallyRow.head{background:none;color:#9fb0c1;font-size:11px;text-transform:uppercase;padding:2px 8px}
#statsPanel .tallyRow .n{text-align:center;font-variant-numeric:tabular-nums}
#statsPanel .tallyRow small{display:block;color:#9fb0c1;font-size:12px;white-space:normal}
#statsPanel .teamTotals{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:2px 0 8px}
#statsPanel .teamCard{background:#1a2734;border:1px solid #2c3b4b;border-radius:10px;padding:8px 10px;font-size:13px}
#statsPanel .teamCard.team0{border-left:5px solid #ff615a}#statsPanel .teamCard.team1{border-left:5px solid #7bd7a3}#statsPanel .teamCard.win{border-color:#ffd16a}
#statsPanel .teamCard strong{display:block;font-size:15px;margin-bottom:4px}#statsPanel .teamCard small{display:block;color:#b7c5d3;margin-top:4px}
#statsPanel .teamGrid span{display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-bottom:1px solid #22303e}#statsPanel .teamGrid b{font-variant-numeric:tabular-nums}
#statsPanel .statsNote{margin:6px 12px 12px;color:#b7c5d3;font-size:13px}
#statsPanel .autoRun{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px}
#statsPanel .autoRun input{width:20px;height:20px}`;
type Sort='place'|'team'|'knockouts'|'survived'|'landed'|'ground';
/* STAT-010 (owner 2026-12-30): no Place column; time survived comes first (the default order is the winner, then whoever lasted longest). */
const SORTS:[Sort,string][]=[['place','Survived'],['knockouts','Knockouts'],['landed','Landed'],['ground','Ground control']];
export type StatsScreenOptions={next:()=>void|Promise<void>,rematch?:()=>void|Promise<void>,styleLabel:(style:string)=>string,trace?:(ev:string,extra?:any)=>void};
function el<K extends keyof HTMLElementTagNameMap>(tag:K,attrs:Record<string,string>={},text?:string){const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;}
const secs=(s:number)=>clock(s);
export function loadTally():Tally{try{const raw=localStorage.getItem(TALLY_KEY);if(raw){const t=JSON.parse(raw);if(t&&typeof t.matches==='number'&&t.styles)return t;}}catch{}return emptyTally();}
function saveTally(t:Tally){try{localStorage.setItem(TALLY_KEY,JSON.stringify(t));}catch{}}
export function createStatsScreen(view:HTMLElement,opts:StatsScreenOptions){
 if(!document.getElementById('statsScreenCss')){const s=el('style',{id:'statsScreenCss'});s.textContent=CSS;document.head.append(s);}
 const clockEl=el('div',{id:'matchClock',role:'timer','aria-label':'Match clock'},'5:00');view.append(clockEl);
 const countEl=el('div',{id:'matchCount',role:'status','aria-live':'assertive'});countEl.hidden=true;view.append(countEl);let countTimer=0;
 /* STAT-012: like a video's skip button, bottom right of the stage while the player watches after losing every life */const skipEl=el('button',{id:'skipResults',type:'button'},'Skip to results \u23ED') as HTMLButtonElement;skipEl.hidden=true;view.append(skipEl);let onSkip:(()=>void)|null=null;skipEl.addEventListener('pointerdown',e=>e.stopPropagation());skipEl.onclick=()=>{opts.trace?.('skip');onSkip?.();};
 const stopCount=()=>{if(countTimer)clearTimeout(countTimer);countTimer=0;countEl.hidden=true;countEl.textContent='';delete countEl.dataset.step;};
 const panel=el('dialog',{id:'statsPanel','aria-labelledby':'statsTitle'}) as HTMLDialogElement;document.body.append(panel);
 let tally=loadTally(),report:MatchReport|null=null,names:string[]=[],sort:Sort='place',tab:'match'|'tally'='match',open=new Set<number>(),timer=0,left=0;
 let auto=false;try{auto=localStorage.getItem(AUTO_KEY)==='1';}catch{}
 const stopCountdown=()=>{if(timer)clearInterval(timer);timer=0;};
 panel.addEventListener('close',stopCountdown);
 const sorted=(rows:StatRow[])=>sort==='place'?rows:sort==='team'?rows.slice().sort((a,b)=>(a.team??0)-(b.team??0)||a.place-b.place):rows.slice().sort((a,b)=>(sort==='knockouts'?b.knockouts-a.knockouts:sort==='survived'?b.survived-a.survived:sort==='landed'?b.strikesLanded-a.strikesLanded:b.groundTop-a.groundTop)||a.place-b.place);
 function detail(r:StatRow){const d=el('div',{class:'statsDetail','data-detail':String(r.fighter)});const add=(k:string,v:string)=>{const s=el('span');s.append(el('em',{},k),el('b',{},v));d.append(s);};
  const tl=(k:keyof StatRow['thrown'])=>r.landed[k]+' / '+r.thrown[k];
  add('Lives remaining',r.livesRemaining===null?'Practice':String(r.livesRemaining));add('Knockouts',String(r.knockouts));add('Finishes (last life)',String(r.finishes));add('Knocked down',String(r.knockedDown));add('Revives (got back up)',String(r.revives));add('Survived',secs(r.survived)+(r.eliminated?' · out':''));
  add('Punches landed / thrown',tl('punch'));add('Kicks landed / thrown',tl('kick'));add('Knees landed / thrown',tl('knee'));add('Elbows landed / thrown',tl('elbow'));add('Strikes blocked by opponents',String(r.blocked));add('Accuracy',Math.round(r.accuracy*100)+'%');
  add('Damage dealt',String(Math.round(r.damageDealt)));add('Damage taken',String(Math.round(r.damageTaken)));add('Takedowns',String(r.takedowns));add('Reversals on the ground',String(r.reversals));add('Ground control (on top)',secs(r.groundTop));add('Mount or back control',secs(r.dominant));add('Time underneath',secs(r.groundBottom));add('Clinch time',secs(r.clinch));add('Defenses that worked',r.defenses+' / '+r.defenseTries);add('Referee hits',String(r.refHits));
  if(r.eliminatedBy!==null)add('Last life taken by',names[r.eliminatedBy]??('Fighter '+(r.eliminatedBy+1)));
  return d;}
 function render(){panel.replaceChildren();if(!report)return;const r=report;const head=el('header'),winRow=r.rows.filter(x=>x.winner);
  const title=r.end==='running'?'Match stats so far':r.winnerTeam!==null?'Team '+(r.winnerTeam+1)+' wins':r.winner!==null?(names[r.winner]??'Fighter '+(r.winner+1))+' wins':'Draw';
  head.append(el('h2',{id:'statsTitle'},title),el('p',{class:'statsSub'},(r.end==='time'?'Time ran out at '+secs(r.limit):r.end==='player'?'You skipped to the results at '+secs(r.seconds)+(r.rows.find(x=>x.fighter===0)?.eliminated?' (you were out at '+secs(r.rows.find(x=>x.fighter===0)!.survived)+')':''):r.end==='lives'?'Lives ran out at '+secs(r.seconds)+(r.limit?' of '+secs(r.limit):''):'Clock '+secs(r.seconds))+' · '+r.rows.length+' fighters'+(winRow.length&&r.winnerTeam!==null?' · '+winRow.length+' on the winning team':'')));
  const tabs=el('div',{class:'statsTabs'});for(const [k,label] of [['match','This match'],['tally','All matches ('+tally.matches+')']] as const){const b=el('button',{type:'button','data-tab':k,class:tab===k?'on':''},label);b.onclick=()=>{tab=k;render();};tabs.append(b);}head.append(tabs);
  const actions=el('div',{class:'statsActions'}),next=el('button',{type:'button',class:'primary',id:'statsNext'},timer?'Next match in '+left+' s':'Next match'),close=el('button',{type:'button',id:'statsClose'},'Close');next.onclick=()=>{panel.close();void opts.next();};close.title='Play the same match again';close.onclick=()=>{panel.close();opts.trace?.('close-rematch');if(opts.rematch)void opts.rematch();};actions.append(next,close);head.append(actions);
  const ar=el('label',{class:'autoRun'}),box=el('input',{type:'checkbox',id:'statsAutoRun'}) as HTMLInputElement;box.checked=auto;box.onchange=()=>{auto=box.checked;try{localStorage.setItem(AUTO_KEY,auto?'1':'0');}catch{}if(auto&&report?.end!=='running')countdown();else{stopCountdown();render();}};ar.append(box,el('span',{},'Run the next match by itself, '+AUTO_SECONDS+' s after each match'));head.append(ar);
  panel.append(head);
  if(tab==='match'){const sortBar=el('div',{class:'statsSort'});for(const [k,label] of (r.teams?[SORTS[0],['team','By team'],...SORTS.slice(1)] as [Sort,string][]:SORTS)){const b=el('button',{type:'button','data-sort':k,class:sort===k?'on':''},label);b.onclick=()=>{sort=k;render();};sortBar.append(b);}const wrap=el('div',{class:'statsList'});if(r.teams){const box=el('div',{class:'teamTotals'});for(const t of teamRows(r)){const card=el('div',{class:'teamCard team'+t.team+(t.winner?' win':''),'data-team':String(t.team)});card.append(el('strong',{},(t.winner?'★ ':'')+'Team '+(t.team+1)+(t.winner?' wins':'')));const g=el('div',{class:'teamGrid'});const add=(k:string,v:string)=>{const s=el('span');s.append(el('em',{},k),el('b',{},v));g.append(s);};add('Still in',t.stillIn+' / '+t.fighters);add('Lives left',t.livesRemaining===null?'–':String(t.livesRemaining));add('Knockouts',String(t.knockouts));add('Revives',String(t.revives));add('Landed',t.strikesLanded+' / '+t.strikesThrown);add('Damage dealt',String(Math.round(t.damageDealt)));add('Damage taken',String(Math.round(t.damageTaken)));add('Takedowns',String(t.takedowns));add('Ground control',secs(t.groundTop));add('Defenses',String(t.defenses));card.append(g);if(t.best!==null)card.append(el('small',{},'Top fighter: '+(names[t.best]??'Fighter '+(t.best+1))));box.append(card);}wrap.append(box);}wrap.append(sortBar);
   const h=el('div',{class:'statsRow head'});for(const t of ['Fighter','Alive','Lives','KOs','Revive'])h.append(el('span',{class:t==='Fighter'?'who':'n'},t));wrap.append(h);
   for(const row of sorted(r.rows)){const b=el('button',{type:'button',class:'statsRow'+(row.winner?' win':'')+(row.eliminated?' out':'')+(row.team!==null?' team'+row.team:''),'data-fighter':String(row.fighter),'aria-expanded':String(open.has(row.fighter))});const who=el('span',{class:'who'});who.append(document.createTextNode((row.winner?'★ ':'')+(names[row.fighter]??'Fighter '+(row.fighter+1))),el('small',{},[...(opts.styleLabel(row.style)===(names[row.fighter]??'').replace(/ \d+$|(?: \d+)? \(you\)$/,'')?[]:[opts.styleLabel(row.style)]),...(row.team!==null?['Team '+(row.team+1)]:[]),...(row.eliminated?['out at '+secs(row.survived)]:[])].join(' · ')||'\u00a0'));
    b.append(who,el('span',{class:'n'},secs(row.survived)),el('span',{class:'n'},row.livesRemaining===null?'–':String(row.livesRemaining)),el('span',{class:'n'},String(row.knockouts)),el('span',{class:'n'},String(row.revives)));
    b.onclick=()=>{if(open.has(row.fighter))open.delete(row.fighter);else open.add(row.fighter);render();};wrap.append(b);if(open.has(row.fighter))wrap.append(detail(row));}
   wrap.append(el('p',{class:'statsNote'},'Scroll for every fighter and tap one for the details. Alive is how long they lasted (winner first); KOs are opponents they knocked out (each costs a life); Revive is times they got back up.'));panel.append(wrap);}
  else{const rows=tallyRows(tally);panel.append(el('h3',{},'Which style keeps winning'));if(!rows.length)panel.append(el('p',{class:'statsNote'},'No finished matches yet.'));else{const h=el('div',{class:'tallyRow head'});for(const t of ['Style','Wins','Win %','KOs']) h.append(el('span',{class:t==='Style'?'':'n'},t));panel.append(h);
    for(const t of rows){const d=el('div',{class:'tallyRow','data-style':t.style}),name=el('span');name.append(document.createTextNode(opts.styleLabel(t.style)),el('small',{},t.matches+' matches · lasts '+secs(t.survivedPerMatch)+' on average'+(t.edges.length?' · better than the field at '+t.edges.join(', '):'')));d.append(name,el('span',{class:'n'},String(t.wins)),el('span',{class:'n'},Math.round(t.winRate*100)+'%'),el('span',{class:'n'},t.knockoutsPerMatch.toFixed(1)));panel.append(d);}}
   panel.append(el('p',{class:'statsNote'},'Counts every finished match on this device, by fighter style, since the last reset. Watch mode with All skins and the next match running by itself lets them fight on their own.'));const reset=el('button',{type:'button',id:'statsResetTally',style:'margin:0 12px 14px'},'Reset the tally');reset.onclick=()=>{if(!confirm('Clear the tally of all matches?'))return;tally=emptyTally();saveTally(tally);render();};panel.append(reset);}
 }
 function countdown(){stopCountdown();left=AUTO_SECONDS;opts.trace?.('countdown');timer=window.setInterval(()=>{left--;if(left<=0){stopCountdown();opts.trace?.('countdown-fire',{open:panel.open});if(panel.open)panel.close();void opts.next();return;}const b=panel.querySelector('#statsNext');if(b)b.textContent='Next match in '+left+' s';},1000);render();}
 return {
  setSkip(show:boolean,skip:()=>void){onSkip=skip;if(skipEl.hidden===show)skipEl.hidden=!show;},
  setClock(remaining:number|null,limit:number){clockEl.hidden=remaining===null;if(remaining!==null){clockEl.textContent=clock(remaining);clockEl.classList.toggle('low',remaining<=30&&limit>0);}},
  /** Shows the end of a match; names are the fighters by index. Adds a finished match to the tally once. */
  show(r:MatchReport,fighterNames:string[],matchId:string){opts.trace?.('panel-show',{end:r.end,auto});report=r;names=fighterNames;open=new Set();sort='place';tab='match';if(r.end!=='running'){tally=addToTally(tally,r,matchId);saveTally(tally);}render();if(!panel.open)panel.showModal();opts.trace?.('panel-open',{open:panel.open});if(auto&&r.end!=='running')countdown();},
  close(){stopCountdown();if(panel.open)panel.close();},
  /** STAT-008 (owner 2026-12-30): 3, 2, 1 before every match, then the match starts by itself. */
  countIn(go:()=>void){stopCount();const steps=['3','2','1','Fight!'];let k=0;const show=()=>{countEl.hidden=false;countEl.textContent=steps[k];countEl.dataset.step=steps[k];countEl.classList.toggle('go',k===steps.length-1);opts.trace?.('count',{step:steps[k]});countTimer=window.setTimeout(()=>{k++;if(k<steps.length-1)show();else if(k===steps.length-1){show();go();}else stopCount();},k===steps.length-1?700:1000);};show();},
  cancelCount(){if(countTimer&&countEl.dataset.step!=='Fight!')stopCount();},
  get counting(){return !!countTimer&&countEl.dataset.step!=='Fight!';},
  get open(){return panel.open;},
  get auto(){return auto;},
  tally:()=>tally,
 };
}
