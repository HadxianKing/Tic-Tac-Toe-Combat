// NET-001..006 (owner 2026-12-31): Online mode. People open the game link and fight each other live.
// One person hosts: their game gets a 4-letter room code and runs the fight. Friends open the link with
// that code (or type it), and their game sends their stick and buttons to the host and draws what the host
// sends back (see net-codec.ts). The connection is a direct link between the phones (WebRTC) found
// through the free PeerJS service: no account, no server of our own, nothing to install. When two
// networks will not connect directly, PeerJS's free relay carries the data.
// Why the host runs the fight: a fight is chaotic physics, and phones from different makers round the
// maths very slightly differently, so two copies run apart within seconds. With one copy deciding every
// hit, nobody's screen can disagree about who landed what, and a changed game on a guest's phone cannot
// cheat. The cost is lag for guests only: a guest's press reaches the host and comes back before they see
// it (about the round trip, shown in the Online bar as ms, plus 0.1 s of smoothing).
// ?net=local swaps the internet link for one between tabs of the same browser, for the tests.
import * as T from 'three';
import {strikeLabels,type Action,type Gesture,type Strike} from './actions';
import {NET_VERSION,MAX_PLAYERS,roomCode,cleanCode,cleanName,swapPerm,readNodes,writeNodes,encodeDelta,applyDelta,blendNodes,permuteArray,mapIndex,permuteReport,permuteMatch,reorderParts,quantInput,cleanGesture,cleanAction,NODE_FLOATS} from './net-codec';
import {idToLook} from './custom-look';
import {isOffensiveName} from './player-profile';

const PREFIX='tttc-fight-v1-';
const SILENT_MS=10000,SNAP_MS=50,VIEW_MS=200,KEY_MS=2000,PING_MS=2000,DELAY=.1,JOIN_TIMEOUT=15000;
type Msg={t:string,[k:string]:any};
type Conn={send(m:Msg):void,close():void,onData:(m:Msg)=>void,onClose:()=>void};
type Net={host(code:string,onConn:(c:Conn)=>void):Promise<void>,join(code:string):Promise<Conn>,destroy():void};

/* ---------- links ---------- */
async function peerNet():Promise<Net>{
 const {Peer}=await import('peerjs');let peer:any=null;
 const wrap=(c:any):Conn=>{const conn:Conn={send:m=>{try{if(c.open)c.send(m);}catch{}},close:()=>{try{c.close();}catch{}},onData:()=>{},onClose:()=>{}};let closed=false;const end=()=>{if(closed)return;closed=true;conn.onClose();};c.on('data',(d:any)=>{if(d&&typeof d==='object'&&typeof d.t==='string')conn.onData(d);});c.on('close',end);c.on('error',end);c.on('iceStateChanged',(s:string)=>{if(s==='failed'||s==='closed')end();});return conn;};
 return {
  host:(code,onConn)=>new Promise((ok,fail)=>{peer=new Peer(PREFIX+code.toLowerCase(),{debug:0});let open=false;peer.on('open',()=>{open=true;ok();});peer.on('error',(e:any)=>{if(!open)fail(e?.type==='unavailable-id'?'taken':String(e?.type??e));});peer.on('connection',(c:any)=>c.on('open',()=>onConn(wrap(c))));peer.on('disconnected',()=>{try{if(!peer.destroyed)peer.reconnect();}catch{}});}),
  join:code=>new Promise((ok,fail)=>{peer=new Peer({debug:0});const timer=setTimeout(()=>fail('timeout'),JOIN_TIMEOUT);peer.on('error',(e:any)=>{clearTimeout(timer);fail(e?.type==='peer-unavailable'?'no-room':String(e?.type??e));});peer.on('open',()=>{const c=peer.connect(PREFIX+code.toLowerCase(),{reliable:true,serialization:'binary'});c.on('open',()=>{clearTimeout(timer);ok(wrap(c));});});}),
  destroy:()=>{try{peer?.destroy();}catch{}peer=null;}};
}
function localNet():Net{
 const ch=new BroadcastChannel('tttc-net-test'),me='n'+Math.random().toString(36).slice(2),conns=new Map<string,Conn>();let room='',onConn:((c:Conn)=>void)|null=null,joinWait:((from:string)=>void)|null=null;
 const make=(peer:string):Conn=>{const c:Conn={send:m=>ch.postMessage({k:'d',to:peer,from:me,m}),close:()=>{ch.postMessage({k:'x',to:peer,from:me});conns.delete(peer);},onData:()=>{},onClose:()=>{}};conns.set(peer,c);return c;};
 ch.onmessage=e=>{const d=e.data;if(!d)return;if(d.k==='open'&&room&&d.to===room&&onConn){const c=make(d.from);ch.postMessage({k:'ok',to:d.from,from:me});onConn(c);return;}if(d.to!==me)return;if(d.k==='ok'&&joinWait){joinWait(d.from);joinWait=null;return;}const c=conns.get(d.from);if(!c)return;if(d.k==='d')c.onData(d.m);if(d.k==='x'){conns.delete(d.from);c.onClose();}};
 addEventListener('pagehide',()=>{for(const p of conns.keys())ch.postMessage({k:'x',to:p,from:me});});
 return {host:async(code,cb)=>{room=code;onConn=cb;},join:code=>new Promise((ok,fail)=>{const timer=setTimeout(()=>fail('no-room'),4000);joinWait=from=>{clearTimeout(timer);ok(make(from));};ch.postMessage({k:'open',to:code,from:me});}),destroy:()=>{for(const p of conns.keys())ch.postMessage({k:'x',to:p,from:me});conns.clear();room='';onConn=null;}};
}
const params=()=>new URLSearchParams(typeof location==='undefined'?'':location.search);
const makeNet=()=>params().get('net')==='local'?Promise.resolve(localNet()):peerNet();

