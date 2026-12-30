// GUIDE-001 (owner 2026-12-28): what each Opponent choice will try to do, shown behind an arrow
// beside the Opponent menu. Rule (MODE-003): in Characters Default style each computer fighter fights
// in the style of its own skin; every other choice applies the same way to every computer fighter.
export const OPPONENT_GUIDE:Record<string,string>={
 idle:'Stands still. It never strikes, clinches or takes you down, so you can practise strikes and sequences.',
 defensive:'Keeps its guard up, checks low kicks, circles away at an angle and steers off the fence. In the clinch it mixes pulling away with defending your takedown, at random. It never strikes back. Every opponent fights this way, whatever its skin.',
 grappler:'Walks in to clinch and shoots for takedowns, then works for position on the ground. It does not strike, standing or on the ground. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 'clinch-attacker':'Walks in to clinch, drives you around the cage in spells and strikes from the clinch in between. It does not shoot takedowns or strike on the ground. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 'ground-pound':'Walks in to clinch, takes you down and strikes from on top. It does not strike standing. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 pressure:'Walks forward into the clinch and keeps pushing into you, with no strikes: a test of clinch pressure. Every opponent fights this way.',
 hunt:'Walks straight at the nearest opponent and strikes. Every opponent fights this way, whatever its skin.',
 nearest:'Every opponent fights in the style of its own character (boxer, wrestler, kickboxer and so on), picking strikes, clinches and takedowns the way that style would at each distance, and backs off to recover when hurt. With Teams off it is a free-for-all and everyone attacks whoever is nearest; with Teams on nobody attacks a teammate.',
 refhunt:'A five-minute arcade round with three lives: knock the referee down to set off a blast. Opponents fight the nearest fighter in the style of their own skin.',
};
// On the ground every computer fighter (any choice but Passive) mixes getting up, sweeps, strikes and stalling.
const NO_GROUND_STRIKES=['grappler','clinch-attacker','defensive'];
export function groundNote(value:string){return NO_GROUND_STRIKES.includes(value)?'On the ground it mixes getting up, sweeps and stalling at random.':'On the ground it mixes getting up, sweeps, strikes and stalling at random.';}
// FFA-001 (owner 2026-12-30): every choice is a free-for-all unless Teams is ticked.
const FREE_FOR_ALL='With Teams off it is a free-for-all, so the opponents fight each other as well as you; tick Teams to have them all come after you.';
export function opponentGuide(value:string){const text=OPPONENT_GUIDE[value];return text?(value==='idle'?text:text+' '+groundNote(value)+(value==='nearest'||value==='refhunt'?'':' '+FREE_FOR_ALL)):'';}
