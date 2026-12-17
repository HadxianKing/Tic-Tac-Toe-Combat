import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Build-time game asset, explicitly enabled by the owner-approved preview workflow.
// No standalone GLB is copied into public/. Browser bundles remain inspectable.
const id='virtual:tttc-vanguard-game';
export default defineConfig({plugins:[{name:'tttc-vanguard-game',resolveId(source){if(source===id)return '\0'+id;},load(source){if(source!=='\0'+id)return;const path=process.env.TTTC_VANGUARD_GLB;if(!path)return 'export default null;';const b=readFileSync(path);if(b.length!==2160468||createHash('sha256').update(b).digest('hex')!=='dfb230fc1f942f259dd00281a1186953ad602fc5d69067ce63e24b2aa439736b')throw Error('Unexpected Vanguard game asset');return 'export default '+JSON.stringify(b.toString('base64'))+';';}}],build:{rollupOptions:{input:{game:fileURLToPath(new URL('./index.html',import.meta.url)),characterStudio:fileURLToPath(new URL('./character-studio.html',import.meta.url)),avatarIntake:fileURLToPath(new URL('./avatar-intake.html',import.meta.url))}}}});
