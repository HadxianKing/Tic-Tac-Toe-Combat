import * as T from 'three';
// SCULPT-001 (owner 2026-12-31): the owner's fighter sculpted from his own photos with free tools.
// Shape: MakeHuman's CC0 sliders fitted to the outline of his turnaround sheet, then Blender's
// Laplacian Deform sculpting the body and loose shorts to the same outline (tools/sculpt). Bones
// moved with the shape (MakeHuman's own joint rule), so the skeleton plays it at its own proportions.
// Look: his turnaround views and guard-sheet face projected onto the sculpt and baked into an atlas
// of orthographic views of the rest pose (11 views: 6 body, 5 head) with a depth atlas. The shader
// looks each pixel up by its rest position and normal, keeps only views that see that point (depth
// test) and blends them by how squarely each view faces it. Braids keep their vertex colour.
export const KING_SCULPT_VERTICES=17062,KING_BRAIDS=[13630,13630+33*104] as const;
export const KING_ATLAS={size:2048,regions:{body:[[-0.5837910866737366,-0.004292568415403366,-0.12346299946308135],[0.5837910866737366,1.826757881756416,0.41876755118370057]],head:[[-0.15,1.45,-0.16],[0.15,1.89,0.24]]},
 views:[['front',2,1,'body',[0,0,660,960]],['back',2,-1,'body',[660,0,660,960]],['left',0,1,'body',[1320,0,310,960]],['right',0,-1,'body',[1630,0,310,960]],['top',1,1,'body',[0,960,660,310]],['bottom',1,-1,'body',[660,960,660,310]],
  ['hfront',2,1,'head',[0,1270,400,590]],['hleft',0,1,'head',[400,1270,400,590]],['hright',0,-1,'head',[800,1270,400,590]],['hback',2,-1,'head',[1200,1270,400,590]],['htop',1,1,'head',[1320,960,400,310]]] as const};
type Reg='body'|'head';
const base=()=>{try{return (import.meta as any).env?.BASE_URL??'./';}catch{return './';}};
const blank=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);blank.needsUpdate=true;
export const kingUniforms={uKingColour:{value:blank as T.Texture},uKingDepth:{value:blank as T.Texture},uKingOn:{value:0}};
let loading:Promise<boolean>|null=null;
/** Loads the atlas pair once. Resolves false where there is no page (tests) or a file is missing. */
export function loadKingAtlas(){
 if(!loading)loading=(async()=>{
  if(typeof document==='undefined')return false;
  const load=(file:string,colour:boolean)=>new Promise<T.Texture|null>(done=>new T.TextureLoader().load(base()+'models/king-sculpt/'+file,t=>{t.flipY=false;
   if(colour){t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;}else{t.colorSpace=T.NoColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;}done(t);},undefined,()=>done(null)));
  const [c,d]=await Promise.all([load('king-atlas-colour.jpg',true),load('king-atlas-depth.png',false)]);
  if(!c||!d)return false;kingUniforms.uKingColour.value=c;kingUniforms.uKingDepth.value=d;kingUniforms.uKingOn.value=1;return true;
 })();
 return loading;
}
const f=(x:number)=>{const s=String(+x.toFixed(6));return s.includes('.')||s.includes('e')?s:s+'.0';};
const v3=(a:readonly number[])=>'vec3('+a.map(f).join(',')+')';
function viewGlsl([,axis,sign,reg,[x0,y0,w,h]]:readonly [string,number,number,string,readonly number[]]){
 const [lo,hi]=KING_ATLAS.regions[reg as Reg],S=KING_ATLAS.size;
 const c=['x','y','z'],ua=axis===1?0:axis===2?0:2,va=axis===1?2:1,flipU=axis===2?sign<0:axis===0?sign>0:false;
 const u=`(p.${c[ua]}-(${f(lo[ua])}))/${f(hi[ua]-lo[ua])}`,vRaw=`(p.${c[va]}-(${f(lo[va])}))/${f(hi[va]-lo[va])}`;
 const v=axis===1?(sign>0?vRaw:`1.0-${vRaw}`):`1.0-${vRaw}`,dRaw=`(p.${c[axis]}-(${f(lo[axis])}))/${f(hi[axis]-lo[axis])}`;
 const d=sign>0?`1.0-${dRaw}`:dRaw,ax=[0,0,0];ax[axis]=sign;
 return `{vec3 lo=${v3(lo)},hi=${v3(hi)};if(all(greaterThan(p,lo))&&all(lessThan(p,hi))){
 float u=${flipU?'1.0-':''}${u};float v=${v};float d=${d};vec2 st=vec2(${f(x0/S)}+u*${f(w/S)},${f(y0/S)}+v*${f(h/S)});
 float dt=texture2D(uKingDepth,st).r;float k=pow(max(dot(n,${v3(ax)}),0.0),4.0)*step(abs(d-dt),${reg==='head'?'0.06':'0.03'})*${reg==='head'?'6.0':'1.0'};
 if(k>0.0){acc+=texture2D(uKingColour,st).rgb*k;wsum+=k;}}}`;
}
export const KING_FRAG=`uniform sampler2D uKingColour;uniform sampler2D uKingDepth;uniform float uKingOn;varying vec3 vKingP;varying vec3 vKingN;varying float vKingA;
vec4 kingAtlas(vec3 p,vec3 n){vec3 acc=vec3(0.0);float wsum=0.0;
${KING_ATLAS.views.map(viewGlsl).join('\n')}
return vec4(acc/max(wsum,1e-5),wsum);}`;
export const KING_COLOUR=`if(uKingOn>0.5&&vKingA>0.5){vec4 ka=kingAtlas(vKingP,normalize(vKingN));diffuseColor.rgb=mix(diffuseColor.rgb,ka.rgb,clamp(ka.a*400.0,0.0,1.0));}`;
/** Teaches a standard material to paint the owner's sculpt from the atlas. */
export function kingMaterial(m:T.MeshStandardMaterial){
 const k=m.clone();k.map=null;k.userData={...m.userData,kingSculpt:true,faceDetail:true};
 k.customProgramCacheKey=()=>'tttc-king-v1|'+(k.vertexColors?'vc':'novc');
 k.onBeforeCompile=s=>{Object.assign(s.uniforms,kingUniforms);
  s.vertexShader='attribute float aKingAtlas;varying vec3 vKingP;varying vec3 vKingN;varying float vKingA;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvKingP=position;vKingA=aKingAtlas;')
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvKingN=normal;');
  s.fragmentShader=s.fragmentShader.replace('void main() {',KING_FRAG+'\nvoid main() {').replace('#include <color_fragment>','#include <color_fragment>\n'+KING_COLOUR);};
 k.needsUpdate=true;return k;
}
/** 1 where the atlas paints the skin and shorts, 0 on the braids (they keep their vertex colour). */
export function kingAtlasAttribute(count:number){const a=new Float32Array(count).fill(1);if(count===KING_SCULPT_VERTICES)a.fill(0,KING_BRAIDS[0],KING_BRAIDS[1]);return new T.BufferAttribute(a,1);}
