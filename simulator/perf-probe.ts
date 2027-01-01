import * as T from 'three';
import {forceLod} from './body-lod';
// PERF-001: speed measurement, only with ?perf in the page address (never in normal play).
// Times each part of a frame on the main thread, counts what the renderer draws, sorts every
// drawn mesh into a kind (bodies, hair, gloves, arena...) and can hide a kind or give fighters a
// plain material, so the recorder can see what each part costs. ?perf=sync waits for the
// drawing to finish after each frame, so the time the graphics take shows in 'render'.
export type PerfKind='bodies'|'shorts'|'king-hair'|'gloves'|'hair-accessory'|'referee'|'arena'|'audience'|'markers'|'blocks'|'other';
export type PerfProbe=ReturnType<typeof createPerfProbe>;
const FIGHTER_NAME=/TTTC (shared anatomical body|built fighter|original athletic)/;
export function perfKind(o:T.Object3D):PerfKind{
 if(o.name==='kingHair')return 'king-hair';
 if(o.userData.tttcGlove)return 'gloves';
 if(o.name==='TTTC topknot accessory')return 'hair-accessory';
 let p:T.Object3D|null=o,avatar=false;
 while(p){
  if(p.name==='MMA arena presentation')return o instanceof T.InstancedMesh?'audience':'arena';
  if(p.userData.tttcOfficial)return 'referee';
  if(FIGHTER_NAME.test(p.name)||p.userData.rosterAppearance||p.userData.kingSculpt)avatar=true;
  p=p.parent;
 }
 if(o instanceof T.SkinnedMesh||avatar){
  const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;return g&&!g.getAttribute('color')&&g.getAttribute('uv')?'shorts':'bodies';}
 const m=(o as T.Mesh).material as T.Material|undefined;
 if(m instanceof T.MeshBasicMaterial)return 'markers';
 if(m instanceof T.MeshStandardMaterial)return 'blocks';
 return 'other';
}
function visibleInScene(o:T.Object3D){for(let p:T.Object3D|null=o;p;p=p.parent)if(!p.visible)return false;return true;}
function triangles(g:T.BufferGeometry,o:T.Object3D){const n=g.index?g.index.count:g.getAttribute('position')?.count??0;const d=g.drawRange.count;const c=Math.min(n,Number.isFinite(d)?d:n);const k=o instanceof T.InstancedMesh?o.count:1;return (o instanceof T.LineSegments||o instanceof T.Line?c/2:c/3)*k;}
export function createPerfProbe(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,resize:()=>void=()=>{},game:()=>any=()=>null){
 const q=new URLSearchParams(location.search);if(!q.has('perf'))return null;
 let sync=q.get('perf')==='sync';
 let lap0=0,frames=0,first=0,prev=0;const parts:Record<string,number>={},gaps:number[]=[],calls:number[]=[],tris:number[]=[];
 const hidden=new Set<PerfKind>();let plain=false;const plainCache=new Map<T.Material,T.Material>();
 function apply(){scene.traverse(o=>{const mesh=o as T.Mesh;if(!(mesh.isMesh||(o as any).isLine))return;const kind=perfKind(o);
  if(hidden.has(kind)){if(o.userData.perfHidden===undefined){o.userData.perfHidden=o.visible;o.visible=false;}}else if(o.userData.perfHidden!==undefined){o.visible=o.userData.perfHidden;delete o.userData.perfHidden;}
  if(kind==='bodies'||kind==='shorts'||kind==='gloves'||kind==='king-hair'){
   if(plain&&!o.userData.perfMaterial){o.userData.perfMaterial=mesh.material;const src=mesh.material as T.MeshStandardMaterial;if(!plainCache.has(src))plainCache.set(src,new T.MeshLambertMaterial({color:src.color??0xffffff,vertexColors:!!mesh.geometry.getAttribute('color')}));mesh.material=plainCache.get(src)!;}
   else if(!plain&&o.userData.perfMaterial){mesh.material=o.userData.perfMaterial;delete o.userData.perfMaterial;}}});}
 let applyAt=0;
 const probe={
  // Frame gaps come from the clock, not the frame's own timestamp, which software drawing can hold back.
  start(_now:number){const now=performance.now();if(frames>0)gaps.push(now-prev);else first=now;prev=now;lap0=now;},
  lap(part:string){if(part==='render'&&sync){const gl=renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));}const t=performance.now();parts[part]=(parts[part]??0)+t-lap0;lap0=t;},
  end(){frames++;calls.push(renderer.info.render.calls);tris.push(renderer.info.render.triangles);
   // Fighters are rebuilt when a match loads, so what is hidden is applied again now and then.
   if((hidden.size||plain)&&performance.now()>applyAt){applyAt=performance.now()+500;apply();}},
  reset(){frames=0;gaps.length=0;calls.length=0;tris.length=0;for(const k of Object.keys(parts))delete parts[k];},
  read(){const sorted=[...gaps].sort((a,b)=>a-b),pick=(f:number)=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(f*sorted.length))]:0;
   const mean=(a:number[])=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;const per:Record<string,number>={};for(const [k,v] of Object.entries(parts))per[k]=frames?v/frames:0;
   const gl=renderer.getContext();
   return {frames,fps:gaps.length?1000/mean(gaps):0,frameMs:{mean:mean(gaps),p50:pick(.5),p95:pick(.95),worst:sorted.at(-1)??0},partsMs:per,
    drawCalls:mean(calls),triangles:mean(tris),programs:renderer.info.programs?.length??0,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
    pixelRatio:renderer.getPixelRatio(),drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],sync,hidden:[...hidden],plain};},
  census(){const out:Record<string,{meshes:number,triangles:number,vertices:number,bones:number,materials:Set<string>,textures:number}>={};const seen=new Set<T.Texture>();
   scene.traverse(o=>{const mesh=o as T.Mesh;if(!(mesh.isMesh||(o as any).isLine)||!visibleInScene(o))return;const kind=perfKind(o);const e=out[kind]??={meshes:0,triangles:0,vertices:0,bones:0,materials:new Set(),textures:0};
    e.meshes++;e.triangles+=triangles(mesh.geometry,o);e.vertices+=mesh.geometry.getAttribute('position')?.count??0;if(o instanceof T.SkinnedMesh)e.bones+=o.skeleton.bones.length;
    for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){e.materials.add(m.type+(m.userData.outfit?':outfit':'')+(m.userData.faceDetail?':face':''));for(const v of Object.values(m))if(v instanceof T.Texture&&!seen.has(v)){seen.add(v);e.textures++;}}});
   return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,{...v,materials:[...v.materials]}]));},
  /** Triangles in each mesh of one kind, whether or not it is showing now (a far fighter's full body still counts). */
  largest(kind:PerfKind){const out:number[]=[];scene.traverse(o=>{const mesh=o as T.Mesh;if(mesh.isMesh&&perfKind(o)===kind)out.push(triangles(mesh.geometry,o));});return out;},
  /** Forces every opponent's body level (0 full, 1 half, 2 quarter; null by distance). */
  forceLod(level:number|null){forceLod(level);},
  /** Draws one picture with the camera aimed at fighter i from az degrees round its front, dist metres away, then puts the camera back. */
  snapshot(i:number,az:number,dist:number,height=1.45,focusY=1.2){const lab=game();const p=lab?.position?.(i);if(!p)return null;const save=camera.position.clone(),q=camera.quaternion.clone();
   const o=lab?.position?.(i===0?1:0)??p.clone().add(new T.Vector3(1,0,0));const f=new T.Vector3(o.x-p.x,0,o.z-p.z);if(f.lengthSq()<1e-6)f.set(1,0,0);f.normalize().applyAxisAngle(new T.Vector3(0,1,0),az*Math.PI/180);/* az 0 = in front of the fighter, toward the fighter it faces */camera.position.set(p.x+f.x*dist,height,p.z+f.z*dist);camera.lookAt(p.x,focusY,p.z);camera.updateMatrixWorld();
   renderer.render(scene,camera);const url=renderer.domElement.toDataURL('image/jpeg',.92);camera.position.copy(save);camera.quaternion.copy(q);camera.updateMatrixWorld();return url;},
  /** The picture of the game's own view as it is now. */
  frame(){renderer.render(scene,camera);return renderer.domElement.toDataURL('image/jpeg',.92);},
  hide(kinds:PerfKind[]){hidden.clear();kinds.forEach(k=>hidden.add(k));applyAt=0;apply();},
  setSync(on:boolean){sync=on;},
  /** Draws the current frame n times, waiting for each to finish: milliseconds per frame (median). With the fight paused this shows only what drawing costs. */
  bench(n=6){const gl=renderer.getContext(),px=new Uint8Array(4),wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);/* reading a pixel back waits for the drawing itself, which finish() alone does not in software drawing */renderer.render(scene,camera);wait();const t:number[]=[];let c=0,tr=0;for(let i=0;i<n;i++){const a=performance.now();renderer.render(scene,camera);wait();t.push(performance.now()-a);c=renderer.info.render.calls;tr=renderer.info.render.triangles;}t.sort((a,b)=>a-b);return {ms:t[Math.floor(t.length/2)],min:t[0],calls:c,triangles:tr};},
  /** Sets a shader value on every fighter material that has it (uSculptHair 0 turns off per-pixel hair and beards, uFdOn 0 the face and skin detail); null puts the game's values back. */
  uniform(name:string,value:number|null){scene.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const u=(renderer.properties.get(m) as any)?.uniforms?.[name];if(!u||typeof u.value!=='number')continue;if(value===null){if(u.perfSaved!==undefined){u.value=u.perfSaved;delete u.perfSaved;}}else{if(u.perfSaved===undefined)u.perfSaved=u.value;u.value=value;}}});},
  plainMaterials(on:boolean){plain=on;applyAt=0;apply();},
  setPixelRatio(r:number){renderer.setPixelRatio(r);resize();},
 };
 (window as any).__TTTC_PERF__=probe;return probe;
}
