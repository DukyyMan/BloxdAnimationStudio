import {createFilm, validateFilm, id, copy} from './film-timeline.js';
export const FILM_PROJECT_VERSION=5;
export const MAX_PROJECT_BYTES=180*1024*1024;
export const DEFAULT_LIGHT={az:-38,el:42,power:3.1,fill:1.5,color:'#ffe6b9',sky:'#c5d6d3',shadows:true,soft:true,fog:true,renderDist:125,toolLit:false,preset:'golden',keys:[],exposure:1.13,fogColor:null};
export function emptyScene(name='Scene 1') {
  return {format:'bloxd-studio',version:4,editorVersion:'5.2.0',sceneName:name,world:{blocks:[],size:18,seed:42},objects:[],groups:[],images:[],skybox:null,customTextures:{},
    settings:{material:{texture:'',smoothness:null,shininess:null},sky:{enabled:false,color:'#c5d6d3'}},light:copy(DEFAULT_LIGHT),
    camera:{keys:[{time:0,position:[8,6,12],target:[0,1,0],fov:45}],smooth:true,distortion:[],view:{position:[8,6,12],target:[0,1,0],fov:45}},
    audio:{source:'silent',volume:.7,offset:0,loop:false,preview:false,includeVideo:false},timeline:{time:0,duration:8,fps:24,playing:false,loop:false,cameraEnabled:true,interpolation:null},editor:{cameraMode:'first-person',guides:true}};
}
export function sceneEntry(data,name=data.sceneName||'Scene 1') {return {id:id('scene'),name,revision:0,thumbnail:null,script:'',data:copy({...data,sceneName:name})};}
export function wrapProject(scene) {const first=sceneEntry(scene);return {format:'bloxd-studio',version:5,editorVersion:'5.2.0',name:scene.sceneName||'Untitled film',activeSceneId:first.id,scenes:[first],film:createFilm()};}
// A self-contained asset table deduplicates embedded audio/skins/textures and
// imported THREE object graphs across duplicated scenes. No remote URLs are
// fetched by the packer/unpacker. IDs are content hashes with collision checks.
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(36);}
export function packProject(project) {
  const assets=Object.create(null),seen=new Map();
  const intern=(type,value)=>{const key=type+':'+(typeof value==='string'?value:JSON.stringify(value));if(seen.has(key))return {$studioAsset:seen.get(key)};let keyId='asset-'+hash(key),n=0;while(assets[keyId])keyId='asset-'+hash(key)+'-'+(++n);assets[keyId]={type,value};seen.set(key,keyId);return {$studioAsset:keyId};};
  const walk=(v,key='',depth=0)=>{if(depth>70)throw new Error('Project data is too deeply nested.');if(typeof v==='string'&&v.startsWith('data:')&&v.length>256)return intern('data',v);if(key==='object'&&v?.metadata&&v?.object)return intern('three-object',v);if(Array.isArray(v))return v.map(x=>walk(x,'',depth+1));if(v&&typeof v==='object'){const out={};for(const [k,x] of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))throw new Error('Unsafe project key.');out[k]=walk(x,k,depth+1);}return out;}return v;};
  return {...walk(project),assets};
}
export function unpackProject(input) {
  const table=input.assets||{},budget={chars:0};if(typeof table!=='object'||Array.isArray(table)||Object.keys(table).length>5000)throw new Error('Invalid project asset table.');
  for(const a of Object.values(table)){if(!a||!['data','three-object'].includes(a.type))throw new Error('Unknown project asset type.');if(a.type==='data'&&(typeof a.value!=='string'||!a.value.startsWith('data:')))throw new Error('Invalid embedded asset.');}
  const walk=(v,depth=0,refs=new Set())=>{if(depth>70)throw new Error('Project data is too deeply nested.');if(typeof v==='string'){budget.chars+=v.length;if(budget.chars>600e6)throw new Error('Expanded project is too large.');return v;}if(Array.isArray(v))return v.map(x=>walk(x,depth+1,refs));if(v&&typeof v==='object'){if(Object.hasOwn(v,'$studioAsset')){const key=v.$studioAsset;if(typeof key!=='string'||!Object.hasOwn(table,key)||Object.keys(v).length!==1||refs.has(key))throw new Error('Missing, invalid or circular asset reference.');return walk(table[key].value,depth+1,new Set([...refs,key]));}const out={};for(const [k,x] of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))throw new Error('Unsafe project key.');out[k]=walk(x,depth+1,refs);}return out;}return v;};
  const {assets,...rest}=input;return walk(rest);
}
export function migrateFilmProject(input,validateScene) {
  if(input?.format!=='bloxd-studio')throw new Error('Not a Bloxd Studio project.');
  if(input.version!==5)return wrapProject(validateScene(input));
  const p=unpackProject(input);if(!Array.isArray(p.scenes)||!p.scenes.length||p.scenes.length>100)throw new Error('A project needs 1–100 scenes.');
  if(typeof p.name!=='string'||p.name.length>100)throw new Error('Invalid project name.');const ids=new Set();let objects=0,cells=0;
  for(const s of p.scenes){
    if(!s||typeof s.id!=='string'||!s.id||s.id.length>100||ids.has(s.id))throw new Error('Invalid / duplicate scene ID.');ids.add(s.id);
    if(typeof s.name!=='string'||!s.name.trim()||s.name.length>80)throw new Error('Invalid scene name.');
    if(s.thumbnail!=null&&(typeof s.thumbnail!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(s.thumbnail)||s.thumbnail.length>1e6))throw new Error('Invalid scene thumbnail.');
    if(typeof s.script!=='string'||s.script.length>64000)throw new Error('Scene scripts are limited to 64,000 characters.');
    if(![1,2,3,4].includes(s.data?.version))throw new Error('A scene must contain legacy scene data, not another project.');s.data=validateScene(s.data);s.data.sceneName=s.name;s.revision=Number.isSafeInteger(s.revision)&&s.revision>=0?s.revision:0;
    objects+=s.data.objects.length;cells+=s.data.world.blocks.length;
  }
  if(objects>10000||cells>3000000)throw new Error('Project exceeds the 10,000-object / 3,000,000-cell safety limit.');
  if(!ids.has(p.activeSceneId))throw new Error('The active scene does not exist.');p.film=validateFilm(p.film,p.scenes);p.editorVersion='5.2.0';return p;
}
/** Plain-data project owner. Scene load is delegated to the existing studio.
 * Inactive scenes do not own WebGL contexts. A failed switch is rolled back by
 * the bridge before activeSceneId is committed. */
