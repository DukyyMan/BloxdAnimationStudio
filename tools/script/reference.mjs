// Generate the offline reference and completions from the author documentation
// and actual interpreter adapter registrations, rather than a second API list.
import {readFile,writeFile} from 'node:fs/promises';
import {parse} from 'acorn';
const doc=await readFile(new URL('../../CODE-EDITOR.md',import.meta.url),'utf8');
const adapter=await readFile(new URL('../../lib/code-studio.js',import.meta.url),'utf8');
const ast=parse(adapter,{ecmaVersion:'latest',sourceType:'module'});
function registration(fn,id){const body=ast.body.map(n=>n.declaration||n).find(n=>n.id?.name===fn).body.body;return body.flatMap(n=>n.declarations||[]).find(d=>d.id.name===id).init.arguments[0].properties;}
const api=Object.fromEntries(registration('compileScript','api').map(group=>[group.key.name,group.value.arguments[0].properties.map(method=>({name:method.key.name,arity:method.value.arguments[0].value}))]));
const builders=registration('meshGroup','g').filter(p=>p.value.type==='CallExpression').map(p=>({name:p.key.name,arity:p.value.arguments[0].value}));
for(const [file,source] of [
 ['script-reference.js','// Generated from CODE-EDITOR.md by tools/script/reference.mjs.\nexport const SCRIPT_REFERENCE='+JSON.stringify(doc.trim())+';\n'],
 ['script-api-index.js','// Generated from actual code-studio.js registrations. Do not edit manually.\nexport const SCRIPT_API_INDEX='+JSON.stringify(api,null,2)+';\nexport const MESH_API_INDEX='+JSON.stringify(builders,null,2)+';\n']
]){const path=new URL('../../lib/'+file,import.meta.url);if(process.argv.includes('--check')){if(await readFile(path,'utf8')!==source)throw Error('Stale scripting reference/index. Run node tools/script/reference.mjs.');}else await writeFile(path,source);}
