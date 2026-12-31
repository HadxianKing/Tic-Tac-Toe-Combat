import * as T from 'three';
// LOOK-019 (owner 2026-12-30): real open-finger MMA gloves. Before, the gloves were paint on the
// bare hand and ran down the forearm, so hands read as bare knuckles. Now each glove is a padded
// shell built from the body's own hand and wrist, pushed out along the surface: thick over the
// knuckles and back of the hand, thin on the palm, open from the middle finger joints on, with a
// wrist strap that ends about 7 cm up the forearm. The shell uses the body's skin weights, so it
// follows the hand however the rig closes it. The hand's shape itself is not changed.
type Cat='hand'|'prox'|'tip'|'thumb'|'fore1'|'fore2'|'none';
const catOf=(n:string):Cat=>/^wrist/i.test(n)||/^metacarpal/i.test(n)?'hand':/^finger1-[12]/i.test(n)?'thumb':/^finger[2-5]-1/i.test(n)?'prox':/^finger\d-[23]/i.test(n)?'tip':/^lowerarm02/i.test(n)?'fore2':/^lowerarm01/i.test(n)?'fore1':'none';
const cache=new Map<string,T.BufferGeometry|null>();
const STRAP_END=.47; // fraction of the wrist-to-mid-forearm joint distance (about 7 cm)
function joint(s:T.Skeleton,name:string){const i=s.bones.findIndex(b=>b.name===name);return i<0?null:new T.Vector3().setFromMatrixPosition(s.boneInverses[i].clone().invert());}
/** The glove shell for both hands of a Model A style body, or null when the body has no such hands. */
export function gloveGeometry(body:T.SkinnedMesh){
 const g=body.geometry,pos=g.getAttribute('position'),nor=g.getAttribute('normal'),si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),index=g.getIndex();
 const key=pos.count+':'+body.skeleton.bones.length;
 if(cache.has(key))return cache.get(key)!;
 let out:T.BufferGeometry|null=null;
 try{
  if(!index||!nor||!si||!sw)throw 0;
  const cats=body.skeleton.bones.map(b=>catOf(b.name)),sides=body.skeleton.bones.map(b=>/L$/.test(b.name)?1:/R$/.test(b.name)?-1:0);
  const J:{[k:string]:T.Vector3|null}={};for(const s of ['L','R'])for(const n of ['wrist','lowerarm02','finger1-1','finger3-1','finger5-1'])J[n+s]=joint(body.skeleton,n+s);
  if(Object.values(J).some(v=>!v))throw 0;
  const frame=(s:'L'|'R')=>{const W=J['wrist'+s]!,F=J['lowerarm02'+s]!,A=J['finger3-1'+s]!.clone().sub(W),B=J['finger5-1'+s]!.clone().sub(J['finger1-1'+s]!);
   const D=new T.Vector3().crossVectors(A,B).normalize();if(D.x*(s==='L'?1:-1)<0)D.negate();return {W,F,D};};
  const fr={L:frame('L'),R:frame('R')};
  const N=pos.count,keep=new Uint8Array(N),strap=new Float32Array(N),thick=new Float32Array(N),side=new Int8Array(N);
  const p=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3();
  for(let i=0;i<N;i++){
   const w:{[k in Cat]:number}={hand:0,prox:0,tip:0,thumb:0,fore1:0,fore2:0,none:0};let sd=0;
   for(let k=0;k<4;k++){const b=si.getComponent(i,k),wt=sw.getComponent(i,k);w[cats[b]]+=wt;if(wt>.3)sd=sides[b]||sd;}
   if(!sd)continue;const f=fr[sd>0?'L':'R'];p.fromBufferAttribute(pos,i);n.fromBufferAttribute(nor,i).normalize();
   d.copy(f.F).sub(f.W);const t=p.clone().sub(f.W).dot(d)/d.lengthSq();
   // LOOK-020: one continuous shell from the knuckles to the strap's end, so no band of skin shows
   // where the hand's weights hand over to the forearm's just below the wrist.
   const glove=w.hand+w.prox+w.thumb>.55&&w.tip<.25,cuff=w.fore2+w.fore1+w.hand+w.prox+w.thumb>.55&&w.tip<.25&&t<=STRAP_END;
   if(!glove&&!cuff)continue;keep[i]=1;side[i]=sd;
   const dorsal=T.MathUtils.smoothstep(n.dot(f.D),.05,.6),knuckle=Math.min(1,w.prox*1.6+w.hand*.5);
   // Padding: thick over the knuckles and back of the hand, thin on the palm; the strap is an even band.
   thick[i]=cuff&&t>.02?.0065:.0035+.0095*dorsal*knuckle;strap[i]=cuff&&t>.02?1:0;
   if(t>-.06&&t<=.02)thick[i]=Math.max(thick[i],.0055); // the base of the glove runs under the strap
  }
  const tris:number[]=[];for(let k=0;k<index.count;k+=3){const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2);if(keep[a]&&keep[b]&&keep[c])tris.push(a,b,c);}
  if(tris.length<300)throw 0;
  const used=[...new Set(tris)],remap=new Map(used.map((v,j)=>[v,j]));
  const P=new Float32Array(used.length*3),S=new Float32Array(used.length),SI=new (si.array.constructor as any)(used.length*4),SW=new Float32Array(used.length*4);
  used.forEach((v,j)=>{n.fromBufferAttribute(nor,v).normalize();p.fromBufferAttribute(pos,v).addScaledVector(n,thick[v]);P.set([p.x,p.y,p.z],j*3);S[j]=strap[v];for(let k=0;k<4;k++){SI[j*4+k]=si.getComponent(v,k);SW[j*4+k]=sw.getComponent(v,k);}});
  out=new T.BufferGeometry();out.setAttribute('position',new T.BufferAttribute(P,3));out.setAttribute('skinIndex',new T.BufferAttribute(SI,4));out.setAttribute('skinWeight',new T.BufferAttribute(SW,4));out.setAttribute('aStrap',new T.BufferAttribute(S,1));
  out.setIndex(tris.map(v=>remap.get(v)!));out.computeVertexNormals();out.computeBoundingSphere();
 }catch{out=null;}
 cache.set(key,out);return out;
}
export type GloveColors={glove:number,strap:number};
/** Adds a glove shell to every Model A body under root. Returns the gloves added. */
export function addGloves(root:T.Object3D,colors:GloveColors){
 const added:T.SkinnedMesh[]=[],bodies:T.SkinnedMesh[]=[];
 root.traverse(o=>{if(o instanceof T.SkinnedMesh&&!o.userData.tttcGlove)bodies.push(o);});
 for(const body of bodies){
  const geo=gloveGeometry(body);if(!geo)continue;
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.42,metalness:0,side:T.DoubleSide});
  const uGlove={value:new T.Color(colors.glove)},uStrap={value:new T.Color(colors.strap)};
  m.customProgramCacheKey=()=>'tttc-glove-v1';
  m.onBeforeCompile=s=>{s.uniforms.uGlove=uGlove;s.uniforms.uStrap=uStrap;
   s.vertexShader='attribute float aStrap;varying float vStrap;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStrap=aStrap;');
   s.fragmentShader='uniform vec3 uGlove;uniform vec3 uStrap;varying float vStrap;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(uGlove,uStrap,smoothstep(.35,.65,vStrap));');};
  m.userData.glove=colors;
  const glove=new T.SkinnedMesh(geo,m);glove.name='TTTC MMA gloves';glove.userData.tttcGlove=true;glove.frustumCulled=false;glove.castShadow=true;
  glove.bind(body.skeleton,body.bindMatrix);body.parent?.add(glove);glove.position.copy(body.position);glove.quaternion.copy(body.quaternion);glove.scale.copy(body.scale);
  added.push(glove);
 }
 return added;
}
