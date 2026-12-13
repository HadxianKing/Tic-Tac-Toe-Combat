import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {CANONICAL_BODY_PARTS} from './rig-schema';

// Local, render-only prototype. No external model requests or combat writes.
// Only the exact original procedural v0.3 model and calibration are admitted.
const MODEL='8b7bf9f4f18299c29eaad2f12999d8583e97ff49d33bc4cd48d52efadcd03907';
const CAL='2d4ba13b93f0edf7212693ac7daa940c355b34117a947b1c7da5341a465a913e';
const parts=Object.values(CANONICAL_BODY_PARTS);
const name=(s:string)=>s.replace(/[^a-zA-Z0-9_]/g,'');
type Cal={parts:string[],joints:{bone:string,part:string,linear:number[][],offset:number[]}[]};
type Template={root:T.Group,cal:Cal};
type Entry={fighter:any,sync:()=>boolean,dispose:()=>void};
async function sha(data:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data as BufferSource)),b=>b.toString(16).padStart(2,'0')).join('');}
function bytes(s:unknown){if(typeof s!=='string'||s.length>3000000)throw Error('Invalid package field');return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function releaseTemplate(t:Template){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>(),s=new Set<T.Skeleton>();t.root.traverse(o=>{if(o instanceof T.Mesh){g.add(o.geometry);for(const a of Array.isArray(o.material)?o.material:[o.material])m.add(a);}if(o instanceof T.SkinnedMesh)s.add(o.skeleton);});s.forEach(v=>v.dispose());g.forEach(v=>v.dispose());m.forEach(v=>v.dispose());}
async function readPackage(file:File,bundled=false):Promise<Template>{
 if(file.size>3500000)throw Error('Package exceeds prototype limit');
 const p=JSON.parse(await file.text());if(p.format!=='TTTC-avatar-package-v1'||p.id!==(bundled?'avatar001-bundled':'avatar001-v03'))throw Error('Unsupported avatar package');
 const model=bytes(p.model),data=bytes(p.calibration);
 if(await sha(model)!==(bundled?p.modelSha256:MODEL)||await sha(data)!==(bundled?p.calibrationSha256:CAL))throw Error('Avatar package checksum mismatch');
 const cal:Cal=JSON.parse(new TextDecoder().decode(data));
 if(cal.joints.length!==53||cal.parts.length!==17||parts.some(v=>!cal.parts.includes(v)))throw Error('Invalid calibration');
 const gltf=await new GLTFLoader().parseAsync(model.buffer as ArrayBuffer,'');
 const t={root:gltf.scene,cal};let count=0;gltf.scene.traverse(o=>{if(o instanceof T.SkinnedMesh){if(o.skeleton.bones.length===53)count++;}});
 if(count!==1){releaseTemplate(t);throw Error('Expected one 53-joint skin');}return t;
}
function attach(f:any,t:Template):Entry{
 const groups=t.cal.parts.map(p=>f[p+'Mesh'] as T.Group);
 if(!f.meshGroup||groups.some(g=>!g||g.parent!==f.meshGroup))throw Error('Physical render groups unavailable');
 const root=clone(t.root),map=new Map<string,T.Bone>();
 root.traverse(o=>{if(o instanceof T.Bone)map.set(name(o.name),o);if(o instanceof T.SkinnedMesh)o.frustumCulled=false;});
 const bones=t.cal.joints.map(j=>{const b=map.get(name(j.bone));if(!b)throw Error('Missing avatar bone '+j.bone);return b;});
 const index=new Map<T.Object3D,number>(bones.map((b,i)=>[b,i]));
 const targets=bones.map(()=>new T.Matrix4()),base=groups.map(()=>new T.Matrix4());
 const offsets=t.cal.joints.map(j=>{const l=j.linear,o=j.offset;return new T.Matrix4().set(l[0][0],l[0][1],l[0][2],o[0],l[1][0],l[1][1],l[1][2],o[1],l[2][0],l[2][1],l[2][2],o[2],0,0,0,1);});
 const partIndex=t.cal.joints.map(j=>t.cal.parts.indexOf(j.part)),visible=groups.map(g=>g.visible);
 const inverse=new T.Matrix4(),q=new T.Quaternion(),unit=new T.Vector3(1,1,1);
 f.meshGroup.add(root);root.visible=false;
 let disposed=false;
 function fallback(){root.visible=false;groups.forEach((g,i)=>g.visible=visible[i]);}
 function sync(){if(disposed)return false;try{
  f.meshGroup.updateWorldMatrix(true,false);
  for(let i=0;i<groups.length;i++){const g=groups[i];if(![g.position.x,g.position.y,g.position.z,g.quaternion.x,g.quaternion.y,g.quaternion.z,g.quaternion.w].every(Number.isFinite)||g.quaternion.lengthSq()<1e-8)throw Error('Invalid render pose');base[i].compose(g.position,q.copy(g.quaternion).normalize(),unit).premultiply(f.meshGroup.matrixWorld);}
  root.updateMatrixWorld(true);
  bones.forEach((b,i)=>targets[i].multiplyMatrices(base[partIndex[i]],offsets[i]));
  for(let i=0;i<bones.length;i++){const b=bones[i],p=b.parent;if(!p)throw Error('Detached bone');const pi=index.get(p);const parent=pi===undefined?p.matrixWorld:targets[pi];if(Math.abs(parent.determinant())<1e-10)throw Error('Invalid parent');b.matrixAutoUpdate=false;b.matrix.multiplyMatrices(inverse.copy(parent).invert(),targets[i]);b.matrixWorldNeedsUpdate=true;}
  root.updateMatrixWorld(true);root.visible=true;groups.forEach(g=>g.visible=false);return true;
 }catch{fallback();return false;}}
 function dispose(){if(disposed)return;disposed=true;fallback();f.meshGroup.remove(root);root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
 if(!sync()){dispose();throw Error('Initial avatar pose rejected');}return {fighter:f,sync,dispose};
}
export class AvatarOverlay{
 private template:Template|null=null;private entries:Entry[]=[];private scope='off';private token=0;private failed=new Set<any>();
 constructor(private status:HTMLElement){}
 detach(){this.entries.forEach(e=>e.dispose());this.entries=[];this.failed.clear();}
 async loadDefault(){try{const r=await fetch(import.meta.env.BASE_URL+'models/avatar001-personal/avatar001-package.json',{credentials:'same-origin'});if(!r.ok)throw Error('Bundled avatar missing');return await this.load(new File([await r.blob()],'avatar001-default.json'),true);}catch(e){this.status.textContent='Default avatar unavailable — original skin active';return false;}}
 setScope(value:string){this.detach();this.scope=value==='all'?'all':value==='player'?'player':'off';if(this.scope==='off')this.status.textContent='Classic / athletic appearance active';}
 async load(file:File,bundled=false){const token=++this.token;this.status.textContent='Checking local Avatar 001 package…';try{const t=await readPackage(file,bundled);if(token!==this.token){releaseTemplate(t);return false;}this.detach();if(this.template)releaseTemplate(this.template);this.template=t;this.scope='player';this.status.textContent='Avatar 001 ready — player only';return true;}catch(e){if(token===this.token)this.status.textContent='Avatar rejected: '+String(e);return false;}}
 sync(fighters:any[]){
  if(!this.template||this.scope==='off')return;
  const wanted=this.scope==='all'?fighters:fighters.slice(0,1);
  for(const e of this.entries.filter(e=>!wanted.includes(e.fighter)))e.dispose();
  this.entries=this.entries.filter(e=>wanted.includes(e.fighter));
  for(const f of wanted){if(this.failed.has(f)||this.entries.some(e=>e.fighter===f))continue;try{this.entries.push(attach(f,this.template));}catch{this.failed.add(f);}}
  let ok=0;for(const e of this.entries)if(e.sync())ok++;
  const message=wanted.length?('Avatar 001: '+ok+'/'+wanted.length+' visible · '+(ok===wanted.length?'experimental, same combat rig':'fallback active')):'Avatar 001 requires Cannon combat mode';if(this.status.textContent!==message)this.status.textContent=message;
 }
}
