// Lets the golden scripts load the web game's motion files in Node: celebrations.ts asks
// Vite for its base URL (import.meta.env.BASE_URL), which Node lacks, so this hook hands
// it a stand-in address that the scripts serve from simulator/public. Nothing else changes.
// Use:  node --import tsx --import ../unreal/tools/node-hooks.mjs ../unreal/tools/<script>.mts
import {register} from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.endsWith('/celebrations.ts') && r.source != null) {
    const src = (typeof r.source === 'string' ? r.source : new TextDecoder().decode(r.source)).replaceAll('import.meta.env.BASE_URL', '"http://motions.local/"');
    return {...r, source: src};
  }
  return r;
}`));
