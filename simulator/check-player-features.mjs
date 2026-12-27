// Reads PLAYER-FEATURES.md and fails if any check it names is missing: a lab test
// phrase that no test name contains, a browser-test phrase that is gone, or a page
// control id that index.html no longer has. Runs before every `npm test`.
import fs from 'node:fs';
const here=new URL('.',import.meta.url),read=f=>fs.readFileSync(new URL(f,here),'utf8');
const list=read('PLAYER-FEATURES.md'),lab=read('lab.test.ts'),browser=read('browser-test.mjs'),html=read('index.html');
const testNames=[...lab.matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)].map(m=>m[1].replace(/\\'/g,"'"));
const rows=list.split('\n').filter(l=>/^\| PF-\d+ \|/.test(l));
const problems=[];let checks=0;
for(const row of rows){const cells=row.split('|').map(c=>c.trim()),id=cells[1],what=cells[4];
 if(!what)problems.push(id+': no check listed');
 for(const raw of what.split(';').map(s=>s.trim()).filter(Boolean)){checks++;
  const [kind,...rest]=raw.split(':'),value=rest.join(':').trim();
  if(kind==='lab'){if(!testNames.some(n=>n.includes(value)))problems.push(`${id}: no lab test name contains "${value}"`);}
  else if(kind==='browser'){if(!browser.includes(value))problems.push(`${id}: browser test no longer has "${value}"`);}
  else if(kind==='ui'){if(!new RegExp(`id="${value}"`).test(html))problems.push(`${id}: page has no control id="${value}"`);}
  else if(kind!=='manual')problems.push(`${id}: unknown check kind "${raw}"`);
 }
}
const ids=rows.map(r=>r.split('|')[1].trim());const dup=ids.filter((x,i)=>ids.indexOf(x)!==i);if(dup.length)problems.push('Duplicate IDs: '+dup.join(', '));
if(rows.length<50)problems.push('The list has only '+rows.length+' rows; rows may not be deleted to make the build pass.');
if(problems.length){console.error('Player feature check FAILED:\n - '+problems.join('\n - '));process.exit(1);}
console.log(`Player feature check OK: ${rows.length} features, ${checks} checks present.`);
