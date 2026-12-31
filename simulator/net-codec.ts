// NET-001..004 (owner 2026-12-31): the Online mode's wire format. Engine-free so the lab tests (and a later
// Unreal port) can use it as it is.
// The host's game runs the fight. About 20 times a second it reads every moving part of the scene (each
// fighter's body parts, life bar and ring, the referee) as position, rotation, scale and shown/hidden, and
// sends only the parts that changed since the last send. A guest rebuilds the whole picture from those
// changes, keeps the last few, and draws a moment 0.1 s behind the newest so the motion stays smooth.
// Each guest's own fighter is number 0 on their device (swapPerm), so their camera, controls and HUD work
// exactly as they do for the player in an ordinary match.
export const NODE_FLOATS=11;/* position 3, rotation 4, scale 3, shown 1 */
export const NET_VERSION=1;
export const ROOM_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';/* no I, L, O, 0 or 1, which read alike */
export const MAX_PLAYERS=4;
export function roomCode(rand:()=>number=Math.random){let c='';for(let i=0;i<4;i++)c+=ROOM_CHARS[Math.floor(rand()*ROOM_CHARS.length)%ROOM_CHARS.length];return c;}
export function cleanCode(s:string){return [...String(s??'').toUpperCase()].filter(ch=>ROOM_CHARS.includes(ch)).join('').slice(0,4);}
export function cleanName(s:string,fallback='Player'){const t=String(s??'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,32);return t||fallback;}
/* the host's fighter h is fighter perm[h] on the guest's device: the guest's own fighter swaps places with 0 */
export function swapPerm(n:number,slot:number){const p=Array.from({length:n},(_,i)=>i);if(slot>0&&slot<n){p[0]=slot;p[slot]=0;}return p;}
export type Vec={x:number,y:number,z:number,set(x:number,y:number,z:number):unknown};
export type Quat={x:number,y:number,z:number,w:number,set(x:number,y:number,z:number,w:number):unknown};
export type NodeLike={position:Vec,quaternion:Quat,scale:Vec,visible:boolean};
export function readNodes(nodes:NodeLike[],out=new Float32Array(nodes.length*NODE_FLOATS)){for(let i=0;i<nodes.length;i++){const o=nodes[i],k=i*NODE_FLOATS,p=o.position,q=o.quaternion,s=o.scale;out[k]=p.x;out[k+1]=p.y;out[k+2]=p.z;out[k+3]=q.x;out[k+4]=q.y;out[k+5]=q.z;out[k+6]=q.w;out[k+7]=s.x;out[k+8]=s.y;out[k+9]=s.z;out[k+10]=o.visible?1:0;}return out;}
/* keepShown: parts whose shown/hidden each device decides for itself (the blocks under a fighter's skin) */
export function writeNodes(nodes:NodeLike[],v:Float32Array,keepShown?:boolean[]){const n=Math.min(nodes.length,Math.floor(v.length/NODE_FLOATS));for(let i=0;i<n;i++){const o=nodes[i],k=i*NODE_FLOATS;if(![v[k],v[k+1],v[k+2],v[k+3],v[k+4],v[k+5],v[k+6]].every(Number.isFinite))continue;o.position.set(v[k],v[k+1],v[k+2]);o.quaternion.set(v[k+3],v[k+4],v[k+5],v[k+6]);o.scale.set(v[k+7],v[k+8],v[k+9]);if(!keepShown?.[i])o.visible=v[k+10]>.5;}}
/* Changed parts only: [u32 total parts][u32 changed][u16 index * changed][pad to 4][f32 * 11 * changed]. prev null = everything. */
export function encodeDelta(cur:Float32Array,prev:Float32Array|null):ArrayBuffer{const n=Math.floor(cur.length/NODE_FLOATS),idx:number[]=[];const full=!prev||prev.length!==cur.length;for(let i=0;i<n;i++){let ch=full;if(!ch)for(let k=0;k<NODE_FLOATS;k++){if(cur[i*NODE_FLOATS+k]!==prev![i*NODE_FLOATS+k]){ch=true;break;}}if(ch)idx.push(i);}
 const head=8+idx.length*2,pad=(4-head%4)%4,buf=new ArrayBuffer(head+pad+idx.length*NODE_FLOATS*4),dv=new DataView(buf);dv.setUint32(0,n,true);dv.setUint32(4,idx.length,true);idx.forEach((v,j)=>dv.setUint16(8+j*2,v,true));const f=new Float32Array(buf,head+pad,idx.length*NODE_FLOATS);idx.forEach((v,j)=>f.set(cur.subarray(v*NODE_FLOATS,v*NODE_FLOATS+NODE_FLOATS),j*NODE_FLOATS));return buf;}
export function toBuffer(b:unknown):ArrayBuffer|null{if(b instanceof ArrayBuffer)return b;if(ArrayBuffer.isView(b)){const v=b as ArrayBufferView;return v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength) as ArrayBuffer;}return null;}
/* null when the parts do not line up (another game version) or a change list arrives with nothing to apply it to */
export function applyDelta(raw:unknown,base:Float32Array|null):Float32Array|null{const buf=toBuffer(raw);if(!buf||buf.byteLength<8)return null;const dv=new DataView(buf),n=dv.getUint32(0,true),k=dv.getUint32(4,true);if(k>n||n>65535)return null;const head=8+k*2,pad=(4-head%4)%4;if(buf.byteLength!==head+pad+k*NODE_FLOATS*4)return null;if(base&&base.length!==n*NODE_FLOATS)return null;if(!base&&k!==n)return null;
 const out=base?base.slice():new Float32Array(n*NODE_FLOATS),f=new Float32Array(buf,head+pad,k*NODE_FLOATS);for(let j=0;j<k;j++){const i=dv.getUint16(8+j*2,true);if(i>=n)return null;out.set(f.subarray(j*NODE_FLOATS,j*NODE_FLOATS+NODE_FLOATS),i*NODE_FLOATS);}return out;}
/* between two pictures: positions and sizes in a straight line, rotations along the short way, shown from the newer one */
export function blendNodes(a:Float32Array,b:Float32Array,t:number,out=new Float32Array(b.length)){if(a.length!==b.length){out.set(b);return out;}const u=Math.max(0,Math.min(1,t));for(let k=0;k<b.length;k+=NODE_FLOATS){for(const d of [0,1,2,7,8,9])out[k+d]=a[k+d]+(b[k+d]-a[k+d])*u;let dot=0;for(let d=3;d<7;d++)dot+=a[k+d]*b[k+d];const s=dot<0?-1:1;let len=0;for(let d=3;d<7;d++){out[k+d]=a[k+d]*s+(b[k+d]-a[k+d]*s)*u;len+=out[k+d]**2;}len=Math.sqrt(len)||1;for(let d=3;d<7;d++)out[k+d]/=len;out[k+10]=b[k+10];}return out;}
/* Index-valued numbers in what the host sends (fighters, winners, attackers) moved to the guest's numbering. */
export function permuteArray<V>(a:V[]|null|undefined,perm:number[]):V[]|null|undefined{if(!Array.isArray(a)||a.length!==perm.length)return a;const out=a.slice();a.forEach((v,h)=>{out[perm[h]]=v;});return out;}
export function mapIndex(i:unknown,perm:number[]){return typeof i==='number'&&i>=0&&i<perm.length?perm[i]:i;}
export type StatsRowLike={fighter:number,eliminatedBy?:number|null,lastAttacker?:number};
export function permuteReport<R extends {winner:number|null,rows:StatsRowLike[]}>(r:R,perm:number[]):R{return {...r,winner:mapIndex(r.winner,perm) as number|null,rows:r.rows.map(row=>({...row,fighter:mapIndex(row.fighter,perm) as number,eliminatedBy:row.eliminatedBy==null?row.eliminatedBy:mapIndex(row.eliminatedBy,perm) as number,lastAttacker:mapIndex(row.lastAttacker,perm) as number}))};}
export function permuteMatch(m:any,perm:number[]){if(!m)return m;return {...m,winner:mapIndex(m.winner,perm),teams:permuteArray(m.teams,perm)??null,eliminated:permuteArray(m.eliminated,perm),knockdowns:permuteArray(m.knockdowns,perm),scored:permuteArray(m.scored,perm),standings:Array.isArray(m.standings)?m.standings.map((s:any)=>({...s,fighter:mapIndex(s.fighter,perm)})):m.standings};}
/* The host lists each fighter's parts in its own fighter order, then the shared parts (referee, shockwave).
   counts[h] is how many parts host fighter h has; the result lists them in the guest's order (perm). */
export function reorderParts(v:Float32Array,counts:number[],perm:number[]){if(counts.length!==perm.length)return v;const hostOff:number[]=[];let at=0;for(const c of counts){hostOff.push(at);at+=c;}const localOff:number[]=[];let b=0;for(let l=0;l<perm.length;l++){localOff.push(b);b+=counts[perm.indexOf(l)];}const out=new Float32Array(v.length);counts.forEach((c,h)=>{out.set(v.subarray(hostOff[h]*NODE_FLOATS,(hostOff[h]+c)*NODE_FLOATS),localOff[perm[h]]*NODE_FLOATS);});out.set(v.subarray(at*NODE_FLOATS),at*NODE_FLOATS);return out;}
/* the stick a guest sends: rounded so an idle thumb sends nothing new */
export function quantInput(x:number,z:number){const q=(v:number)=>Number.isFinite(v)?Math.round(Math.max(-1,Math.min(1,v))*500)/500:0;return {x:q(x),z:q(z)};}
const GESTURES=['neutral','up','down','guard','upForward'] as const;
export type NetGesture=typeof GESTURES[number];
export function cleanGesture(g:unknown):NetGesture{return (GESTURES as readonly string[]).includes(g as string)?g as NetGesture:'neutral';}
const ACTIONS=['jab','cross','clinch','leadHook','rearHook','leadKick','rearKick'] as const;
export type NetAction=typeof ACTIONS[number];
export function cleanAction(a:unknown):NetAction|null{return (ACTIONS as readonly string[]).includes(a as string)?a as NetAction:null;}
