// QA utilities only: not bundled into the application. Prefer explicit paths,
// then optional npm-installed binaries, then normal system ffmpeg/ffprobe.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function binary(name){
  if(process.env[name.toUpperCase()+'_PATH'])return process.env[name.toUpperCase()+'_PATH'];
  const candidate=path.join(root,'node_modules','@'+name+'-installer',process.platform+'-'+process.arch,name+(process.platform==='win32'?'.exe':''));
  return fs.existsSync(candidate)?candidate:name;
}
export const ffmpeg=binary('ffmpeg'),ffprobe=binary('ffprobe');
