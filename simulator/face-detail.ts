import * as T from 'three';
// LOOK-021 (owner 2026-12-31): lifelike skin and eyes up close, from free CC0 sources.
// Model A is MakeHuman's CC0 HM08 body, but its builder dropped MakeHuman's texture layout, so the
// face was flat colour per mesh point (about 7 mm apart): brows, lids and lips came out blocky.
// tools/build-face-uv.py recovers MakeHuman's layout for every Model A vertex (face-uv.bin) and
// keeps MakeHuman's CC0 brown eye texture; tools/build-skin-detail.py turns a CC0 MakeHuman
// community skin (Skins 02 pack) into a detail map: how each texel differs from the skin's own
// median colour. The shader multiplies each fighter's own skin colour by that map, per pixel, and
// bumps the normal from it, so every fighter keeps their tone and gains pores, lips, lids and
// creases. Texture seams fade to plain skin. The eyes take the real eye texture.
export const FACE_UV_VERTICES=13630,MODEL_A_VERTICES=17062;
let uvData:Float32Array|null=null,loading:Promise<Float32Array|null>|null=null;
const grey=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);grey.needsUpdate=true;
export const faceUniforms={uFdSkin:{value:grey as T.Texture},uFdEye:{value:grey as T.Texture},uFdOn:{value:0},uFdAmount:{value:1},uFdBump:{value:2.6}};
const base=()=>{try{return (import.meta as any).env?.BASE_URL??'./';}catch{return './';}};
function loadTexture(path:string,key:'uFdSkin'|'uFdEye'){
 if(typeof document==='undefined')return Promise.resolve(false);
 return new Promise<boolean>(done=>new T.TextureLoader().load(base()+path,tex=>{tex.colorSpace=T.NoColorSpace;tex.anisotropy=4;faceUniforms[key].value=tex;done(true);},undefined,()=>done(false)));
}
/** Loads the texture layout (and, in a page, the skin and eye textures). Safe to call many times. */
export function loadFaceDetail(fetchBytes?:(path:string)=>Promise<ArrayBuffer|null>){
 if(!loading)loading=(async()=>{
  try{
   // ?noFaceDetail=1 shows the plain look, for before and after pictures.
   if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('noFaceDetail')==='1')return null;
   const get=fetchBytes??(async(p:string)=>{const r=await fetch(base()+p,{credentials:'same-origin'});return r.ok?r.arrayBuffer():null;});
   const buf=await get('models/avatar001-hero/face-uv.bin');if(!buf||buf.byteLength!==FACE_UV_VERTICES*8)return null;
   const q=new Uint16Array(buf),f=new Float32Array(q.length);for(let i=0;i<q.length;i++)f[i]=q[i]/65535;uvData=f;
   void Promise.all([loadTexture('models/avatar001-hero/skin-detail.jpg','uFdSkin'),loadTexture('models/avatar001-hero/eye-brown.jpg','uFdEye')]).then(([s,e])=>{faceUniforms.uFdOn.value=s&&e?1:0;});
   return f;
  }catch{return null;}
 })();
 return loading;
}
export const faceUvData=()=>uvData;
/** Adds the texture layout to every Model A body under root. */
export function attachFaceUv(root:T.Object3D){
 if(!uvData)return 0;let n=0;
 root.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;const g=o.geometry as T.BufferGeometry;if(g.getAttribute('position')?.count!==MODEL_A_VERTICES||g.getAttribute('aFaceUv'))return;g.setAttribute('aFaceUv',new T.BufferAttribute(uvData!,4));n++;});
 return n;
}
const FRAG=`uniform sampler2D uFdSkin;uniform sampler2D uFdEye;uniform float uFdOn;uniform float uFdAmount;uniform float uFdBump;varying vec4 vFaceUv;
vec3 fdPerturb(vec3 p,vec3 n,vec2 dh,float fd){vec3 sx=normalize(dFdx(p)),sy=normalize(dFdy(p));vec3 r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;vec3 gr=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*n-gr);}
float fdH(vec2 uv){return dot(texture2D(uFdSkin,uv).rgb,vec3(.3,.45,.25));}`;
// The colour keeps the skin art's light and shade but only part of its own colour (35%); the whites of the eyes lose most of the source's pink.
const COLOR=`{vec4 fd=vFaceUv;
 if(fd.w>.01){vec3 e=pow(texture2D(uFdEye,fd.xy).rgb,vec3(2.2));float el=dot(e,vec3(.3,.5,.2));e=mix(e,vec3(el*1.08),.55*smoothstep(.18,.45,el));diffuseColor.rgb=mix(diffuseColor.rgb,e,clamp(fd.w,0.,1.)*uFdOn);}
 vec3 fr=texture2D(uFdSkin,fd.xy).rgb*2.;fr=mix(vec3(dot(fr,vec3(.3,.5,.2))),fr,.35);fr=pow(max(fr,vec3(0.)),vec3(2.2));diffuseColor.rgb*=mix(vec3(1.),fr,clamp(fd.z,0.,1.)*uFdOn*uFdAmount);}`;
const NORMAL=`{float fk=clamp(vFaceUv.z,0.,1.)*uFdOn;if(fk>.001){vec2 du=dFdx(vFaceUv.xy),dv=dFdy(vFaceUv.xy);float h0=fdH(vFaceUv.xy);
 normal=fdPerturb(-vViewPosition,normal,vec2(fdH(vFaceUv.xy+du)-h0,fdH(vFaceUv.xy+dv)-h0)*uFdBump*fk,faceDirection);}}`;
/** Teaches a standard material to draw the face detail. Chains any shader edits it already has. */
export function applyFaceDetail<M extends T.MeshStandardMaterial>(m:M):M{
 if(m.userData.faceDetail)return m;m.userData.faceDetail=true;
 const prev=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m);
 m.customProgramCacheKey=()=>key()+'|tttc-face-v1';
 m.onBeforeCompile=(s,r)=>{prev(s,r);Object.assign(s.uniforms,faceUniforms);
  s.vertexShader='attribute vec4 aFaceUv;varying vec4 vFaceUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFaceUv=aFaceUv;');
  s.fragmentShader=s.fragmentShader.replace('void main() {',FRAG+'\nvoid main() {').replace('#include <color_fragment>','#include <color_fragment>\n'+COLOR).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+NORMAL);};
 return m;
}
