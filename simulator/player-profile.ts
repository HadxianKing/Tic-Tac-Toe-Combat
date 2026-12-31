// NAME-001..003 (owner 2026-12-31): the player's own fighter ("You") carries a first name, a last name and a
// fight name. The default is Hadxian "The Almighty" King. The profile is saved on this device and kept as a
// small versioned record so online play can later send it as is (onlinePayload) and check it on the server
// with the same rules (cleanProfile is pure: no DOM, no storage).
export type PlayerProfile={v:1;first:string;last:string;fight:string};
export const PROFILE_KEY='tttc-player-profile-v1';
export const NAME_LIMITS={first:20,last:20,fight:24} as const;
export const DEFAULT_PROFILE:PlayerProfile=Object.freeze({v:1,first:'Hadxian',last:'King',fight:'The Almighty'}) as PlayerProfile;
type Part=keyof typeof NAME_LIMITS;
const PART_LABEL:Record<Part,string>={first:'First name',last:'Last name',fight:'Fight name'};
// Letters and marks of any language, digits, spaces, apostrophes, hyphens and full stops. Everything else
// (quotes, angle brackets, emoji, control and invisible characters) is dropped, so a name is always plain
// text that is safe to show anywhere and cannot pretend to be another name with hidden characters.
export function cleanName(raw:unknown,max:number):string{
 const s=String(raw??'').normalize('NFC').replace(/[\u2018\u2019\u02bc]/g,"'").replace(/[\u2010-\u2014]/g,'-')
  .replace(/[^\p{L}\p{M}\p{N} '.\-]/gu,' ').replace(/\s+/g,' ').replace(/([' .\-])\1+/g,'$1').trim();
 return Array.from(s).slice(0,max).join('').trim();
}
const hasLetter=(s:string)=>/\p{L}/u.test(s);
// NAME-004 (owner 2026-12-31): Online play shows names to other people, so offensive names are refused: swear words
// and slurs, also when spaced out (f u c k), joined to other words (fuckface), stretched (fuuuck) or written with
// look-alike digits and symbols (fvck, sh1t, $hit). Short words that are also parts of real names (ass, dick, cum)
// are refused only as whole words or with an insulting ending (dickhead). Taken names are fine: names need not be unique.
const LEET:Record<string,string>={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b','9':'g','@':'a','$':'s','!':'i','|':'i','+':'t','€':'e','£':'l'};
// Anywhere in a name, spaces and marks removed.
const BANNED=['fuck','fuk','fck','fvck','phuck','fuq','shit','sh1t','cunt','kunt','nigger','nigga','niggr','faggot','fagot','bitch','biatch','whore','slut','motherf','mofo','cocksuck','dickhead','asshole','arsehole','bastard','retard','pussy','dildo','jizz','porn','wanker','twat','kike','chink','wetback','tranny','spastic','hitler','rapist','molest','paedo','incest','bollock','blowjob','handjob','clit','vagina','penis','scrotum','testicle','buttplug','skank','cuck'];
// Real words and names that contain one of the above.
const SAFE=['scunthorpe','shiitake','shitake','matsushita','yamashita','kinoshita','therapist','penistone','cocktail','peacock','hancock','titan'];
// Only as a whole word, or with an insulting ending.
const WORDS=['ass','arse','dick','cock','cum','fag','spic','tit','tits','wank','piss','rape','homo','dyke','gook','jap','hoe','fanny','knob','prick','turd','crap','damn','hell','sex','kys','anal','pedo','nazi','coon'];
const ENDINGS=['','s','head','face','hole','bag','wad','sucker','licker','lord','boy','breath','weed','stain','wipe'];
const plain=(s:string)=>Array.from(s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase(),c=>LEET[c]??c).join('');
const squeeze=(s:string,max:number)=>s.replace(/(.)\1+/g,(m,c)=>c.repeat(Math.min(m.length,max)));
export function isOffensiveName(raw:string):boolean{
 const words=plain(raw).split(/[^a-z]+/).filter(Boolean);let joined=words.join('');if(!joined)return false;
 for(const w of SAFE)joined=joined.split(w).join('-');
 const forms=new Set([joined,squeeze(joined,2),squeeze(joined,1)]);
 for(const w of BANNED){const doubled=/(.)\1/.test(w);for(const f of forms)if((doubled?f!==squeeze(joined,1):true)&&f.includes(w))return true;}
 const pieces=new Set([...words,...words.map(w=>squeeze(w,2)),...words.map(w=>squeeze(w,1)),joined,squeeze(joined,1)]);
 for(const p of pieces)for(const w of WORDS)for(const e of ENDINGS)if(p===w+e&&(e!==''||w.length>2||words.length===1||p.length===w.length))return true;
 return false;
}
export const OFFENSIVE_NAME_MESSAGE='That name isn\'t allowed here. Please pick another name.';
// Cleans every part and says what is wrong. A first name is required; last name and fight name are optional,
// but any part that is given needs at least one letter.
export function cleanProfile(input:Partial<Record<Part,unknown>>|null|undefined):{profile:PlayerProfile;errors:string[]}{
 const p:PlayerProfile={v:1,first:cleanName(input?.first,NAME_LIMITS.first),last:cleanName(input?.last,NAME_LIMITS.last),fight:cleanName(input?.fight,NAME_LIMITS.fight)};
 const errors:string[]=[];if(!p.first)errors.push('Add a first name.');
 for(const k of ['first','last','fight'] as Part[])if(p[k]&&!hasLetter(p[k]))errors.push(PART_LABEL[k]+' needs at least one letter.');
 if(isOffensiveName(p.first)||isOffensiveName(p.last)||isOffensiveName(p.fight))errors.push(OFFENSIVE_NAME_MESSAGE);
 return {profile:p,errors};
}
// Hadxian "The Almighty" King; without a fight name, Hadxian King.
export function displayName(p:PlayerProfile=DEFAULT_PROFILE):string{return [p.first,p.fight?'"'+p.fight+'"':'',p.last].filter(Boolean).join(' ');}
// For tight spots such as the life bar: the fight name, or the first name when there is none.
export function shortName(p:PlayerProfile=DEFAULT_PROFILE):string{return p.fight||p.first;}
// What online play will send for the "you" fighter: only the cleaned parts and the version.
export function onlinePayload(p:PlayerProfile):PlayerProfile{const c=cleanProfile(p).profile;return {v:1,first:c.first,last:c.last,fight:c.fight};}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const store=():Store|null=>{try{return globalThis.localStorage??null;}catch{return null;}};
export function loadProfile(s:Store|null=store()):PlayerProfile{
 try{const raw=s?.getItem(PROFILE_KEY);if(!raw)return {...DEFAULT_PROFILE};const {profile,errors}=cleanProfile(JSON.parse(raw));return errors.length?{...DEFAULT_PROFILE}:profile;}catch{return {...DEFAULT_PROFILE};}
}
export function saveProfile(input:Partial<Record<Part,unknown>>,s:Store|null=store()):{profile:PlayerProfile;errors:string[]}{
 const r=cleanProfile(input);if(!r.errors.length){try{s?.setItem(PROFILE_KEY,JSON.stringify(r.profile));}catch{}}return r;
}
export function resetProfile(s:Store|null=store()):PlayerProfile{try{s?.removeItem(PROFILE_KEY);}catch{}return {...DEFAULT_PROFILE};}
