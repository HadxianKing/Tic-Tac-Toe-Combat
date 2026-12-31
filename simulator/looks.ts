// LOOK-001: generated opponent looks. Every opponent of a style is dressed for
// that style (boxing trunks, Muay Thai shorts and ankle wraps, a wrestling
// singlet and shoes, a rash guard, kickboxing pants) and gets its own skin tone,
// hair, beard, eye colour and face shape from a seed. All looks are original;
// no real fighter, team or brand is copied. Engine-free so the Unreal port can
// carry the same tables and seeds (see LOOKS.md).

export type Gear='mma'|'spats'|'boxing'|'thai'|'kick-pants'|'singlet'|'rashguard';
// Face shape, each from -1 to 1. Applied as small smooth offsets on the head.
export type Face={jaw:number,chin:number,nose:number,brow:number,cheek:number};
export type LookParts={gear?:Gear,trim?:number,glove?:number,wraps?:number,shoes?:number,eye?:number,face?:Face};

// The ten fighting styles a random lineup draws from (the ids of SKINS).
export const STYLE_IDS=['classic','boxer','muay-thai','kickboxer','bjj','wrestler','topknot','undercut','chinstrap','mustache'] as const;
export const STYLE_LABELS:Record<string,string>={classic:'MMA all-rounder',boxer:'Boxer','muay-thai':'Muay Thai clinch striker',kickboxer:'Kickboxer · outside striker',bjj:'BJJ grappler',wrestler:'Wrestler',topknot:'Counter striker',undercut:'Pressure boxer',chinstrap:'Control grappler',mustache:'Counter grappler'};
// Value of a slot or of the opponent picker that means "pick a new fighter each match".
export const RANDOM='random';

const STYLE_GEAR:Record<string,Gear[]>={classic:['mma','spats'],boxer:['boxing'],'muay-thai':['thai'],kickboxer:['kick-pants'],bjj:['rashguard'],wrestler:['singlet'],topknot:['thai','mma'],undercut:['boxing'],chinstrap:['rashguard','singlet'],mustache:['mma','spats']};
export const SHORTS:Record<Gear,number[]>={
 mma:[0x22262d,0x3a4a69,0x7b2b2b,0x2f5a3c,0x5a5f66,0x3d2f5e,0x8a5a22],
 spats:[0x22262d,0x3a4a69,0x7b2b2b,0x2f5a3c,0x3d2f5e],
 boxing:[0xb22d2d,0x1b2a6b,0xc9ab55,0xe7e3da,0x1b1b1f,0x5e2a7e,0x1f6b4a],
 thai:[0xc23a1e,0x1f5fbf,0xe0b318,0x2c9a5a,0xc94a7e,0x141416,0x1aa3a8],
 'kick-pants':[0x161a20,0xb02525,0x1d3c8c,0xe5e2db,0x2d2d2d],
 singlet:[0x8a1f2b,0x1f3f8a,0x2a6b3a,0x222429,0xc7a12a,0x5a2a7a],
 rashguard:[0x1a1c22,0x24476e,0x3b2a5e,0x6b1f24,0x2e5a4a,0x4a4f57],
};
export const TRIMS=[0xe9e5dc,0xd9b23a,0x15181d,0xb3262a,0x2f6fd0];
export const STRIKER_GLOVES=[0xb3262a,0x1d1f24,0xe8e4dc,0x24459c,0xc9a227,0x2a7a4a];
export const MMA_GLOVES=[0x1b1e23,0x2b2f36,0x6e1f1f,0x1f3a6b,0x3a3f46];
export const WRAPS=[0xece7dc,0xece7dc,0xb3262a,0x202329];
export const SHOES=[0x1c1f26,0x2d4f9a,0xb52b2b,0xe6e3dc,0xc7a12a];
export const SKIN_TONES=[0xf1c9a5,0xe6b48f,0xd6a383,0xc99573,0xb88361,0xa06a48,0x8d5a3b,0x7a4a30,0x5e3a26,0x4a2d1e];
export const HAIR_COLOURS=[0x15110f,0x15110f,0x221a15,0x221a15,0x3a2a1f,0x5a3d26,0x8b4828,0xa8834e,0xd2b67a,0x7d7770];
export const HAIR_STYLES=['SHAVED','BUZZ','SLICK_FADE','SLICK_UNDERCUT','CREW','MOHAWK','HIGH_TOP','BLEACHED_BLONDE'];
export const BEARDS=['CLEAN_SHAVEN','CLEAN_SHAVEN','STUBBLE','STUBBLE','MUSTACHE_STUBBLE','LEAN_GOATEE','TRIMMED_GOATEE','DAGESTANI_CHINSTRAP','RUGGED_TRIMMED','FULL_GINGER_BEARD'];
export const EYES=[0x2a1a10,0x2a1a10,0x3b2614,0x4f3a1c,0x3c5a3a,0x3a5a7a,0x1c1410];
// Styles named after a look keep that one feature; the rest still varies.
const SIGNATURE:Record<string,{style?:string,beard?:string}>={topknot:{style:'SAMURAI_TOPKNOT'},undercut:{style:'SLICK_UNDERCUT'},chinstrap:{beard:'DAGESTANI_CHINSTRAP'},mustache:{beard:'MUSTACHE_STUBBLE'}};
// Default dress for the fixed presets, so a chosen Wrestler still wears a singlet.
export const PRESET_GEAR:Record<string,LookParts>={
 classic:{gear:'mma',glove:0x1b1e23},
 boxer:{gear:'boxing',trim:0xe9e5dc,glove:0xb3262a,wraps:0xece7dc},
 'muay-thai':{gear:'thai',trim:0xe9e5dc,glove:0x1d1f24,wraps:0xece7dc},
 kickboxer:{gear:'kick-pants',trim:0xe9e5dc,glove:0x24459c,wraps:0xece7dc},
 bjj:{gear:'rashguard',trim:0xd9b23a,glove:0x1b1e23},
 wrestler:{gear:'singlet',trim:0xe9e5dc,glove:0x1b1e23,shoes:0x1c1f26},
 topknot:{gear:'mma',glove:0x2b2f36},
 undercut:{gear:'boxing',trim:0xd9b23a,glove:0x1d1f24,wraps:0xece7dc},
 chinstrap:{gear:'rashguard',trim:0xe9e5dc,glove:0x1b1e23},
 mustache:{gear:'spats',glove:0x1b1e23},
};