/* ---------- session ---------- */
type Guest={seen:number,slot:number,name:string,skin:string,conn:Conn,input:{x:number,z:number,g:Gesture},prev:Float32Array|null,lastKey:number,lastView:number,inFight:boolean,ping:number};
type Setup={count:number,skin:string,playerSkin:string,pool:string[],mode:string,options:any,ui:Record<string,string|boolean>,names:string[]};
export type OnlineHooks={start(ui:Record<string,string|boolean>):void,left(message:string):void,changed():void,skinOf():string,skins():string[]};
type Frame={time:number,nodes:Float32Array,meta:any[]};

class Online {
 role:'off'|'host'|'guest'='off';code='';name='';status='';error='';
 private net:Net|null=null;private hooks:OnlineHooks|null=null;
 // host
 guests:Guest[]=[];private fightSlots:number[]=[];private names:string[]=[];private lastSnap=0;sentBytes=0;private host:any=null;private statsSent='';
 // guest
 slot=0;private conn:Conn|null=null;private setup:Setup|null=null;private perm:number[]=[];private frames:Frame[]=[];private base:Float32Array|null=null;private offset:number|null=null;private view:any=null;private sent={x:0,z:0,g:'neutral',at:0};private pending={x:0,z:0,g:'neutral' as Gesture};private ping=0;private pingTimer:any=null;private puppet:any=null;private nodes:T.Object3D[]=[];private keepShown:boolean[]=[];private fighterCount=0;private received=0;private mismatch=false;private blendBuf:Float32Array|null=null;hostName='';private byeHooked=false;private heard=0;
 lobby:{name:string,slot:number}[]=[];
 setHooks(h:OnlineHooks){this.hooks=h;}
 live(){return this.role!=='off';}
 isGuest(){return this.role==='guest';}
 isHost(){return this.role==='host';}
 hasSetup(){return !!this.setup;}
 shareLink(){if(!this.code||typeof location==='undefined')return '';const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('room',this.code);if(params().get('net')==='local')u.searchParams.set('net','local');return u.toString();}
 private say(s:string){this.status=s;this.hooks?.changed();}
 async startHost(name:string){await this.leave(true);this.role='host';this.name=cleanName(name);this.error='';this.say('Opening a room…');
  try{this.net=await makeNet();for(let tries=0;;tries++){const code=roomCode();try{await this.net.host(code,c=>this.accept(c));this.code=code;break;}catch(e){if(e!=='taken'||tries>5)throw e;}}this.say('Room '+this.code+' is open. Send the link to a friend.');}
  catch(e){this.error=friendly(String(e));this.role='off';this.net?.destroy();this.net=null;this.say(this.error);}}
 private accept(c:Conn){let g:Guest|null=null;const timer=setTimeout(()=>{if(!g)c.close();},10000);
  c.onData=m=>{if(!g){if(m.t!=='hello')return;clearTimeout(timer);if(m.v!==NET_VERSION){c.send({t:'reject',why:'version'});c.close();return;}const used=new Set(this.guests.map(x=>x.slot));if(this.guests.length+1>=MAX_PLAYERS){c.send({t:'reject',why:'full'});c.close();return;}let slot=1;while(used.has(slot))slot++;const skins=this.hooks?.skins()??[];g={seen:performance.now(),slot,name:((n:string)=>isOffensiveName(n)?'Friend '+slot:n)(cleanName(m.name,'Friend '+slot)),/* NAME-004: an offensive name shows as Friend N */skin:typeof m.skin==='string'&&(skins.includes(m.skin)||!!idToLook(m.skin))?m.skin:''/* BUILD-001: a guest's built look travels in its id */,conn:c,input:{x:0,z:0,g:'neutral'},prev:null,lastKey:0,lastView:0,inFight:false,ping:0};this.guests.push(g);c.send({t:'welcome',slot,host:this.name,code:this.code});this.sendLobby();this.say(g.name+' joined. Press Start fight when everyone is in.');return;}g.seen=performance.now();this.fromGuest(g,m);};
  c.onClose=()=>{clearTimeout(timer);if(!g||!this.guests.includes(g))return;this.guests=this.guests.filter(x=>x!==g);if(g.inFight&&this.host?.setHuman)this.host.setHuman(this.hostIndex(g.slot),false);this.sendLobby();this.say(g.name+' left'+(g.inFight?' — the computer fights for them now':''));};}
 private hostIndex(slot:number){/* guests take fighters 1, 2, 3 in the order of their slots at the start */return this.fightSlots.indexOf(slot)+1;}
 private fromGuest(g:Guest,m:Msg){if(m.t==='in'){const q=quantInput(Number(m.x),Number(m.z));g.input={x:q.x,z:q.z,g:cleanGesture(m.g) as Gesture};return;}
  if(m.t==='act'){if(!g.inFight||!this.host?.actionFor)return;const a=cleanAction(m.a);if(!a)return;const o=typeof m.o==='string'&&m.o in strikeLabels?m.o as Strike:undefined;this.host.actionFor(this.hostIndex(g.slot),a as Action,cleanGesture(m.g) as Gesture,!!m.held,o);return;}
  if(m.t==='ping'){g.conn.send({t:'pong',c:m.c});return;}if(m.t==='rtt'){g.ping=Math.max(0,Math.min(9999,Number(m.ms)||0));this.hooks?.changed();return;}
  if(m.t==='key'){g.prev=null;return;}if(m.t==='bye')g.conn.close();}
 private sendLobby(){const list=[{name:this.name,slot:0},...this.guests.map(g=>({name:g.name,slot:g.slot}))];this.lobby=list;for(const g of this.guests)g.conn.send({t:'lobby',players:list});this.hooks?.changed();}
 /* host: the fight is about to be built; returns the fighters and who plays them */
 hostRoster(playerSkin:string,pool:string[]){const rnd=()=>pool[Math.floor(Math.random()*pool.length)]??playerSkin;this.fightSlots=this.guests.map(g=>g.slot);this.names=[this.name,...this.guests.map(g=>g.name)];return [{skin:playerSkin,toughness:1},...this.guests.map(g=>({skin:g.skin||rnd(),toughness:1}))];}
 hostStarted(lab:any,setup:Omit<Setup,'names'>){this.host=lab;this.lastSnap=0;this.statsSent='';const full:Setup={...setup,names:this.names.slice()};for(const g of this.guests){const i=this.hostIndex(g.slot);g.inFight=i>0;g.prev=null;g.lastKey=0;if(g.inFight)g.conn.send({t:'start',setup:full,index:i});}this.say('Fight on: '+this.names.join(' vs '));}
 /* host, every frame before the fight steps: the guests' sticks */
 beforeStep(lab:any){if(this.role!=='host'||lab!==this.host||!lab.setRemoteInput)return;for(const g of this.guests)if(g.inFight)lab.setRemoteInput(this.hostIndex(g.slot),{x:g.input.x,z:g.input.z},g.input.g);}
 /* host, every frame after drawing: the picture and each guest's HUD */
 afterFrame(lab:any,playing:boolean,nowMs:number){if(this.role==='host')for(const g of this.guests.slice())if(nowMs-g.seen>SILENT_MS){/* a phone that went quiet (closed, asleep, out of signal) is treated as gone */g.conn.close();g.conn.onClose();}if(this.role!=='host'||lab!==this.host||!lab.netNodes)return;const fighting=this.guests.filter(g=>g.inFight);if(!fighting.length)return;
  if(nowMs-this.lastSnap>=SNAP_MS&&playing){this.lastSnap=nowMs;const list=lab.netNodes(),nodes:T.Object3D[]=[...list.fighters.flat(),...list.shared],cur=readNodes(nodes as any),meta=lab.netMeta(),time=nowMs/1000;for(const g of fighting){const key=!g.prev||nowMs-g.lastKey>=KEY_MS;if(key)g.lastKey=nowMs;const nodes=encodeDelta(cur,key?null:g.prev);this.sentBytes+=nodes.byteLength;g.conn.send({t:'snap',time,nodes,meta,parts:list.fighters.map((f:any[])=>f.length)});g.prev=cur;}}
  for(const g of fighting){if(nowMs-g.lastView<VIEW_MS)continue;g.lastView=nowMs;const i=this.hostIndex(g.slot),m=lab.metricsFor(i),done=!!m.match?.done;const view:any={remainingSeconds:m.remainingSeconds,simSeconds:m.simSeconds,ticks:m.ticks,match:m.match,practice:m.practice,action:m.action,clinchReady:m.clinchReady,playerTarget:m.playerTarget,arenaGap:m.arenaGap,grapple:m.grapple,clinchGrip:m.clinchGrip,gripResolution:m.gripResolution,recovering:m.recovering,gettingUp:m.gettingUp,recoveryPhase:m.recoveryPhase,allHealth:m.allHealth,allMaxHP:m.allMaxHP,guarding:m.guarding,netClinch:m.netClinch,netGround:m.netGround,celebrating:!!lab.celebrating?.(),paused:!playing,referee:m.referee?{message:m.referee.message??''}:null,last:m.practice?.last??''};if(done)view.stats=lab.matchStats?.();g.conn.send({t:'view',m:view,players:this.names});}}
 /* ---------- guest ---------- */
 async join(code:string,name:string){await this.leave(true);const c=cleanCode(code);if(c.length!==4){this.error='Room codes have 4 letters or numbers';this.say(this.error);return false;}this.role='guest';this.code=c;this.name=cleanName(name);this.error='';this.say('Joining room '+c+'…');
  try{this.net=await makeNet();const conn=await this.net.join(c);this.conn=conn;const welcomed=new Promise<boolean>(ok=>{const t=setTimeout(()=>ok(false),8000);conn.onData=m=>{if(m.t==='welcome'){clearTimeout(t);this.slot=Number(m.slot)||1;this.hostName=cleanName(m.host,'Host');ok(true);}else if(m.t==='reject'){clearTimeout(t);this.error=m.why==='full'?'That room is full (4 people)':m.why==='version'?'Your game and the host\'s are different versions: both reload the link':'The host turned the join down';ok(false);}};});
   conn.onClose=()=>this.hostGone();if(!this.byeHooked){this.byeHooked=true;addEventListener('pagehide',()=>{if(this.role==='guest')this.conn?.send({t:'bye'});});}conn.send({t:'hello',v:NET_VERSION,name:this.name,skin:this.hooks?.skinOf()??''});
   if(!await welcomed)throw this.error||'no-welcome';conn.onData=m=>this.fromHost(m);this.pingTimer=setInterval(()=>this.conn?.send({t:'ping',c:performance.now()}),PING_MS);this.say('In room '+c+' with '+this.hostName+'. Waiting for '+this.hostName+' to start the fight.');return true;}
  catch(e){this.error=this.error||friendly(String(e));this.role='off';this.net?.destroy();this.net=null;this.conn=null;this.say(this.error);return false;}}
 private hostGone(){if(this.role!=='guest')return;const was=this.hostName||'The host';this.cleanup();this.error=was+' left the room, so the online fight ended';this.say(this.error);this.hooks?.left(this.error);}
 private fromHost(m:Msg){this.heard=performance.now();switch(m.t){
  case 'lobby':this.lobby=Array.isArray(m.players)?m.players.slice(0,MAX_PLAYERS).map((p:any)=>({name:cleanName(p?.name),slot:Number(p?.slot)||0})):[];this.hooks?.changed();break;
  case 'start':{const s=m.setup as Setup;if(!s||!Array.isArray(s.options?.roster))break;const i=Number(m.index)||0;this.perm=swapPerm(s.options.roster.length,i);this.setup=s;this.frames=[];this.base=null;this.offset=null;this.view=null;this.mismatch=false;this.received=0;this.say('Fight on: '+(s.names??[]).map(cleanName).join(' vs '));this.hooks?.start(s.ui??{});break;}
  case 'snap':{if(!this.puppet||this.mismatch)break;const next=applyDelta(m.nodes,this.base);if(!next){/* a change list with nothing to apply it to: wait for the next full picture */this.base=null;break;}if(next.length!==this.nodes.length*NODE_FLOATS){this.mismatch=true;this.say('Your game and the host\'s are different versions: both reload the link');break;}this.base=next;this.received++;const time=Number(m.time)||0,local=performance.now()/1000,d=time-local;this.offset=this.offset===null||d>this.offset?d:this.offset+(d-this.offset)*.02;this.frames.push({time,nodes:this.reorder(next,m.parts),meta:Array.isArray(m.meta)?m.meta:[]});if(this.frames.length>12)this.frames.shift();break;}
  case 'view':this.view=m.m??null;if(Array.isArray(m.players)&&this.setup)this.setup.names=m.players.map((n:any)=>cleanName(n));break;
  case 'pong':this.ping=Math.round(performance.now()-Number(m.c));this.conn?.send({t:'rtt',ms:this.ping});this.hooks?.changed();break;}}
 private reorder(v:Float32Array,parts:unknown){const counts=Array.isArray(parts)?parts.map(Number):[];return reorderParts(v,counts,this.perm);}
 /* guest: build the host's fight on this device, with this guest as fighter 0, as a picture that never runs by itself */
 guestCrowd(create:(count:number,skin:string,playerSkin:string,pool:string[],mode:any,options:any)=>any){const s=this.setup!;const roster=permuteArray(s.options.roster,this.perm) as any[];const opts={...s.options,roster,toughness:permuteArray(s.options.toughness,this.perm),watch:false,humans:[]};const puppet=create(s.count,s.skin,roster[0]?.skin??s.playerSkin,s.pool,s.mode,opts);this.puppet=puppet;const list=puppet.netNodes();this.nodes=[...list.fighters.flat(),...list.shared];this.keepShown=[...list.fighters.flatMap((f:T.Object3D[])=>f.map((_o,k)=>k>0&&k<f.length&&f[0].children.includes(f[k]))),...list.shared.map(()=>false)];this.fighterCount=list.fighters.length;this.blendBuf=null;this.base=null;this.conn?.send({t:'key'});return this.guestLab(puppet);}
 nameFor(i:number){if(!this.setup||this.role!=='guest')return this.role==='host'&&this.names[i]?this.names[i]:null;const h=this.perm.indexOf(i);const n=this.setup.names?.[h];return n?cleanName(n):null;}
 private guestLab(p:any){const self=this;const fwd=new T.Vector3();
  const lab={...p,
   step(movement:{x:number,z:number},_o?:string,_s?:number,g:Gesture='neutral'){self.pending={x:movement?.x??0,z:movement?.z??0,g};},
   sync(){self.draw();self.sendInput();},
   action(a:Action,g:Gesture='neutral',held=false,override?:Strike){self.conn?.send({t:'act',a,g,held,o:override});},
   metrics(){const base=p.metrics(),v=self.view;if(!v)return base;const perm=self.perm,t=mapIndex(v.playerTarget,perm) as number;if(typeof t==='number'&&t>0)p.netView(t);
    return {...base,remainingSeconds:v.remainingSeconds,simSeconds:v.simSeconds,ticks:v.ticks,match:permuteMatch(v.match,perm),practice:v.practice?{...v.practice,hits:permuteArray(v.practice.hits,perm),knockdowns:permuteArray(v.practice.knockdowns,perm)}:base.practice,action:v.action??base.action,clinchReady:!!v.clinchReady,playerTarget:t,arenaGap:v.arenaGap,grapple:v.grapple?{...v.grapple,top:mapIndex(v.grapple.top,perm),bottom:mapIndex(v.grapple.bottom,perm)}:null,clinchGrip:v.clinchGrip,gripResolution:v.gripResolution,recovering:v.recovering,gettingUp:v.gettingUp,recoveryPhase:v.recoveryPhase,allHealth:permuteArray(v.allHealth,perm),allMaxHP:permuteArray(v.allMaxHP,perm),guarding:v.guarding,arenaEvents:{...base.arenaEvents,health:permuteArray(v.allHealth,perm),maxHP:permuteArray(v.allMaxHP,perm)},referee:base.referee,online:{role:'guest',paused:!!v.paused,ping:self.ping}};},
   position(i:number){return i===1?p.position(self.targetLocal()):p.position(i);},
   isClinch(){return !!self.view?.netClinch;},
   groundControlFrame(){const f=self.view?.netGround;if(!f)return null;return {forward:fwd.set(f.forward[0],0,f.forward[1]).clone(),top:!!f.top};},
   isGround(){return !!self.view?.grapple;},
   matchStats(){const r=self.view?.stats;return r&&Array.isArray(r.rows)?permuteReport(r,self.perm):p.matchStats();},
   celebrating(){return !!self.view?.celebrating;},
   playerOut:()=>false,skipToResults:()=>false,setGrip:()=>false,setGround:()=>false,setStance:()=>false,setMode:()=>{},setReferee:()=>{},setPlayerRefTarget:()=>{},beginSequence:()=>false,sequenceStrike:()=>false,sequenceTargetValid:()=>false,endSequence:()=>{},debugKnockdown:()=>false,debugGround:()=>false,debugPlace:()=>false,isDown:(i:number)=>!!self.view?.recovering?.[i===0?0:1],
   online:true};
  return lab;}
 private targetLocal(){const t=mapIndex(this.view?.playerTarget,this.perm);return typeof t==='number'&&t>0?t:1;}
 private draw(){const fr=this.frames;if(!fr.length||this.offset===null||!this.puppet)return;const at=performance.now()/1000+this.offset-DELAY;let a=fr[0],b=fr[fr.length-1];if(at<=a.time)b=a;else for(let k=0;k<fr.length-1;k++){if(fr[k].time<=at&&fr[k+1].time>=at){a=fr[k];b=fr[k+1];break;}}if(at>=b.time)a=b;
  const u=b.time>a.time?(at-a.time)/(b.time-a.time):1;if(!this.blendBuf||this.blendBuf.length!==b.nodes.length)this.blendBuf=new Float32Array(b.nodes.length);const v=a===b?b.nodes:blendNodes(a.nodes,b.nodes,u,this.blendBuf);writeNodes(this.nodes as any,v,this.keepShown);
  const fighters=this.puppet.avatarFighters();b.meta.forEach((mb:any,h:number)=>{const f=fighters[this.perm[h]];if(!f||!mb)return;const ma=a.meta[h]??mb,mix=(x:number[],y:number[])=>Array.isArray(x)&&Array.isArray(y)?x.map((xv,k)=>xv+(y[k]-xv)*u):y;const pp=mix(ma.p,mb.p);if(pp&&pp.every(Number.isFinite))f.rootPosition.set(pp[0],pp[1],pp[2]);if(Number.isFinite(mb.face)){let d=mb.face-(ma.face??mb.face);d=Math.atan2(Math.sin(d),Math.cos(d));f.facingAngle=f.targetFacingAngle=(ma.face??mb.face)+d*u;}f.tttcGrounded=!!mb.ground;if(mb.skel&&Array.isArray(mb.skel.local))f.tttcSkeletonPose=mb.skel;else delete f.tttcSkeletonPose;});}
 private sendInput(){if(!this.conn)return;if(this.heard&&performance.now()-this.heard>SILENT_MS+2000){this.hostGone();return;}const q=quantInput(this.pending.x,this.pending.z),g=this.pending.g,now=performance.now();if(q.x===this.sent.x&&q.z===this.sent.z&&g===this.sent.g&&now-this.sent.at<250)return;if(now-this.sent.at<30&&g===this.sent.g)return;this.sent={x:q.x,z:q.z,g,at:now};this.conn.send({t:'in',x:q.x,z:q.z,g});}
 /* the stick goes idle when the guest's game is paused or covered, so their fighter never runs on by itself */
 idle(){if(this.role!=='guest')return;this.pending={x:0,z:0,g:'neutral'};this.sendInput();}
 debug(){let fight:any=null;try{if(this.role==='host'&&this.host){const m=this.host.metrics();fight={positions:m.positions,ticks:m.ticks,thrown:this.host.matchStats?.().rows.map((r:any)=>r.strikesThrown)??null,humans:this.host.humans?.()??null};}}catch{}return {fight,sentBytes:this.sentBytes,role:this.role,code:this.code,name:this.name,status:this.status,error:this.error,slot:this.slot,lobby:this.lobby.slice(),guests:this.guests.map(g=>({slot:g.slot,name:g.name,inFight:g.inFight,ping:g.ping,input:{...g.input}})),received:this.received,frames:this.frames.length,mismatch:this.mismatch,ping:this.ping,hasView:!!this.view,setupNames:this.setup?.names??null,perm:this.perm.slice(),nodes:this.nodes.length};}
 private cleanup(){clearInterval(this.pingTimer);this.pingTimer=null;try{this.conn?.send({t:'bye'});}catch{}this.conn?.close();this.conn=null;for(const g of this.guests)g.conn.close();this.guests=[];this.net?.destroy();this.net=null;this.role='off';this.code='';this.setup=null;this.frames=[];this.base=null;this.view=null;this.puppet=null;this.nodes=[];this.host=null;this.lobby=[];this.fightSlots=[];}
 async leave(quiet=false){const was=this.role;this.cleanup();this.error='';if(!quiet&&was!=='off')this.say('You left the online room');}
 summary(){if(this.role==='host')return 'Online · room '+this.code+' · '+(1+this.guests.length)+' in'+(this.guests.length?' · '+this.guests.map(g=>g.name+(g.ping?' '+g.ping+' ms':'')).join(', '):' · waiting for a friend');if(this.role==='guest')return 'Online · room '+this.code+' · '+(this.setup?'fighting':'waiting for '+(this.hostName||'the host'))+(this.ping?' · '+this.ping+' ms':'');return '';}
}
function friendly(e:string){if(/no-room|peer-unavailable/.test(e))return 'No open room with that code. Check the code, or ask the host to open the room again.';if(/timeout/.test(e))return 'Could not reach that room. Check the connection and try again.';if(/browser-incompatible/.test(e))return 'This browser cannot make online fights.';if(/network|server-error|socket/.test(e))return 'Could not reach the online service. Check the connection and try again.';return 'Online link failed ('+e.slice(0,60)+'). Try again.';}
export const online=new Online();
if(typeof window!=='undefined'&&params().has('diagnostics'))(window as any).__TTTC_NET__=()=>online.debug();

