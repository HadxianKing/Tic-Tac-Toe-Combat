// Favorites are global to this browser, independent of fighter loadouts.
export type FavoriteItem={id:string,label:string,description?:string};
export function favoriteKey(namespace:string,id:string){return namespace+':'+id;}
export function filterTechniques<T extends FavoriteItem>(items:readonly T[],query:string){const tokens=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return items.filter(i=>{const hay=(i.label+' '+i.id.replace(/([a-z])([A-Z])/g,'$1 $2')+' '+(/rear/i.test(i.id)?'right ': /lead/i.test(i.id)?'left ':'')).toLowerCase();return tokens.every(t=>hay.includes(t));});}
const STORAGE='tttc-technique-favorites-v1';
export class FavoriteStore{
 private keys:Set<string>;
 constructor(initial:unknown=[]){this.keys=new Set(Array.isArray(initial)?initial.filter(x=>typeof x==='string'):[]);}
 has(namespace:string,id:string){return this.keys.has(favoriteKey(namespace,id));}
 toggle(namespace:string,id:string){const k=favoriteKey(namespace,id);if(this.keys.has(k))this.keys.delete(k);else this.keys.add(k);return this.keys.has(k);}
 list(){return [...this.keys].sort();}
}
let initial:unknown=[];try{initial=JSON.parse(localStorage.getItem(STORAGE)??'[]')}catch{}
export const favorites=new FavoriteStore(initial);
type Picker={select:HTMLSelectElement,namespace:string,items:FavoriteItem[],empty:FavoriteItem[],button:HTMLButtonElement};
const pickers=new Set<Picker>();
function starred(p:Picker,i:FavoriteItem){return favorites.has(p.namespace,i.id);}
function refresh(p:Picker){
 const value=p.select.value,group=(label:string,items:FavoriteItem[])=>{const g=document.createElement('optgroup');g.label=label;for(const i of items)g.append(new Option((starred(p,i)?'★ ':'')+i.label,i.id));return g;};
 p.select.replaceChildren(...p.empty.map(i=>new Option(i.label,i.id)));
 const fav=p.items.filter(i=>starred(p,i)),other=p.items.filter(i=>!starred(p,i));if(fav.length)p.select.append(group('★ Favorites',fav));if(other.length)p.select.append(group('All other techniques',other));
 p.select.value=value;if(p.select.selectedIndex<0)p.select.selectedIndex=0;
}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(favorites.list()))}catch{}for(const p of pickers){if(p.select.isConnected)refresh(p);else pickers.delete(p);}}
let dialog:HTMLDialogElement|undefined,search:HTMLInputElement,rows:HTMLElement,heading:HTMLElement,active:Picker|undefined,libraryOnly=false;
function ensureDialog(){
 if(dialog)return;dialog=document.createElement('dialog');dialog.className='technique-dialog';dialog.setAttribute('aria-label','Technique library');heading=document.createElement('h3');search=document.createElement('input');search.type='search';search.placeholder='Search techniques';search.setAttribute('aria-label','Search techniques');search.id='techniqueSearch';rows=document.createElement('div');rows.className='technique-results';const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog?.close();search.oninput=render;const note=document.createElement('small');note.textContent='Lead/rear are stance-relative; left/right search aliases assume orthodox stance.';dialog.append(heading,search,note,rows,close);document.body.append(dialog);
}
function render(){
 if(!active)return;const p=active,items=filterTechniques(p.items,search.value),fav=items.filter(i=>starred(p,i)),other=items.filter(i=>!starred(p,i));rows.replaceChildren();
 function row(i:FavoriteItem){const r=document.createElement('div');r.className='technique-row';const label=document.createElement(libraryOnly?'span':'button');label.textContent=i.label;if(i.description){const detail=document.createElement('small');detail.textContent=i.description;detail.style.display='block';label.append(detail);}if(!libraryOnly){(label as HTMLButtonElement).type='button';label.onclick=()=>{p.select.value=i.id;p.select.dispatchEvent(new Event('change',{bubbles:true}));dialog?.close();};}const star=document.createElement('button');star.type='button';star.className='technique-star';star.textContent=starred(p,i)?'★':'☆';star.setAttribute('aria-label',(starred(p,i)?'Remove favorite: ':'Add favorite: ')+i.label);star.setAttribute('aria-pressed',String(starred(p,i)));star.onclick=()=>{favorites.toggle(p.namespace,i.id);persist();render();};r.append(label,star);return r;}
 const section=document.createElement('details');section.open=true;const summary=document.createElement('summary');summary.textContent='★ Favorites ('+fav.length+')';section.append(summary,...fav.map(row));rows.append(section);const title=document.createElement('h4');title.textContent='All other '+(p.namespace==='clip'?'animations':'techniques');rows.append(title,...other.map(row));if(!items.length)rows.append('No matching results.');
}
function open(p:Picker,only=false){ensureDialog();active=p;libraryOnly=only;heading.textContent=p.namespace==='clip'?'Animation favorites':'Technique library';search.value='';render();dialog!.showModal();search.focus();}
export function enhanceTechniqueSelect(select:HTMLSelectElement,namespace='move',descriptions:Record<string,string>={}){
 const items=[...select.options].filter(o=>o.value&&o.value!=='none').map(o=>({id:o.value,label:o.textContent??o.value,description:descriptions[o.value]})),empty=[...select.options].filter(o=>!o.value||o.value==='none').map(o=>({id:o.value,label:o.textContent??''}));const button=document.createElement('button');button.type='button';button.className='technique-browse';button.textContent='★ Browse';button.setAttribute('aria-label','Browse and favorite '+(select.getAttribute('aria-label')??select.id??'techniques'));const p={select,namespace,items,empty,button};pickers.add(p);refresh(p);select.after(button);button.onclick=()=>open(p);return p;
}
export function openTechniqueLibrary(items:FavoriteItem[]){const select=document.createElement('select'),button=document.createElement('button');open({select,namespace:'move',items,empty:[],button},true);}