export function mulberry32(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const pick=<V>(r:()=>number,list:readonly V[])=>list[Math.floor(r()*list.length)%list.length];
const signed=(r:()=>number)=>Math.round((r()*2-1)*100)/100;

export const lookId=(style:string,seed:number)=>'look:'+style+':'+(seed>>>0).toString(36);
export function parseLook(id:string):{style:string,seed:number}|null{
 const m=/^look:([a-z-]+):([0-9a-z]{1,7})$/.exec(id);if(!m||!(STYLE_IDS as readonly string[]).includes(m[1]))return null;
 const seed=parseInt(m[2],36);return Number.isFinite(seed)?{style:m[1],seed}:null;
}
// The fighting style behind any fighter id: a preset, a generated look or a custom fighter.
// BUILD-005: a look built in Customize changes how a fighter looks, never how it fights: it fights as the fighter it was edited from.
export function baseStyle(id:string){if(id.startsWith('you:1.')){const b=id.slice(6).split('.')[0];return (STYLE_IDS as readonly string[]).includes(b)?b:'hadxian';}return parseLook(id)?.style??id;}

export type LookAppearance={id:string,label:string,skin:number,shorts:number,hair:number,style:string,beard:string}&LookParts;
const cache=new Map<string,LookAppearance>();
// One fighter's full look, the same every time for the same id.
export function lookAppearance(id:string):LookAppearance|null{
 const hit=cache.get(id);if(hit)return hit;const p=parseLook(id);if(!p)return null;
 const r=mulberry32(p.seed*2654435761+p.style.length*97),gear=pick(r,STYLE_GEAR[p.style]),striker=gear==='boxing'||gear==='thai'||gear==='kick-pants';
 const sig=SIGNATURE[p.style]??{};
 const look:LookAppearance={
  id,label:STYLE_LABELS[p.style],gear,
  skin:pick(r,SKIN_TONES),shorts:pick(r,SHORTS[gear]),hair:pick(r,HAIR_COLOURS),
  style:sig.style??pick(r,HAIR_STYLES),beard:sig.beard??pick(r,BEARDS),
  trim:pick(r,TRIMS),glove:pick(r,striker?STRIKER_GLOVES:MMA_GLOVES),
  wraps:striker?pick(r,WRAPS):undefined,shoes:gear==='singlet'?pick(r,SHOES):undefined,
  eye:pick(r,EYES),face:{jaw:signed(r),chin:signed(r),nose:signed(r),brow:signed(r),cheek:signed(r)},
 };
 if(look.trim===look.shorts)look.trim=0xe9e5dc;
 cache.set(id,look);return look;
}

// Style order for a random lineup: every style once before any repeats.
export function shuffledStyles(n:number,pool:readonly string[],random:()=>number=Math.random){
 const styles=pool.filter(s=>(STYLE_IDS as readonly string[]).includes(s));if(!styles.length)styles.push('classic');
 const out:string[]=[];while(out.length<n){const bag=styles.slice();for(let k=bag.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[bag[k],bag[j]]=[bag[j],bag[k]];}for(const s of bag){if(out.length>=n)break;out.push(s);}}return out;
}
// A new fighter for one slot: a random style (or the one given) and a fresh look.
export const randomLook=(style:string,random:()=>number=Math.random)=>lookId(style,Math.floor(random()*0x7fffffff));
// Resolve a lineup for this match. Slot 0 is the player and is never changed.
// A slot set to RANDOM gets a new style and look each match; a slot set to a
// fighter stays that fighter. `everyStyle` dresses each RANDOM opponent in one
// chosen style (the Opponent picker), each with its own look.
export function resolveLineup(skins:readonly string[],pool:readonly string[],random:()=>number=Math.random,everyStyle?:string){
 const open=skins.map((s,i)=>i>0&&s===RANDOM).filter(Boolean).length,styles=everyStyle?Array(open).fill(everyStyle):shuffledStyles(open,pool,random);let k=0;
 return skins.map((s,i)=>i>0&&s===RANDOM?randomLook(styles[k++],random):s===RANDOM?'classic':s);
}
