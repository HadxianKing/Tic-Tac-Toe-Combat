import {RosterPreview} from './roster-preview';
import type {AvatarOverlay} from './avatar-overlay';
import type {VisualStyle} from './skins';
import {DEFAULT_LOOK,idToLook,lookSteps,lookToId,partValue,randomFighterLook,withPart,saveOverride,sameLook,effectiveId,loadOverrides,type FighterLook} from './custom-look';
import {presetLook,lookBase} from './style-looks';
import {skinById} from './skins';
// BUILD-003/005 (owner 2026-12-31): Customize for any fighter (Hadxian or a style). One part per step (face and build,
// skin, haircut, hair colour, beard, eyes, outfit, colours, gloves, wraps, shoes) with Back and Next, or a tap on any
// step's name; every pick shows at once on the live 3D preview. Random builds a fighter from every part the game has,
// Default puts that fighter's own look back, Save keeps the look on this device for that fighter (and every computer
// opponent picked as it). Close leaves it as it was.
type Env={avatars:AvatarOverlay,visual:()=>VisualStyle};
const $=(id:string)=>document.getElementById(id) as HTMLElement;
let preview:RosterPreview|null=null,look:FighterLook={...DEFAULT_LOOK},step=0,env:Env|null=null,timer=0,faceView=false,base='hadxian',done:((base:string)=>void)|null=null;
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
function show(){
 if(!env)return;clearTimeout(timer);
 // A short pause so quick taps through options build only the last one.
 timer=window.setTimeout(()=>{try{preview??=new RosterPreview($('lookPreviewView'),$('lookPreviewStatus'),env!.avatars);const own=presetLook(base);/* the fighter's own look previews as itself (his sculpt exactly as it plays) */preview.show(own&&sameLook(look,own)?base:lookToId(look),0,env!.visual());if(faceView)preview.face();}catch(e){$('lookPreviewStatus').textContent='3D preview unavailable: '+String(e);}},90);
}
function render(){
 const steps=lookSteps(look);step=Math.max(0,Math.min(steps.length-1,step));const s=steps[step];
 const id=lookToId(look),own=presetLook(base),isOwn=!!own&&sameLook(look,own);$('lookPanel').dataset.lookId=id;$('lookPanel').dataset.previewId=isOwn?base:id;$('lookPanel').dataset.step=String(s.key);$('lookPanel').dataset.base=base;
 $('lookStepLabel').textContent='Step '+(step+1)+' of '+steps.length+' · '+(isOwn?'Default look':'Tap Save look to keep it');
 const nav=$('lookSteps');nav.replaceChildren();
 steps.forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.textContent=x.title;b.className='lookStep'+(i===step?' current':'');b.setAttribute('aria-current',i===step?'step':'false');b.onclick=()=>{step=i;render();};nav.append(b);});
 nav.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'center'});
 $('lookPartTitle').textContent=s.title;const note=$('lookNote');note.textContent=s.note??'';note.hidden=!s.note;
 const box=$('lookOptions'),value=partValue(look,s.key),locked=!!s.note&&(s.key==='eye'||s.key==='shorts'||s.key==='trim');box.replaceChildren();box.setAttribute('aria-label',s.title);
 for(const o of s.options){
  const b=document.createElement('button');b.type='button';b.className='lookOpt'+(o.swatch!==undefined?' swatch':'');b.setAttribute('role','radio');b.setAttribute('aria-checked',String(o.value===value));b.dataset.value=String(o.value);
  if(o.swatch!==undefined){const dot=document.createElement('i');dot.style.background=hex(o.swatch);b.append(dot);b.title=o.label;b.setAttribute('aria-label',o.label);}else b.textContent=o.label;
  b.disabled=locked;b.onclick=()=>{look=withPart(look,s.key,o.value);render();show();};box.append(b);
 }
 $('lookNewFace').hidden=s.key!=='body'||look.body==='king';
 ($('lookPrev') as HTMLButtonElement).disabled=step===0;$('lookNext').textContent=step===steps.length-1?'Save look':'Next ›';
}
export function initLookBuilder(e:Env){
 env=e;const dlg=$('lookPanel') as HTMLDialogElement;
 $('closeLook').onclick=()=>dlg.close();
 $('lookPrev').onclick=()=>{step--;render();};
 $('lookNext').onclick=()=>{if(step>=lookSteps(look).length-1){$('lookSave').click();return;}step++;render();};
 $('lookNewFace').onclick=()=>{look=withPart(look,'seed',(look.seed+1+Math.floor(Math.random()*997))%0x7fffffff);render();show();};
 $('lookRandom').onclick=()=>{look=randomFighterLook(Math.random,base);render();show();};
 $('lookDefault').onclick=()=>{look=presetLook(base)??{...DEFAULT_LOOK,base};render();show();};
 $('lookSave').onclick=()=>{saveOverride(look,presetLook(base));dlg.close();done?.(base);};
 for(const [btn,yaw] of [['lookFront',0],['lookSide',Math.PI/2],['lookBack',Math.PI]] as const)$(btn).onclick=()=>{faceView=false;preview?.angle(yaw);};
 $('lookFace').onclick=()=>{faceView=!!preview?.face();$('lookFace').textContent=faceView?'Whole body':'Face';};
 dlg.addEventListener('close',()=>{clearTimeout(timer);preview?.dispose();preview=null;});
}
/** Opens Customize for the fighter behind `id` (Hadxian, a style, or a generated opponent of a style), starting from
 * its saved edit, or from the look `id` shows. `onSave` gets the fighter that was saved. Returns false for an id that
 * is no fighter (Random). */
export function openLookBuilder(id:string,onSave:(base:string)=>void){
 if(!env)return false;const b=lookBase(id);if(!b)return false;base=b;done=onSave;
 const saved=idToLook(effectiveId(b,loadOverrides()));look=saved&&saved.base===b?saved:presetLook(id)??presetLook(b)!;look={...look,base:b};
 step=0;faceView=false;$('lookFace').textContent='Face';$('lookTitle').textContent='Customize · '+(b==='hadxian'?'Hadxian King':skinById(b).label);
 ($('lookPanel') as HTMLDialogElement).showModal();render();show();return true;
}
/** For the browser checks: the look being edited. */
export const builderLookId=()=>lookToId(look);
