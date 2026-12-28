// GUIDE-001 (owner 2026-12-28): what each Opponent choice will try to do, shown behind an arrow
// beside the Opponent menu. Rule (MODE-003): in Fight nearest and MMA each computer fighter fights
// in the style of its own skin; every other choice applies the same way to every computer fighter.
export const OPPONENT_GUIDE:Record<string,string>={
 idle:'Stands still. It never strikes, clinches or takes you down, so you can practise strikes and sequences.',
 profile:'Each opponent fights in the style of its own skin (boxer, wrestler, kickboxer and so on): it strikes, clinches and wrestles the way that style would. With more than one opponent each one fights whoever is nearest.',
 defensive:'Keeps its guard up, checks low kicks, circles away at an angle and steers off the fence. In the clinch it mixes pulling away with defending your takedown, at random. It never strikes back. Every opponent fights this way, whatever its skin.',
 grappler:'Walks in to clinch and shoots for takedowns, then works for position on the ground. It does not strike, standing or on the ground. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 'clinch-attacker':'Walks in to clinch and strikes from the clinch. It does not shoot takedowns or strike on the ground. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 'ground-pound':'Walks in to clinch, takes you down and strikes from on top. It does not strike standing. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 pressure:'Walks forward into the clinch and keeps pushing into you, with no strikes: a test of clinch pressure. Every opponent fights this way.',
 hunt:'Walks straight at you and strikes. Without Teams every opponent comes after you; with Teams on they go after the nearest fighter of the other team. Every opponent fights this way, whatever its skin.',
 nearest:'A free-for-all: each opponent fights in the style of its own skin and attacks whoever is nearest, so opponents also fight each other. Untick Teams for a true free-for-all; with Teams on nobody attacks a teammate.',
 refhunt:'A five-minute arcade round with three lives: knock the referee down to set off a blast. Opponents fight the nearest fighter in the style of their own skin.',
 active:'Walks in and clinches, then strikes and wrestles from the clinch. Every opponent fights this way; when its target is already tied up it clinches the nearest free fighter.',
 seek:'Walks in and clinches, then strikes and wrestles from the clinch, the same as Active clinch in this arena. Every opponent fights this way.',
 vendor:'The opponent from the original physics demo. It only runs in the classic duel engine.',
};
// On the ground every computer fighter (any choice but Passive) mixes getting up, sweeps, strikes and stalling.
const NO_GROUND_STRIKES=['grappler','clinch-attacker','defensive'];
export function groundNote(value:string){return NO_GROUND_STRIKES.includes(value)?'On the ground it mixes getting up, sweeps and stalling at random.':'On the ground it mixes getting up, sweeps, strikes and stalling at random.';}
export function opponentGuide(value:string){const text=OPPONENT_GUIDE[value];return text?(value==='idle'||value==='vendor'?text:text+' '+groundNote(value)):'';}
