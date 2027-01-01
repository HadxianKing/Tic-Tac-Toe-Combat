import * as T from 'three';
// Original, stylized referee: no licensed likeness or external assets.
export function createOfficial(parent:T.Object3D){
 const group=new T.Group(),black=new T.MeshStandardMaterial({color:0x20252b}),skin=new T.MeshStandardMaterial({color:0x79503b}),hair=new T.MeshStandardMaterial({color:0x24201d}),shoe=new T.MeshStandardMaterial({color:0x151719}),white=new T.MeshStandardMaterial({color:0xb8b9ae});
 group.userData.tttcOfficial=true;/* PERF-001: lets the speed probe count the referee */
 const mesh=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,p:T.Object3D=group)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m;};
 mesh(new T.CapsuleGeometry(.17,.38,5,12),black,0,1.24,0);mesh(new T.BoxGeometry(.28,.055,.20),white,0,.97,0);mesh(new T.SphereGeometry(.12,16,12),skin,0,1.69,0);mesh(new T.CylinderGeometry(.13,.135,.065,16),black,0,1.79,0);mesh(new T.BoxGeometry(.18,.025,.13),black,0,1.77,.105);
 for(let k=0;k<9;k++){const a=Math.PI*.5+k*Math.PI/8;mesh(new T.CapsuleGeometry(.024,.16+.035*(k%3),4,6),hair,Math.cos(a)*.105,1.56,-Math.abs(Math.sin(a))*.11);}
 const arms:T.Group[]=[],legs:T.Group[]=[];
 for(const s of [-1,1]){const a=new T.Group();a.position.set(s*.21,1.48,0);group.add(a);arms.push(a);mesh(new T.CapsuleGeometry(.056,.21,4,8),black,0,-.12,0,a);mesh(new T.CapsuleGeometry(.046,.22,4,8),skin,0,-.36,0,a);mesh(new T.SphereGeometry(.047,8,8),black,0,-.5,0,a);
 const l=new T.Group();l.position.set(s*.105,.99,0);group.add(l);legs.push(l);mesh(new T.CapsuleGeometry(.072,.35,4,8),black,0,-.22,0,l);mesh(new T.CapsuleGeometry(.058,.35,4,8),black,0,-.64,0,l);mesh(new T.BoxGeometry(.115,.095,.24),shoe,0,-.91,.06,l);}
 const previous=new T.Vector3(),facing=new T.Vector3(0,0,1);let phase=0,initialized=false;
 function sync(position:T.Vector3,look:T.Vector3,gesture:'observe'|'wave'|'separate',visible=true){group.visible=visible;if(!visible){initialized=false;return;}const travel=position.clone().sub(previous);travel.y=0;const speed=initialized?travel.length():0;if(speed>.001)phase+=speed*11;if(speed>.015)facing.copy(travel).normalize();else{const d=look.clone().sub(position).setY(0);if(d.lengthSq()>.001)facing.copy(d).normalize();}group.position.copy(position);group.rotation.y=Math.atan2(facing.x,facing.z);group.position.y=0;legs.forEach((l,i)=>l.rotation.x=speed>.001?Math.sin(phase+i*Math.PI)*.45:0);arms.forEach((a,i)=>{a.rotation.x=gesture==='separate'?-1.1:gesture==='wave'?-2.6:speed>.001?-Math.sin(phase+i*Math.PI)*.38:0;a.rotation.z=gesture==='separate'?(i===0?-.65:.65):gesture==='wave'?(i===0?-.35:.35):0;});previous.copy(position);initialized=true;}
 parent.add(group);group.visible=false;return {group,sync,points:()=>[group.position.clone(),group.position.clone().add(new T.Vector3(0,1.83,0))]};
}
