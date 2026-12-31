import {SKINS} from './skins';
import {PRESET_GEAR,lookAppearance,parseLook,STYLE_IDS} from './looks';
import {DEFAULT_LOOK,KING_ID,normaliseLook,OWN,type FighterLook} from './custom-look';
// BUILD-005 (owner 2026-12-31): every fighter's own look written as builder parts, so Customize can start from it and
// Default can put it back. Hadxian is the owner's sculpt; a style is its preset (SKINS plus its gear, PRESET_GEAR) on
// its own sculpted face (seed 0); a generated opponent (look:style:seed) is that style's face for the seed.
const EYE=0x2a1a10;
/** A fighter's own look, or null for an id that is not a fighter (Random, a built look). */
export function presetLook(id:string):FighterLook|null{
 if(id===KING_ID)return {...DEFAULT_LOOK};
 const s=SKINS.find(x=>x.id===id);
 if(s){const g=PRESET_GEAR[s.id]??{};return normaliseLook({v:1,base:s.id,body:s.id,seed:0,skin:s.skin,hair:s.style,hairColour:s.hair,beard:s.beard,eye:g.eye??EYE,gear:g.gear??'mma',shorts:s.shorts,trim:g.trim??0xe9e5dc,glove:g.glove??0x20252d,wraps:g.wraps??null,shoes:g.shoes??null});}
 const p=parseLook(id),a=p?lookAppearance(id):null;
 if(p&&a)return normaliseLook({v:1,base:p.style,body:p.style,seed:p.seed,skin:a.skin,hair:a.style,hairColour:a.hair,beard:a.beard,eye:a.eye??EYE,gear:a.gear??'mma',shorts:a.shorts,trim:a.trim??0xe9e5dc,glove:a.glove??0x20252d,wraps:a.wraps??null,shoes:a.shoes??null});
 return null;
}
/** The fighter whose look a card edits: Hadxian, a style, or the style of a generated opponent. */
export function lookBase(id:string){const p=parseLook(id);return p?p.style:id===KING_ID||(STYLE_IDS as readonly string[]).includes(id)?id:null;}
export {OWN};
