import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {skinById,type Appearance} from './skins';
import {GEAR_CODE,outfitMaterial,type OutfitAttributes,type OutfitParams} from './outfit-shader';
import type {LocalCalibration} from './vanguard-local';
import {faceUvData} from './face-detail';
import {sculptBasis,sculptWeights,applySculpt,HAIR_CODE,BEARD_CODE,BEARD_DEPTH} from './sculpt';
import {baseStyle} from './looks';

// Pinned Model A asset: body/shorts/eyes are vertices 0..13629, then
// thirty-three independent 104-vertex loc tubes. Remove their triangles,
// not the head or skinning. Native source is never overwritten.
export const ANATOMY_BODY_VERTICES=13630;
export const ANATOMY_TOTAL_VERTICES=17062;
type Source={root:T.Group,cal:LocalCalibration,identity:string,modelHash:string};
const smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
export const rosterAppearanceKey=(id:string,slot:number)=>{const a=skinById(id);return [a.id,a.skin,a.shorts,a.hair,a.style,a.beard,a.gear??'',a.trim??'',a.glove??'',a.wraps??'',a.shoes??'',a.eye??'',a.face?Object.values(a.face).join(','):'',a.id==='classic'?(slot===0?'red':'blue'):''].join('|');};

export function hairBlend(style:string,y:number,z:number,x:number){
 if(style==='SHAVED')return 0;
 // +Z is the source's face direction. Preserve the forehead and ears.
 const front=smooth(.02,.115,z),sides=smooth(.042,.075,Math.abs(x));
 const scalp=1.705+.055*front+.020*sides;
 const crown=style==='SLICK_UNDERCUT'?scalp+.020:style==='SAMURAI_TOPKNOT'?scalp+.014:style==='BLEACHED_BLONDE'?scalp+.003:style==='HIGH_TOP'?scalp-.004:scalp;
 const hair=smooth(crown,crown+.017,y);
 // LOOK-001 extra cuts: a stubbly buzz, a centre strip, a tall high top.
 if(style==='BUZZ')return hair*.6;
 if(style==='MOHAWK')return hair*(1-smooth(.022,.030,Math.abs(x)));
 return hair;
}
function hairDepth(style:string,y:number){
 switch(style){case 'BLEACHED_BLONDE':return .008;case 'SLICK_UNDERCUT':return .010;case 'SAMURAI_TOPKNOT':return .006;case 'BUZZ':return .002;case 'CREW':return .006;case 'MOHAWK':return .006+.014*smooth(1.76,1.80,y);case 'HIGH_TOP':return .006+.022*smooth(1.75,1.81,y);default:return .004;}
}
export const KEEP_EARLIER_LOOK=new Set(['mustache']);
// LOOK-025: the lips, in rest-pose metres, from below the lower lip to the top of the upper lip, out to the mouth corners.
// LOOK-026: traced from the CC0 skin texture on the rest-pose face. The upper lip's top edge arcs from 1.6455 m at
// the middle down to the mouth corners (1.6325 m at 25.5 mm out); the lower lip's bottom edge rises from 1.617 m.
export function lipTop(ax:number){return 1.6455-.013*Math.pow(Math.min(1,ax/.0255),2.2);}
export function lipBottom(ax:number){return 1.617+.0155*Math.pow(Math.min(1,ax/.0255),2.6);}
export function lipMask(x:number,y:number){const ax=Math.abs(x),t=lipTop(ax),b=lipBottom(ax);return smooth(b-.0015,b+.001,y)*(1-smooth(t-.001,t+.0015,y))*(1-smooth(.024,.029,ax));}
// LOOK-026: the moustache sits between the upper lip and the nose base (1.6575 m), thin, following the lip line so
// its ends run flat or slightly down toward the mouth corners, never up.
export function moustacheBand(x:number,y:number){const ax=Math.abs(x),lo=lipTop(ax)+.001,th=ax<.012?.0105:.0105-.003*Math.min(1,(ax-.012)/.014),hi=Math.min(1.6575-.006*Math.pow(Math.max(0,(ax-.012)/.018),1.5),lo+th);
 return smooth(lo,lo+.0015,y)*(1-smooth(hi-.0015,hi,y))*(1-smooth(.025,.031,ax));}
