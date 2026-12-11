import {enhanceTechniqueSelect} from './technique-favorites';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {canonicalBone,rigAudit,mapImportedFullBody,canonicalPosePoints,type JointFrame,type OrientationFrame} from './rig-retarget';
import type {BodyPose} from './recovery';
import {UAL_BONE_MAP} from './vendor/ekza/boneMap';
const $=(id:string)=>document.getElementById(id) as any;
export function initMotionViewer(getRigPose?:()=>BodyPose|undefined){
 const panel=$('motionPanel'),canvas=$('motionCanvas') as HTMLCanvasElement,ctx=canvas.getContext('2d')!;
 let sourceRest:JointFrame={},sourceRestOrient:OrientationFrame={},targetRest:BodyPose|undefined;let entries:any[]=[];let mixer:T.AnimationMixer|null=null,root:T.Object3D|null=null,bones=new Map<string,T.Object3D>(),clip:T.AnimationClip|null=null,version=0,loaded=false;
 const edges=[['hips','spine'],['spine','chest'],['chest','upperChest'],['upperChest','neck'],['neck','head'],['chest','neck'],...['left','right'].flatMap(s=>[['upperChest',s+'Shoulder'],['chest',s+'Shoulder'],[s+'Shoulder',s+'UpperArm'],[s+'UpperArm',s+'LowerArm'],[s+'LowerArm',s+'Hand'],['hips',s+'UpperLeg'],[s+'UpperLeg',s+'LowerLeg'],[s+'LowerLeg',s+'Foot'],[s+'Foot',s+'Toes']])];
 const base=import.meta.env.BASE_URL+'motions/';
 function copyTarget(){const p=getRigPose?.();return p?Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{p:v.p.clone(),q:v.q.clone()}])):undefined;}
 $('motionRetarget').onchange=()=>{targetRest=copyTarget();};
 async function load(){
  const seq=++version;try{
   $('motionStatus').textContent='Loading clip…';
   const item=entries.find(c=>c.id===$('motionSelect').value);const g=await new GLTFLoader().loadAsync(base+(item?.file??$('motionSelect').value+'.vrma'));
   if(seq!==version)return;
   mixer?.stopAllAction();root=g.scene;bones=new Map();
   const ext=g.parser.json.extensions?.VRMC_vrm_animation?.humanoid?.humanBones??{};
   for(const [name,data] of Object.entries(ext)){const n=await g.parser.getDependency('node',(data as any).node);if(n)bones.set(name,n);}
   if(!bones.size)root.traverse(n=>{const mapped=(UAL_BONE_MAP as any)[n.name]||canonicalBone(n.name);if(/hips|spine|chest|neck|head|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes|Shoulder/i.test(mapped))bones.set(mapped,n);});
   if(seq!==version)return;
   clip=g.animations.find(c=>c.name===item?.source)??g.animations[0];if(!clip||bones.size<8)throw Error('Unsupported clip or skeleton');
   root.updateMatrixWorld(true);sourceRest=Object.fromEntries([...bones].map(([k,v])=>[k,v.getWorldPosition(new T.Vector3())]));sourceRestOrient=Object.fromEntries([...bones].map(([k,v])=>[k,v.getWorldQuaternion(new T.Quaternion())]));targetRest=copyTarget();mixer=new T.AnimationMixer(root);mixer.clipAction(clip).play();loaded=true;
   $('motionStatus').textContent=clip.duration.toFixed(2)+'s · '+bones.size+' mapped joints · actual imported CC0 animation · '+(rigAudit(bones.keys()).missing.length?'mapping incomplete':'core joints mapped');
  }catch(e){if(seq===version)$('motionStatus').textContent='Clip error: '+String(e);}
 }
 async function populate(){if($('motionSelect').options.length)return;const r=await fetch(base+'manifest.json');if(!r.ok)throw Error('Manifest unavailable');const m=await r.json();entries=m.clips;for(const c of m.clips){const o=document.createElement('option');o.value=c.id;o.textContent=c.label;$('motionSelect').append(o);}enhanceTechniqueSelect($('motionSelect'),'clip');await load();}
 panel.addEventListener('toggle',()=>{if(panel.open){populate().catch(e=>$('motionStatus').textContent=String(e));}});$('motionSelect').onchange=load;$('motionReplay').onclick=()=>{if(mixer&&clip)mixer.clipAction(clip).reset().play();};
 let last=performance.now();const project=(v:T.Vector3)=>[v.x*.88-v.z*.48,v.y+.10*(v.x+v.z)];
 function frame(now:number){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!panel.open||!loaded||!root||!mixer)return;mixer.update(dt);root.updateMatrixWorld(true);
  const source=Object.fromEntries([...bones].map(([k,v])=>[k,v.getWorldPosition(new T.Vector3())])),orientation=Object.fromEntries([...bones].map(([k,v])=>[k,v.getWorldQuaternion(new T.Quaternion())]));let display=source;const requested=$('motionRetarget').checked;if(requested){targetRest??=copyTarget();const p=targetRest&&mapImportedFullBody(targetRest,source,sourceRest,new T.Vector3(1,0,0),1,orientation,sourceRestOrient);if(p){display=canonicalPosePoints(p);$('retargetStatus').textContent='Canonical full-body preview · not combat-approved';}else $('retargetStatus').textContent='Mapping unavailable; showing source skeleton';}else $('retargetStatus').textContent='Source skeleton';const points=new Map(Object.entries(display).map(([k,v])=>[k,project(v)]));const xs=[...points.values()].map(p=>p[0]),ys=[...points.values()].map(p=>p[1]);const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);const scale=Math.min(240/Math.max(.3,right-left),180/Math.max(.7,top-bottom));const x=(p:number[])=>160+(p[0]-(left+right)/2)*scale,y=(p:number[])=>215-(p[1]-bottom)*scale;
  ctx.fillStyle='#202c39';ctx.fillRect(0,0,320,240);ctx.strokeStyle='#a9c9df';ctx.lineWidth=4;ctx.lineCap='round';for(const [a,b] of edges){const p=points.get(a),q=points.get(b);if(!p||!q)continue;ctx.beginPath();ctx.moveTo(x(p),y(p));ctx.lineTo(x(q),y(q));ctx.stroke();}
  ctx.fillStyle='#e9c78d';for(const p of points.values()){ctx.beginPath();ctx.arc(x(p),y(p),3,0,Math.PI*2);ctx.fill();}
 }
 requestAnimationFrame(frame);
}
