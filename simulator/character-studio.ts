import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const $=(id:string)=>document.getElementById(id)!;
const status=$('studioStatus');
const MODEL='f61f4be4b2ed111be185168a5e033e4677196724fb7a081addd27b7efbae40bd';
const loader=new GLTFLoader();
const norm=(s:string)=>s.replace(/^mixamorig[:_]?/i,'').replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
type Pose='rest'|'relaxed'|'guard';
type Asset={root:T.Group,hash:string,triangles:number,vertices:number,joints:number,height:number,bones:Map<string,T.Bone>,rest:Map<T.Bone,T.Quaternion>,compatible:boolean};
type View={scene:T.Scene,renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,asset:Asset|null,host:HTMLElement,observer:ResizeObserver};
const state={yaw:0,pitch:0,zoom:1,focus:'full',pose:'rest' as Pose};
let current:View|null=null,candidate:View|null=null,refURL='',refName='',loadSerial=0;
const checks=['Face and beard likeness','Loc shape and hairline','Shoulder and arm proportions','Chest and abdominal anatomy','Back and lat silhouette','Waist, hips and leg proportions','White shorts, waistband and graphics','Hands, gloves and feet','Natural deformation in inspection pose'];
function say(s:string,error=false){status.textContent=s;status.classList.toggle('error',error);}
async function digest(b:ArrayBuffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}
function validateGLB(b:ArrayBuffer){
 if(b.byteLength<20||b.byteLength>30*1024*1024)throw Error('GLB size must be 20 bytes to 30 MB');
 const d=new DataView(b);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.byteLength)throw Error('Invalid GLB header');
 const size=d.getUint32(12,true);if(d.getUint32(16,true)!==0x4e4f534a||size+20>b.byteLength)throw Error('Invalid JSON chunk');
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,size)));
 // Self-contained assets only; never fetch external textures/buffers from a local candidate.
 function walk(o:any){if(!o||typeof o!=='object')return;for(const [k,v] of Object.entries(o)){if(k==='uri'&&typeof v==='string'&&!v.startsWith('data:'))throw Error('External asset URI is not allowed');if(k==='extensionsRequired'&&Array.isArray(v)&&v.some(x=>!['KHR_materials_unlit','KHR_texture_transform'].includes(String(x))))throw Error('Unsupported required extension');walk(v);}}
 walk(g);
 if(!g.meshes?.length||!g.nodes?.length)throw Error('No mesh in GLB');
}
async function parse(b:ArrayBuffer,expected?:string):Promise<Asset>{
 validateGLB(b);const hash=await digest(b);if(expected&&hash!==expected)throw Error('Current game model hash mismatch');
 const gltf=await loader.parseAsync(b,'');const root=gltf.scene;
 let triangles=0,vertices=0,joints=0;const bones=new Map<string,T.Bone>(),rest=new Map<T.Bone,T.Quaternion>();
 root.traverse(o=>{if(o instanceof T.Mesh){const p=o.geometry.getAttribute('position');if(p){vertices+=p.count;triangles+=(o.geometry.index?.count??p.count)/3;}o.castShadow=true;o.receiveShadow=true;}if(o instanceof T.SkinnedMesh){o.frustumCulled=false;joints=Math.max(joints,o.skeleton.bones.length);}if(o instanceof T.Bone){bones.set(norm(o.name),o);rest.set(o,o.quaternion.clone());}});
 if(!vertices||triangles>1000000){disposeRoot(root);throw Error('Empty model or more than 1 million triangles');}
 root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true);const height=box.max.y-box.min.y;
 if(!Number.isFinite(height)||height<.1||height>10){disposeRoot(root);throw Error('Invalid height; use metres');}
 // Translation only: no automatic scaling or proportion changes.
 const center=box.getCenter(new T.Vector3());root.position.add(new T.Vector3(-center.x,-box.min.y,-center.z));root.updateMatrixWorld(true);
 const required=['hips','leftarm','leftforearm','lefthand','rightarm','rightforearm','righthand','leftupleg','leftleg','rightupleg','rightleg'];
 const compatible=joints===53&&required.every(k=>bones.has(k))&&bones.get('leftforearm')!.position.x>.15&&bones.get('rightforearm')!.position.x<-.15;
 return {root,hash,triangles,vertices,joints,height,bones,rest,compatible};
}
function disposeRoot(root:T.Object3D){const geom=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),tex=new Set<T.Texture>(),sk=new Set<T.Skeleton>();root.traverse(o=>{if(o instanceof T.Mesh){geom.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)tex.add(v);}}if(o instanceof T.SkinnedMesh)sk.add(o.skeleton);});geom.forEach(v=>v.dispose());mats.forEach(v=>v.dispose());tex.forEach(v=>v.dispose());sk.forEach(v=>v.dispose());}
function makeView(host:HTMLElement):View{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const scene=new T.Scene();scene.background=new T.Color(0x29333e);
 scene.add(new T.HemisphereLight(0xe9f1ff,0x6d5344,2.2));for(const [x,y,z,p] of [[3,4,5,3],[-4,2,1,1.4],[0,3,-4,2.2]]){const light=new T.DirectionalLight(0xffffff,p);light.position.set(x,y,z);scene.add(light);}
 const grid=new T.GridHelper(4,20,0x758697,0x3c4955);grid.position.y=-.005;scene.add(grid);
 const camera=new T.PerspectiveCamera(35,1,.02,60);
 host.replaceChildren(renderer.domElement);
 const v:View={scene,renderer,camera,asset:null,host,observer:new ResizeObserver(()=>draw(v))};v.observer.observe(host);
 let pointer=-1,lastX=0,lastY=0;
 renderer.domElement.addEventListener('pointerdown',e=>{pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(pointer);});
 renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;state.yaw+=(lastX-e.clientX)*.65;state.pitch=T.MathUtils.clamp(state.pitch+(e.clientY-lastY)*.4,-65,65);lastX=e.clientX;lastY=e.clientY;sync();});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(ev,()=>pointer=-1);
 renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();state.zoom=T.MathUtils.clamp(state.zoom*Math.exp(-e.deltaY*.001),.65,2.8);sync();},{passive:false});
 return v;
}
function setAsset(v:View,a:Asset){if(v.asset){v.scene.remove(v.asset.root);disposeRoot(v.asset.root);}v.asset=a;v.scene.add(a.root);applyPose(a,state.pose);draw(v);}
function aim(a:Asset,bone:string,child:string,direction:number[]){
 const b=a.bones.get(bone),c=a.bones.get(child);if(!b||!c||c.parent!==b||!b.parent)return;
 a.root.updateMatrixWorld(true);const world=b.getWorldQuaternion(new T.Quaternion()),parent=b.parent.getWorldQuaternion(new T.Quaternion());
 const from=c.position.clone().normalize().applyQuaternion(world),to=new T.Vector3(...direction as [number,number,number]).normalize();
 const desired=new T.Quaternion().setFromUnitVectors(from,to).multiply(world);
 b.quaternion.copy(parent.invert().multiply(desired));a.root.updateMatrixWorld(true);
}
function applyPose(a:Asset,pose:Pose){
 for(const [b,q] of a.rest)b.quaternion.copy(q);a.root.updateMatrixWorld(true);
 if(pose==='rest'||!a.compatible)return;
 for(const [side,s] of [['left',1],['right',-1]] as const){
  aim(a,side+'arm',side+'forearm',pose==='relaxed'?[.12*s,-1,.02]:[.3*s,-.65,.35]);
  aim(a,side+'forearm',side+'hand',pose==='relaxed'?[.10*s,-1,.04]:[-.18*s,.85,.65]);
  aim(a,side+'hand',side+'handmiddle1',pose==='relaxed'?[.08*s,-1,.08]:[0,.7,.5]);
 }
 // Intentionally do not move feet or root: compare upper-body deformation at a fixed height.
}
function draw(v:View){const w=Math.max(1,v.host.clientWidth),h=Math.max(1,v.host.clientHeight);v.renderer.setSize(w,h,false);v.camera.aspect=w/h;
 const focus=state.focus==='head'?1.66:state.focus==='torso'?1.28:.92;
 const base=state.focus==='head'?.82:state.focus==='torso'?1.75:4.0;
 const radius=base*Math.max(1,1.12/v.camera.aspect)/state.zoom;
 const yaw=T.MathUtils.degToRad(state.yaw),pitch=T.MathUtils.degToRad(state.pitch);
 v.camera.position.set(radius*Math.sin(yaw)*Math.cos(pitch),focus+radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch));v.camera.lookAt(0,focus,0);v.camera.updateProjectionMatrix();v.renderer.render(v.scene,v.camera);
}
function sync(){($('zoom') as HTMLInputElement).value=String(state.zoom);document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.angle)===state.yaw&&state.pitch===0)));document.querySelectorAll<HTMLButtonElement>('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.focus===state.focus)));document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pose===state.pose)));for(const v of [current,candidate])if(v)draw(v);}
function meta(a:Asset){return a.triangles.toLocaleString()+' triangles · '+a.vertices.toLocaleString()+' vertices · '+a.joints+' joints · '+a.height.toFixed(3)+' m · '+(a.compatible?'TTTC inspection poses available':'rest pose only')+' · SHA-256 '+a.hash.slice(0,12);}
function poseChanged(){for(const v of [current,candidate])if(v?.asset)applyPose(v.asset,state.pose);sync();}
document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.onclick=()=>{state.yaw=Number(b.dataset.angle);state.pitch=0;sync();});
document.querySelectorAll<HTMLButtonElement>('[data-focus]').forEach(b=>b.onclick=()=>{state.focus=b.dataset.focus!;state.zoom=1;sync();});
document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach(b=>b.onclick=()=>{state.pose=b.dataset.pose as Pose;poseChanged();});
($('zoom') as HTMLInputElement).oninput=e=>{state.zoom=Number((e.target as HTMLInputElement).value);sync();};
$('reset').onclick=()=>{Object.assign(state,{yaw:0,pitch:0,zoom:1,focus:'full',pose:'rest'});poseChanged();};
for(let i=0;i<checks.length;i++){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.id='check'+i;l.append(c,checks[i]);$('checklist').append(l);}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$('saveReview').onclick=()=>download(new Blob([JSON.stringify({format:'TTTC-character-review-v1',timestamp:new Date().toISOString(),currentHash:current?.asset?.hash,candidateHash:candidate?.asset?.hash??null,referenceFilename:refName,camera:{...state},checks:checks.map((label,i)=>({label,checked:($('check'+i) as HTMLInputElement).checked})),notes:($('notes') as HTMLTextAreaElement).value,scope:'visual inspection only; not combat signoff'},null,2)],{type:'application/json'}),'TTTC-character-review.json');
$('capture').onclick=()=>{try{const out=document.createElement('canvas');out.width=1800;out.height=1100;const c=out.getContext('2d')!;c.fillStyle='#10151d';c.fillRect(0,0,out.width,out.height);c.fillStyle='#eaf0f5';c.font='24px sans-serif';c.fillText('TTTC Character Studio · '+state.pose+' · yaw '+Math.round(state.yaw)+'°',24,38);const imgs=[current?.renderer.domElement,candidate?.renderer.domElement,$('refView').querySelector('img')];const labels=['Current v1','Hero candidate','Reference'];for(let i=0;i<3;i++){c.fillText(labels[i],i*600+24,80);const img=imgs[i];if(img){const w=img instanceof HTMLImageElement?img.naturalWidth:img.width,h=img instanceof HTMLImageElement?img.naturalHeight:img.height,k=Math.min(560/w,960/h);c.drawImage(img,i*600+(600-w*k)/2,100+(960-h*k)/2,w*k,h*k);}else c.fillText('Not loaded',i*600+24,130);}out.toBlob(b=>{if(b)download(b,'TTTC-character-comparison.png');},'image/png');}catch(e){say('Capture failed: '+String(e),true);}};
($('referenceFile') as HTMLInputElement).onchange=e=>{const file=(e.target as HTMLInputElement).files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>25*1024*1024){say('Choose PNG/JPEG/WebP up to 25 MB',true);return;}if(refURL)URL.revokeObjectURL(refURL);refURL=URL.createObjectURL(file);refName=file.name;const img=document.createElement('img');img.alt='Locally selected approved character reference';img.src=refURL;$('refView').replaceChildren(img);};
($('candidateFile') as HTMLInputElement).onchange=async e=>{const file=(e.target as HTMLInputElement).files?.[0],serial=++loadSerial;if(!file)return;try{say('Checking candidate…');if(file.size>30*1024*1024)throw Error('Candidate exceeds 30 MB');const a=await parse(await file.arrayBuffer());if(serial!==loadSerial){disposeRoot(a.root);return;}try{if(!candidate)candidate=makeView($('candidateView'));setAsset(candidate,a);}catch(err){disposeRoot(a.root);throw err;}$('candidateMeta').textContent=meta(a);$('candidateMeta').dataset.modelHash=a.hash;delete $('candidateMeta').dataset.gitBlob;($('clearCandidate') as HTMLButtonElement).disabled=false;say('Candidate loaded for visual comparison only.');sync();}catch(err){say('Candidate rejected: '+String(err),true);}finally{(e.target as HTMLInputElement).value='';}};
$('clearCandidate').onclick=()=>{loadSerial++;if(candidate){candidate.observer.disconnect();if(candidate.asset)disposeRoot(candidate.asset.root);candidate.renderer.dispose();candidate.renderer.forceContextLoss();candidate=null;}const p=document.createElement('span');p.className='empty';p.textContent='No hero mesh loaded';$('candidateView').replaceChildren(p);$('candidateMeta').textContent='Not approved · no model loaded';delete $('candidateMeta').dataset.modelHash;delete $('candidateMeta').dataset.gitBlob;($('clearCandidate') as HTMLButtonElement).disabled=true;};
async function init(){try{const response=await fetch(import.meta.env.BASE_URL+'models/avatar001-personal/avatar001.glb');if(!response.ok)throw Error('Current model unavailable');const asset=await parse(await response.arrayBuffer(),MODEL);current=makeView($('currentView'));setAsset(current,asset);$('currentMeta').textContent=meta(asset);status.dataset.currentHash=asset.hash;status.dataset.ready='true';say('Verified current game mesh. Drag to inspect; load a replacement for comparison.');sync();}catch(e){say('Studio unavailable: '+String(e)+' — try a WebGL-enabled browser.',true);}}
const HERO_BLOB='7161b632377c8b9dfa21cccb009ee994fef4a17c';
async function loadBundledHero(personal=false){const serial=++loadSerial;try{say('Loading anatomical hero review candidate…');const r=await fetch(import.meta.env.BASE_URL+(personal?'models/hadxian-hero-reference/hadxian-hero.glb':'models/avatar001-hero/hero-anatomy.glb'));if(!r.ok)throw Error('Hero candidate missing');const bytes=await r.arrayBuffer();const header=new TextEncoder().encode('blob '+bytes.byteLength+'\0');const gitBytes=new Uint8Array(header.length+bytes.byteLength);gitBytes.set(header);gitBytes.set(new Uint8Array(bytes),header.length);const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',gitBytes)),x=>x.toString(16).padStart(2,'0')).join('');if(id!==(personal?'f45511fe1b3b06a893e0cbc531c4992f48be7882':HERO_BLOB))throw Error('Hero asset identity mismatch');const a=await parse(bytes);if(serial!==loadSerial){disposeRoot(a.root);return;}if(!candidate)candidate=makeView($('candidateView'));setAsset(candidate,a);let maps=0;a.root.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if((m as T.MeshStandardMaterial).map?.image)maps++;}});if(personal&&!maps)throw Error('Reference texture not decoded');$('candidateMeta').textContent=meta(a)+(personal?' · Hadxian reference transfer 01 — unapproved':' · anatomical base, unapproved likeness');$('candidateMeta').dataset.textureMaps=String(maps);$('candidateMeta').dataset.modelHash=a.hash;$('candidateMeta').dataset.gitBlob=id;($('clearCandidate') as HTMLButtonElement).disabled=false;say(personal?'Hadxian reference transfer loaded — review only, not playable.':'Hero anatomy candidate loaded — native rest pose, not live combat.');sync();}catch(e){say('Hero candidate unavailable: '+String(e),true);}}
$('loadHeroCandidate').onclick=()=>void loadBundledHero();
$('loadReferenceCandidate').onclick=()=>void loadBundledHero(true);
void init().then(()=>{if(current?.asset)void loadBundledHero();});