/* ---------- the Online panel ---------- */
export function initOnlinePanel(hooks:OnlineHooks&{defaultName():string}){online.setHooks(hooks);
 const css=document.createElement('style');css.textContent='#onlinePanel{max-width:420px;width:calc(100vw - 24px);border:1px solid #3c5262;border-radius:10px;background:#141c22;color:#e7eef2;padding:14px}#onlinePanel::backdrop{background:#0009}#onlinePanel h2{margin:0 0 4px;font-size:18px}#onlinePanel .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}#onlinePanel input{font-size:16px;padding:6px 8px;border-radius:6px;border:1px solid #4b6070;background:#0d1418;color:#fff}#onlinePanel #onlineCode{letter-spacing:4px;text-transform:uppercase;width:5.5em;text-align:center}#onlinePanel .big{font-size:30px;letter-spacing:6px;font-weight:700;color:#ffd16a}#onlinePanel ul{margin:4px 0;padding-left:18px}#onlinePanel small{color:#a8bac6}#onlinePanel button{min-height:36px}#onlinePanel .primary{background:#2f8f5b;color:#fff;border:0;border-radius:6px;padding:6px 14px;font-weight:600}#onlineBar{font-size:12px;color:#a9d6ba;text-align:center;padding:2px 4px}#onlineBar button{min-height:24px;padding:2px 8px;font-size:12px}';document.head.append(css);
 const d=document.createElement('dialog');d.id='onlinePanel';d.setAttribute('aria-labelledby','onlineTitle');
 d.innerHTML='<header class="row" style="justify-content:space-between;margin-top:0"><h2 id="onlineTitle">Online fight</h2><button id="onlineClose" type="button">Close</button></header><small>Fight friends on their own phones. One person hosts and sends the link; up to 4 people.</small><div class="row"><label>Your name <input id="onlineName" maxlength="32" autocomplete="nickname"></label></div><section id="onlineHostBox"><div class="row"><button id="onlineHost" type="button" class="primary">Host a fight</button></div><div id="onlineRoom" hidden><div>Room code <span id="onlineRoomCode" class="big"></span></div><div class="row"><input id="onlineLink" readonly style="flex:1;min-width:0;font-size:13px"><button id="onlineCopy" type="button">Copy link</button><button id="onlineShare" type="button">Share</button></div></div></section><section id="onlineJoinBox"><div class="row"><label>Join with a code <input id="onlineCode" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="ABCD"></label><button id="onlineJoin" type="button">Join</button></div></section><div id="onlinePlayersBox" hidden><strong>In the room</strong><ul id="onlinePlayers"></ul></div><div class="row"><button id="onlineStart" type="button" class="primary" hidden>Start fight</button><button id="onlineLeave" type="button" hidden>Leave room</button></div><p id="onlineStatus" role="status" aria-live="polite"></p>';
 document.body.append(d);const $=(id:string)=>document.getElementById(id) as any;
 const saved=(()=>{try{return localStorage.getItem('tttc-online-name')||'';}catch{return '';}})();$('onlineName').value=params().get('netname')||saved||hooks.defaultName();
 const name=()=>{let n=cleanName($('onlineName').value,hooks.defaultName());if(isOffensiveName(n)){n=cleanName(hooks.defaultName());$('onlineName').value=n;}/* NAME-004 */try{localStorage.setItem('tttc-online-name',n);}catch{}return n;};
 const render=()=>{const r=online.role;$('onlineHostBox').hidden=r==='guest';$('onlineJoinBox').hidden=r==='host'||r==='guest';$('onlineHost').hidden=r==='host';$('onlineRoom').hidden=r!=='host'||!online.code;$('onlineRoomCode').textContent=online.code;$('onlineLink').value=online.shareLink();$('onlineStart').hidden=r!=='host';$('onlineStart').disabled=!online.guests.length;$('onlineStart').textContent=online.guests.length?'Start fight ('+(1+online.guests.length)+' people)':'Start fight (waiting for a friend)';$('onlineLeave').hidden=r==='off';$('onlineShare').hidden=!(navigator as any).share;
  const list=r==='host'?[{name:online.name+' (you, host)'},...online.guests.map(g=>({name:g.name+(g.ping?' · '+g.ping+' ms':'')}))]:r==='guest'?online.lobby.map(p=>({name:p.name+(p.slot===online.slot?' (you)':p.slot===0?' (host)':'')})):[];$('onlinePlayersBox').hidden=!list.length;$('onlinePlayers').replaceChildren(...list.map(p=>{const li=document.createElement('li');li.textContent=p.name;return li;}));$('onlineStatus').textContent=online.status;
  let bar=document.getElementById('onlineBar');if(!bar){bar=document.createElement('div');bar.id='onlineBar';bar.innerHTML='<span id="onlineBarText"></span> <button id="onlineBarOpen" type="button">Room</button>';const hud=document.getElementById('healthhud');hud?.parentElement?.insertBefore(bar,hud);$('onlineBarOpen').onclick=()=>open();}bar.hidden=r==='off';$('onlineBarText').textContent=online.summary();};
 const open=()=>{render();if(!d.open)d.showModal();};
 $('onlineClose').onclick=()=>d.close();$('onlineHost').onclick=async()=>{$('onlineHost').disabled=true;await online.startHost(name());$('onlineHost').disabled=false;render();};
 $('onlineJoin').onclick=async()=>{$('onlineJoin').disabled=true;await online.join($('onlineCode').value,name());$('onlineJoin').disabled=false;render();};
 $('onlineCode').oninput=()=>{const c=cleanCode($('onlineCode').value);if($('onlineCode').value!==c)$('onlineCode').value=c;};
 $('onlineCopy').onclick=async()=>{const t=online.shareLink();try{await navigator.clipboard.writeText(t);$('onlineStatus').textContent='Link copied';}catch{$('onlineLink').select();$('onlineStatus').textContent='Select the link and copy it';}};
 $('onlineShare').onclick=()=>{(navigator as any).share?.({title:'Fight me online',text:'Join my fight, room '+online.code,url:online.shareLink()}).catch(()=>{});};
 $('onlineStart').onclick=()=>{if(!online.guests.length)return;d.close();hooks.start({});};
 $('onlineLeave').onclick=async()=>{await online.leave();render();hooks.left('');};
 const prev=hooks.changed;online.setHooks({...hooks,changed:()=>{render();prev();},start:ui=>{/* the fight starts: the panel gets out of the way on every screen */if(d.open)d.close();hooks.start(ui);}});
 const code=cleanCode(params().get('room')??'');
 return {open,render,code};
}
