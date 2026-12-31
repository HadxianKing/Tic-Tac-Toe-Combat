import * as T from 'three';
import {applyFaceDetail} from './face-detail';
import {HAIR_GLSL} from './sculpt';
// LOOK-015 (owner 2026-12-30): outfits drawn per pixel instead of per mesh corner.
// Before, gear was painted on the body's 13,630 corner points, so every edge followed the
// mesh: straps thinner than a triangle vanished, edges zig-zagged and skin showed through.
// GARMENT is written once in a shared subset of GLSL and JavaScript. The shader runs it for
// every pixel from the rest-pose position, so edges are smooth at any distance; the same
// code bakes the corner colours on the CPU, which tests read and older paths fall back to.
export const GEAR_CODE:Record<string,number>={mma:0,spats:1,boxing:2,thai:3,'kick-pants':4,singlet:5,rashguard:6};
export type OutfitParams={gear:number,shorts:T.Color,kit:T.Color,trim:T.Color,accent:T.Color,spats:T.Color,glove:T.Color,wraps:T.Color|null,shoes:T.Color|null,sole:T.Color,hair?:{style:number,beard:number,colour:T.Color}};
// Inputs: c (base colour), x y z (rest position), ax=|x|, nx (rest normal x), w1 torso, w2 upper arm,
// w3 forearm, w4 wrist, w5 thigh, w6 shin, w7 foot, hand, kb (body below the head), ks (shorts), kd (dark shorts trim).
// Outputs: c, cloth (fabric), leather (gloves), rubber (shoe soles).
// Rest-pose joints (left side; x is mirrored): shoulder, elbow, wrist, hip and knee, for edges that run round a limb.
export const JOINTS={S:[.195,1.454,.022],E:[.369,1.255,.020],W:[.514,1.113,.232],H:[.114,.971,-.004],K:[.158,.551,.032]};
const along=(q:number[],a:number[],b:number[])=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];return ((q[0]-a[0])*d[0]+(q[1]-a[1])*d[1]+(q[2]-a[2])*d[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);};
const v3=(a:number[])=>'vec3('+a.join(',')+')';
export const GARMENT=`
float side=sm(.62,.95,abs(nx))*sm(0.,.02,nx*sign(x));
if(ks>.5){
 float sside=sm(.115,.166,ax);float hem=1.-sm(.666,.718,y);float waist=sm(1.011,1.065,y);
 if(uGear==2.||uGear==3.){
  float band=uGear==3.?sm(.975,1.02,y):sm(.995,1.04,y);
  float stripe=sm(.80,.93,abs(nx))*sm(.15,.17,ax);
  c=mix(uShorts,uKit,max(band*.92,stripe*.85));c=mix(c,uTrim,hem*.35);
 }else if(uGear==5.||uGear==4.){
  c=mix(uShorts,uKit,uGear==4.?waist*.9:0.);c=mix(c,uTrim,hem*.45);
 }else{
  c=mix(uShorts,uAccent,sside*.78);c=mix(c,uGear==6.?uKit:uTrim,max(hem*.75,waist*.86));
 }
 c=scl(c,.91+.09*sm(-.10,.12,z));cloth=1.;
}else if(kb>.01){
 float under=sm(.64,.655,y)*(1.-sm(1.075,1.09,y))*sm(.3,.5,w1+w5)*kb;
 c=mix(c,scl(uShorts,.85),under);
 float on=0.;
 if(uGear==5.){
  float strap=sm(.062,.07,ax)*(1.-sm(.112,.12,ax))*(1.-sm(1.495,1.51,y));
  float body=(1.-sm(1.385,1.40,y))*(1.-sm(.14,.155,ax)*sm(1.28,1.30,y));
  on=sm(.25,.45,w1)*max(body,strap)*kb;
  c=mix(c,uShorts,on);
 }else if(uGear==6.){
  on=sm(.35,.6,w1+(w2+w3)*(1.-sm(.80,.86,ta)))*(1.-sm(1.49,1.51,y))*kb;
  c=mix(c,uShorts,on);c=mix(c,uKit,on*side*.75*sm(.6,.8,w1));
 }else if(uGear==2.){
  on=w1*sm(1.035,1.045,y)*(1.-sm(1.125,1.135,y))*.95*kb;c=mix(c,uKit,on);
 }else if(uGear==4.){
  on=sm(.35,.6,w5+w6)*sm(.075,.085,y)*kb;float cuff=1.-sm(.115,.125,y);
  c=mix(c,uShorts,on);c=mix(c,uKit,on*max(cuff,side*.8));
 }else if(uGear==1.){
  on=sm(.35,.6,w5+w6)*(1.-sm(1.12,1.16,tl))*kb;
  c=mix(c,uSpats,on);c=mix(c,uKit,on*sm(1.05,1.09,tl)*.6);
 }
 if(uGear==3.&&uWrapOn>.5){
  float ank=sm(.35,.6,w6+w7)*sm(.045,.06,y)*(1.-sm(.145,.16,y))*.9*kb;c=mix(c,uWraps,ank);
  float arm=sm(.4,.6,w2+w3)*sm(.30,.32,ta)*(1.-sm(.40,.42,ta))*.9*kb;c=mix(c,uKit,arm);
  on=max(on,max(ank,arm));
 }
 if(uShoeOn>.5){float foot=sm(.35,.6,w7+w6)*(1.-sm(.15,.17,y))*kb;c=mix(c,uShoes,foot);c=mix(c,uSole,foot*(1.-sm(.012,.02,y)));rubber=foot;}
 if(uWrapOn>.5){float wr=sm(.4,.7,w3+w4+hand)*sm(.58,.62,tf)*(1.-sm(1.02,1.06,tf))*.85*kb;c=mix(c,uWraps,wr);on=max(on,wr);}
 cloth=max(on,under);
 // LOOK-019: gloves are their own padded shells now (gloves.ts), so the hands stay skin underneath.
}
`;
type V=number[];
const mix=(a:V|number,b:V|number,t:number):any=>typeof a==='number'?a+((b as number)-a)*t:(a as V).map((v,i)=>v+((b as V)[i]-v)*t);
const sm=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const scl=(a:V,k:number)=>a.map(v=>v*k);
const ARGS=['c','x','y','z','ax','nx','ta','tf','tl','w1','w2','w3','w4','w5','w6','w7','hand','kb','ks','kd','uGear','uShorts','uKit','uTrim','uAccent','uSpats','uGlove','uWraps','uWrapOn','uShoes','uShoeOn','uSole'];
// eslint-disable-next-line @typescript-eslint/no-implied-eval
const garmentJs=new Function('sm','mix','scl','max','abs','sign',...ARGS,'let cloth=0,leather=0,rubber=0;'+GARMENT.replace(/\bfloat /g,'let ')+';return [c,cloth,leather,rubber];') as (...a:unknown[])=>[V,number,number,number];
const rgb=(c:T.Color|null)=>c?[c.r,c.g,c.b]:[0,0,0];
/** CPU run of GARMENT for one corner point: the baked colour and the fabric mask. */
export function garmentAt(p:OutfitParams,base:V,rest:V,zone:V,kind:V){
 const [x,y,z,nx]=rest,[w1,w2,w5,w6]=zone.slice(0,4),[w7,w4,hand,w3]=zone.slice(4,8),[kb,ks,kd]=kind;
 const q=[Math.abs(x),y,z];
 return garmentJs(sm,mix,scl,Math.max,Math.abs,Math.sign,base,x,y,z,Math.abs(x),nx,along(q,JOINTS.S,JOINTS.E),along(q,JOINTS.E,JOINTS.W),along(q,JOINTS.H,JOINTS.K),w1,w2,w3,w4,w5,w6,w7,hand,kb,ks,kd,p.gear,rgb(p.shorts),rgb(p.kit),rgb(p.trim),rgb(p.accent),rgb(p.spats),rgb(p.glove),rgb(p.wraps),p.wraps?1:0,rgb(p.shoes),p.shoes?1:0,rgb(p.sole));
}
const FRAG_HEAD=`
uniform float uGear,uWrapOn,uShoeOn;uniform vec3 uShorts,uKit,uTrim,uAccent,uSpats,uGlove,uWraps,uShoes,uSole;
varying vec4 vRest;varying vec4 vZone;varying vec4 vZone2;varying vec3 vKind;
float gCloth,gLeather,gRubber,gMuscle;
float along(vec3 q,vec3 a,vec3 b){vec3 d=b-a;return dot(q-a,d)/dot(d,d);}
float gAA;
// Edges widen by one pixel's worth of body height, worked out once per pixel, so they stay smooth far away.
float sm(float a,float b,float v){return smoothstep(a-gAA,b+gAA,v);}
#define scl(a,k) ((a)*(k))
float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}

// LOOK-016 (owner 2026-12-30): realistic athletic definition drawn as a shallow height field on the
// rest-pose body: chest, abs, obliques, shoulders, back, quads and calves. Millimetre depths, so the
// silhouette never changes and nothing gets bulky; the light picks out the shapes.
const vec4 MUSCLE[64]=vec4[](
 vec4(0.075,1.36,0.15,0.00448),vec4(0.055,0.035,0.03,0),
 vec4(0.075,1.315,0.15,-0.00252),vec4(0.06,0.006,0.04,0),
 vec4(0,1.36,0.14,-0.00196),vec4(0.007,0.05,0.05,0),
 vec4(0,1.18,0.15,-0.0021),vec4(0.005,0.12,0.05,0),
 vec4(0.04,1.275,0.145,-0.00154),vec4(0.04,0.0045,0.04,0),
 vec4(0.04,1.22,0.145,-0.00154),vec4(0.04,0.0045,0.04,0),
 vec4(0.04,1.165,0.145,-0.0014),vec4(0.04,0.0045,0.04,0),
 vec4(0.035,1.247,0.145,0.00154),vec4(0.028,0.022,0.03,0),
 vec4(0.035,1.192,0.145,0.00154),vec4(0.028,0.022,0.03,0),
 vec4(0.035,1.137,0.145,0.0014),vec4(0.028,0.022,0.03,0),
 vec4(0.035,1.09,0.145,0.00112),vec4(0.028,0.02,0.03,0),
 vec4(0.075,1.18,0.13,-0.00154),vec4(0.006,0.11,0.05,0),
 vec4(0.115,1.17,0.09,0.00196),vec4(0.03,0.07,0.05,0),
 vec4(0.13,1.3,0.08,0.00098),vec4(0.012,0.008,0.03,0),
 vec4(0.132,1.27,0.08,0.00098),vec4(0.012,0.008,0.03,0),
 vec4(0.134,1.24,0.08,0.00084),vec4(0.012,0.008,0.03,0),
 vec4(0.18,1.42,0.02,0.00252),vec4(0.05,0.05,0.06,0),
 vec4(0.14,1.4,0.1,-0.00154),vec4(0.008,0.04,0.04,0),
 vec4(0.18,1.42,0.02,0.00252),vec4(0.05,0.05,0.06,0),
 vec4(0,1.2,-0.07,-0.0028),vec4(0.008,0.22,0.04,0),
 vec4(0.028,1.15,-0.065,0.00252),vec4(0.018,0.12,0.03,0),
 vec4(0.11,1.27,-0.06,0.00224),vec4(0.05,0.1,0.04,0),
 vec4(0.09,1.4,-0.07,0.00196),vec4(0.045,0.035,0.03,0),
 vec4(0.08,1.355,-0.07,-0.00126),vec4(0.05,0.006,0.03,0),
 vec4(0.05,1.43,-0.07,0.0014),vec4(0.04,0.05,0.03,0),
 vec4(0.185,0.7,0.06,0.00252),vec4(0.03,0.12,0.05,0),
 vec4(0.135,0.72,0.11,0.00196),vec4(0.025,0.12,0.03,0),
 vec4(0.123,0.57,0.07,0.00308),vec4(0.025,0.04,0.04,0),
 vec4(0.165,0.72,0.1,-0.0014),vec4(0.005,0.12,0.04,0),
 vec4(0.135,0.7,-0.04,0.00154),vec4(0.04,0.12,0.03,0),
 vec4(0.14,0.38,-0.04,0.00364),vec4(0.025,0.06,0.03,0),
 vec4(0.18,0.39,-0.035,0.00252),vec4(0.025,0.055,0.03,0));
float muscleSum(vec3 q,int a,int b){float h=0.;for(int i=a;i<b;i++){vec4 c=MUSCLE[2*i],r=MUSCLE[2*i+1];vec3 d=(q-c.xyz)/r.xyz;float e=dot(d,d);if(e<6.)h+=c.w*exp(-e);}return h;}
// Only the shapes on the pixel's side of the body are summed: front torso, back torso or legs.
float anatomyHeight(vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);
 if(q.y<.95)return muscleSum(q,25,32);
 return q.z>.0?muscleSum(q,0,18):muscleSum(q,18,25);}
float detailHeight(){
 // Fine fabric weave and soft skin texture, faded out once a pixel is wider than the pattern.
 // Only the noise a pixel needs is worked out, and the muscle height comes from outfitColor.
 vec3 p=vRest.xyz;float fade=1.-smoothstep(.0009,.0035,fwidth(p.y)),d=0.;
 if(fade>0.){
  if(gCloth>.01){float weave=sin((p.x+p.z)*2100.)*sin(p.y*2100.)*.5+.5;d+=gCloth*(weave*.7+vnoise(p*420.)*.3)*.00022;}
  else if(gLeather>.01)d+=gLeather*vnoise(p*260.)*.00008;
  else d+=vnoise(p*900.)*.00006;
 }
 return gMuscle*(1.-gLeather)*(1.-.5*gCloth)+fade*d;
}
vec3 outfitNormal(vec3 n,float faceDirection){
 float h=detailHeight();vec2 dH=vec2(dFdx(h),dFdy(h));
 vec3 sp=-vViewPosition,sx=normalize(dFdx(sp)),sy=normalize(dFdy(sp)),r1=cross(sy,n),r2=cross(n,sx);
 float det=dot(sx,r1)*faceDirection;vec3 grad=sign(det)*(dH.x*r1+dH.y*r2);
 return normalize(abs(det)*n-grad);
}
vec3 outfitColor(vec3 base){
 vec3 c=base;float x=vRest.x,y=vRest.y,z=vRest.z,ax=abs(x),nx=vRest.w;gAA=fwidth(y);
 float w1=vZone.x,w2=vZone.y,w5=vZone.z,w6=vZone.w,w7=vZone2.x,w4=vZone2.y,hand=vZone2.z,w3=vZone2.w;
 float kb=vKind.x,ks=vKind.y,kd=vKind.z;float cloth=0.,leather=0.,rubber=0.;
 vec3 q=vec3(ax,y,z);float ta=along(q,${v3(JOINTS.S)},${v3(JOINTS.E)}),tf=along(q,${v3(JOINTS.E)},${v3(JOINTS.W)}),tl=along(q,${v3(JOINTS.H)},${v3(JOINTS.K)});
 ${GARMENT}
 gCloth=cloth;gLeather=leather;gRubber=rubber;
 vec3 p=vRest.xyz;float fade=1.-smoothstep(.0012,.005,fwidth(p.y));
 // Woven fabric reads slightly darker in its grooves; skin gets soft tone variation.
 float weave=sin((p.x+p.z)*2100.)*sin(p.y*2100.)*.5+.5;
 c*=1.-.07*cloth*fade*(1.-weave);
 if(cloth+leather<.99)c*=1.+(1.-cloth-leather)*(sin(p.x*41.+p.z*23.)*sin(p.y*37.+p.x*19.))*.045;
 // Grooves between muscles sit slightly in shadow.
 gMuscle=0.;float px=fwidth(y);
 // Muscle shapes are millimetres deep, so they are skipped once a pixel covers more than about 8 mm.
 if(kb>.01&&y>.25&&y<1.5&&px<.008){gMuscle=anatomyHeight(p)*kb*(1.-smoothstep(.004,.008,px));float m=gMuscle;c*=1.-clamp(-m/.002,0.,1.)*.22*(1.-.5*cloth)+clamp(m/.003,0.,1.)*.03;}
 return c;
}
`;
/** Shared per-source attributes: rest position and normal, bone zones and kinds. */
export type OutfitAttributes={rest:T.BufferAttribute,zone:T.BufferAttribute,zone2:T.BufferAttribute,kind:T.BufferAttribute};
export function outfitMaterial(p:OutfitParams){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:0});
 const u={uGear:{value:p.gear},uWrapOn:{value:p.wraps?1:0},uShoeOn:{value:p.shoes?1:0},uShorts:{value:p.shorts.clone()},uKit:{value:p.kit.clone()},uTrim:{value:p.trim.clone()},uAccent:{value:p.accent.clone()},uSpats:{value:p.spats.clone()},uGlove:{value:p.glove.clone()},uWraps:{value:(p.wraps??new T.Color()).clone()},uShoes:{value:(p.shoes??new T.Color()).clone()},uSole:{value:p.sole.clone()},uSculptHair:{value:p.hair?1:0},uHairStyle:{value:p.hair?.style??0},uBeardStyle:{value:p.hair?.beard??0},uHairCol:{value:(p.hair?.colour??new T.Color()).clone()}};
 m.userData.outfit=u;m.userData.outfitParams=p;m.customProgramCacheKey=()=>'tttc-outfit-v4';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader='attribute vec4 aRest;attribute vec4 aZone;attribute vec4 aZone2;attribute vec3 aKind;varying vec4 vRest;varying vec4 vZone;varying vec4 vZone2;varying vec3 vKind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=aRest;vZone=aZone;vZone2=aZone2;vKind=aKind;');
  s.fragmentShader=s.fragmentShader.replace('void main() {',FRAG_HEAD+'\n'+HAIR_GLSL+'\nvoid main() {')
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=shHairColour(diffuseColor.rgb,vRest.xyz); // LOOK-022 hair and beards per pixel\ndiffuseColor.rgb=outfitColor(diffuseColor.rgb);')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(mix(.6,.93,gCloth),.4,gLeather),.72,gRubber);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=outfitNormal(normal,faceDirection);')
   // Skin lets light through at its edges: a soft warm rim stands in for subsurface scattering.
   .replace('#include <opaque_fragment>','{float skinM=(1.-gCloth)*(1.-gLeather)*(1.-gRubber)*(1.-vKind.y);float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*vec3(1.,.42,.32)*fres*.14*skinM;}\n#include <opaque_fragment>');
 };
 return applyFaceDetail(m); // LOOK-021: pores, lips, lids and real eyes, per pixel
}

/** GARMENT run on the CPU over a fighter's corner colours, as the shader draws it: for tests and any path without the shader. */
export function bakeOutfit(mesh:T.Mesh){
 const g=mesh.geometry,p=(mesh.material as T.Material).userData.outfitParams as OutfitParams,col=g.getAttribute('color'),r=g.getAttribute('aRest'),z1=g.getAttribute('aZone'),z2=g.getAttribute('aZone2'),k=g.getAttribute('aKind');
 const out=new T.BufferAttribute(new Float32Array(col.count*4),4);
 for(let i=0;i<col.count;i++){
  const base=[col.getX(i),col.getY(i),col.getZ(i)];
  const [c]=garmentAt(p,base,[r.getX(i),r.getY(i),r.getZ(i),r.getW(i)],[z1.getX(i),z1.getY(i),z1.getZ(i),z1.getW(i),z2.getX(i),z2.getY(i),z2.getZ(i),z2.getW(i)],[k.getX(i),k.getY(i),k.getZ(i)]);
  out.setXYZW(i,c[0],c[1],c[2],1);
 }
 return out;
}
