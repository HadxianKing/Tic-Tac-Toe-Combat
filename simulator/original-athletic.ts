import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CANONICAL_BODY_PARTS} from './rig-schema';
import type {Appearance} from './skins';

// Original render-only athletic body. No third-party mesh, copied texture or player likeness.
// RFC part origins and orientation are unchanged. +X is forward, +Y up, Z lateral.
// Seventeen independently driven segment surfaces, not yet a continuous weighted humanoid.
export const ATHLETIC_PARTS=Object.values(CANONICAL_BODY_PARTS);
type Ring=[y:number,depth:number,width:number,front?:number];
type Shape={g:T.BufferGeometry,color:number};
function ellipsoid(x:number,y:number,z:number,px=0,py=0,pz=0,detail=14){
 return new T.SphereGeometry(1,detail,Math.max(6,Math.floor(detail*.65))).scale(x,y,z).translate(px,py,pz);
}
export function loft(rings:Ring[],sides=16){
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 for(let j=0;j<rings.length;j++){const [y,x,z,front=0]=rings[j];for(let i=0;i<=sides;i++){const a=i*2*Math.PI/sides;pos.push(front+x*Math.cos(a),y,z*Math.sin(a));uv.push(i/sides,j/(rings.length-1));}}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+sides+1;idx.push(a,b,a+1,a+1,b,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 // Weld the shading normals at the duplicate UV seam.
 const n=g.getAttribute('normal');for(let j=0;j<rings.length;j++){const a=j*(sides+1),b=a+sides,v=new T.Vector3().fromBufferAttribute(n,a).add(new T.Vector3().fromBufferAttribute(n,b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);}return g;
}
function buildPart(name:string,shapes:Shape[]){
 for(const {g,color} of shapes){const c=new T.Color(color),n=g.getAttribute('position').count,arr=new Float32Array(n*3);for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b;}g.setAttribute('color',new T.BufferAttribute(arr,3));}
 const g=mergeGeometries(shapes.map(s=>s.g));shapes.forEach(s=>s.g.dispose());if(!g)throw Error('original geometry merge failed: '+name);
 const group=new T.Group(),mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:0}));mesh.name='TTTC original athletic '+name;mesh.castShadow=true;group.add(mesh);return group;
}
export function buildAthleticParts(a:Appearance,corner:number):Record<string,T.Group>{
 const parts:Record<string,T.Group>={},skin=a.skin,shorts=a.id==='classic'?corner:a.shorts,hair=a.hair,black=0x1b2027,trim=corner;
 const shape=(g:T.BufferGeometry,color=skin):Shape=>({g,color});
 const e=(x:number,y:number,z:number,px=0,py=0,pz=0,color=skin)=>shape(ellipsoid(x,y,z,px,py,pz),color);
 const l=(rings:Ring[],color=skin)=>shape(loft(rings),color);
 const part=(name:string,...shapes:Shape[])=>{parts[name]=buildPart(name,shapes);};
 // Smooth anatomical profiles sized to the existing physical proxy, no collider changes.
 part('pelvis',l([[-.09,.001,.001],[-.085,.105,.14],[-.045,.132,.168],[.025,.135,.17],[.077,.117,.155],[.083,.001,.001]],shorts),l([[.035,.136,.17],[.072,.12,.156]],black),e(.009,.022,.052,.132,.05,0,trim));
 part('abdomen',l([[-.09,.001,.001],[-.084,.108,.147],[-.045,.123,.153],[.01,.132,.158],[.07,.141,.17],[.086,.001,.001]]),...[-.045,.045].flatMap(z=>[-.045,0,.043].map(y=>e(.018,.031,.047,.115,y,z))));
 part('chest',l([[-.115,.001,.001],[-.104,.132,.161],[-.057,.151,.19],[.018,.17,.214],[.067,.156,.22],[.105,.105,.15],[.115,.001,.001]]),...[-.092,.092].map(z=>e(.045,.077,.112,.137,.025,z)));
 part('neck',l([[-.08,.001,.001],[-.072,.065,.071],[-.02,.071,.077],[.045,.066,.066],[.075,.001,.001]]));
 part('head',e(.100,.119,.096,0,.02,0),e(.079,.072,.076,.025,-.046,0),e(.025,.034,.023,.105,.006,0),e(.026,.045,.018,-.015,0,-.094),e(.026,.045,.018,-.015,0,.094),...[-.040,.040].flatMap(z=>[e(.011,.014,.024,.092,.037,z,0xd8d1c7),e(.010,.009,.009,.101,.036,z,0x292522),e(.013,.009,.030,.093,.058,z,hair)]),e(.013,.009,.037,.104,-.038,0,0x86564c),...(a.style==='SHAVED'?[]:[e(.102,.047,.097,-.009,.097,0,hair)]),...(a.beard==='CLEAN_SHAVEN'?[]:[e(.056,.032,.071,.050,-.078,0,hair)]));
 for(const side of ['left','right']){
  part(side+'UpperArm',l([[-.183,.001,.001],[-.174,.045,.044],[-.105,.060,.053],[-.02,.071,.060],[.075,.067,.064],[.135,.070,.071],[.173,.05,.05],[.19,.001,.001]]));
  part(side+'Forearm',l([[-.16,.001,.001],[-.15,.040,.043],[-.085,.045,.049],[.01,.059,.061],[.105,.062,.061],[.153,.045,.045],[.168,.001,.001]]));
  part(side+'Glove',e(.058,.063,.051,.007,-.014,0,black),e(.045,.043,.051,.012,-.048,0,skin),e(.046,.025,.049,0,.047,0,trim),e(.059,.036,.048,.022,-.018,0,black));
  part(side+'Thigh',l([[-.22,.001,.001],[-.203,.060,.063],[-.12,.079,.072],[-.025,.093,.079],[.07,.095,.086],[.155,.088,.083],[.21,.001,.001]]),l([[.048,.096,.082],[.09,.098,.09],[.165,.092,.088],[.21,.001,.001]],shorts));
  part(side+'Shin',l([[-.213,.001,.001],[-.20,.040,.045],[-.10,.050,.051],[.005,.072,.064],[.10,.072,.064],[.18,.061,.057],[.215,.001,.001]]),l([[-.18,.046,.05],[-.128,.055,.055]],trim));
  part(side+'Foot',e(.116,.042,.055,.042,-.005,0),e(.057,.031,.052,.116,-.01,0));
 }
 return parts;
}
export function athleticStats(parts:Record<string,T.Group>){let triangles=0,meshes=0;for(const p of Object.values(parts))p.traverse(o=>{if(o instanceof T.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;}});return {parts:Object.keys(parts).length,triangles,meshes};}