export function beardBlend(a:Appearance,x:number,y:number,z:number){
 if(a.beard==='CLEAN_SHAVEN'||z<.065||y>1.684||y<1.548)return 0;
 // LOOK-025 (owner 2026-12-31): the moustache runs from just above the upper lip (about 1.640 m) up to the nose base
 // (about 1.650 m), and no hair covers the lips (about 1.617 to 1.640 m, out to the mouth corners), so the lips show
 // between the moustache and the beard, on every fighter (the Mustache fighter too, LOOK-027).
 const front=smooth(.065,.112,z),ax=Math.abs(x);
 const mouth=moustacheBand(x,y);
 const jaw=(1-smooth(1.625,1.65,y))*smooth(1.548,1.574,y)*(1-lipMask(x,y));
 const chin=jaw*(1-smooth(.021,.044,ax));
 const strap=jaw*Math.max(smooth(.025,.054,ax),(1-smooth(.022,.04,ax))*(1-smooth(1.595,1.622,y)));
 switch(a.beard){
  case 'MUSTACHE_STUBBLE': return Math.max(mouth,.22*jaw)*front;
  case 'STUBBLE': return Math.max(mouth*.34,jaw*.34)*front;
  case 'LEAN_GOATEE': return Math.max(mouth,chin*.85)*front;
  case 'TRIMMED_GOATEE': return Math.max(mouth,chin)*front;
  case 'SAMURAI_TUFT': return Math.max(mouth*.6,chin*(1-smooth(1.59,1.62,y)))*front;
  case 'DAGESTANI_CHINSTRAP': return strap*front;
  case 'RUGGED_TRIMMED': return Math.max(mouth,jaw*.82)*front;
  case 'FULL_GINGER_BEARD': return Math.max(mouth,jaw)*front;
  default:return 0;
 }
}
const topologyCache=new WeakMap<T.BufferGeometry,{triangles:Uint32Array,shortsMask:Uint8Array,outfit?:OutfitAttributes,outfitLocs?:OutfitAttributes}>();
// BUILD-002 (owner 2026-12-31): the builder's options. `shape` lends its body (positions, normals and bones: the
// owner's sculpt) while every mask, zone and colour test still reads the shared Model A source, so hair, beards and
// outfits land in the same places on any body. `keepLocs` keeps the locs (the owner's braids on his sculpt),
// `locColour` tints them, `sculpt` names the style face and build for a Model A body.
export type DeriveOptions={shape?:Source,keepLocs?:boolean,locColour?:number,sculpt?:{style:string,id:string}|null};
const colourMesh=(r:T.Object3D)=>{let m:T.SkinnedMesh|undefined;r.traverse(o=>{if(o instanceof T.SkinnedMesh&&(!m||o.geometry.getAttribute('color')))m=o;});return m;};
export function deriveRosterAnatomy(source:Source,a:Appearance,slot:number,opts:DeriveOptions={}):Source{
 const root=clone((opts.shape??source).root);const mesh=colourMesh(root);
 if(!mesh)throw Error('Shared anatomical skin missing');
 // The owner's sculpt carries its front shorts panel as a second part; the built fighter draws it from the body.
 if(opts.shape){const extra:T.Object3D[]=[];root.traverse(o=>{if(o instanceof T.SkinnedMesh&&o!==mesh)extra.push(o);});extra.forEach(o=>o.parent?.remove(o));}
 const shapeGeometry=mesh.geometry,sp=shapeGeometry.getAttribute('position'),sn=shapeGeometry.getAttribute('normal');
 const baseMesh=opts.shape?colourMesh(source.root):mesh;if(!baseMesh)throw Error('Shared anatomical skin missing');
 const original=baseMesh.geometry,pos=original.getAttribute('position'),colors=original.getAttribute('color'),normals=original.getAttribute('normal'),index=original.index;
 if(pos.count!==ANATOMY_TOTAL_VERTICES||!colors||colors.itemSize!==4||!normals||!index||sp.count!==ANATOMY_TOTAL_VERTICES||!sn)throw Error('Unexpected pinned anatomy topology');
 const N=opts.keepLocs?ANATOMY_TOTAL_VERTICES:ANATOMY_BODY_VERTICES;
 const geometry=new T.BufferGeometry();
 // Keep all non-loc vertex data and four original influences. Compact buffers
 // so unused loc vertices never enter the generic skinning draw.
 for(const [name,attribute] of Object.entries(shapeGeometry.attributes)){
  const src=attribute.array as ArrayLike<number>&{constructor:any},typed=new src.constructor(N*attribute.itemSize);typed.set((src as any).subarray(0,Math.min(src.length,N*attribute.itemSize)));
  geometry.setAttribute(name,new T.BufferAttribute(typed,attribute.itemSize,attribute.normalized));
 }
 // LOOK-009: the garment and loc topology is the same for every fighter, so it is worked out once per source mesh.
 let topo=topologyCache.get(original);
 if(!topo){
 const triangles:number[]=[],shortsMask=new Uint8Array(ANATOMY_BODY_VERTICES);
 // The garment is its own topological component. Locate it by a white
 // garment vertex within the known shorts elevation, then flood adjacency.
 const parent=Int32Array.from({length:ANATOMY_BODY_VERTICES},(_,i)=>i);
 const find=(i:number)=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(let i=0;i<index.count;i+=3){const u=index.getX(i),v=index.getX(i+1),w=index.getX(i+2);if(u>=ANATOMY_BODY_VERTICES||v>=ANATOMY_BODY_VERTICES||w>=ANATOMY_BODY_VERTICES)continue;triangles.push(u,v,w);const r=find(u);parent[find(v)]=r;parent[find(w)]=r;}
 const seed=Array.from({length:ANATOMY_BODY_VERTICES},(_,i)=>i).find(i=>pos.getY(i)>.65&&pos.getY(i)<1.075&&colors.getX(i)>.75&&colors.getY(i)>.75);if(seed===undefined)throw Error('Shorts region missing');
 const cloth=find(seed);for(let i=0;i<shortsMask.length;i++)shortsMask[i]=find(i)===cloth?1:0;
 if(shortsMask.reduce((a,b)=>a+b,0)!==763||triangles.length>=index.count)throw Error('Unexpected shorts or loc topology');
 topo={triangles:new Uint32Array(triangles),shortsMask};topologyCache.set(original,topo);
 }
 const shortsMask=topo.shortsMask;
 const joints=original.getAttribute('skinIndex'),weights=original.getAttribute('skinWeight');
 // LOOK-001: which part of the body each skin bone carries, for gear painting.
 const REGIONS:[number,RegExp][]=[[1,/^(spine|breast|pelvis|clavicle|shoulder|root|neck)/i],[2,/^upperarm/i],[3,/^lowerarm01/i],[4,/^lowerarm02/i],[5,/^upperleg/i],[6,/^lowerleg/i],[7,/^(foot|toe)/i]];
 const region=mesh.skeleton.bones.map(b=>REGIONS.find(([,re])=>re.test(b.name))?.[0]??0),handBone=mesh.skeleton.bones.map(b=>/^(wrist|finger|thumb|index|middle|ring|pinky|hand)/i.test(b.name));
 // LOOK-015: rest position, bone zones and kind are the same for every fighter, so the outfit
 // shader's inputs are built once per source mesh and shared by every fighter's geometry.
 if(!topo.outfit){
  const N=ANATOMY_BODY_VERTICES,rest=new Float32Array(N*4),zone=new Float32Array(N*4),zone2=new Float32Array(N*4),kind=new Float32Array(N*3),w=new Float32Array(8);
  for(let i=0;i<N;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
   rest.set([x,y,z,normals.getX(i)],i*4);
   w.fill(0);let hand=0;for(let k=0;k<4;k++){const j=joints.getComponent(i,k),wt=weights.getComponent(i,k);w[region[j]]+=wt;if(handBone[j])hand+=wt;}
   zone.set([w[1],w[2],w[5],w[6]],i*4);zone2.set([w[7],w[4],hand,w[3]],i*4);
   const skinSurface=r>.19&&r<.4&&g>.065&&g<.22&&b>.025&&b<.12,below=y<1.56;
   // Every corner below the head is body or garment: no original paint shows through as skin patches.
   const ks=shortsMask[i]||(y<1.2&&!skinSurface)?1:0;
   kind.set([below&&!ks?1:0,ks,r<.1?1:0],i*3);
  }
  topo.outfit={rest:new T.BufferAttribute(rest,4),zone:new T.BufferAttribute(zone,4),zone2:new T.BufferAttribute(zone2,4),kind:new T.BufferAttribute(kind,3)};
 }
 let outfit=topo.outfit;
 if(opts.keepLocs){
  // BUILD-002: the locs are no body and no garment; their rest position is their own, for the per-pixel hair.
  if(!topo.outfitLocs){const pad=(b:T.BufferAttribute,fill?:(i:number,out:Float32Array)=>void)=>{const out=new Float32Array(ANATOMY_TOTAL_VERTICES*b.itemSize);out.set(b.array as Float32Array);if(fill)for(let i=ANATOMY_BODY_VERTICES;i<ANATOMY_TOTAL_VERTICES;i++)fill(i,out);return new T.BufferAttribute(out,b.itemSize);};
   topo.outfitLocs={rest:pad(outfit.rest,(i,o)=>{o.set([pos.getX(i),pos.getY(i),pos.getZ(i),normals.getX(i)],i*4);}),zone:pad(outfit.zone),zone2:pad(outfit.zone2),kind:pad(outfit.kind)};}
  outfit=topo.outfitLocs;
  const locs:number[]=[],si=shapeGeometry.index!;for(let i=0;i<si.count;i+=3){const u=si.getX(i),v=si.getX(i+1),w=si.getX(i+2);if(u>=ANATOMY_BODY_VERTICES&&v>=ANATOMY_BODY_VERTICES&&w>=ANATOMY_BODY_VERTICES)locs.push(u,v,w);}
  const all=new Uint32Array(topo.triangles.length+locs.length);all.set(topo.triangles);all.set(locs,topo.triangles.length);geometry.setIndex(new T.BufferAttribute(all,1));
 }else geometry.setIndex(new T.BufferAttribute(topo.triangles,1));
 const output=geometry.getAttribute('color'),positions=geometry.getAttribute('position'),skin=new T.Color(a.skin),hair=new T.Color(a.hair),shorts=new T.Color(a.id==='classic'?(slot===0?0xb74b45:0x457bb7):a.shorts);
 const trim=new T.Color(0x171c22),accent=shorts.clone().lerp(new T.Color(0xdce1e3),.63);
 const c=new T.Color(),t=new T.Color(),lip=new T.Color(0x543028);
 const eyeBone=mesh.skeleton.bones.map(b=>/^eye[LR]?$/i.test(b.name));
 const gear=a.gear??'mma',kit=new T.Color(a.gear?a.trim??0xe9e5dc:0x171c22),glove=new T.Color(a.glove??0x20252d),wraps=a.wraps===undefined?null:new T.Color(a.wraps),shoes=a.shoes===undefined?null:new T.Color(a.shoes),sole=new T.Color(0x1a1c20),spats=shorts.clone().multiplyScalar(.45),iris=new T.Color(a.eye??0x2a1a10);
 // LOOK-022: with the sculpt data loaded, hair and beards are drawn per pixel by the outfit shader.
 // LOOK-024 (owner 2026-12-31): the Mustache fighter keeps its earlier, unsculpted head; LOOK-027 gives him the new moustache.
 const sculpt=!!sculptBasis()&&!KEEP_EARLIER_LOOK.has(a.id);
 // BUILD-002: the owner's sculpt keeps its own face and build; a Model A body takes the face and build it was given.
 const morph=opts.shape?null:opts.sculpt===undefined?{style:baseStyle(a.id),id:a.id}:opts.sculpt;
 const params:OutfitParams={gear:GEAR_CODE[gear]??0,shorts,kit,trim,accent,spats,glove,wraps,shoes,sole,hair:sculpt?{style:HAIR_CODE[a.style]??2,beard:BEARD_CODE[a.beard]??0,colour:hair.clone()}:undefined};
 const oKind=outfit.kind.array;
 for(let i=0;i<ANATOMY_BODY_VERTICES;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
  c.setRGB(r,g,b);
  if(oKind[i*3+1]){
   // LOOK-015: shorts and garment corners start in the shorts colour; GARMENT adds the trim.
   c.copy(shorts);
  }else{
   // Eyes and pupils are separate components; keep their original colors, but give
   // each eye a dark iris round its tiny native pupil so it reads from the camera (FACE-001).
   {const ex=x<0?-.0274:.0274;if(y>1.675&&y<1.73&&Math.abs(x)<.05&&z>.145&&Math.hypot(x-ex,y-1.7025)<.012&&!(r>.19&&r<.4&&g>.065&&g<.22))c.lerp(iris,.85);}
   // Eyes and pupils are separate components; keep their original colors.
   const facePaint=y>1.548&&y<1.686&&z>.065&&r<.08;
   const skinSurface=r>.19&&r<.4&&g>.065&&g<.22&&b>.025&&b<.12;
   if(skinSurface||facePaint||oKind[i*3]){
    c.copy(skin).multiplyScalar(skinSurface?T.MathUtils.clamp(r/.28,.75,1.25):.92);
    // Bare skin/short-beard colors are independent of the original locs.
    const beard=beardBlend(a,x,y,z);
    t.copy(hair).multiplyScalar(.78);
    if(!sculpt)c.lerp(t,beard);
    else if(beard>0&&BEARD_DEPTH[a.beard]){const depth=BEARD_DEPTH[a.beard]*beard*beard;positions.setXYZ(i,sp.getX(i)+sn.getX(i)*depth,sp.getY(i)+sn.getY(i)*depth,sp.getZ(i)+sn.getZ(i)*depth);}
    // Preserve a small mouth line, not the original broad facial-hair paint.
    if(!faceUvData()&&facePaint&&y>1.657&&y<1.663&&Math.abs(x)<.032)c.lerp(lip,.38);
    // FACE-001: stock fighters read as having faces at game distance: brows, a lid
    // line above each eye and fuller lips, painted on the skin around the native eyes.
    const ax=Math.abs(x);
    // LOOK-021: with the per-pixel skin detail the brows, lids and lips take their shape from the skin art; the painted brow only tints it in the hair colour.
    const detail=!!faceUvData();
    if(skinSurface&&z>.10&&y>1.727&&y<1.744&&ax>.008&&ax<.056)c.lerp(t.copy(hair).multiplyScalar(.55),(detail?.3:.82)*(1-smooth(.046,.056,ax)));
    if(!detail&&skinSurface&&z>.11&&y>1.714&&y<1.723&&ax>.010&&ax<.048)c.multiplyScalar(.62);
    // LOOK-025: the lips are a little pinker and darker than the skin around them, not overly pink.
    if(detail){const lm=z>.12?lipMask(x,y):0;if(lm>0)c.lerp(t.setRGB(c.r*.95,c.g*.88,c.b*.89),.32*lm);}
    else if(z>.12&&y>(detail?1.614:1.649)&&y<(detail?1.632:1.669)&&ax<.031)c.lerp(lip,(detail?.22:.55)*(1-smooth(.022,.031,ax)));
    const blend=hairBlend(a.style,y,z,x);
    if(blend>0){if(!sculpt)c.lerp(hair,blend);const depth=hairDepth(a.style,y)*blend*blend;positions.setXYZ(i,sp.getX(i)+sn.getX(i)*depth,sp.getY(i)+sn.getY(i)*depth,sp.getZ(i)+sn.getZ(i)*depth);}
    // LOOK-001 gear and the gloves are drawn by the outfit shader (LOOK-015) from GARMENT.
   }
  }
  // The corner colour is the fighter's base (skin, hair, face, shorts); the outfit shader draws the gear over it per pixel.
  output.setXYZW(i,c.r,c.g,c.b,1);
 }
 // BUILD-002: kept locs keep their own shading, tinted toward the chosen hair colour.
 if(opts.keepLocs){const sc=shapeGeometry.getAttribute('color'),tint=opts.locColour===undefined?null:new T.Color(opts.locColour);let mean=0;if(tint){for(let i=ANATOMY_BODY_VERTICES;i<ANATOMY_TOTAL_VERTICES;i++)mean+=sc.getX(i)+sc.getY(i)+sc.getZ(i);mean/=3*(ANATOMY_TOTAL_VERTICES-ANATOMY_BODY_VERTICES);}
  for(let i=ANATOMY_BODY_VERTICES;i<ANATOMY_TOTAL_VERTICES;i++){if(!tint){output.setXYZW(i,sc.getX(i),sc.getY(i),sc.getZ(i),1);continue;}const k=(sc.getX(i)+sc.getY(i)+sc.getZ(i))/3/Math.max(mean,1e-4);output.setXYZW(i,tint.r*k,tint.g*k,tint.b*k,1);}}
 geometry.setAttribute('aRest',outfit.rest);geometry.setAttribute('aZone',outfit.zone);geometry.setAttribute('aZone2',outfit.zone2);geometry.setAttribute('aKind',outfit.kind);
 // LOOK-001 face shape: small smooth offsets by position, so seams never open; eyes stay put.
 // LOOK-022: a sculpted face and build from MakeHuman's CC0 targets, per style and per fighter.
 if(sculpt&&morph){applySculpt(positions as T.BufferAttribute,sculptWeights(morph.style,morph.id,a.face??null));geometry.computeVertexNormals();}
 else if(sculpt&&opts.shape)geometry.computeVertexNormals();
 else if(a.face&&!opts.shape){const f=a.face;for(let i=0;i<ANATOMY_BODY_VERTICES;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);if(y<1.54||y>1.76||z<-.03)continue;
  let eye=0;for(let k=0;k<4;k++)if(eyeBone[joints.getComponent(i,k)])eye+=weights.getComponent(i,k);if(eye>.01)continue;
  const ax=Math.abs(x),sx=Math.sign(x);
  const jaw=smooth(1.545,1.575,y)*(1-smooth(1.625,1.655,y))*smooth(-.03,.03,z);
  const chin=smooth(1.55,1.575,y)*(1-smooth(1.60,1.625,y))*(1-smooth(.02,.04,ax))*smooth(.06,.10,z);
  const nose=(1-smooth(.008,.02,ax))*smooth(1.645,1.655,y)*(1-smooth(1.685,1.70,y))*smooth(.14,.155,z);
  const cheek=smooth(.03,.045,ax)*(1-smooth(.065,.08,ax))*smooth(1.615,1.635,y)*(1-smooth(1.67,1.69,y))*smooth(.05,.09,z);
  const brow=smooth(1.727,1.735,y)*(1-smooth(1.748,1.758,y))*(1-smooth(.045,.06,ax))*smooth(.11,.13,z);
  const dx=x*.07*f.jaw*jaw+x*.18*f.nose*nose+sx*.004*f.cheek*cheek,dy=-.003*f.chin*chin,dz=.006*f.chin*chin+.0035*f.nose*nose+.002*f.brow*brow;
  if(dx||dy||dz)positions.setXYZ(i,positions.getX(i)+dx,positions.getY(i)+dy,positions.getZ(i)+dz);
 }}
 positions.needsUpdate=true;output.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
 mesh.geometry=geometry;mesh.material=outfitMaterial(params);
 mesh.name='TTTC shared anatomical body · '+a.id;mesh.castShadow=true;
 root.updateMatrixWorld(true);
 if(a.style==='SAMURAI_TOPKNOT'){
  const head=root.getObjectByName('head');if(!head)throw Error('Native head joint missing');
  // Small separate hair accessory in source-head local space; follows the
  // same native head bone without introducing an additional physical body.
  const knot=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({color:a.hair,roughness:.9}));
  knot.name='TTTC topknot accessory';knot.scale.set(.036,.040,.037);
  let top=1.825;if(opts.shape){top=0;for(let i=0;i<ANATOMY_BODY_VERTICES;i++)if(Math.abs(sp.getX(i))<.03)top=Math.max(top,sp.getY(i));top+=.01;}
  knot.position.copy(head.worldToLocal(new T.Vector3(0,top,.004)));head.add(knot);
 }
 root.userData.rosterAppearance={id:a.id,skin:a.skin,shorts:a.shorts,hair:a.hair,style:a.style,beard:a.beard,gear,face:a.face??null,locVerticesRemoved:ANATOMY_TOTAL_VERTICES-ANATOMY_BODY_VERTICES};
 return {root,cal:(opts.shape??source).cal,identity:'Model A · '+a.label,modelHash:source.modelHash};
}
