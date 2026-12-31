import * as T from 'three';
import {deriveRosterAnatomy,ANATOMY_BODY_VERTICES} from './roster-anatomy';
import {KING_FRAG,KING_COLOUR,kingUniforms} from './king-sculpt';
import {lookAppearance,lookId} from './looks';
import {OWN,KING_BEARD,type CustomAppearance} from './custom-look';
import type {LocalCalibration} from './vanguard-local';
// BUILD-002 (owner 2026-12-31): draws a look built in Customize. Every part comes from what the game already has:
// - Face and build: the owner's sculpt (its own bones and proportions) or a style's sculpted Model A face and build.
//   Both share one mesh layout, so the same hair, beard and outfit masks fit either body.
// - Photo skin (the owner's body only): his photo atlas paints the body as on his own fighter. A drawn haircut or
//   beard first covers his photographed hair or beard with his own skin colour, sampled from the photo at his
//   forehead and cheek, then draws the new one. A drawn outfit paints over his photographed shorts.
// - Braids: the owner's own braids on his sculpt, Model A's locs on a style body, tinted to the hair colour.
type Source={root:T.Group,cal:LocalCalibration,identity:string,modelHash:string};
const mainMesh=(r:T.Object3D)=>{let m:T.SkinnedMesh|undefined;r.traverse(o=>{if(o instanceof T.SkinnedMesh&&(!m||o.geometry.getAttribute('color')))m=o;});return m;};
// Rest-pose points on Model A (shared layout) whose photo colour stands in for his skin: mid forehead, left cheek.
const REF={brow:[0,1.752,.13],cheek:[.047,1.655,.1]} as const;
const refCache=new WeakMap<T.BufferGeometry,{brow:number,cheek:number}>();
function refVertices(base:T.BufferGeometry){
 let hit=refCache.get(base);if(hit)return hit;const p=base.getAttribute('position'),n=base.getAttribute('normal');
 const best=(q:readonly number[])=>{let k=0,d=1e9;for(let i=0;i<ANATOMY_BODY_VERTICES;i++){if(n.getZ(i)<.5)continue;const e=Math.hypot(p.getX(i)-q[0],p.getY(i)-q[1],(p.getZ(i)-q[2])*.3);if(e<d){d=e;k=i;}}return k;};
 hit={brow:best(REF.brow),cheek:best(REF.cheek)};refCache.set(base,hit);return hit;
}
const COVER_HEAD=`uniform float uCoverHair;uniform float uCoverBeard;uniform vec3 uBrowP;uniform vec3 uBrowN;uniform vec3 uCheekP;uniform vec3 uCheekN;
float coverBeard(vec3 p){float ax=abs(p.x);float top=mix(1.657,1.682,smoothstep(.028,.05,ax));
 float v=(1.-smoothstep(top-.006,top,p.y))*smoothstep(1.49,1.525,p.y)*smoothstep(-.01,.045,p.z);
 float lip=smoothstep(1.613,1.618,p.y)*(1.-smoothstep(1.637,1.641,p.y))*(1.-smoothstep(.022,.03,ax));return v*(1.-lip);}`;
const COVER=`if(uKingOn>0.5&&vKingA>0.5){
 if(uCoverHair>0.5){float h=shHair(2.,vRest.xyz+vec3(0.,.014,0.));if(h>0.)diffuseColor.rgb=mix(diffuseColor.rgb,kingAtlas(uBrowP,uBrowN).rgb,h);}
 if(uCoverBeard>0.5){float b=coverBeard(vRest.xyz);if(b>0.)diffuseColor.rgb=mix(diffuseColor.rgb,kingAtlas(uCheekP,uCheekN).rgb,b);}}`;
