// Regenerate the offline JSON plan schema from the same validator as scripts.
// The historical filename is retained for compatibility, not a cloud API.
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const modulePath=new URL('../../node_modules/.studio-command-schema.mjs',import.meta.url);
await build({stdin:{contents:"export {PLAN_SCHEMA} from './lib/ai-commands.js';",resolveDir:root},bundle:true,platform:'node',format:'esm',alias:{three:fileURLToPath(new URL('../../vendor/three.module.js',import.meta.url))},outfile:fileURLToPath(modulePath),logLevel:'silent'});
const {PLAN_SCHEMA}=await import(modulePath.href);
const content=JSON.stringify(PLAN_SCHEMA,null,2)+'\n',file=new URL('../../gemini-command-schema.json',import.meta.url);
if(process.argv.includes('--check')){if(await readFile(file,'utf8')!==content)throw Error('Stale offline command schema. Run node tools/script/schema.mjs.');}
else await writeFile(file,content);
