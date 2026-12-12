// Shared, presentation-only reactions; events are monotonic per match.
export type AudienceSample={takedowns:number,knockdowns:number,health:number[],maxHP:number[]};
export class AudienceReaction {
 previous:AudienceSample|null=null;energy=0;kind='ambient';hold=0;
 reset(){this.previous=null;this.energy=0;this.hold=0;this.kind='ambient';}
 step(sample:AudienceSample,dt:number){const old=this.previous;this.previous={...sample,health:sample.health.slice(),maxHP:sample.maxHP.slice()};let level=0,kind='ambient';const low=sample.health.some((h,i)=>h>0&&h/Math.max(1,sample.maxHP[i]??100)<=.20);
 if(old){if(sample.knockdowns>old.knockdowns){level=1;kind='knockdown';}else if(sample.takedowns>old.takedowns){level=.67;kind='takedown';}else if(sample.health.some((h,i)=>h>0&&h/(sample.maxHP[i]??100)<=.20&&(old.health[i]??0)/(old.maxHP[i]??100)>.20)){level=.42;kind='low health';}}
 if(level>0){this.energy=Math.max(this.energy,level);this.hold=kind==='knockdown'?2.8:1.4;this.kind=kind;}else{this.hold=Math.max(0,this.hold-dt);if(!this.hold){this.energy=Math.max(low?.22:0,this.energy-dt*.34);this.kind=low?'low health':'ambient';}}
 return {energy:this.energy,kind:this.kind};
 }
}
// Original synthesized stadium wash, no external recordings or copyrighted chants.
// Browser gesture required. This is a crowd-like noise bed, not recorded human voices.
export class ArenaAudio{
 ctx:AudioContext|null=null;gain:GainNode|null=null;roar:GainNode|null=null;enabled=false;volume=.35;
 async enable(){try{if(!this.ctx){const AC=window.AudioContext||(window as any).webkitAudioContext;if(!AC)return false;const ctx:AudioContext=new AC();this.ctx=ctx;const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);this.gain=master;const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),d=buffer.getChannelData(0);let x=0;for(let i=0;i<d.length;i++){x=(x+.035*(Math.random()*2-1))/1.035;d[i]=x*4;}for(const [freq,q,scale] of [[420,.55,.22],[1100,.85,.14]]){const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=buffer;n.loop=true;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;g.gain.value=scale;n.connect(filter);filter.connect(g);g.connect(master);n.start();if(freq===1100)this.roar=g;}}await this.ctx.resume();this.enabled=true;return true;}catch{return false;}}
 update(energy:number,active:boolean){if(!this.ctx||!this.gain)return;const t=this.ctx.currentTime;this.gain.gain.setTargetAtTime(this.enabled&&active?this.volume*(.24+.62*energy):0,t,.12);this.roar?.gain.setTargetAtTime(.12+.38*energy,t,.18);}
}
