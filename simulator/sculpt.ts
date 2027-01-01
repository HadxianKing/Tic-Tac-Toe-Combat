import * as T from 'three';
// LOOK-022 (owner 2026-12-31): every opponent sculpted from free CC0 sculpting data, to the level of the
// owner's fighter. MakeHuman's own shape targets (head shapes, chin, jaw, nose, lips, cheeks, eyes, brows,
// ears, neck, muscle, weight, V-taper, chest, back, arms, belly) are carried onto Model A by
// tools/build-morph-basis.py. Each fighting style has its own build and face tendencies (STYLE_SCULPT) and
// every fighter adds its own variation from its look's seed, so no two faces match and none copies a real
// person. Hair and beards are drawn per pixel (HAIR_GLSL): a broken hairline, strands, stubble dots and full
// beards in the fighter's hair colour, with beard volume on the mesh. ?noSculpt=1 shows the earlier look.
export type Basis={name:string,idx:Uint16Array,d:Float32Array}[];
let basis:Basis|null=null,loading:Promise<Basis|null>|null=null;
const base=()=>{try{return (import.meta as any).env?.BASE_URL??'./';}catch{return './';}};
export function loadSculpt(fetchBytes?:(path:string)=>Promise<ArrayBuffer|null>,fetchText?:(path:string)=>Promise<string|null>){
 if(!loading)loading=(async()=>{try{
  if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('noSculpt')==='1')return null;
  const gb=fetchBytes??(async(p:string)=>{const r=await fetch(base()+p,{credentials:'same-origin'});return r.ok?r.arrayBuffer():null;});
  const gt=fetchText??(async(p:string)=>{const r=await fetch(base()+p,{credentials:'same-origin'});return r.ok?r.text():null;});
  const [buf,txt]=await Promise.all([gb('models/avatar001-hero/morph-basis.bin'),gt('models/avatar001-hero/morph-basis.json')]);if(!buf||!txt)return null;
  const meta=JSON.parse(txt) as {unitMetres:number,components:{name:string,offset:number,count:number}[]};const out:Basis=[];
  for(const c of meta.components){const idx=new Uint16Array(buf.slice(c.offset,c.offset+c.count*2)),q=new Int16Array(buf.slice(c.offset+c.count*2,c.offset+c.count*8)),d=new Float32Array(q.length);for(let k=0;k<q.length;k++)d[k]=q[k]*meta.unitMetres;out.push({name:c.name,idx,d});}
  basis=out;return out;
 }catch{return null;}})();
 return loading;
}
export const sculptBasis=()=>basis;
type W=Record<string,number>;
// Each style's build and face tendencies (slider values; 1 is MakeHuman's full target). Original, not anyone's likeness.
export const STYLE_SCULPT:Record<string,W>={
 classic:{muscle:.25,vTaper:.25,pecs:.1},
 boxer:{muscle:.15,vTaper:.35,lats:.25,weight:-.12,noseHump:.45,noseWidth:.2,browHeight:-.15},
 'muay-thai':{muscle:.1,weight:-.22,cheekBones:.35,vTaper:.2,neckThick:-.1,chinProminent:.15},
 kickboxer:{muscle:.22,vTaper:.3,arms:.15,headTri:.4},
 bjj:{weight:.12,neckThick:.25,earFlap:.35,earSize:.15,headRound:.4},
 wrestler:{muscle:.45,weight:.32,neckThick:.6,headWidth:.12,earFlap:.45,jawBones:.4,belly:.06,arms:.25,pecs:.2},
 topknot:{weight:-.12,cheekBones:.25,headOval:.5,lipUpper:-.2},
 undercut:{muscle:.32,pecs:.3,chinProminent:.3,headSquare:.4,vTaper:.25},
 chinstrap:{weight:.2,muscle:.3,neckThick:.4,headSquare:.45,jawBones:.3},
 mustache:{muscle:.2,weight:.15,headRect:.45,noseLength:.2},
};
// How far each slider wanders from fighter to fighter.
const SPREAD:W={headFat:.25,headWidth:.18,chinProminent:.45,chinWidth:.45,chinHeight:.35,jawBones:.5,noseWidth:.55,noseLength:.45,noseHump:.45,noseFlare:.5,noseTip:.5,
 mouthWidth:.45,lipLower:.6,lipUpper:.6,cheekBones:.5,cheekVolume:.35,eyeSize:.35,browHeight:.35,browAngle:.35,earSize:.35,earFlap:.3,forehead:.08,muscle:.14,weight:.12,vTaper:.12,pecs:.12,arms:.12};
