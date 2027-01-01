import * as T from 'three';
import {garmentAt,type OutfitParams} from './outfit-shader';
import {hairBlend,beardBlend} from './roster-anatomy';
import {HAIR_CODE,BEARD_CODE} from './sculpt';
// PERF-003: lighter bodies for fighters far from the camera. tools/perf/lod.py simplifies Model A's body
// (the opponents' 13,630-point body with its shorts) by folding points into their neighbours, keeping only
// original points, so a lighter body is just a second, shorter triangle list over the same points: the same
// skin, colours, outfit, bones and shader. The face and head keep far more of their detail than the body,
// and the open edges (waist and leg hems) never move. Levels: half (13.5k triangles) and quarter (6.8k).
// The owner's own fighter always keeps the full body.
// PERF-004: the lighter bodies also wear their look baked into their points' colours (outfit, trim, gear,
// hair and beard worked out once on the processor, as the outfit shader draws them) with a plain material,
// so far fighters skip the heavy per-pixel shader. Up close nothing changes. ?lod=shader keeps the shader on them.
export const LOD_BODY_VERTICES=13630,LOD_FULL_TRIANGLES=27036;
type Lod={levels:Uint32Array[]};
let data:Lod|null=null,loading:Promise<Lod|null>|null=null;
const base=()=>{try{return (import.meta as any).env?.BASE_URL??'./';}catch{return './';}};
/** ?lod=0 keeps every fighter at full detail (for before and after pictures); ?lod=far|near picks the distances. */
export function lodMode():'off'|'far'|'near'{let v:string|null=null;try{v=new URLSearchParams(globalThis.location?.search??'').get('lod');}catch{}return v==='0'?'off':v==='near'?'near':'far';}
export function lodPaint():boolean{try{return new URLSearchParams(globalThis.location?.search??'').get('lod')!=='shader';}catch{return true;}}
const byCode=(codes:Record<string,number>,v:number)=>Object.entries(codes).find(([,c])=>c===v)?.[0]??'';
/** The look as the outfit shader draws it, baked into one colour per point (hair and beard first, then the garment, as in the shader). */
export function bakePaint(g:T.BufferGeometry,p:OutfitParams){
 const col=g.getAttribute('color'),r=g.getAttribute('aRest'),z1=g.getAttribute('aZone'),z2=g.getAttribute('aZone2'),k=g.getAttribute('aKind');if(!col||!r||!z1||!z2||!k)return null;
 const hair=p.hair?byCode(HAIR_CODE,p.hair.style):'',beard=p.hair?byCode(BEARD_CODE,p.hair.beard):'',hc=p.hair?.colour,out=new Float32Array(col.count*col.itemSize);
 const mix=(a:number[],b:number[],t:number)=>a.map((v,i)=>v+(b[i]-v)*t);
 for(let i=0;i<col.count;i++){
  const x=r.getX(i),y=r.getY(i),z=r.getZ(i);let base=[col.getX(i),col.getY(i),col.getZ(i)];
  if(hc&&y>1.54){const h=hairBlend(hair,y,z,x);if(h>0)base=mix(base,[hc.r,hc.g,hc.b],h);
   const b=beardBlend({beard} as any,x,y,z);if(b>0)base=mix(base,[hc.r*.85,hc.g*.85,hc.b*.85],Math.min(1,b*1.1)*.92);}
  const [c]=garmentAt(p,base,[x,y,z,r.getW(i)],[z1.getX(i),z1.getY(i),z1.getZ(i),z1.getW(i),z2.getX(i),z2.getY(i),z2.getZ(i),z2.getW(i)],[k.getX(i),k.getY(i),k.getZ(i)]);
  out[i*col.itemSize]=c[0];out[i*col.itemSize+1]=c[1];out[i*col.itemSize+2]=c[2];if(col.itemSize===4)out[i*4+3]=1;
 }
 return new T.BufferAttribute(out,col.itemSize);
}
type Painted={material:T.Material,levels:T.BufferGeometry[]};
const paintCache=new WeakMap<T.BufferGeometry,WeakMap<T.Material,Painted|null>>();
function painted(g:T.BufferGeometry,m:T.Material){
 let per=paintCache.get(g);if(!per){per=new WeakMap();paintCache.set(g,per);}
 if(per.has(m))return per.get(m)!;
 const p=m.userData.outfitParams as OutfitParams|undefined;let v:Painted|null=null;
 try{const color=p?bakePaint(g,p):null;if(color)v={material:new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0}),
  levels:lighter(g).map(base=>{const l=new T.BufferGeometry();for(const [k,a] of Object.entries(base.attributes))l.setAttribute(k,k==='color'?color:a);l.setIndex(base.index);l.boundingBox=g.boundingBox;l.boundingSphere=g.boundingSphere;return l;})};}catch{v=null;}
 per.set(m,v);return v;
}
export function loadBodyLod(fetchBytes?:(p:string)=>Promise<ArrayBuffer|null>,fetchText?:(p:string)=>Promise<string|null>){
 if(!loading)loading=(async()=>{try{
  if(lodMode()==='off')return null;
  const gb=fetchBytes??(async(p:string)=>{const r=await fetch(base()+p,{credentials:'same-origin'});return r.ok?r.arrayBuffer():null;});
  const gt=fetchText??(async(p:string)=>{const r=await fetch(base()+p,{credentials:'same-origin'});return r.ok?r.text():null;});
  const [buf,txt]=await Promise.all([gb('models/avatar001-hero/body-lod.bin'),gt('models/avatar001-hero/body-lod.json')]);if(!buf||!txt)return null;
  const meta=JSON.parse(txt) as {triangles:number,levels:{offset:number,count:number}[]};if(meta.triangles!==LOD_FULL_TRIANGLES)return null;
  const levels=meta.levels.map(l=>new Uint32Array(buf.slice(l.offset,l.offset+l.count*4)));
  if(levels.some(l=>l.some(i=>i>=LOD_BODY_VERTICES)))return null;
  data={levels};return data;
 }catch{return null;}})();
 return loading;
}
export const bodyLod=()=>data;
const geometryCache=new WeakMap<T.BufferGeometry,T.BufferGeometry[]>();
/** The lighter geometries for one body geometry: they share its points (uploaded once), only the triangle list differs. */
function lighter(g:T.BufferGeometry){
 let out=geometryCache.get(g);if(out)return out;if(!data)return [];
 out=data.levels.map(idx=>{const l=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))l.setAttribute(k,a);l.setIndex(new T.BufferAttribute(idx,1));l.boundingBox=g.boundingBox;l.boundingSphere=g.boundingSphere;return l;});
 geometryCache.set(g,out);return out;
}
/** Frees the lighter geometries made for a body geometry that is being released. */
export function releaseBodyLod(g:T.BufferGeometry){const l=geometryCache.get(g);if(l){l.forEach(x=>x.dispose());geometryCache.delete(g);}paintCache.delete(g);}
export type LodBody={full:T.SkinnedMesh,levels:T.SkinnedMesh[],level:number};
/** Adds the lighter bodies beside every full Model A body under root (hidden until chosen). */
export function attachBodyLod(root:T.Object3D):LodBody[]{
 if(!data)return [];const out:LodBody[]=[];
 root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||o.userData.tttcLod)return;const g=o.geometry as T.BufferGeometry;
  if(g.getAttribute('position')?.count!==LOD_BODY_VERTICES||g.index?.count!==LOD_FULL_TRIANGLES*3)return;
  const paint=lodPaint()&&!Array.isArray(o.material)?painted(g,o.material):null;
  const levels=(paint?paint.levels:lighter(g)).map(lg=>{const m=new T.SkinnedMesh(lg,paint?paint.material:o.material as T.Material);m.userData.tttcLod=true;m.name=o.name+' · lighter';m.bindMode=o.bindMode;m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.frustumCulled=false;m.renderOrder=o.renderOrder;m.bind(o.skeleton,o.bindMatrix);m.visible=false;return m;});
  out.push({full:o,levels,level:0});});
 for(const b of out){for(const m of b.levels)b.full.parent?.add(m);live.add(b);}
 if(forced!==null)for(const b of out)show(b,Math.min(forced,b.levels.length));
 return out;
}
/** Distances (metres from the camera) at which a fighter switches to the half and quarter body. */
export function lodDistances(mode=lodMode()){return mode==='near'?[3.2,6]:[5.5,9];}
const HYSTERESIS=.4;
// Diagnostics: every lighter body now in a match, so a recording can force one level on all of them.
const live=new Set<LodBody>();let forced:number|null=null;
function show(b:LodBody,want:number){b.level=want;b.full.visible=want===0;b.levels.forEach((m,k)=>m.visible=want===k+1);}
/** Forces every opponent to one level (0 full, 1 half, 2 quarter), or back to choosing by distance with null. */
const at=new T.Vector3();
export function forceLod(level:number|null){forced=level;for(const b of live){if(!b.full.parent){live.delete(b);continue;}
 if(level!==null){show(b,Math.min(level,b.levels.length));continue;}
 // Back to choosing by distance: choose now from the body's hips, so a paused picture shows what play would.
 const v=view,root=b.full.skeleton.bones[0];if(!v||!root){show(b,0);continue;}root.getWorldPosition(at);show(b,0);chooseLod([b],v.distanceTo(at));}}
export function chooseLod(bodies:LodBody[],distance:number){
 if(!bodies.length)return;const [d1,d2]=lodDistances(),edges=[d1,d2];
 for(const b of bodies){
  let want=distance>d2?2:distance>d1?1:0;want=Math.min(want,b.levels.length);
  // A little slack around each distance, so a fighter standing on the line does not flicker between bodies.
  if(want!==b.level&&Math.abs(distance-edges[Math.min(want,b.level)])<HYSTERESIS)want=b.level;
  if(forced!==null)want=Math.min(forced,b.levels.length);
  if(want===b.level)continue;
  show(b,want);
 }
}
let view:T.Vector3|null=null;
/** The camera position, set by the game each frame. */
export function setLodView(p:T.Vector3|null){view=p;}
export const lodView=()=>view;
