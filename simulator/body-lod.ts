import * as T from 'three';
// PERF-003: lighter bodies for fighters far from the camera. tools/perf/lod.py simplifies Model A's body
// (the opponents' 13,630-point body with its shorts) by folding points into their neighbours, keeping only
// original points, so a lighter body is just a second, shorter triangle list over the same points: the same
// skin, colours, outfit, bones and shader. The face and head keep far more of their detail than the body,
// and the open edges (waist and leg hems) never move. Levels: half (13.5k triangles) and quarter (6.8k).
// The owner's own fighter always keeps the full body.
export const LOD_BODY_VERTICES=13630,LOD_FULL_TRIANGLES=27036;
type Lod={levels:Uint32Array[]};
let data:Lod|null=null,loading:Promise<Lod|null>|null=null;
const base=()=>{try{return (import.meta as any).env?.BASE_URL??'./';}catch{return './';}};
/** ?lod=0 keeps every fighter at full detail (for before and after pictures); ?lod=far|near picks the distances. */
export function lodMode():'off'|'far'|'near'{let v:string|null=null;try{v=new URLSearchParams(globalThis.location?.search??'').get('lod');}catch{}return v==='0'?'off':v==='near'?'near':'far';}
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
export function releaseBodyLod(g:T.BufferGeometry){const l=geometryCache.get(g);if(!l)return;l.forEach(x=>x.dispose());geometryCache.delete(g);}
export type LodBody={full:T.SkinnedMesh,levels:T.SkinnedMesh[],level:number};
/** Adds the lighter bodies beside every full Model A body under root (hidden until chosen). */
export function attachBodyLod(root:T.Object3D):LodBody[]{
 if(!data)return [];const out:LodBody[]=[];
 root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||o.userData.tttcLod)return;const g=o.geometry as T.BufferGeometry;
  if(g.getAttribute('position')?.count!==LOD_BODY_VERTICES||g.index?.count!==LOD_FULL_TRIANGLES*3)return;
  const levels=lighter(g).map(lg=>{const m=new T.SkinnedMesh(lg,o.material);m.userData.tttcLod=true;m.name=o.name+' · lighter';m.bindMode=o.bindMode;m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.frustumCulled=false;m.renderOrder=o.renderOrder;m.bind(o.skeleton,o.bindMatrix);m.visible=false;return m;});
  out.push({full:o,levels,level:0});});
 for(const b of out)for(const m of b.levels)b.full.parent?.add(m);
 return out;
}
/** Distances (metres from the camera) at which a fighter switches to the half and quarter body. */
export function lodDistances(mode=lodMode()){return mode==='near'?[3.2,6]:[5.5,9];}
const HYSTERESIS=.4;
export function chooseLod(bodies:LodBody[],distance:number){
 if(!bodies.length)return;const [d1,d2]=lodDistances(),edges=[d1,d2];
 for(const b of bodies){
  let want=distance>d2?2:distance>d1?1:0;want=Math.min(want,b.levels.length);
  // A little slack around each distance, so a fighter standing on the line does not flicker between bodies.
  if(want!==b.level&&Math.abs(distance-edges[Math.min(want,b.level)])<HYSTERESIS)want=b.level;
  if(want===b.level)continue;
  b.level=want;b.full.visible=want===0;b.levels.forEach((m,k)=>m.visible=want===k+1);
 }
}
let view:T.Vector3|null=null;
/** The camera position, set by the game each frame. */
export function setLodView(p:T.Vector3|null){view=p;}
export const lodView=()=>view;