const HEADS=['headOval','headRect','headSquare','headRound','headTri'];
function rng(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
/** The slider mix for one fighter: the style's tendencies plus its own variation, the same every time for the same id. */
export function sculptWeights(style:string,id:string,face?:{jaw:number,chin:number,nose:number,brow:number,cheek:number}|null):W{
 const r=rng(hash('sculpt|'+id)),w:W={};for(const [k,v] of Object.entries(STYLE_SCULPT[style]??STYLE_SCULPT.classic))w[k]=v*1.5; // the style reads at a glance
 const g=()=>{const u=r()+r()+r()-1.5;return u/1.5;}; // -1..1, centred
 for(const [k,s] of Object.entries(SPREAD))w[k]=(w[k]??0)+g()*s*1.35;
 const head=HEADS[Math.floor(r()*HEADS.length)];w[head]=(w[head]??0)+.25+.45*r();
 if(face){w.jawBones+=.3*face.jaw;w.chinProminent+=.3*face.chin;w.noseWidth+=.3*face.nose;w.browHeight+=.25*face.brow;w.cheekBones+=.3*face.cheek;}
 for(const k of Object.keys(w))w[k]=Math.max(-1,Math.min(1,w[k]));
 return w;
}
/** Moves the body's first vertices by the slider mix. Returns how many sliders were applied. */
export function applySculpt(positions:T.BufferAttribute|T.InterleavedBufferAttribute,w:W,b:Basis|null=basis){
 if(!b)return 0;const a=positions.array as Float32Array;let n=0;
 for(const c of b){const k=w[c.name];if(!k)continue;n++;for(let j=0;j<c.idx.length;j++){const i=c.idx[j]*3;a[i]+=c.d[j*3]*k;a[i+1]+=c.d[j*3+1]*k;a[i+2]+=c.d[j*3+2]*k;}}
 positions.needsUpdate=true;return n;
}
export const HAIR_CODE:Record<string,number>={SHAVED:0,BUZZ:1,SLICK_FADE:2,SLICK_UNDERCUT:3,CREW:4,MOHAWK:5,HIGH_TOP:6,BLEACHED_BLONDE:7,SAMURAI_TOPKNOT:8};
export const BEARD_CODE:Record<string,number>={CLEAN_SHAVEN:0,STUBBLE:1,MUSTACHE_STUBBLE:2,LEAN_GOATEE:3,TRIMMED_GOATEE:4,DAGESTANI_CHINSTRAP:5,RUGGED_TRIMMED:6,FULL_GINGER_BEARD:7,SAMURAI_TUFT:8};
/** How far a beard stands off the skin (metres at full cover). */
export const BEARD_DEPTH:Record<string,number>={LEAN_GOATEE:.0022,TRIMMED_GOATEE:.0028,DAGESTANI_CHINSTRAP:.002,RUGGED_TRIMMED:.0035,FULL_GINGER_BEARD:.0045,SAMURAI_TUFT:.0028};
// The same hair and beard shapes as roster-anatomy's hairBlend and beardBlend, evaluated per pixel on the rest position.
export const HAIR_GLSL=`uniform float uSculptHair;uniform float uHairStyle;uniform float uBeardStyle;uniform vec3 uHairCol;
float shH(vec3 q){return fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);}
float shN(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(mix(shH(i),shH(i+vec3(1,0,0)),f.x),mix(shH(i+vec3(0,1,0)),shH(i+vec3(1,1,0)),f.x),f.y),mix(mix(shH(i+vec3(0,0,1)),shH(i+vec3(1,0,1)),f.x),mix(shH(i+vec3(0,1,1)),shH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float shHair(float st,vec3 p){if(st<.5)return 0.;float front=smoothstep(.02,.115,p.z),sides=smoothstep(.042,.075,abs(p.x));float scalp=1.705+.055*front+.02*sides;
 float crown=scalp+(abs(st-3.)<.5?.02:abs(st-8.)<.5?.014:abs(st-7.)<.5?.003:abs(st-6.)<.5?-.004:0.);float h=smoothstep(crown,crown+.017,p.y);
 if(abs(st-1.)<.5)return h*.6;if(abs(st-5.)<.5)return h*(1.-smoothstep(.022,.03,abs(p.x)));return h;}
float shBeard(float bd,vec3 p){if(bd<.5||p.z<.065||p.y>1.684||p.y<1.548)return 0.;float front=smoothstep(.065,.112,p.z),ax=abs(p.x);
 float lr=min(1.,ax/.0255),lt=1.6455-.013*pow(lr,2.2),lb=1.617+.0155*pow(lr,2.6),lo=lt+.001,th=ax<.012?.0105:.0105-.003*min(1.,(ax-.012)/.014),hi=min(1.6575-.006*pow(max(0.,(ax-.012)/.018),1.5),lo+th);float mouth=smoothstep(lo,lo+.0015,p.y)*(1.-smoothstep(hi-.0015,hi,p.y))*(1.-smoothstep(.025,.031,ax));float lip=smoothstep(lb-.0015,lb+.001,p.y)*(1.-smoothstep(lt-.001,lt+.0015,p.y))*(1.-smoothstep(.024,.029,ax));float jaw=(1.-smoothstep(1.625,1.65,p.y))*smoothstep(1.548,1.574,p.y)*(1.-lip);
 float chin=jaw*(1.-smoothstep(.021,.044,ax));float strap=jaw*max(smoothstep(.025,.054,ax),(1.-smoothstep(.022,.04,ax))*(1.-smoothstep(1.595,1.622,p.y)));float v=0.;
 if(abs(bd-2.)<.5)v=max(mouth,.22*jaw);else if(abs(bd-1.)<.5)v=max(mouth*.34,jaw*.34);else if(abs(bd-3.)<.5)v=max(mouth,chin*.85);else if(abs(bd-4.)<.5)v=max(mouth,chin);
 else if(abs(bd-8.)<.5)v=max(mouth*.6,chin*(1.-smoothstep(1.59,1.62,p.y)));else if(abs(bd-5.)<.5)v=strap;else if(abs(bd-6.)<.5)v=max(mouth,jaw*.82);else if(abs(bd-7.)<.5)v=max(mouth,jaw);
 return v*front;}
vec3 shHairColour(vec3 c,vec3 p){if(uSculptHair<.5)return c;float aa=clamp(1.3-fwidth(p.y)*380.,0.,1.);if(p.y<1.54)return c;/* PERF-002: no hair or beard below the jaw line (beards start at 1.548 m), so the noise is skipped there; the pixel-size measure is taken first */
 float strand=.6*shN(vec3(p.x*520.,p.y*110.,p.z*520.))+.4*shN(vec3(p.x*1300.,p.y*260.,p.z*1300.)),dots=shH(floor(p*1500.));
 float h=shHair(uHairStyle,p);h=clamp(h+(shN(p*450.)-.5)*1.6*h*(1.-h)*aa,0.,1.);
 float stub=abs(uHairStyle-1.)<.5?1.:0.;float hc=mix(h*mix(1.,.8+.4*strand,aa),h*mix(.7,step(.42,dots),aa),stub);
 float tint=shN(vec3(p.x*120.,p.y*60.,p.z*120.));vec3 hs=uHairCol*mix(1.,.62+.76*strand,aa)*(.85+.3*tint)+vec3(.05,.042,.034)*pow(strand,4.)*aa;c=mix(c,hs,clamp(hc,0.,1.));
 float b=shBeard(uBeardStyle,p);float bn=clamp(b*1.2+(shN(p*380.)-.5)*.35*b*(1.-b)*4.,0.,1.);float sc=smoothstep(1.-bn,1.-bn+.22,dots);
 float cov=mix(bn*.55,mix(sc,max(sc,smoothstep(.55,.95,bn)),.85),aa)*.92+bn*.08;c=mix(c,uHairCol*.85*mix(1.,.65+.7*strand,aa)+vec3(.03,.025,.02)*pow(strand,4.)*aa,clamp(cov,0.,1.));
 return c;}`;
