// BUILD-001..005 (owner 2026-12-31): every fighter's look can be rebuilt from every look the game already has.
// Hadxian "The Almighty" King stays the default fighter. Customize on any fighter (Hadxian or a style) changes one
// part or many, Random builds a fighter from the same parts, and Default puts that fighter's own look back. The
// parts are the same tables the opponents are drawn from (looks.ts, sculpt.ts), so a part another task adds or
// fixes there reaches the builder too.
//
// A built look lives in a fighter id of its own ('you:1.<base>.<body>.<seed>...'). Edited looks are saved on this
// device per fighter (Hadxian, Boxer, Wrestler...); when a match starts, every fighter picked by name takes its
// edited look id, so the match, Online play and any other device decode the same fighter from the id alone.
// `base` is the fighter it was edited from: it keeps that fighter's name and fighting style.
// Engine-free: no DOM, no three.js.
//
// A later skill set (buttons and techniques) gets a key of its own beside the looks (SKILL_SET_KEY), so a look and a
// skill set never overwrite each other.
import {STYLE_IDS,STYLE_LABELS,SKIN_TONES,HAIR_STYLES,HAIR_COLOURS,BEARDS,EYES,SHORTS,TRIMS,STRIKER_GLOVES,MMA_GLOVES,WRAPS,SHOES,type Gear,type LookParts} from './looks';

export const LOOK_KEY='tttc-fighter-looks-v1';
/** Reserved for the skill set (buttons and techniques), saved apart from the look. Not used yet. */
export const SKILL_SET_KEY='tttc-skill-set-v1';
export const KING_ID='hadxian';
export const OWN='own';
/** King's own colours where a part of his falls back to a drawn part (no photo): his skin, hair and cream shorts. */
export const KING_SKIN=0x9d6343,KING_HAIR=0x261b17,KING_SHORTS=0xe4ded4,KING_GLOVE=0x17181b,KING_STRAP=0xb3271f;
/** What King's own beard becomes when it is drawn instead of photographed. */
export const KING_BEARD='FULL_GINGER_BEARD';

export type FighterLook={
 v:1;
 /** The fighter this look was edited from ('hadxian' or a style id): its name and fighting style. */
 base:string;
 /** Face and build: 'king' (his sculpt) or a fighting style's sculpted face and build. */
 body:string;
 /** Which face of that style (any whole number); unused for King's body. */
 seed:number;
 /** 'photo' (his photographed skin, King's body only) or a skin tone. */
 skin:number|'photo';
 /** 'own' (braids) or a haircut. */
 hair:string;
 /** 'own' (natural colours) or a hair colour. */
 hairColour:number|'own';
 /** 'own' (his photographed beard, photo skin only) or a beard. */
 beard:string;
 eye:number;
 /** 'own' (his photographed shorts, photo skin only) or an outfit. */
 gear:string;
 shorts:number;
 trim:number;
 /** 'own' (black with a red strap) or a glove colour. */
 glove:number|'own';
 wraps:number|null;
 shoes:number|null;
};
export const DEFAULT_LOOK:Readonly<FighterLook>=Object.freeze({v:1,base:KING_ID,body:'king',seed:0,skin:'photo',hair:OWN,hairColour:OWN,beard:OWN,eye:0x2a1a10,gear:OWN,shorts:KING_SHORTS,trim:0xe9e5dc,glove:OWN,wraps:null,shoes:null});

const uniq=<V>(a:readonly V[])=>[...new Set(a)];
export const HAIRCUTS=uniq([...HAIR_STYLES,'SAMURAI_TOPKNOT']);
export const BEARD_STYLES=uniq([...BEARDS,'SAMURAI_TUFT']);
export const GEARS:Gear[]=['mma','spats','boxing','thai','kick-pants','singlet','rashguard'];
export const HAIR_LABELS:Record<string,string>={own:'Your braids',SHAVED:'Shaved',BUZZ:'Buzz cut',SLICK_FADE:'Fade',SLICK_UNDERCUT:'Undercut',CREW:'Crew cut',MOHAWK:'Mohawk',HIGH_TOP:'High top',BLEACHED_BLONDE:'Short crop',SAMURAI_TOPKNOT:'Topknot'};
export const BEARD_LABELS:Record<string,string>={own:'Your beard',CLEAN_SHAVEN:'Clean shaven',STUBBLE:'Stubble',MUSTACHE_STUBBLE:'Moustache',LEAN_GOATEE:'Goatee',TRIMMED_GOATEE:'Full goatee',DAGESTANI_CHINSTRAP:'Chinstrap',RUGGED_TRIMMED:'Short beard',FULL_GINGER_BEARD:'Full beard',SAMURAI_TUFT:'Chin tuft'};
export const GEAR_LABELS:Record<string,string>={own:'Your shorts',mma:'MMA shorts',spats:'Shorts over spats',boxing:'Boxing trunks',thai:'Muay Thai shorts','kick-pants':'Kickboxing pants',singlet:'Wrestling singlet',rashguard:'Rash guard'};
export const BODY_LABELS:Record<string,string>={king:'Hadxian King',...STYLE_LABELS};
// Every colour the opponents can wear, once each.
export const SHORTS_COLOURS=uniq(Object.values(SHORTS).flat());
export const GLOVE_COLOURS=uniq([...MMA_GLOVES,...STRIKER_GLOVES]);
export const HAIR_COLOUR_LIST=uniq(HAIR_COLOURS);
export const EYE_COLOURS=uniq(EYES);
export const WRAP_COLOURS=uniq(WRAPS);
export const SHOE_COLOURS=uniq(SHOES);
export const TRIM_COLOURS=uniq(TRIMS);

