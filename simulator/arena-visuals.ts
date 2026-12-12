import * as T from 'three';
// Pure presentation: never adds a physics body or changes combat range.
export const CAGE_HEIGHT=1.85;
export function cageVertexRadius(limit:number){return (limit+.196)/Math.cos(Math.PI/8);}
export function diamondSegments(width:number,height:number,pitch=.19){
 const pts:number[]=[];for(const slope of [-1,1])for(let c=-height;c<=width+height;c+=pitch){
  const lo=Math.max(0,slope===1?-c:c-width),hi=Math.min(height,slope===1?width-c:c);
  if(hi<=lo)continue;pts.push(c+slope*lo,lo,c+slope*hi,hi);
 }return pts;
}
const mat=(color:number)=>new T.MeshStandardMaterial({color,roughness:.88});
export function createArena(scene:T.Scene){
 const root=new T.Group();root.name='MMA arena presentation';scene.add(root);
 const cage=new T.Group(),stands=new T.Group();root.add(cage,stands);
 const pad=mat(0x20252b),deck=mat(0x313a43),matMaterial=mat(0x8895a0),outer=mat(0x202a33);
 const floor=new T.Mesh(new T.CircleGeometry(20,64),outer);floor.rotation.x=-Math.PI/2;floor.position.y=-.06;root.add(floor);
 const R=cageVertexRadius(3.5),a=Math.PI/8;
 const canvas=new T.Mesh(new T.CircleGeometry(R,8,a),matMaterial);canvas.rotation.x=-Math.PI/2;canvas.position.y=-.025;cage.add(canvas);
 const outline=new T.Mesh(new T.RingGeometry(R*.82,R*.835,8,1,a),new T.MeshBasicMaterial({color:0xd5dbe1,side:T.DoubleSide}));outline.rotation.x=-Math.PI/2;outline.position.y=-.012;cage.add(outline);
 const center=new T.Mesh(new T.RingGeometry(.48,.51,40),new T.MeshBasicMaterial({color:0x566570,side:T.DoubleSide}));center.rotation.x=-Math.PI/2;center.position.y=-.011;cage.add(center);
 const panelMaterials:T.Material[][]=[],normals:T.Vector3[]=[];
 function beam(A:T.Vector3,B:T.Vector3,h:number,w:number,material:T.Material){const d=B.clone().sub(A),m=new T.Mesh(new T.BoxGeometry(d.length(),h,w),material);m.position.copy(A).lerp(B,.5);m.rotation.y=-Math.atan2(d.z,d.x);return m;}
 for(let k=0;k<8;k++){
  const angle=(k+.5)*Math.PI/4,next=angle+Math.PI/4,A=new T.Vector3(R*Math.cos(angle),0,R*Math.sin(angle)),B=new T.Vector3(R*Math.cos(next),0,R*Math.sin(next)),d=B.clone().sub(A),len=d.length();
  const pm=pad.clone();pm.transparent=true;const wm=new T.LineBasicMaterial({color:0x24292d,transparent:true,opacity:.72,depthWrite:false});
  const post=new T.Mesh(new T.CylinderGeometry(.115,.13,CAGE_HEIGHT+.12,10),pm);post.position.copy(A).setY((CAGE_HEIGHT+.12)/2);cage.add(post);
  const top=beam(A.clone().setY(CAGE_HEIGHT),B.clone().setY(CAGE_HEIGHT),.15,.17,pm),bottom=beam(A.clone().setY(.075),B.clone().setY(.075),.13,.12,pm);cage.add(top,bottom);
  const xyz:number[]=[];for(let j=0,p=diamondSegments(len,CAGE_HEIGHT-.19);j<p.length;j+=4){for(const i of [j,j+2]){const v=A.clone().addScaledVector(d,p[i]/len);xyz.push(v.x,p[i+1]+.13,v.z);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));cage.add(new T.LineSegments(geo,wm));normals.push(A.clone().add(B).normalize());panelMaterials.push([pm,wm]);
 }
 // Eight stepped seating banks; instancing keeps spectator draw calls bounded.
 const rows=4,perRow=15,count=8*rows*perRow,heads=new T.InstancedMesh(new T.SphereGeometry(.105,6,5),mat(0xffffff),count),bodies=new T.InstancedMesh(new T.BoxGeometry(.25,.34,.17),mat(0xffffff),count),arms=new T.InstancedMesh(new T.BoxGeometry(.07,.28,.07),mat(0xffffff),count*2);
 const people:{p:T.Vector3,yaw:number,phase:number}[]=[],dummy=new T.Object3D(),skin=[0xb98e6f,0x835c46,0xe1b694,0x5c3d2e,0xcda487],shirts=[0x566f95,0x9a463e,0x69765c,0xd5c5a2,0x35404b,0x946f49,0x735c86];
 function put(mesh:T.InstancedMesh,i:number,p:T.Vector3,yaw:number,tilt=0){dummy.position.copy(p);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
 for(let k=0;k<8;k++){const angle=k*Math.PI/4,n=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),t=new T.Vector3(-n.z,0,n.x);for(let row=0;row<rows;row++){
  const rad=R+2.0+row*.78,y=.14+row*.42,width=2*rad*Math.tan(Math.PI/8)-.45;
  const bench=new T.Mesh(new T.BoxGeometry(width,.32,.76),deck);bench.position.copy(n.clone().multiplyScalar(rad)).setY(y-.14);bench.rotation.y=-Math.atan2(t.z,t.x);stands.add(bench);
  for(let j=0;j<perRow;j++){const i=people.length,p=n.clone().multiplyScalar(rad).addScaledVector(t,(j/(perRow-1)-.5)*(width-.35));p.y=y+.39;const yaw=Math.atan2(-n.x,-n.z);people.push({p,yaw,phase:i*2.399});put(bodies,i,p,yaw);put(heads,i,p.clone().add(new T.Vector3(0,.26,0)),yaw);const color=new T.Color(shirts[(i*13+row)%shirts.length]);bodies.setColorAt(i,color);heads.setColorAt(i,new T.Color(skin[(i*7+row)%skin.length]));for(let side=0;side<2;side++){const sign=side?1:-1;put(arms,i*2+side,p.clone().addScaledVector(t,sign*.17),yaw);arms.setColorAt(i*2+side,color);}}
 }}
 stands.add(heads,bodies,arms);for(const mesh of [heads,bodies,arms]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
 let last=-1,limit=3.5,energy=0;
 function setSize(value:number){limit=value;const scale=cageVertexRadius(value)/R;cage.scale.set(scale,1,scale);stands.scale.set(scale,1,scale);}
 function update(camera:T.Camera,time:number,excitement:number,dt:number,inside=false){energy=T.MathUtils.lerp(energy,excitement,Math.min(1,dt*5));const view=camera.position.clone().setY(0);for(let k=0;k<8;k++){const front=!inside&&view.dot(normals[k])>limit*.45;const [pm,wm]=panelMaterials[k];pm.opacity=front?.18:1;pm.depthWrite=!front;wm.opacity=front?.10:.74;}if(time-last<.10)return;last=time;for(let i=0;i<people.length;i+=4){const {p,yaw,phase}=people[i],bounce=Math.sin(time*5+phase)*.018*(1+energy*3),q=p.clone().add(new T.Vector3(0,bounce,0));put(bodies,i,q,yaw);put(heads,i,q.clone().add(new T.Vector3(0,.26,0)),yaw);for(let j=0;j<2;j++){const sign=j?1:-1,raise=(.18+energy*.95)*Math.max(0,Math.sin(time*4+phase+j));const v=new T.Vector3(sign*.17,.04+raise*.12,0).applyAxisAngle(new T.Vector3(0,1,0),yaw);put(arms,i*2+j,q.clone().add(v),yaw,-sign*raise);}}for(const mesh of [heads,bodies,arms])mesh.instanceMatrix.needsUpdate=true;}
 return {setSize,update,setAudience:(on:boolean)=>stands.visible=on,stats:()=>({panels:8,paddedPosts:8,topPads:8,spectators:people.length,limit,vertexRadius:cageVertexRadius(limit),audience:stands.visible})};
}
