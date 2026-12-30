import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {skinById,type Appearance} from './skins';
import type {LocalCalibration} from './vanguard-local';

// Pinned Model A asset: body/shorts/eyes are vertices 0..13629, then
// thirty-three independent 104-vertex loc tubes. Remove their triangles,
// not the head or skinning. Native source is never overwritten.
export const ANATOMY_BODY_VERTICES=13630;
export const ANATOMY_TOTAL_VERTICES=17062;
type Source={root:T.Group,cal:LocalCalibration,identity:string,modelHash:string};
const smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
export const rosterAppearanceKey=(id:string,slot:number)=>{const a=skinById(id);return [a.id,a.skin,a.shorts,a.hair,a.style,a.beard,a.gear??'',a.trim??'',a.glove??'',a.wraps??'',a.shoes??'',a.eye??'',a.face?Object.values(a.face).join(','):'',a.id==='classic'?(slot===0?'red':'blue'):''].join('|');};

function hairBlend(style:string,y:number,z:number,x:number){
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
function beardBlend(a:Appearance,x:number,y:number,z:number){
 if(a.beard==='CLEAN_SHAVEN'||z<.065||y>1.684||y<1.548)return 0;
 const front=smooth(.065,.112,z),ax=Math.abs(x),mouth=smooth(1.657,1.663,y)*(1-smooth(1.675,1.684,y))*(1-smooth(.032,.055,ax));
 const jaw=(1-smooth(1.625,1.65,y))*smooth(1.548,1.574,y);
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
const topologyCache=new WeakMap<T.BufferGeometry,{triangles:Uint32Array,shortsMask:Uint8Array}>();
export function deriveRosterAnatomy(source:Source,a:Appearance,slot:number):Source{
 const root=clone(source.root);let mesh:T.SkinnedMesh|undefined;root.traverse(o=>{if(o instanceof T.SkinnedMesh)mesh=o;});
 if(!mesh)throw Error('Shared anatomical skin missing');
 const original=mesh.geometry,pos=original.getAttribute('position'),colors=original.getAttribute('color'),normals=original.getAttribute('normal'),index=original.index;
 if(pos.count!==ANATOMY_TOTAL_VERTICES||!colors||colors.itemSize!==4||!normals||!index)throw Error('Unexpected pinned anatomy topology');
 const geometry=new T.BufferGeometry();
 // Keep all non-loc vertex data and four original influences. Compact buffers
 // so unused loc vertices never enter the generic skinning draw.
 for(const [name,attribute] of Object.entries(original.attributes)){
  const typed=attribute.array.slice(0,ANATOMY_BODY_VERTICES*attribute.itemSize);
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
 geometry.setIndex(new T.BufferAttribute(topo.triangles,1));
 const output=geometry.getAttribute('color'),positions=geometry.getAttribute('position'),skin=new T.Color(a.skin),hair=new T.Color(a.hair),shorts=new T.Color(a.id==='classic'?(slot===0?0xb74b45:0x457bb7):a.shorts);
 const trim=new T.Color(0x171c22),accent=shorts.clone().lerp(new T.Color(0xdce1e3),.63);
 const c=new T.Color(),t=new T.Color(),joints=original.getAttribute('skinIndex'),weights=original.getAttribute('skinWeight'),handBone=mesh.skeleton.bones.map(b=>/^(wrist|finger|thumb|index|middle|ring|pinky|hand)/i.test(b.name)),lip=new T.Color(0x543028);
 // LOOK-001: which part of the body each skin bone carries, for gear painting.
 const REGIONS:[number,RegExp][]=[[1,/^(spine|breast|pelvis|clavicle|shoulder|root|neck)/i],[2,/^upperarm/i],[3,/^lowerarm01/i],[4,/^lowerarm02/i],[5,/^upperleg/i],[6,/^lowerleg/i],[7,/^(foot|toe)/i]];
 const region=mesh.skeleton.bones.map(b=>REGIONS.find(([,re])=>re.test(b.name))?.[0]??0),eyeBone=mesh.skeleton.bones.map(b=>/^eye[LR]?$/i.test(b.name));
 const gear=a.gear??'mma',kit=new T.Color(a.gear?a.trim??0xe9e5dc:0x171c22),glove=new T.Color(a.glove??0x20252d),wraps=a.wraps===undefined?null:new T.Color(a.wraps),shoes=a.shoes===undefined?null:new T.Color(a.shoes),sole=new T.Color(0x1a1c20),spats=shorts.clone().multiplyScalar(.45),iris=new T.Color(a.eye??0x2a1a10),w=new Float32Array(8);
 for(let i=0;i<ANATOMY_BODY_VERTICES;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
  c.setRGB(r,g,b);
  if(shortsMask[i]){
   const dark=r<.1,side=smooth(.115,.166,Math.abs(x)),hem=1-smooth(.666,.718,y),waist=smooth(1.011,1.065,y);
   if(gear==='boxing'||gear==='thai'){
    // Trunks: a wide contrast waistband and a side stripe in the trim colour.
    const band=smooth(gear==='thai'?.975:.995,gear==='thai'?1.02:1.04,y),stripe=smooth(.80,.93,Math.abs(normals.getX(i)))*smooth(.15,.17,Math.abs(x));
    c.copy(shorts).lerp(kit,Math.max(band*.92,stripe*.85)).lerp(trim,Math.max(hem*.35,dark?.6:0));
   }else if(gear==='singlet'||gear==='kick-pants'){
    // One piece with the singlet or the pants: same colour, trim only at the waist.
    c.copy(shorts).lerp(kit,gear==='kick-pants'?waist*.9:0).lerp(trim,Math.max(hem*.45,dark&&gear==='kick-pants'?.6:0));
   }else c.copy(shorts).lerp(accent,side*.78).lerp(gear==='rashguard'?kit:trim,Math.max(hem*.75,waist*.86,dark?.78:0));
   c.multiplyScalar(.91+.09*smooth(-.10,.12,z));
  }else{
   // Eyes and pupils are separate components; keep their original colors, but give
   // each eye a dark iris round its tiny native pupil so it reads from the camera (FACE-001).
   {const ex=x<0?-.0274:.0274;if(y>1.675&&y<1.73&&Math.abs(x)<.05&&z>.145&&Math.hypot(x-ex,y-1.7025)<.012&&!(r>.19&&r<.4&&g>.065&&g<.22))c.lerp(iris,.85);}
   // Eyes and pupils are separate components; keep their original colors.
   const facePaint=y>1.548&&y<1.686&&z>.065&&r<.08;
   const skinSurface=r>.19&&r<.4&&g>.065&&g<.22&&b>.025&&b<.12;
   if(skinSurface||facePaint){
    c.copy(skin).multiplyScalar(skinSurface?T.MathUtils.clamp(r/.28,.75,1.25):.92);
    // Bare skin/short-beard colors are independent of the original locs.
    const beard=beardBlend(a,x,y,z);
    t.copy(hair).multiplyScalar(.78);
    c.lerp(t,beard);
    // Preserve a small mouth line, not the original broad facial-hair paint.
    if(facePaint&&y>1.657&&y<1.663&&Math.abs(x)<.032)c.lerp(lip,.38);
    // FACE-001: stock fighters read as having faces at game distance: brows, a lid
    // line above each eye and fuller lips, painted on the skin around the native eyes.
    const ax=Math.abs(x);
    if(skinSurface&&z>.10&&y>1.727&&y<1.744&&ax>.008&&ax<.056)c.lerp(t.copy(hair).multiplyScalar(.55),.82*(1-smooth(.046,.056,ax)));
    if(skinSurface&&z>.11&&y>1.714&&y<1.723&&ax>.010&&ax<.048)c.multiplyScalar(.62);
    if(z>.12&&y>1.649&&y<1.669&&ax<.031)c.lerp(lip,.55*(1-smooth(.022,.031,ax)));
    const blend=hairBlend(a.style,y,z,x);
    if(blend>0){c.lerp(hair,blend);const depth=hairDepth(a.style,y)*blend*blend;positions.setXYZ(i,x+normals.getX(i)*depth,y+normals.getY(i)*depth,z+normals.getZ(i)*depth);}
    // LOOK-001: style gear painted on the skin below the head.
    if(skinSurface&&y<1.56){
     w.fill(0);for(let k=0;k<4;k++)w[region[joints.getComponent(i,k)]]+=weights.getComponent(i,k);
     const nx=normals.getX(i),side=smooth(.80,.92,Math.abs(nx))*(Math.sign(nx)===Math.sign(x)?1:0);
     if(gear==='singlet'){
      // Body of the singlet below the chest line, cut round the armholes, plus two straps.
      const strap=smooth(.062,.07,ax)*(1-smooth(.112,.12,ax))*(1-smooth(1.50,1.52,y));
      const body=(1-smooth(1.385,1.40,y))*(1-smooth(.14,.155,ax)*smooth(1.28,1.30,y));
      const on=smooth(.25,.45,w[1])*Math.max(body,strap);
      c.lerp(shorts,on).lerp(kit,on*side*.8*(1-smooth(1.37,1.39,y)));
     }else if(gear==='rashguard'){
      const on=smooth(.35,.6,Math.max(w[1]*(1-smooth(1.49,1.51,y)),w[2]));
      c.lerp(shorts,on).lerp(kit,on*side*.75);
     }else if(gear==='boxing'){
      // High-waisted trunks: the band climbs above the shorts.
      c.lerp(kit,w[1]*smooth(1.035,1.045,y)*(1-smooth(1.125,1.135,y))*.95);
     }else if(gear==='kick-pants'){
      const on=smooth(.35,.6,w[5]+w[6])*smooth(.075,.085,y),cuff=1-smooth(.115,.125,y);
      c.lerp(shorts,on).lerp(kit,on*Math.max(cuff,side*.8));
     }else if(gear==='spats'){
      const on=smooth(.35,.6,w[5])*smooth(.475,.49,y);
      c.lerp(spats,on).lerp(kit,on*(1-smooth(.495,.505,y))*.6);
     }
     if(gear==='thai'&&wraps){
      // Ankle wraps and a band round each upper arm.
      c.lerp(wraps,smooth(.35,.6,w[6]+w[7])*smooth(.045,.06,y)*(1-smooth(.145,.16,y))*.9);
      c.lerp(kit,smooth(.4,.6,w[2])*smooth(1.30,1.31,y)*(1-smooth(1.335,1.345,y))*.9);
     }
     if(shoes){const foot=smooth(.35,.6,w[7]+w[6])*(1-smooth(.15,.17,y));c.lerp(shoes,foot).lerp(sole,foot*(1-smooth(.012,.02,y)));}
     if(wraps)c.lerp(wraps,smooth(.4,.7,w[4])*.85);
    }
    // Subtle MMA glove treatment on native hands, no new hit geometry.
    if(y<1.42&&Math.abs(x)>.30&&skinSurface){let hand=0;for(let k=0;k<4;k++)if(handBone[joints.getComponent(i,k)])hand+=weights.getComponent(i,k);c.lerp(glove,smooth(.20,.85,hand)*.93);}
   }
  }
  output.setXYZW(i,c.r,c.g,c.b,1);
 }
 // LOOK-001 face shape: small smooth offsets by position, so seams never open; eyes stay put.
 if(a.face){const f=a.face;for(let i=0;i<ANATOMY_BODY_VERTICES;i++){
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
 mesh.geometry=geometry;mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:0});
 mesh.name='TTTC shared anatomical body · '+a.id;mesh.castShadow=true;
 root.updateMatrixWorld(true);
 if(a.style==='SAMURAI_TOPKNOT'){
  const head=root.getObjectByName('head');if(!head)throw Error('Native head joint missing');
  // Small separate hair accessory in source-head local space; follows the
  // same native head bone without introducing an additional physical body.
  const knot=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({color:a.hair,roughness:.9}));
  knot.name='TTTC topknot accessory';knot.scale.set(.036,.040,.037);
  knot.position.copy(head.worldToLocal(new T.Vector3(0,1.825,.004)));head.add(knot);
 }
 root.userData.rosterAppearance={id:a.id,skin:a.skin,shorts:a.shorts,hair:a.hair,style:a.style,beard:a.beard,gear,face:a.face??null,locVerticesRemoved:ANATOMY_TOTAL_VERTICES-ANATOMY_BODY_VERTICES};
 return {root,cal:source.cal,identity:'Model A · '+a.label,modelHash:source.modelHash};
}
