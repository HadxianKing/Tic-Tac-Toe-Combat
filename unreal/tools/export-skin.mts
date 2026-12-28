// Exports the skin bodies for the Unreal build as one small binary each
// (read by TTTCSkin.cpp): vertices, normals, four bone weights per vertex,
// colours, the shorts' texture coordinates, triangles (with the Model A
// shorts seam fill from skeleton/model-a-seams.json, as avatar-overlay.ts
// adds for skeleton drives) and each skin bone's inverse bind matrix.
//   skin-likeness.bin: hadxian-hero.glb with the likeness colours and shorts texture
//   skin-anatomy.bin:  hero-anatomy.glb (every other fighter)
// Run from simulator/:  npx tsx ../unreal/tools/export-skin.mts
import {readFileSync,writeFileSync} from 'node:fs';

const SIM=new URL('../../simulator/',import.meta.url),OUT=new URL('../TTTCombat/Content/Data/',import.meta.url);
const seams=JSON.parse(readFileSync(new URL('skeleton/model-a-seams.json',SIM),'utf8'));
const srgbToLinear=(u:number)=>u<=.04045?u/12.92:((u+.055)/1.055)**2.4;
function readGlb(path:string){
 const b=readFileSync(new URL(path,SIM)),jl=b.readUInt32LE(12),json=JSON.parse(b.subarray(20,20+jl).toString('utf8'));
 const binStart=20+jl+8,bin=b.subarray(binStart,binStart+b.readUInt32LE(20+jl));
 const SIZE:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 const acc=(i:number)=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView],n=SIZE[a.type],off=(v.byteOffset??0)+(a.byteOffset??0),out:number[]=[];
  const csize=({5126:4,5125:4,5123:2,5121:1} as any)[a.componentType],stride=v.byteStride??n*csize;
  for(let k=0;k<a.count;k++)for(let c=0;c<n;c++){const o=off+k*stride+c*csize;out.push(a.componentType===5126?bin.readFloatLE(o):a.componentType===5125?bin.readUInt32LE(o):a.componentType===5123?bin.readUInt16LE(o):bin.readUInt8(o));}
  return out;};
 const image=(i:number)=>{const im=json.images[i],v=json.bufferViews[im.bufferView];return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
 return {json,acc,image};
}
function write(name:string,glb:string,colors:Float32Array|null,texture:Buffer|null){
 const {json,acc}=readGlb(glb),skin=json.skins[0],prims=json.meshes[0].primitives;
 const body=prims.find((p:any)=>p.attributes.COLOR_0!==undefined),uvPrim=prims.find((p:any)=>p.attributes.TEXCOORD_0!==undefined);
 const pos=acc(body.attributes.POSITION),nrm=acc(body.attributes.NORMAL),jnt=acc(body.attributes.JOINTS_0),wgt=acc(body.attributes.WEIGHTS_0);
 const V=pos.length/3;if(V!==seams.vertexCount)throw Error('not Model A');
 for(const p of prims)if(p.attributes.POSITION!==body.attributes.POSITION)throw Error('primitives do not share vertices');
 const col=colors?Array.from(colors):(()=>{const c=acc(body.attributes.COLOR_0),o:number[]=[];for(let k=0;k<V;k++)o.push(c[k*4],c[k*4+1],c[k*4+2]);return o;})();
 const uv=uvPrim?acc(uvPrim.attributes.TEXCOORD_0):null,ibm=acc(skin.inverseBindMatrices);
 const parts:Buffer[]=[];const u32=(v:number)=>{const x=Buffer.alloc(4);x.writeUInt32LE(v);parts.push(x);};const u8=(v:number)=>parts.push(Buffer.from([v]));
 const f32=(a:number[])=>{const x=Buffer.alloc(a.length*4);a.forEach((v,i)=>x.writeFloatLE(v,i*4));parts.push(x);};const u16=(a:number[])=>{const x=Buffer.alloc(a.length*2);a.forEach((v,i)=>x.writeUInt16LE(v,i*2));parts.push(x);};
 parts.push(Buffer.from('TTSK'));u32(1);u32(V);u32(skin.joints.length);
 skin.joints.forEach((n:number,i:number)=>{const nm=Buffer.from(json.nodes[n].name,'utf8');u8(nm.length);parts.push(nm);f32(ibm.slice(i*16,i*16+16));});
 f32(pos);f32(nrm);u16(jnt);f32(wgt);f32(col);
 u8(uv&&texture?1:0);if(uv&&texture)f32(uv);
 const tris:{material:number,idx:number[]}[]=[];
 for(const p of prims){const idx=acc(p.indices),tex=p.attributes.TEXCOORD_0!==undefined;
  if(tex&&!texture)continue; // without the likeness texture the shorts keep the body's colours
  tris.push({material:tex?1:0,idx:p===body?[...idx,...seams.triangles]:idx});}
 u32(tris.length);for(const t of tris){u8(t.material);u32(t.idx.length);const x=Buffer.alloc(t.idx.length*4);t.idx.forEach((v,i)=>x.writeUInt32LE(v,i*4));parts.push(x);}
 u32(texture?texture.length:0);if(texture)parts.push(texture);
 const out=Buffer.concat(parts);writeFileSync(new URL(name,OUT),out);console.log('wrote',name,V,'vertices',skin.joints.length,'bones',tris.map(t=>t.idx.length/3).join('+'),'triangles',(out.length/1024).toFixed(0),'KB');
}
const lb=readFileSync(new URL('public/models/hadxian-hero-reference/likeness-colors.bin',SIM)),lc=new Float32Array(lb.length);for(let i=0;i<lb.length;i++)lc[i]=srgbToLinear(lb[i]/255);
write('skin-likeness.bin','public/models/hadxian-hero-reference/hadxian-hero.glb',lc,readFileSync(new URL('public/models/hadxian-hero-reference/likeness-shorts.png',SIM)));
write('skin-anatomy.bin','public/models/avatar001-hero/hero-anatomy.glb',null,null);