const nearest=(c:number,list:readonly number[])=>{const d=(a:number,b:number)=>Math.hypot((a>>16&255)-(b>>16&255),(a>>8&255)-(b>>8&255),(a&255)-(b&255));return list.reduce((best,v)=>d(v,c)<d(best,c)?v:best,list[0]);};

/** Keeps the parts that only go together together: photo skin needs King's body; his photographed beard and shorts need photo skin. */
export function normaliseLook(input:FighterLook):FighterLook{
 const l:FighterLook={...input,v:1};
 if(l.base!==KING_ID&&!(STYLE_IDS as readonly string[]).includes(l.base))l.base=KING_ID;
 if(l.body!=='king'&&!(STYLE_IDS as readonly string[]).includes(l.body))l.body='king';
 l.seed=Number.isFinite(l.seed)?Math.abs(Math.floor(l.seed))%0x7fffffff:0;if(l.body==='king')l.seed=0;
 if(l.skin==='photo'&&l.body!=='king')l.skin=nearest(KING_SKIN,SKIN_TONES);
 const photo=l.skin==='photo';
 if(l.beard===OWN&&!photo)l.beard=KING_BEARD;
 if(l.gear===OWN&&!photo){l.gear='mma';l.shorts=KING_SHORTS;}
 if(l.hair!==OWN&&!HAIRCUTS.includes(l.hair))l.hair=OWN;
 if(l.beard!==OWN&&!BEARD_STYLES.includes(l.beard))l.beard=KING_BEARD;
 if(l.gear!==OWN&&!(GEARS as string[]).includes(l.gear))l.gear='mma';
 // Parts that can't show are kept at King's values, so equal-looking fighters have equal ids.
 if(photo)l.eye=DEFAULT_LOOK.eye;
 if(l.gear===OWN){l.shorts=DEFAULT_LOOK.shorts;l.trim=DEFAULT_LOOK.trim;}
 return l;
}
export function sameLook(a:FighterLook,b:FighterLook){const x=normaliseLook(a),y=normaliseLook(b);return (Object.keys(DEFAULT_LOOK) as (keyof FighterLook)[]).every(k=>x[k]===y[k]);}

const hex=(c:number)=>(c>>>0&0xffffff).toString(16).padStart(6,'0');
const enc=(v:number|string|null)=>v===null?'-':v===OWN?'o':v==='photo'?'p':typeof v==='number'?hex(v):v;
/** The fighter id for a built look. */
export function lookToId(input:FighterLook):string{
 const l=normaliseLook(input);
 const hair=l.hair===OWN?'o':String(HAIRCUTS.indexOf(l.hair)),beard=l.beard===OWN?'o':String(BEARD_STYLES.indexOf(l.beard)),gear=l.gear===OWN?'o':String(GEARS.indexOf(l.gear as Gear));
 return 'you:1.'+[l.base,l.body,l.seed.toString(36),enc(l.skin),hair,enc(l.hairColour),beard,enc(l.eye),gear,enc(l.shorts),enc(l.trim),enc(l.glove),enc(l.wraps),enc(l.shoes)].join('.');
}
export const isCustomLookId=(id:string)=>/^you:1\./.test(id);
/** Reads a built look back from its id; anything that is not a valid built look gives null. */
export function idToLook(id:string):FighterLook|null{
 if(typeof id!=='string'||id.length>140||!isCustomLookId(id))return null;
 const p=id.slice(6).split('.');if(p.length!==14)return null;
 const col=(s:string)=>/^[0-9a-f]{6}$/.test(s)?parseInt(s,16):null;
 const idx=(s:string,list:readonly string[])=>s==='o'?OWN:/^\d{1,2}$/.test(s)&&Number(s)<list.length?list[Number(s)]:null;
const [base,body,seed,skin,hair,hairColour,beard,eye,gear,shorts,trim,glove,wraps,shoes]=p;
 if(base!==KING_ID&&!(STYLE_IDS as readonly string[]).includes(base))return null;
 if(body!=='king'&&!(STYLE_IDS as readonly string[]).includes(body))return null;
 if(!/^[0-9a-z]{1,7}$/.test(seed))return null;
 const l:FighterLook={v:1,base,body,seed:parseInt(seed,36),skin:skin==='p'?'photo':col(skin)!,hair:idx(hair,HAIRCUTS)!,hairColour:hairColour==='o'?OWN:col(hairColour)!,beard:idx(beard,BEARD_STYLES)!,eye:col(eye)!,gear:idx(gear,GEARS)!,shorts:col(shorts)!,trim:col(trim)!,glove:glove==='o'?OWN:col(glove)!,wraps:wraps==='-'?null:col(wraps),shoes:shoes==='-'?null:col(shoes)};
 if([l.skin,l.hair,l.hairColour,l.beard,l.eye,l.gear,l.shorts,l.trim,l.glove].some(v=>v===null))return null;
 if((wraps!=='-'&&l.wraps===null)||(shoes!=='-'&&l.shoes===null))return null;
 return normaliseLook(l);
}