/** Paints the owner's photo under the built look (first in the colour chain, so hair, beard and outfit draw over it). */
function withPhoto(m:T.MeshStandardMaterial,u:Record<string,{value:unknown}>){
 const prev=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m);
 m.customProgramCacheKey=()=>key()+'|tttc-photo-v1';m.userData.photo=u;
 m.onBeforeCompile=(s,r)=>{prev(s,r);Object.assign(s.uniforms,kingUniforms,u);
  s.vertexShader='attribute float aKingAtlas;varying vec3 vKingP;varying vec3 vKingN;varying float vKingA;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvKingP=position;vKingA=aKingAtlas;')
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvKingN=normal;');
  s.fragmentShader=s.fragmentShader.replace('void main() {',KING_FRAG+'\n'+COVER_HEAD+'\nvoid main() {').replace('#include <color_fragment>','#include <color_fragment>\n'+KING_COLOUR+'\n'+COVER);};
 m.needsUpdate=true;return m;
}
let zeroKind:T.BufferAttribute|null=null;
/** Builds the player's fighter for a look. `king` is the owner's sculpt template (or null when it is unavailable). */
export function deriveCustomAnatomy(base:Source,king:Source|null,a:CustomAppearance,slot:number):Source{
 const l=a.custom,kingBody=l.body==='king'&&!!king,photo=kingBody&&l.skin==='photo',braids=l.hair===OWN;
 // Seed 0 is the style's own face (its preset); any other seed is the face of that style's generated opponent.
 const face=kingBody||l.seed===0?undefined:lookAppearance(lookId(l.body,l.seed))?.face,sculptId=l.seed===0?l.body:lookId(l.body,l.seed);
 // What the per-pixel hair and beard draw: nothing over the photo's own hair and beard; a short base under drawn braids.
 const draw={...a,style:braids?(photo?'SHAVED':'BUZZ'):l.hair,beard:l.beard===OWN?(photo?'CLEAN_SHAVEN':KING_BEARD):l.beard,face};
 const t=deriveRosterAnatomy(base,draw,slot,{shape:kingBody?king!:undefined,keepLocs:braids,locColour:l.hairColour===OWN?undefined:l.hairColour,sculpt:kingBody?null:{style:l.body,id:sculptId}});
 const root=t.root;delete root.userData.kingSculpt;root.userData.kingShape=kingBody;root.userData.customLook=l;root.userData.rosterAppearance={...root.userData.rosterAppearance,id:a.id};
 const mesh=mainMesh(root)!;mesh.name='TTTC built fighter · '+a.id;
 if(photo){
  const g=mesh.geometry,n=g.getAttribute('position').count,atlas=new Float32Array(n).fill(1);atlas.fill(0,ANATOMY_BODY_VERTICES);g.setAttribute('aKingAtlas',new T.BufferAttribute(atlas,1));
  // His photographed shorts stay unless an outfit is picked: then nothing of the garment program draws.
  if(l.gear===OWN){if(!zeroKind||zeroKind.count!==n)zeroKind=new T.BufferAttribute(new Float32Array(n*3),3);g.setAttribute('aKind',zeroKind);}
  const kg=mainMesh(king!.root)!.geometry,kp=kg.getAttribute('position'),kn=kg.getAttribute('normal'),ref=refVertices(mainMesh(base.root)!.geometry);
  const v=(attr:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>new T.Vector3(attr.getX(i),attr.getY(i),attr.getZ(i));
  withPhoto(mesh.material as T.MeshStandardMaterial,{uCoverHair:{value:braids?0:1},uCoverBeard:{value:l.beard===OWN?0:1},uBrowP:{value:v(kp,ref.brow)},uBrowN:{value:v(kn,ref.brow).normalize()},uCheekP:{value:v(kp,ref.cheek)},uCheekN:{value:v(kn,ref.cheek).normalize()}});
 }
 // His sculpt plays at its own proportions, like his own fighter; a style body plays like the opponents.
 return {root,cal:t.cal,identity:kingBody?'Model A · Hadxian · built':'Model A · Your fighter',modelHash:t.modelHash};
}
