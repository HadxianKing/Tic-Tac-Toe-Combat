import {buildAthleticParts} from './original-athletic';
import * as T from 'three';
import {HumanFighterMesh} from './vendor/rfc/src/fighter/HumanFighterMesh.js';
import {lookAppearance,PRESET_GEAR,type LookParts} from './looks';
import {customAppearance,type FighterLook} from './custom-look';

// Original generic appearance presets; no fighter likenesses or external model assets.
// NAMES-001 (owner 2026-12-31): each fighter is named by how it fights, with no look words (topknot, undercut...).
export const SKINS=[
 {id:'classic',label:'MMA all-rounder',skin:0xd6a383,shorts:0x252a32,hair:0x221a15,style:'SLICK_FADE',beard:'CLEAN_SHAVEN'},
 {id:'boxer',label:'Boxer',skin:0x855035,shorts:0x22242b,hair:0x211b19,style:'SHAVED',beard:'LEAN_GOATEE'},
 {id:'muay-thai',label:'Muay Thai clinch striker',skin:0xba8255,shorts:0x913b24,hair:0x201915,style:'SLICK_FADE',beard:'CLEAN_SHAVEN'},
 {id:'kickboxer',label:'Kickboxer · outside striker',skin:0xe0b18d,shorts:0x31616b,hair:0xc6ad70,style:'BLEACHED_BLONDE',beard:'CLEAN_SHAVEN'},
 {id:'bjj',label:'BJJ grappler',skin:0x9c6747,shorts:0x29264d,hair:0x241e19,style:'SLICK_UNDERCUT',beard:'TRIMMED_GOATEE'},
 {id:'wrestler',label:'Wrestler',skin:0xc99573,shorts:0x526b37,hair:0x33251c,style:'SHAVED',beard:'RUGGED_TRIMMED'},
 {id:'topknot',label:'Counter striker',skin:0xb88361,shorts:0x35383f,hair:0x211b18,style:'SAMURAI_TOPKNOT',beard:'SAMURAI_TUFT'},
 {id:'undercut',label:'Pressure boxer',skin:0xe2ae8a,shorts:0x3c543e,hair:0x8b4828,style:'SLICK_UNDERCUT',beard:'FULL_GINGER_BEARD'},
 {id:'chinstrap',label:'Control grappler',skin:0xc18d6b,shorts:0x3a4a69,hair:0x241c18,style:'SLICK_FADE',beard:'DAGESTANI_CHINSTRAP'},
 {id:'mustache',label:'Counter grappler',skin:0x704732,shorts:0x715329,hair:0x181513,style:'SHAVED',beard:'MUSTACHE_STUBBLE'},
] as const;
export type VisualStyle='arcade'|'athletic';
export type SkinId=typeof SKINS[number]['id'];
export type Appearance={id:string,label:string,skin:number,shorts:number,hair:number,style:string,beard:string,/* BUILD-001: a look built in Customize, and its glove strap */custom?:FighterLook,strap?:number}&LookParts;
export const HADXIAN_SKIN:Appearance={id:'hadxian',label:'Hadxian King · Balanced MMA',skin:0x9d6343,shorts:0xe4ded4,hair:0x261b17,style:'SLICK_FADE',beard:'LEAN_GOATEE'};
const custom=new Map<string,Appearance>();
export function registerSkin(i:number,options:Omit<Appearance,'id'|'label'>){const id='custom-'+i;const s={...options,id,label:'Custom fighter'};custom.set(id,s);return id;}
// Presets wear their style's gear (LOOK-001); generated look ids (look:style:seed) build their own.
const dressed=new Map<string,Appearance>();
function preset(s:typeof SKINS[number]):Appearance{let d=dressed.get(s.id);if(!d){d={...s,...PRESET_GEAR[s.id]};dressed.set(s.id,d);}return d;}
// BUILD-005: a built look keeps the name of the fighter it was edited from.
const built=new Map<string,Appearance>();
function builtAppearance(id:string):Appearance|undefined{let b=built.get(id);if(b)return b;const c=customAppearance(id);if(!c)return undefined;
 const from=c.custom.base==='hadxian'?HADXIAN_SKIN.label:SKINS.find(s=>s.id===c.custom.base)?.label??'Fighter';b={...c,label:from+' · customized'};if(built.size>64)built.clear();built.set(id,b);return b;}
export function skinById(id:string):Appearance{return custom.get(id)??(id==='hadxian'?HADXIAN_SKIN:undefined)??builtAppearance(id)??lookAppearance(id)??preset(SKINS.find(s=>s.id===id)??SKINS[0]);}
export function disposeVisual(obj:T.Object3D){const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>();obj.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}
export function applyCannonSkin(f:any,id:string,i:number,visual:VisualStyle='arcade'){
 const s=skinById(id),corner=i===0?'RED':'BLUE',base=i===0?0xb74b45:0x457bb7;
 const next=new HumanFighterMesh({isPlayer:i===0,corner,skinColor:s.skin,pantsColor:s.id==='classic'?base:s.shorts,trunksTrimColor:base,hairColor:s.hair,hairStyle:s.style,beardStyle:s.beard,tattooType:'NONE'});
 const parts:Record<string,T.Group>=visual==='athletic'?buildAthleticParts(s,base):{pelvis:next.buildPelvisMesh(),abdomen:next.buildAbdomenMesh(),chest:next.buildChestMesh(),neck:next.buildNeckMesh(),head:next.buildHeadMesh()};
 if(visual==='arcade')for(const side of ['left','right']){parts[side+'UpperArm']=next.buildUpperArmMesh(side);parts[side+'Forearm']=next.buildForearmMesh(side);parts[side+'Glove']=next.buildGloveMesh(side);parts[side+'Thigh']=next.buildThighMesh();parts[side+'Shin']=next.buildShinMesh();parts[side+'Foot']=next.buildFootMesh();}
 const templates=visual==='athletic'?Object.values(parts).flatMap(p=>p.children.filter(c=>c instanceof T.Mesh).map(c=>(c as T.Mesh).material as T.Material)):[];
 for(const [name,newPart] of Object.entries(parts)){const group=f[name+'Mesh'] as T.Group;for(const child of [...group.children]){group.remove(child);disposeVisual(child);}for(const child of [...newPart.children])group.add(child);}
 // Damage registration clones materials; dispose the unused template materials.
 const previous=f.humanMesh;f.humanMesh=next;f.initDamageVisuals();templates.forEach(m=>m.dispose());
 for(const template of [previous,next])if(template)for(const v of Object.values(template))if(v instanceof T.Material)v.dispose();
}
export function applyRapierSkin(meshes:any[],id:string,i:number){
 const s=skinById(id),corner=i===0?0xb74b45:0x457bb7;
 for(const {mesh,part} of meshes){const name=part.name;const color=s.id==='classic'?corner:name==='pelvis'||name.includes('thigh')?s.shorts:part.shape==='hand'?corner:s.skin;mesh.material.color.setHex(color);}
}