/** The fighter as the renderer reads it (the same shape as an opponent's look), plus the look itself. */
export type CustomAppearance={id:string,label:string,skin:number,shorts:number,hair:number,style:string,beard:string,strap?:number,custom:FighterLook}&LookParts;
const appearanceCache=new Map<string,CustomAppearance>();
export function customAppearance(id:string):CustomAppearance|null{
 const hit=appearanceCache.get(id);if(hit)return hit;if(!isCustomLookId(id))return null;const l=idToLook(id);if(!l)return null;
 const photo=l.skin==='photo',gear=(l.gear===OWN?'mma':l.gear) as Gear;
 const a:CustomAppearance={id,label:'Customized fighter',custom:l,skin:photo?KING_SKIN:l.skin as number,shorts:l.gear===OWN?KING_SHORTS:l.shorts,hair:l.hairColour===OWN?KING_HAIR:l.hairColour,
  // Older drawing paths (the arcade body) only know drawn haircuts and beards.
  style:l.hair===OWN?'SLICK_FADE':l.hair,beard:l.beard===OWN?KING_BEARD:l.beard,
  gear,trim:l.trim,glove:l.glove===OWN?KING_GLOVE:l.glove,strap:l.glove===OWN?KING_STRAP:undefined,wraps:l.wraps??undefined,shoes:l.shoes??undefined,eye:l.eye};
 if(appearanceCache.size>64)appearanceCache.clear();appearanceCache.set(id,a);return a;
}

// ---- The step-by-step builder ----
export type LookOption={value:string|number,label:string,swatch?:number};
export type LookStep={key:keyof FighterLook,title:string,options:LookOption[],note?:string};
const colours=(list:readonly number[],name:string):LookOption[]=>list.map((c,i)=>({value:c,label:name+' '+(i+1),swatch:c}));
/** The steps in order, with the options that fit the look so far (King's own parts first where they apply). */
export function lookSteps(l:FighterLook):LookStep[]{
 const photo=l.skin==='photo',king=l.body==='king',own=(label:string)=>({value:OWN,label});
 const steps:LookStep[]=[
  {key:'body',title:'Face and build',options:['king',...STYLE_IDS].map(v=>({value:v,label:BODY_LABELS[v]})),note:king?undefined:'New face shows another face of this build; Default goes back to this fighter\'s own.'},
  {key:'skin',title:'Skin tone',options:[...(king?[{value:'photo',label:'Your photo skin'}]:[]),...colours(SKIN_TONES,'Tone')]},
  {key:'hair',title:'Haircut',options:[own(HAIR_LABELS.own),...HAIRCUTS.map(v=>({value:v,label:HAIR_LABELS[v]??v}))]},
  {key:'hairColour',title:'Hair colour',options:[own('Natural'),...colours(HAIR_COLOUR_LIST,'Colour')]},
  {key:'beard',title:'Beard and moustache',options:[...(photo?[own(BEARD_LABELS.own)]:[]),...BEARD_STYLES.map(v=>({value:v,label:BEARD_LABELS[v]??v}))]},
  {key:'eye',title:'Eye colour',options:colours(EYE_COLOURS,'Eyes'),note:photo?'Your photo skin keeps your own eyes. Pick a skin tone to change them.':undefined},
  {key:'gear',title:'Outfit',options:[...(photo?[own(GEAR_LABELS.own)]:[]),...GEARS.map(v=>({value:v,label:GEAR_LABELS[v]}))]},
  {key:'shorts',title:'Outfit colour',options:colours(uniq([KING_SHORTS,...SHORTS_COLOURS]),'Colour'),note:l.gear===OWN?'Your own shorts keep their colour. Pick an outfit to change it.':undefined},
  {key:'trim',title:'Trim colour',options:colours(TRIM_COLOURS,'Trim'),note:l.gear===OWN?'Your own shorts keep their trim. Pick an outfit to change it.':undefined},
  {key:'glove',title:'Gloves',options:[own('Black, red strap'),...colours(GLOVE_COLOURS,'Gloves')]},
  {key:'wraps',title:'Hand wraps',options:[{value:'none',label:'None'},...colours(WRAP_COLOURS,'Wraps')]},
  {key:'shoes',title:'Shoes',options:[{value:'none',label:'Barefoot'},...colours(SHOE_COLOURS,'Shoes')]},
 ];
 return steps;
}
/** Sets one part, keeping the rest. 'none' clears wraps or shoes. */
export function withPart(l:FighterLook,key:keyof FighterLook,value:string|number):FighterLook{
 const next={...l,[key]:value==='none'?null:value} as FighterLook;
 // CURRENT-001 (owner 2027-01-01): picking Hadxian King's face and build brings back his photographed skin, beard
 // and shorts (moving to another body had swapped them for drawn ones), so tapping back to him shows him as he plays.
 if(key==='body'&&value==='king'&&l.body!=='king'){next.skin='photo';next.beard=OWN;next.gear=OWN;}
 // Moving off King's body or photo skin swaps his photographed parts for their drawn versions (normaliseLook).
 return normaliseLook(next);
}
/** The value a step shows as picked ('none' for no wraps or shoes). */
export const partValue=(l:FighterLook,key:keyof FighterLook)=>l[key]===null?'none':l[key] as string|number;

