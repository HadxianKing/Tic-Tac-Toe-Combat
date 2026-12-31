import * as T from 'three';
import * as C from 'cannon-es';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RagdollFighter} from './vendor/rfc/src/fighter/RagdollFighter.js';
import {applyCannonSkin,skinById,disposeVisual,type VisualStyle} from './skins';
import type {AvatarOverlay} from './avatar-overlay';
import {alignLeadStance,placeStanceGuard} from './combat-shared';
import {initCannonGait,applyCannonGait} from './gait';
import {celebrationPose,type Celebration} from './celebrations';
import {safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
export class RosterPreview {
 private scene=new T.Scene();private world=new C.World();private renderer:T.WebGLRenderer;private camera=new T.PerspectiveCamera(38,1,.05,40);private controls:OrbitControls;private observer:ResizeObserver;private fighter:any=null;private overlay:{identity:string,dispose:()=>void,sync?:()=>boolean}|null=null;private cheer:{timer:number,raf:number}|null=null;private closeup=false;private faceup=false;private dead=false;
 constructor(private host:HTMLElement,private status:HTMLElement,private avatars:AvatarOverlay){this.renderer=new T.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.setClearColor(0x26313e);this.host.replaceChildren(this.renderer.domElement);this.scene.add(new T.HemisphereLight(0xffffff,0x62554b,2.2));for(const [x,y,z,intensity] of [[3,4,5,3],[-3,2,-4,1.7]]){const l=new T.DirectionalLight(0xffffff,intensity);l.position.set(x,y,z);this.scene.add(l);}const grid=new T.GridHelper(3,12,0x61758a,0x384653);this.scene.add(grid);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enablePan=false;this.controls.enableDamping=false;this.controls.minDistance=1.1;this.controls.maxDistance=8;this.controls.addEventListener('change',()=>this.draw());this.observer=new ResizeObserver(()=>{this.fit();});this.observer.observe(host);}
 private clear(){this.celebrate(null);this.overlay?.dispose();this.overlay=null;if(this.fighter){this.fighter.destroy();this.fighter=null;}}
 show(id:string,slot:number,style:VisualStyle,diagnostic=false,team?:number){this.clear();this.status.dataset.skin=id;this.status.dataset.slot=String(slot);delete this.status.dataset.identity;this.closeup=false;this.faceup=false;if(diagnostic){this.status.textContent='Rapier diagnostic rig has no equivalent appearance preview. Select normal Cannon gameplay to inspect the fighter.';this.draw();return;}const s=skinById(id);try{const f=new RagdollFighter(this.scene,this.world,{name:s.label,isPlayer:slot===0,corner:slot===0?'RED':'BLUE',startX:0,startZ:0,skinColor:s.skin,pantsColor:s.shorts,hairColor:s.hair,hairStyle:s.style,beardStyle:s.beard,shortsColor:s.shorts});this.fighter=f;f.reset(0,0);f.planReferencePose(1/60);const p=f.currentPoseTarget,r=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),f.facingAngle),gait=initCannonGait(p,f.rootPosition,r);alignLeadStance(p,f.stanceTransition);placeStanceGuard(p,f.facingAngle,f.stanceTransition);applyCannonGait(p,gait,f.rootPosition,r,new T.Vector3(),1/60);f.applyKinematicTransforms(p,1/60);f.updateMeshTransforms();applyCannonSkin(f,s.id,slot,style);f.updateMeshTransforms();f.tttcTeam=team;this.overlay=this.avatars.preview(f,slot,id);this.status.dataset.identity=this.overlay?.identity??'standard';this.status.textContent=this.overlay?('Actual active avatar · '+this.overlay.identity+' · '+s.label+' combat style'):('Actual '+style+' game mesh · '+s.label);this.angle(0);this.fit();}catch(e){this.clear();this.status.textContent='Preview unavailable: '+String(e);this.draw();}}
 private distance(){return (this.faceup?.5:this.closeup?2.05:3.7)*Math.max(1,.78/Math.max(.1,this.camera.aspect));}
 // LOOK-021: the Face view looks at the head itself, wherever the stance puts it.
 private target(){if(this.faceup&&this.fighter){let h:T.Object3D|undefined;this.fighter.meshGroup?.traverse((o:T.Object3D)=>{if(!h&&o instanceof T.Bone&&/^head$/i.test(o.name))h=o;});h??=this.fighter.headMesh;if(h){h.updateWorldMatrix(true,false);const v=new T.Vector3().setFromMatrixPosition(h.matrixWorld);return v.setY(v.y+.03);}}return new T.Vector3(0,this.closeup?1.43:.95,0);}
 private fit(){if(this.dead)return;const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();const dir=this.camera.position.clone().sub(this.controls.target);if(dir.lengthSq()<.001)dir.set(1,.1,0);this.controls.target.copy(this.target());this.camera.position.copy(this.controls.target).add(dir.setLength(this.distance()));this.controls.update();this.draw();}
 angle(yaw:number){const front=this.fighter?.facingAngle??0;this.controls.target.copy(this.target());const a=front+yaw;this.camera.position.copy(this.controls.target).add(new T.Vector3(Math.cos(a),.10,Math.sin(a)).normalize().multiplyScalar(this.distance()));this.controls.update();this.draw();}
 zoom(){this.closeup=!this.closeup;this.faceup=false;this.fit();return this.closeup;}
 face(){this.faceup=!this.faceup;this.closeup=false;this.angle(this.faceup?-.6:0);return this.faceup;} // three-quarter view from the open side, past the guard
 private draw(){if(!this.dead)this.renderer.render(this.scene,this.camera);}
 /** CELEB-PREVIEW (owner 2026-12-31): the fighter plays its celebration now and then, so each card shows its own. */
 celebrate(id:Celebration|null,every=4200,length=1700){
  if(this.cheer){clearTimeout(this.cheer.timer);cancelAnimationFrame(this.cheer.raf);this.cheer=null;}
  const f=this.fighter;if(!id||!f?.currentPoseTarget||this.dead)return;
  const copy=(p:any)=>Object.fromEntries(Object.entries(p).map(([k,v]:[string,any])=>[k,v&&v.p&&v.q?{...v,p:v.p.clone(),q:v.q.clone()}:v]));
  const base=copy(f.currentPoseTarget),forward=new T.Vector3(1,0,0).applyQuaternion(base.pelvis.q),cheer={timer:0,raf:0};this.cheer=cheer;
  // Hands raised is drawn in the match itself (crowd.ts); the same arms here, eased in and out.
  const up=new T.Vector3(0,1,0),handsUp=(p:any,w:number)=>{for(const side of ['left','right']){const upper=p[side+'UpperArm'],shoulder=upper.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(upper.q)),elbow=shoulder.clone().add(new T.Vector3(0,.28,side==='left'?-.15:.15)),hand=elbow.clone().add(new T.Vector3(0,.30,0));
   const ua={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,up,new T.Vector3(1,0,0))},fa={p:elbow.clone().lerp(hand,.5),q:safeLimbQuat(elbow,hand,up,new T.Vector3(1,0,0))};
   for(const [k,v] of [[side+'UpperArm',ua],[side+'Forearm',fa]] as const){p[k].p.lerp(v.p,w);p[k].q.slerp(v.q,w);}p[side+'Glove'].p.lerp(hand,w);}return p;};
  const place=(pose:any)=>{try{f.applyKinematicTransforms(pose,1/60);f.updateMeshTransforms();this.overlay?.sync?.();this.draw();}catch{/* keep the last good pose */}};
  const run=()=>{const start=performance.now();const tick=()=>{if(this.cheer!==cheer||this.fighter!==f)return;const phase=(performance.now()-start)/length;
   if(phase>=1){delete f.tttcSkeletonPose;place(copy(base));cheer.timer=window.setTimeout(run,every);return;}
   const pose=celebrationPose(id,copy(base) as any,forward,phase,f)??(id==='arms-up'?handsUp(copy(base),Math.min(1,phase*6,(1-phase)*6)):null);if(pose)place(pose);cheer.raf=requestAnimationFrame(tick);};cheer.raf=requestAnimationFrame(tick);};
  cheer.timer=window.setTimeout(run,700);
 }
 dispose(){if(this.dead)return;this.dead=true;this.observer.disconnect();this.controls.dispose();this.clear();disposeVisual(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.host.replaceChildren();}
}
