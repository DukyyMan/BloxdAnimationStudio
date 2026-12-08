import {unpackProject} from '../lib/film-project.js';
// Existing scene regressions still inspect the same scene-v4 data. Downloads
// now wrap those scenes (and film/media/script data) in a version-5 project.
export function activeSceneData(file){if(file.version!==5)return file;const p=unpackProject(file);return p.scenes.find(s=>s.id===p.activeSceneId).data;}