/** A random fighter from every part the game has; King's body and his own parts are in the draw too. */
export function randomFighterLook(random:()=>number=Math.random,base:string=KING_ID):FighterLook{
 const pick=<V>(list:readonly V[])=>list[Math.floor(random()*list.length)%list.length];
 const body=pick(['king',...STYLE_IDS]),photo=body==='king'&&random()<.5;
 const gear=photo&&random()<.3?OWN:pick(GEARS),striker=gear==='boxing'||gear==='thai'||gear==='kick-pants';
 return normaliseLook({v:1,base,body,seed:1+Math.floor(random()*0x7ffffffe),skin:photo?'photo':pick(SKIN_TONES),
  hair:random()<.2?OWN:pick(HAIRCUTS),hairColour:random()<.15?OWN:pick(HAIR_COLOUR_LIST),beard:photo&&random()<.3?OWN:pick(BEARD_STYLES),eye:pick(EYE_COLOURS),
  gear,shorts:pick(gear===OWN?SHORTS_COLOURS:SHORTS[gear as Gear]),trim:pick(TRIM_COLOURS),glove:random()<.2?OWN:pick(striker?STRIKER_GLOVES:MMA_GLOVES),
  wraps:striker&&random()<.7?pick(WRAP_COLOURS):null,shoes:gear==='singlet'&&random()<.8?pick(SHOE_COLOURS):null});
}

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const store=():Store|null=>{try{return globalThis.localStorage??null;}catch{return null;}};
/** Edited looks saved on this device: fighter id ('hadxian' or a style) to its built look id. */
export type LookOverrides=Record<string,string>;
export function loadOverrides(s:Store|null=store()):LookOverrides{
 const out:LookOverrides={};try{const p=JSON.parse(s?.getItem(LOOK_KEY)??'{}');for(const [k,v] of Object.entries(p?.looks??{})){const l=typeof v==='string'?idToLook(v):null;if(l&&l.base===k)out[k]=lookToId(l);}}catch{}return out;
}
function writeOverrides(o:LookOverrides,s:Store|null){try{if(Object.keys(o).length)s?.setItem(LOOK_KEY,JSON.stringify({v:1,looks:o}));else s?.removeItem(LOOK_KEY);}catch{}}
/** Saves a fighter's edited look. A look equal to that fighter's own (`preset`) clears the edit instead. Returns the overrides now saved. */
export function saveOverride(l:FighterLook,preset:FighterLook|null,s:Store|null=store()):LookOverrides{
 const o=loadOverrides(s),n=normaliseLook(l);if(preset&&sameLook(n,preset))delete o[n.base];else o[n.base]=lookToId(n);writeOverrides(o,s);return o;
}
/** Default: the fighter goes back to its own look. */
export function resetOverride(base:string,s:Store|null=store()):LookOverrides{const o=loadOverrides(s);delete o[base];writeOverrides(o,s);return o;}
/** The id a fighter plays with: its edited look where there is one, otherwise the id itself. */
export const effectiveId=(id:string,o:LookOverrides)=>Object.prototype.hasOwnProperty.call(o,id)?o[id]:id;