export class SceneProject {
  constructor(bridge){this.bridge=bridge;this.project=wrapProject(bridge.capture());this.busy=false;this.listeners=new Set();}
  get active(){return this.project.scenes.find(s=>s.id===this.project.activeSceneId);}
  emit(){for(const f of this.listeners)f();}
  sync(){const a=this.active;if(!a)return;const data=this.bridge.capture();const script=this.bridge.script?.()??a.script;if(JSON.stringify(data)!==JSON.stringify(a.data)||script!==a.script){a.data=copy(data);a.name=data.sceneName;a.script=script;a.revision++;}return a;}
  snapshot(){this.sync();return packProject(this.project);}
  async switchTo(sceneId){
    if(this.busy)throw new Error('A scene is already loading.');if(this.bridge.blocked?.())throw new Error('Finish the import / export before switching scenes.');
    if(sceneId===this.project.activeSceneId)return;const target=this.project.scenes.find(s=>s.id===sceneId);if(!target)throw new Error('Scene not found.');
    this.bridge.prepare?.();this.sync();const prior=this.active;this.busy=true;
    try{await this.bridge.load(copy(target.data));this.project.activeSceneId=sceneId;this.bridge.setScript?.(target.script);this.bridge.changed();}
    catch(e){this.project.activeSceneId=prior.id;await this.bridge.load(copy(prior.data));this.bridge.setScript?.(prior.script);throw e;}
    finally{this.busy=false;this.emit();}
  }
  async add(duplicateId=null){
    if(this.busy||this.bridge.blocked?.())throw new Error('Finish the current load, import or export first.');if(duplicateId&&!this.project.scenes.some(s=>s.id===duplicateId))throw new Error('Scene not found.');
    if(this.project.scenes.length>=100)throw new Error('A project supports at most 100 scenes.');this.bridge.prepare?.();this.sync();
    const old=this.project.scenes.find(s=>s.id===duplicateId);let n=1;while(this.project.scenes.some(s=>s.name==='Scene '+n))n++;
    const e=sceneEntry(old?old.data:emptyScene('Scene '+n),old?(old.name+' copy').slice(0,80):'Scene '+n);if(old){e.script=old.script;e.thumbnail=old.thumbnail;}
    this.project.scenes.push(e);try{await this.switchTo(e.id);}catch(err){this.project.scenes=this.project.scenes.filter(s=>s!==e);throw err;}this.bridge.changed();this.emit();return e;
  }
  async remove(sceneId){
    if(this.busy||this.bridge.blocked?.())throw new Error('Finish the current load, import or export first.');if(!this.project.scenes.some(s=>s.id===sceneId))throw new Error('Scene not found.');
    if(this.project.scenes.length===1)throw new Error('Keep at least one scene.');const used=this.project.film.clips.filter(c=>c.kind==='scene'&&c.sourceId===sceneId).length;
    if(used)throw new Error('This scene is used by '+used+' film clip(s). Remove those clips first; deleting a source never silently damages your film.');
    if(sceneId===this.project.activeSceneId)await this.switchTo(this.project.scenes.find(s=>s.id!==sceneId).id);
    this.project.scenes=this.project.scenes.filter(s=>s.id!==sceneId);this.bridge.changed();this.emit();
  }
  rename(sceneId,name){if(this.busy)throw new Error('A scene is loading.');name=String(name).trim().slice(0,80);if(!name)throw new Error('Enter a scene name.');const s=this.project.scenes.find(s=>s.id===sceneId);if(!s)throw new Error('Scene not found.');s.name=s.data.sceneName=name;if(s===this.active)this.bridge.rename(name);this.bridge.changed();this.emit();}
  reorder(sceneId,delta){if(this.busy)throw new Error('A scene is loading.');const list=this.project.scenes,i=list.findIndex(s=>s.id===sceneId),j=i+delta;if(i<0||j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];this.bridge.changed();this.emit();}
  async replace(input,validateScene){
    if(this.busy)throw new Error('A scene is loading.');const next=migrateFilmProject(input,validateScene);this.sync();const before=this.project;this.busy=true;
    try{await this.bridge.load(copy(next.scenes.find(s=>s.id===next.activeSceneId).data));this.project=next;this.bridge.setScript?.(this.active.script);}
    catch(e){this.project=before;const prior=before.scenes.find(s=>s.id===before.activeSceneId);await this.bridge.load(copy(prior.data));this.bridge.setScript?.(prior.script);throw e;}finally{this.busy=false;this.emit();}
  }
}
