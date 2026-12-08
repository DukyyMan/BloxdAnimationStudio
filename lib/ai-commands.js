import {MATERIAL_FIELDS,checkAppearance,checkLight,checkSky,checkGlobalMaterial,checkTexture} from './script-config.js';
import { JOINTS, neutralPose, presetPose, copyPose } from './character.js';
import { samplePose, sampleTransform, putKey, KEY_EPS } from './tracks.js';
import { plainState, mergeEdit, keyFromState, stateFromKey } from './key-edit.js';

const clone=v=>JSON.parse(JSON.stringify(v)),deg=v=>v*Math.PI/180,rad=v=>v*180/Math.PI;
const POSES=['idle','walk','run','wave','mine','jump','sit','tpose'];
const KINDS=['character','tool','block','tree','rock','lamp','mesh','point-light','spot-light'];
export const EASES=['linear','smooth','in','out','inout','step','bezier','spline','hold'];
const BIOMES={plains:{surface:'grass',fill:'dirt',amp:2.5,freq:.16,base:-1},desert:{surface:'sand',fill:'sand',amp:2,freq:.12,base:0},forest:{surface:'grass',fill:'dirt',amp:3,freq:.2,base:0},snow:{surface:'snow',fill:'dirt',amp:4,freq:.14,base:0},mountain:{surface:'stone',fill:'stone',amp:9,freq:.1,base:-2},canyon:{surface:'sand',fill:'stone',amp:6,freq:.08,base:-2},islands:{surface:'grass',fill:'dirt',amp:3,freq:.16,base:-3,island:true}};
export const AI_LIMITS={commands:180,createdObjects:80,terrainWrites:12000,terrainCells:50000,keys:6000,objects:1000,responseChars:200000};
const FIELDS={
 duration:['seconds','loop'],terrain_fill:['from','to','block','hollow'],terrain_height:['center','size','baseY','height','variation','seed','block'],clear_terrain:[],
 add:['id','name','kind','position','rotation','scale','block','asset','tool','autumn','grounded','parts','material','skin','appearance','light','visibility'],extract_block:['id','position','name'],remove:['id'],rename:['id','name'],
 transform:['id','position','rotation','scale','visibility'],equip:['id','asset'],pose:['id','preset','joints','bodyLift','held'],
 terrain_generate:['width','depth','center','biome','seed','amplitude','frequency','island','decorate','surfaceBlock'],terrain_remove:['x','y','z'],
 mesh:['id','name','position','rotation','scale','grounded','parts','material'],material:['id','color','roughness','metalness','opacity','emissive','emissiveIntensity','texture','flatShading','transparent','wireframe','specularIntensity'],
 attach:['id','parent','part','position','rotation','scale'],detach:['id'],sun:['keys'],fps:['fps'],interpolation:['ease'],seek:['time'],
 animate:['id','replace','keys','rotationMode'],motion:['id','preset','start','end','from','to','rotation','speed','grounded','rotationMode'],camera:['replace','smooth','keys'],
 scene_name:['name'],appearance:['id','appearance'],object_light:['id','light'],group:['id','name','members'],ungroup:['id'],sky_settings:['value'],global_material:['value'],rotation_mode:['id','rotationMode'],loop:['loop'],camera_settings:['smooth','enabled','distortion'],
 lighting:['preset','azimuth','elevation','intensity','ambient','color','sky','shadows','soft','fog','toolLighting','exposure','fogColor'],clear_animation:['id']
};
export const COMMAND_HELP=[
 ['scene_name','Rename the active scene.'],['appearance','Configure Bob tint, armor and a local skin image.'],['object_light','Configure an existing point, spot, lamp or emitter light.'],['group','Create a persistent named selection group.'],['ungroup','Remove group metadata, not its members.'],['sky_settings','Set the custom sky-color override.'],['global_material','Set global material overrides.'],['rotation_mode','Choose shortest or spins root rotation sampling.'],['loop','Set scene loop.'],['camera_settings','Set camera smoothing, enabled state and lens distortion keys.'],['seek','Set the playhead in seconds.'],
 ['duration','Set a 2–7,200 second clip and optional loop.'],['terrain_fill','Place / replace / erase a box of grid cells; optionally hollow.'],
 ['terrain_height','Build seeded, grass-topped rolling terrain.'],['clear_terrain','Remove the voxel terrain; keep independent scene objects.'],
 ['add','Add a character, item, editable block, tree, rock or lamp.'],['extract_block','Make one terrain cell an individually animatable object.'],
 ['transform','Move, rotate or scale an object, rebasing its existing motion.'],['pose','Pose joints / body lift / held item; preserve unedited motion.'],
 ['equip','Choose a character’s held item.'],['motion','Bake walking, running, waving, mining, jumping or idle motion.'],
 ['animate','Author exact object / pose / held-item keyframes.'],['camera','Create or extend a travelling camera track.'],
 ['lighting','Change sun direction, strength, sky, shadows and mood.'],['clear_animation','Clear a selected object, camera, or all animation tracks.'],
 ['rename','Rename an object.'],['remove','Remove an object from the scene.'],
 ['terrain_generate','Procedurally generate a biome terrain (plains, desert, forest, snow, mountain, canyon, islands).'],['terrain_remove','Remove one terrain cell.'],
 ['mesh','Build a custom mesh from box / sphere / cylinder / cone / plane parts with per-part materials.'],['material','Set color, roughness, metalness, opacity or emissive on an object.'],
 ['attach','Attach an object to another object or a character joint (hand, head, ...).'],['detach','Detach an attached object.'],
 ['sun','Animate the sun over time with keyed azimuth, elevation, intensity and color.'],['fps','Set the project frame rate (1–120).'],['interpolation','Set the default easing for subsequently keyed animation.']
];
const vector={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const transform={type:'object',properties:{position:vector,rotation:vector,scale:vector},additionalProperties:false};
const joints={type:'array',maxItems:10,items:{type:'object',properties:{joint:{type:'string',enum:Object.keys(JOINTS)},rotation:vector,position:vector,scale:vector},required:['joint'],additionalProperties:false}};
const keySchema={type:'object',properties:{time:{type:'number'},position:vector,rotation:vector,scale:vector,preset:{type:'string',enum:POSES},joints,bodyLift:{type:'number'},held:transform,target:vector,fov:{type:'number'},quaternion:{type:'array',items:{type:'number'},minItems:4,maxItems:4},ease:{type:'string',enum:EASES}},required:['time'],additionalProperties:false};
export const PLAN_SCHEMA={type:'object',properties:{title:{type:'string'},summary:{type:'string'},commands:{type:'array',maxItems:AI_LIMITS.commands,items:{type:'object',properties:{
 op:{type:'string',enum:Object.keys(FIELDS)},id:{type:'string'},name:{type:'string'},kind:{type:'string',enum:KINDS},seconds:{type:'number'},loop:{type:'boolean'},
 from:vector,to:vector,position:vector,rotation:vector,scale:vector,block:{type:'string'},hollow:{type:'boolean'},
 center:{type:'array',items:{type:'number'},minItems:2,maxItems:2},size:{type:'array',items:{type:'integer'},minItems:2,maxItems:2},baseY:{type:'integer'},height:{type:'integer'},variation:{type:'number'},seed:{type:'integer'},
 asset:{type:'string'},tool:{type:'string'},autumn:{type:'boolean'},grounded:{type:'boolean'},preset:{type:'string'},joints,bodyLift:{type:'number'},held:transform,
 rotationMode:{type:'string',enum:['shortest','spins']},replace:{type:'boolean'},keys:{type:'array',maxItems:120,items:keySchema},start:{type:'number'},end:{type:'number'},speed:{type:'number'},smooth:{type:'boolean'},
 azimuth:{type:'number'},elevation:{type:'number'},intensity:{type:'number'},ambient:{type:'number'},color:{type:'string'},sky:{type:'string'},shadows:{type:'boolean'},soft:{type:'boolean'},fog:{type:'boolean'},toolLighting:{type:'boolean'},
 width:{type:'integer'},depth:{type:'integer'},biome:{type:'string'},amplitude:{type:'number'},frequency:{type:'number'},island:{type:'boolean'},decorate:{type:'boolean'},surfaceBlock:{type:'string'},x:{type:'integer'},y:{type:'integer'},z:{type:'integer'},
 parts:{type:'array',maxItems:64,items:{type:'object'}},material:{type:'object'},parent:{type:'string'},part:{type:'string'},visibility:{type:'boolean'},fps:{type:'integer'},ease:{type:'string',enum:EASES},exposure:{type:'number'},fogColor:{type:'string'},time:{type:'number'}
 },required:['op'],additionalProperties:false}}},required:['title','summary','commands'],additionalProperties:false};


// A discriminated command union helps command plans omit irrelevant fields and supply
// each command's required arguments. The independent validator remains authoritative.
const commandProperties=PLAN_SCHEMA.properties.commands.items.properties;
Object.assign(commandProperties,{appearance:{type:'object'},light:{type:'object'},members:{type:'array',items:{type:'string'}},value:{type:'object'},enabled:{type:'boolean'},distortion:{type:'array',items:{type:'object'}},specularIntensity:{type:'number'},skin:{type:'string'},roughness:{type:'number'},metalness:{type:'number'},opacity:{type:'number'},emissive:{type:'string'},emissiveIntensity:{type:'number'},texture:{type:'string'},flatShading:{type:'boolean'},transparent:{type:'boolean'},wireframe:{type:'boolean'}});
const requiredArguments={scene_name:['name'],appearance:['id','appearance'],object_light:['id','light'],group:['id','name','members'],ungroup:['id'],sky_settings:['value'],global_material:['value'],rotation_mode:['id','rotationMode'],loop:['loop'],camera_settings:[],duration:['seconds'],terrain_fill:['from','to','block'],terrain_height:['center','size'],clear_terrain:[],add:['id','kind','position'],extract_block:['id','position'],remove:['id'],rename:['id','name'],transform:['id'],equip:['id','asset'],pose:['id'],animate:['id','keys'],motion:['id','preset','start','end'],camera:['keys'],lighting:[],clear_animation:['id'],terrain_generate:[],terrain_remove:['x','y','z'],mesh:['id','parts'],material:['id'],attach:['id','parent'],detach:['id'],sun:['keys'],fps:['fps'],interpolation:['ease'],seek:['time']};
PLAN_SCHEMA.properties.commands.items={anyOf:Object.entries(FIELDS).map(([op,names])=>{
 const properties={op:{type:'string',enum:[op]},...Object.fromEntries(names.map(name=>[name,commandProperties[name]]))};
 if(op==='terrain_fill'){properties.from={...vector,items:{type:'integer'}};properties.to={...vector,items:{type:'integer'}};}
 if(op==='extract_block')properties.position={...vector,items:{type:'integer'}};
 if(op==='terrain_height')properties.center={type:'array',items:{type:'integer'},minItems:2,maxItems:2};
 if(op==='sun')properties.keys={type:'array',minItems:1,maxItems:120,items:{type:'object',properties:{time:{type:'number'},azimuth:{type:'number'},elevation:{type:'number'},intensity:{type:'number'},color:{type:'string'}},required:['time'],additionalProperties:false}};
 if(properties.appearance)properties.appearance={type:'object',properties:{tint:{type:'string',enum:['default','ember','frost','moss']},armor:{type:'object',properties:Object.fromEntries(['helmet','chestplate','leggings','boots'].map(k=>[k,{type:['string','null'],enum:['leather','iron','gold','diamond','netherite',null]}])),additionalProperties:false},skinAsset:{type:['string','null']}},additionalProperties:false};
 if(properties.light)properties.light={type:'object',properties:{enabled:{type:'boolean'},kind:{type:'string',enum:['point','spot']},color:{type:'string'},intensity:{type:'number'},range:{type:'number'},flicker:{type:'number'},angle:{type:'number'},soft:{type:'number'},decay:{type:'number'},position:vector},additionalProperties:false};
 if(op==='pose'||op==='motion')properties.preset={type:'string',enum:POSES};
 if(op==='lighting')properties.preset={type:'string',enum:['day','golden','night','studio','sunrise','sunset','moonlight','cinematic']};
 if(op==='animate'||op==='camera'){const camera=op==='camera',allowed=camera?['time','position','target','fov','quaternion','ease']:['time','position','rotation','scale','preset','joints','bodyLift','held','ease'];properties.keys={type:'array',minItems:1,maxItems:120,items:{type:'object',properties:Object.fromEntries(allowed.map(name=>[name,keySchema.properties[name]])),required:camera?['time','position','target']:['time'],additionalProperties:false}};}
 return{type:'object',properties,required:['op',...requiredArguments[op]],additionalProperties:false};
})};

function object(v,label){if(!v||typeof v!=='object'||Array.isArray(v))throw new Error(label+' must be an object.');}
function fields(v,allowed,label){object(v,label);for(const k of Object.keys(v))if(!allowed.includes(k))throw new Error(label+': unsupported field '+k+'.');}
function num(v,a,b,label){if(typeof v!=='number'||!Number.isFinite(v)||v<a||v>b)throw new Error(label+' must be a number from '+a+' to '+b+'.');return v;}
function integer(v,a,b,label){num(v,a,b,label);if(!Number.isInteger(v))throw new Error(label+' must be an integer.');return v;}
function vec(v,a,b,label,ints=false,n=3){if(!Array.isArray(v)||v.length!==n)throw new Error(label+' needs '+n+' coordinates.');return v.map(x=>(ints?integer:num)(x,a,b,label));}
function bool(v,label){if(typeof v!=='boolean')throw new Error(label+' must be true or false.');return v;}
function text(v,max,label){if(typeof v!=='string'||!v.trim()||v.length>max)throw new Error(label+' must contain 1–'+max+' characters.');return v.trim();}
function ident(v){text(v,48,'Object id');if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(v)||['constructor','prototype','__proto__','camera','all'].includes(v))throw new Error('Use a simple, unique object id (not a reserved word).');return v;}
function choice(v,values,label){if(!values.includes(v))throw new Error('Unknown '+label+': '+String(v).slice(0,60)+'.'+(values.length<=12?' Supported: '+values.join(', ')+'.':''));return v;}
const keysOf=r=>r.character?r.character.keys:r.keys;
const setKeys=(r,keys)=>{if(r.character)r.character.keys=keys;else r.keys=keys;};
function stateOf(r){return{transform:clone(r.transform),pose:r.character?copyPose(r.character.pose):null,held:r.character?.held?clone(r.character.held):null};}
function sample(r,time){const k=r.character?samplePose(keysOf(r),time,r.rotationMode):sampleTransform(keysOf(r),time,r.rotationMode);if(!k)return r.draft?plainState(r.draft.original):stateOf(r);const s=stateFromKey(k,!!r.character);if(r.character&&!s.held)s.held=r.character.held?clone(r.character.held):null;return s;}
function store(r,s){r.transform=clone(s.transform);if(r.character){r.character.pose=copyPose(s.pose);r.character.held=s.held?clone(s.held):null;}}
function defaultHeld(){return{position:[0,0,0],rotation:[0,-.18,1.35],scale:[1,1,1]};}
function ensureZero(r,initial){const ks=keysOf(r);if(ks.length&&ks[0].time>KEY_EPS)putKey(ks,keyFromState(initial,0,!!r.character));}
function patchTransform(t,c){if(c.position!==undefined)t.position=vec(c.position,-50,50,'Position');if(c.rotation!==undefined)t.rotation=vec(c.rotation,-7200,7200,'Rotation degrees').map(deg);if(c.scale!==undefined)t.scale=vec(c.scale,.05,10,'Scale');}
function patchState(r,base,c){
 const s=clone(base);patchTransform(s.transform,c);
 if(c.preset!==undefined||c.joints!==undefined||c.bodyLift!==undefined||c.held!==undefined){if(!r.character)throw new Error('Body poses / held-item keys require a built-in character.');}
 if(c.preset!==undefined)s.pose=presetPose(choice(c.preset,POSES,'pose'));
 if(c.joints!==undefined){if(!Array.isArray(c.joints)||c.joints.length>10)throw new Error('Use at most 10 joint edits.');const seen=new Set();for(const j of c.joints){fields(j,['joint','rotation','position','scale'],'Joint');choice(j.joint,Object.keys(JOINTS),'joint');if(seen.has(j.joint))throw new Error('Duplicate joint '+j.joint);seen.add(j.joint);if(j.rotation!==undefined)s.pose[j.joint]=vec(j.rotation,-7200,7200,'Joint rotation degrees');if(j.position!==undefined){s.pose.move=s.pose.move||{};s.pose.move[j.joint]=vec(j.position,-20,20,'Joint position');}if(j.scale!==undefined){s.pose.scale=s.pose.scale||{};s.pose.scale[j.joint]=vec(j.scale,.01,20,'Joint scale');}if(j.rotation===undefined&&j.position===undefined&&j.scale===undefined)throw new Error('Supply a part rotation, position or scale.');}}
 if(c.bodyLift!==undefined)s.pose.offset=num(c.bodyLift,-.75,4,'Body lift');
 if(c.held!==undefined){if(!s.held||r.character.tool==='none')throw new Error('Equip a tool before editing its held transform.');fields(c.held,['position','rotation','scale'],'Held transform');patchTransform(s.held,c.held);}
 return s;
}
function offsetTransform(key,before,after){for(const p of['position','rotation','scale'])for(let i=0;i<3;i++)if(Math.abs(after[p][i]-before[p][i])>1e-9)key[p][i]=p==='scale'?(before[p][i]?key[p][i]*after[p][i]/before[p][i]:after[p][i]):key[p][i]+after[p][i]-before[p][i];}
function rebase(r,before,after,preset){
 for(const k of keysOf(r)){offsetTransform(k,before.transform,after.transform);if(r.character){
  if(preset)k.pose=copyPose(after.pose);else{for(const j of Object.keys(JOINTS)){k.pose[j]??=[0,0,0];for(let i=0;i<3;i++)k.pose[j][i]+=(after.pose[j]?.[i]||0)-(before.pose[j]?.[i]||0);}k.pose.offset=(k.pose.offset||0)+(after.pose.offset||0)-(before.pose.offset||0);for(const [field,def] of [['move',[0,0,0]],['scale',[1,1,1]]]){for(const j of Object.keys(JOINTS)){const b=before.pose[field]?.[j]||def,a=after.pose[field]?.[j]||def;if(a.some((v,i)=>v!==b[i])){k.pose[field]??={};k.pose[field][j]=(k.pose[field][j]||def).map((v,i)=>field==='scale'?v*a[i]/b[i]:v+a[i]-b[i]);}}}}
  if(before.held&&after.held){k.held=k.held||clone(before.held);offsetTransform(k.held,before.held,after.held);}
 }}store(r,after);
}
function validateKey(k,camera=false){fields(k,camera?['time','position','target','fov','quaternion','ease']:['time','position','rotation','scale','preset','joints','bodyLift','held','ease'],'Animation key');if(k.ease!==undefined)choice(k.ease,EASES,'key easing');}
function materialSpec(c,label='Material'){fields(c,MATERIAL_FIELDS,label);const out={};
 for(const k of['color','emissive','texture'])if(c[k]!==undefined){if(typeof c[k]!=='string'||(k!=='texture'&&!c[k].trim()))throw new Error(k+' must be a non-empty string.');out[k]=c[k].slice(0,200);}
 for(const [k,a,b]of[['roughness',0,1],['metalness',0,1],['opacity',0,1],['emissiveIntensity',0,20],['specularIntensity',0,4]])if(c[k]!==undefined)out[k]=num(c[k],a,b,k);
 for(const k of['flatShading','transparent','wireframe'])if(c[k]!==undefined)out[k]=bool(c[k],k);
 if(c.color!==undefined&&!/^#[\da-f]{6}$/i.test(c.color))throw new Error('color needs #RRGGBB.');
 if(c.emissive!==undefined&&!/^#[\da-f]{6}$/i.test(c.emissive))throw new Error('emissive needs #RRGGBB.');
 return out;}
function meshParts(parts){if(!Array.isArray(parts)||!parts.length||parts.length>64)throw new Error('A custom mesh needs 1–64 parts.');
 return parts.map((p)=>{object(p,'Mesh part');fields(p,['kind','name','size','radius','height','width','position','rotation','scale','color','roughness','metalness','opacity','emissive','emissiveIntensity','specularIntensity','texture','wireframe','flatShading','transparent','vertices','faces'],'mesh part');
  const kind=choice(p.kind,['box','sphere','cylinder','cone','plane','voxel','faces'],'mesh part kind'),out={kind};
  if(kind==='faces'){if(!Array.isArray(p.vertices)||p.vertices.length<3||p.vertices.length>512)throw new Error('faces parts need 3–512 vertices.');if(!Array.isArray(p.faces)||!p.faces.length||p.faces.length>512)throw new Error('faces parts need at least one face.');out.vertices=p.vertices.map(v=>vec(v,-100,100,'Vertex'));out.faces=p.faces.map(f=>{if(!Array.isArray(f)||f.length<3||f.length>8)throw new Error('A face needs 3–8 vertex indices.');return f.map(i=>integer(i,0,p.vertices.length-1,'Face index'));});}
  if(p.name!==undefined)out.name=text(p.name,40,'Part name');
  if(kind==='box'||kind==='voxel'){if(p.size===undefined)throw new Error(kind+' parts need size.');out.size=vec(p.size,.05,20,'Part size');}
  else if(kind==='plane'){if(p.size===undefined)throw new Error('plane parts need size.');out.size=vec(p.size,.05,20,'Part size',false,2);}
  else if(kind!=='faces'){out.radius=num(p.radius??.5,.05,10,'Part radius');if(kind==='sphere'){out.width=integer(p.width??24,4,64,'Sphere segments');out.height=integer(p.height??16,3,64,'Sphere rings');}else out.height=num(p.height??1,.05,20,'Part height');}
  if(p.position!==undefined)out.position=vec(p.position,-100,100,'Part position');
  if(p.rotation!==undefined)out.rotation=vec(p.rotation,-7200,7200,'Part rotation degrees');
  if(p.scale!==undefined)out.scale=typeof p.scale==='number'?num(p.scale,.05,20,'Part scale'):vec(p.scale,.05,20,'Part scale');
  if(p.color!==undefined){if(typeof p.color!=='string'||!/^#[\da-f]{6}$/i.test(p.color))throw new Error('color needs #RRGGBB.');out.color=p.color;}
  for(const [k,a,b]of[['roughness',0,1],['metalness',0,1],['opacity',0,1]])if(p[k]!==undefined)out[k]=num(p[k],a,b,k);
  if(p.emissive!==undefined){if(typeof p.emissive!=='string'||!/^#[\da-f]{6}$/i.test(p.emissive))throw new Error('emissive needs #RRGGBB.');out.emissive=p.emissive;}
  Object.assign(out,materialSpec(Object.fromEntries(MATERIAL_FIELDS.filter(k=>p[k]!==undefined).map(k=>[k,p[k]]))));return out;});}
function hashNoise(x,z,seed){const n=Math.sin(x*127.1+z*311.7+seed*74.7)*43758.5453;return n-Math.floor(n);}
function valueNoise(x,z,seed){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
 return hashNoise(xi,zi,seed)*(1-u)*(1-v)+hashNoise(xi+1,zi,seed)*u*(1-v)+hashNoise(xi,zi+1,seed)*(1-u)*v+hashNoise(xi+1,zi+1,seed)*u*v;}
function mulberry(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// Work only on a plain-data copy. Nothing in this module touches the live scene,
// performs I/O, evaluates code, or invokes a function named by model output.
export function compilePlan(plan,before,catalog,mode='edit',settings={}){
 fields(plan,['title','summary','commands'],'Plan');text(plan.title,80,'Plan title');if(typeof plan.summary!=='string'||plan.summary.length>1200)throw new Error('Summary must be a short string.');
 if(!Array.isArray(plan.commands)||plan.commands.length>AI_LIMITS.commands)throw new Error('Use at most '+AI_LIMITS.commands+' commands.');choice(mode,['edit','new'],'scene mode');
 const next=clone(before),world=new Map(mode==='new'?[]:next.world.blocks),refs=new Map(),log=[],warnings=[],stats={commands:plan.commands.length,created:0,removed:0,terrainWrites:0,changedCells:0,animatedObjects:0,cameraKeys:0,lighting:false,committedDrafts:0};
 const initialMap=new Map(before.world.blocks),animated=new Set();let serial=before.serial,newKeys=0,playhead=null;
 if(mode==='new'){stats.removed=before.objects.length;next.objects=[];next.sceneName=plan.title;next.camera.keys=[];next.timeline={...next.timeline,time:0,duration:8,playing:false};warnings.push('Replaces the current scene: '+before.objects.length+' objects and '+before.world.blocks.length+' terrain cells. Undo restores it.');}
 const durationCommands=plan.commands.filter(c=>c?.op==='duration');if(durationCommands.length>1)throw Object.assign(new Error('Use one duration command per plan.'),{command:plan.commands.indexOf(durationCommands[1])+1});let duration=next.timeline.duration;if(durationCommands.length){try{duration=num(durationCommands[0].seconds,2,7200,'Duration');}catch(e){throw Object.assign(e,{command:plan.commands.indexOf(durationCommands[0])+1});}}
 next.timeline.duration=duration;
 for(const r of next.objects)refs.set(r.id,r);
 const find=id=>{if(typeof id!=='string'||!refs.has(id))throw new Error('Unknown object id '+String(id).slice(0,60)+'. Use an existing ref or add it first.');return refs.get(id);};
 const blockProfiles=new Map(catalog.blocks.map(b=>[b.id,b]));
 const block=name=>{if(name==='air'||blockProfiles.has(name))return name;const id=catalog.blockAliases?.[name];if(blockProfiles.has(id))return id;throw Error('Unknown block: '+String(name).slice(0,80)+'. Choose an available block ID from the asset catalog.');};
 function write(x,y,z,b){if(++stats.terrainWrites>AI_LIMITS.terrainWrites)throw new Error('Plan exceeds '+AI_LIMITS.terrainWrites+' terrain writes; use a smaller region.');const k=x+','+y+','+z;if(b==='air')world.delete(k);else world.set(k,b);}
 function groundAt(x,z){x=Math.floor(x);z=Math.floor(z);for(let y=120;y>=-30;y--){const material=world.get(x+','+y+','+z);if(material&&material!=='water'&&blockProfiles.get(material)?.solid!==false)return y+(blockProfiles.get(material)?.surfaceHeight??1);}return -3.02;}
 function newRecord(alias,kind,name,position,options={}){
  ident(alias);if(/^object-\d+$/.test(alias))throw new Error('New object ids cannot use the reserved object-number format; use a name such as hero.');if(refs.has(alias))throw new Error('Duplicate object id '+alias+'.');if(++stats.created>AI_LIMITS.createdObjects)throw new Error('At most '+AI_LIMITS.createdObjects+' new objects per plan.');
  if(settings.scriptIds)options.scriptId=alias;
  const r={id:'object-'+(++serial),type:kind,name:name||kind,options,transform:{position,rotation:[0,0,0],scale:[1,1,1]},keys:[],draft:null,rotationMode:'shortest',animPlaying:false,mixerTime:0};
  if(kind==='character'){const tool=options.tool||'Diamond Pickaxe';r.character={pose:presetPose('idle'),keys:[],tool,held:tool==='none'?null:defaultHeld(),preset:'idle',live:false,manual:true,markers:false,speed:1};}
  refs.set(alias,r);refs.set(r.id,r);next.objects.push(r);return r;
 }
 if(plan.commands.length)for(const r of next.objects)if(r.draft){const initial=clone(r.draft.original),value=mergeEdit(sample(r,r.draft.time),r.draft);putKey(keysOf(r),keyFromState(value,r.draft.time,!!r.character));ensureZero(r,initial);r.draft=null;stats.committedDrafts++;}
 for(let index=0;index<plan.commands.length;index++){
  const c=plan.commands[index],priorWarnings=warnings.length;let sourceKey;try{
   object(c,'Command');choice(c.op,Object.keys(FIELDS),'command');fields(c,['op',...FIELDS[c.op]],c.op);
   if(c.material?.texture)checkTexture(c.material.texture,catalog,next.images);if(c.op==='material'&&c.texture)checkTexture(c.texture,catalog,next.images);for(const p of Array.isArray(c.parts)?c.parts:[])if(p.texture)checkTexture(p.texture,catalog,next.images);
   switch(c.op){
    case 'duration':{next.timeline.duration=duration;if(c.loop!==undefined)next.timeline.loop=bool(c.loop,'Loop');log.push('Set clip to '+duration+' s');break;}
    case 'terrain_fill':{
     const a=vec(c.from,-50,50,'Box start',true),b=vec(c.to,-50,50,'Box end',true),material=block(c.block),hollow=c.hollow===undefined?false:bool(c.hollow,'Hollow');for(let i=0;i<3;i++)if(a[i]>b[i])throw new Error('Box start must be below its end on every axis.');
     const volume=a.reduce((n,v,i)=>n*(b[i]-v+1),1);if(volume>AI_LIMITS.terrainWrites)throw new Error('Terrain box is too large.');
     for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++)if(!hollow||x===a[0]||x===b[0]||y===a[1]||y===b[1]||z===a[2]||z===b[2])write(x,y,z,material);
     log.push((material==='air'?'Erase':'Fill with '+material)+' ['+a+'] → ['+b+']'+(hollow?' (hollow)':''));break;
    }
    case 'terrain_height':{
     const center=vec(c.center,-30,30,'Terrain center',true,2),size=vec(c.size,2,32,'Terrain size',true,2),base=integer(c.baseY??-3,-10,10,'Base Y'),height=integer(c.height??0,-8,20,'Top height'),variation=num(c.variation??2,0,8,'Terrain variation'),seed=integer(c.seed??42,0,100000,'Seed'),material=block(c.block||'grass');if(material==='air'||height<base)throw new Error('Height terrain needs a solid block and a height at or above its base.');
     const x0=center[0]-Math.floor(size[0]/2),z0=center[1]-Math.floor(size[1]/2),x1=x0+size[0]-1,z1=z0+size[1]-1;
     for(const k of [...world.keys()]){const[x,y,z]=k.split(',').map(Number);if(x>=x0&&x<=x1&&z>=z0&&z<=z1)write(x,y,z,'air');}
     for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const h=height+Math.round(variation*(.5+.25*Math.sin(x*.43+seed*.07)+.25*Math.cos(z*.39-seed*.09)));for(let y=base;y<=h;y++)write(x,y,z,y===h?material:y>=h-2?'dirt':'stone');}
     log.push('Shape '+size[0]+' × '+size[1]+' rolling terrain at ['+center+']');break;
    }
    case 'clear_terrain':{warnings.push('Clears '+world.size+' terrain cells (independent objects stay).');world.clear();log.push('Clear voxel terrain');break;}
    case 'add':{
     const kind=choice(c.kind,KINDS,'object kind'),position=vec(c.position,-50,50,'Object position'),name=c.name===undefined?(kind==='character'?'Bob':kind):text(c.name,60,'Object name'),options={};
     if(kind==='block')options.block=choice(catalog.blockAliases?.[c.block]||c.block,catalog.blocks.map(b=>b.id),'block');else if(c.block!==undefined)throw new Error('block is only for editable blocks.');
     if(kind==='tool')options.asset=choice(c.asset,catalog.tools,'item');else if(c.asset!==undefined)throw new Error('asset is only for tools.');
     if(kind==='character')options.tool=choice(c.tool||'Diamond Pickaxe',[...catalog.tools,'none'],'equipment');else if(c.tool!==undefined)throw new Error('tool is only for characters.');
     if(c.autumn!==undefined){if(kind!=='tree')throw new Error('autumn is only for trees.');options.autumn=bool(c.autumn,'Autumn');}
     if(kind==='mesh'){options.parts=meshParts(c.parts);}else if(c.parts!==undefined)throw new Error('parts is only for custom meshes.');
     if(c.material!==undefined)options.material=materialSpec(c.material);
     if(c.appearance!==undefined){if(kind!=='character')throw new Error('Appearance requires a character.');options.appearance=checkAppearance(c.appearance,next.images);}
     if(c.light!==undefined){if(!['lamp','point-light','spot-light'].includes(kind))throw new Error('Light settings require a light object.');options.light=checkLight(c.light);if(options.light.kind&&options.light.kind!==(kind==='spot-light'?'spot':'point'))throw new Error('Light kind must match the object type.');}
     if(c.visibility!==undefined)options.visibility=bool(c.visibility,'Visibility');
     if(c.skin!==undefined){if(kind!=='character')throw new Error('Skin tint requires a character.');options.skin=checkAppearance({tint:c.skin}).tint;}
     const r=newRecord(c.id,kind,name,position,options);patchTransform(r.transform,c);if(c.grounded!==undefined&&bool(c.grounded,'Grounded'))r.transform.position[1]=groundAt(position[0],position[2])+(kind==='block'?.5*r.transform.scale[1]:kind==='tool'?.65*r.transform.scale[1]:0);log.push('Add '+kind+' “'+name+'” as '+c.id+' at ['+position+']');break;
    }
    case 'extract_block':{
     const cell=vec(c.position,-50,50,'Terrain cell',true),material=world.get(cell.join(','));if(!material)throw new Error('There is no terrain block at ['+cell+'].');write(...cell,'air');
     const r=newRecord(c.id,'block',c.name===undefined?material:text(c.name,60,'Block name'),cell.map(n=>n+.5),{block:material,terrainCell:cell});log.push('Make '+material+' ['+cell+'] editable as '+c.id);break;
    }
    case 'remove':{const r=find(c.id);next.objects=next.objects.filter(o=>o!==r);for(const[k,v]of refs)if(v===r)refs.delete(k);for(const child of next.objects)if(child.options?.attach?.parent===r.id){delete child.options.attach;warnings.push('Detached '+child.name+' from its removed parent; transform remains local.');}stats.removed++;warnings.push('Removes “'+r.name+'”.');log.push('Remove '+r.name);break;}
    case 'rename':{const r=find(c.id);r.name=text(c.name,60,'Object name');log.push('Rename '+c.id+' to “'+r.name+'”');break;}
    case 'transform':{const r=find(c.id);if(c.position===undefined&&c.rotation===undefined&&c.scale===undefined&&c.visibility===undefined)throw new Error('Supply a position, rotation, scale or visibility.');if(c.visibility!==undefined){r.options.visibility=bool(c.visibility,'Visibility');log.push((r.options.visibility?'Show ':'Hide ')+r.name);}const beforeState=stateOf(r),after=patchState(r,beforeState,c);rebase(r,beforeState,after,false);log.push('Transform '+r.name+' (preserve its motion)');break;}
    case 'equip':{const r=find(c.id);if(!r.character)throw new Error('Equip requires a character.');r.character.tool=choice(c.asset,[...catalog.tools,'none'],'equipment');r.options.tool=c.asset;if(c.asset==='none'){r.character.held=null;for(const k of r.character.keys)k.held=null;}else{r.character.held=r.character.held||defaultHeld();for(const k of r.character.keys)k.held=k.held||clone(r.character.held);}log.push('Equip '+r.name+' with '+c.asset);break;}
    case 'pose':{const r=find(c.id);if(!r.character)throw new Error('Pose requires a character.');if(['preset','joints','bodyLift','held'].every(k=>c[k]===undefined))throw new Error('Supply a preset, joints, lift or held transform.');const beforeState=stateOf(r),after=patchState(r,beforeState,c);rebase(r,beforeState,after,!!c.preset);r.character.preset=c.preset||'custom';r.character.live=false;log.push('Pose '+r.name);break;}
    case 'terrain_generate':{
     const width=integer(c.width??24,4,48,'Terrain width'),depth=integer(c.depth??24,4,48,'Terrain depth');
     const center=vec(c.center??[0,0],-40,40,'Terrain center',true,2);
     const biome=BIOMES[choice(c.biome??'plains',Object.keys(BIOMES),'biome')],seed=integer(c.seed??42,0,100000,'Seed');
     const amplitude=num(c.amplitude??biome.amp,0,16,'Amplitude'),frequency=num(c.frequency??biome.freq,.02,.6,'Frequency');
     const island=bool(c.island??!!biome.island,'Island'),decorate=bool(c.decorate??true,'Decorate');
     const surface=block(c.surfaceBlock??biome.surface),fill=block(biome.fill),base=integer(c.baseY??biome.base,-8,8,'Base Y');
     const volume=width*depth*(amplitude+5);if(volume>AI_LIMITS.terrainWrites)throw new Error('Terrain would need '+volume+' writes; use a smaller area or amplitude.');
     const x0=center[0]-Math.floor(width/2),z0=center[1]-Math.floor(depth/2),x1=x0+width-1,z1=z0+depth-1;
     if(!settings.preserveTerrain)for(const k of world.keys()){const[x,y,z]=k.split(',').map(Number);if(x>=x0&&x<=x1&&z>=z0&&z<=z1&&y>=base-5&&y<=base+Math.ceil(amplitude)+2)write(x,y,z,'air');}
     const rand=mulberry(seed),top=surface;
     for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const nx=(x-x0-width/2)*frequency,nz=(z-z0-depth/2)*frequency;
      let h=valueNoise(nx,nz,seed)*2-1;
      if(island){const d=Math.hypot(x-x0-width/2,z-z0-depth/2)/(Math.max(width,depth)/2);h-=d*d*1.4;}
      const height=Math.max(base,Math.round(base+amplitude*(h*.5+.5)));
      for(let y=base;y<=height;y++)if(!settings.preserveTerrain||!world.has(x+','+y+','+z))write(x,y,z,y===height?top:fill);
      if(decorate&&rand()<.07){const preferred=['Grass','grass','Gravel','stone'].filter(n=>catalog.blocks.some(b=>b.id===n));if(preferred.length&&!world.get(x+','+(height+1)+','+z))write(x,height+1,z,preferred[Math.floor(rand()*preferred.length)]);}
     }
     log.push('Generate '+Object.keys(BIOMES).find(k=>BIOMES[k]===biome)+' terrain · '+width+' × '+depth);break;
    }
    case 'terrain_remove':{const cell=[integer(c.x,-50,50,'x'),integer(c.y,-50,120,'y'),integer(c.z,-50,50,'z')];write(...cell,'air');log.push('Remove terrain at ['+cell+']');break;}
    case 'mesh':{const kind='mesh',position=vec(c.position??[0,0,0],-50,50,'Object position'),name=c.name===undefined?'mesh':text(c.name,60,'Object name'),options={parts:meshParts(c.parts)};
     if(c.material!==undefined)options.material=materialSpec(c.material);
     const r=newRecord(c.id,kind,name,position,options);patchTransform(r.transform,c);if(c.grounded!==undefined&&bool(c.grounded,'Grounded'))r.transform.position[1]=groundAt(position[0],position[2]);log.push('Add custom mesh “'+name+'” as '+c.id);break;}
    case 'scene_name':{next.sceneName=text(c.name,80,'Scene name');break;}
    case 'appearance':{const r=find(c.id);if(!r.character)throw new Error('Appearance requires Bob.');const a=checkAppearance(c.appearance,next.images);if(a.armor){a.armor={...r.character.armor,...r.options.appearance?.armor,...a.armor};r.character.armor=clone(a.armor);}if(Object.hasOwn(a,'skinAsset'))r.character.skin=null;r.options.appearance={...r.options.appearance,...a};break;}
    case 'object_light':{const r=find(c.id);if(!['lamp','point-light','spot-light','particles'].includes(r.type))throw new Error('This object has no light rig.');const config=checkLight(c.light);const kind=r.type==='spot-light'?'spot':'point';if(config.kind&&config.kind!==kind)throw new Error('Changing light type requires a new light object.');r.options.light={...r.options.light,...config};break;}
    case 'sky_settings':{next.settings=next.settings||{};next.settings.sky={...next.settings.sky,...checkSky(c.value)};break;}
    case 'global_material':{next.settings=next.settings||{};next.settings.material={...next.settings.material,...checkGlobalMaterial(c.value,catalog,next.images)};break;}
    case 'rotation_mode':{find(c.id).rotationMode=choice(c.rotationMode,['shortest','spins'],'rotation mode');break;}
    case 'loop':{next.timeline.loop=bool(c.loop,'Loop');break;}
    case 'camera_settings':{if(c.smooth!==undefined)next.camera.smooth=bool(c.smooth,'Smooth camera');if(c.enabled!==undefined)next.timeline.cameraEnabled=bool(c.enabled,'Camera enabled');if(c.distortion!==undefined){if(!Array.isArray(c.distortion)||c.distortion.length>120)throw new Error('Use up to 120 distortion keys.');next.camera.distortion=c.distortion.map(k=>{fields(k,['time','amount','ease'],'Distortion key');num(k.time,0,duration,'Time');num(k.amount,0,1,'Amount');if(k.ease!==undefined)choice(k.ease,EASES,'easing');return {...k};}).sort((a,b)=>a.time-b.time);}break;}
    case 'group':{ident(c.id);const name=text(c.name||c.id,60,'Group name');if(!Array.isArray(c.members)||c.members.length<2||c.members.length>1000)throw new Error('A group needs 2–1,000 objects.');const members=[...new Set(c.members.map(m=>find(m).id))];if(members.length<2)throw new Error('A group needs distinct members.');next.groups=(next.groups||[]).filter(g=>g.id!==c.id).map(g=>({...g,members:g.members.filter(id=>!members.includes(id))})).filter(g=>g.members.length);next.groups.push({id:c.id,name,members,expanded:true});if(next.groups.length>200)throw new Error('At most 200 groups.');break;}
    case 'ungroup':{if(!(next.groups||[]).some(g=>g.id===c.id))throw new Error('Unknown group ID.');next.groups=next.groups.filter(g=>g.id!==c.id);break;}
    case 'material':{const r=find(c.id),spec={...c};delete spec.op;delete spec.id;if(!Object.keys(spec).length)throw new Error('Supply material properties.');r.options.material={...r.options.material,...materialSpec(spec)};log.push('Material on '+r.name);break;}
    case 'attach':{const r=find(c.id),parent=find(c.parent);if(c.part!==undefined&&(!Object.keys(JOINTS).includes(c.part)||!parent.character))throw new Error('Unknown joint or parent is not a character: '+c.part);const seen=new Set([r.id]);let ancestor=parent;while(ancestor){if(seen.has(ancestor.id))throw new Error('Attachment would create a hierarchy cycle.');seen.add(ancestor.id);ancestor=ancestor.options?.attach?find(ancestor.options.attach.parent):null;}const a={parent:parent.id};
     if(c.part!==undefined)a.part=c.part;if(c.position!==undefined)a.position=vec(c.position,-100,100,'Attach position');if(c.rotation!==undefined)a.rotation=vec(c.rotation,-7200,7200,'Attach rotation degrees');if(c.scale!==undefined)a.scale=typeof c.scale==='number'?Array(3).fill(num(c.scale,.05,20,'Attach scale')):vec(c.scale,.05,20,'Attach scale');
     patchTransform(r.transform,c);r.options.attach=a;log.push('Attach '+r.name+' to '+parent.name);break;}
    case 'detach':{const r=find(c.id);if(!r.options.attach)throw new Error(r.name+' is not attached.');delete r.options.attach;log.push('Detach '+r.name);break;}
    case 'sun':{if(!Array.isArray(c.keys)||!c.keys.length||c.keys.length>120)throw new Error('Sun needs 1–120 keys.');
     const keys=c.keys.map(k=>{sourceKey=k;object(k,'Sun key');fields(k,['time','azimuth','elevation','intensity','color'],'sun key');const out={time:num(k.time,0,duration,'Sun key time')};
      if(k.azimuth!==undefined)out.azimuth=num(k.azimuth,-180,180,'azimuth');if(k.elevation!==undefined)out.elevation=num(k.elevation,0,90,'elevation');if(k.intensity!==undefined)out.intensity=num(k.intensity,0,6,'intensity');
      if(k.color!==undefined){if(typeof k.color!=='string'||!/^#[\da-f]{6}$/i.test(k.color))throw new Error('color needs #RRGGBB.');out.color=k.color;}return out;});
     next.light.keys=keys;stats.lighting=true;log.push('Animate sun · '+keys.length+' keys');break;}
    case 'seek':{if(typeof c.time!=='number'||!Number.isFinite(c.time))throw new Error('Playhead time must be a finite number.');playhead=Math.max(0,Math.min(c.time,next.timeline.duration));log.push('Set playhead to '+playhead.toFixed(2)+' s');break;}
    case 'fps':{next.timeline.fps=integer(c.fps,1,120,'FPS');log.push('Set frame rate to '+next.timeline.fps+' fps');break;}
    case 'interpolation':{next.timeline.interpolation=choice(c.ease,EASES,'interpolation');log.push('Default easing: '+next.timeline.interpolation);break;}
    case 'clear_animation':{
     if(c.id==='camera'||c.id==='all')next.camera.keys=[];
     const affected=c.id==='all'?next.objects:c.id==='camera'?[]:[find(c.id)];for(const r of affected){setKeys(r,[]);if(r.character)r.character.live=false;}
     warnings.push('Clears '+(c.id==='all'?'all animation tracks':c.id==='camera'?'camera keys':find(c.id).name+'’s keys')+'.');log.push('Clear animation: '+c.id);break;
    }
    case 'animate':{
     const r=find(c.id);if(c.rotationMode!==undefined)r.rotationMode=choice(c.rotationMode,['shortest','spins'],'rotation mode');if(!Array.isArray(c.keys)||c.keys.length<1||c.keys.length>120)throw new Error('Use 1–120 animation keys.');const base=stateOf(r),replace=c.replace===undefined?true:bool(c.replace,'Replace');if(replace){if(keysOf(r).length)warnings.push('Replaces '+r.name+'’s '+keysOf(r).length+' animation keys.');setKeys(r,[]);}
     const sorted=c.keys.slice().sort((a,b)=>a.time-b.time);for(const k of sorted){sourceKey=k;validateKey(k);num(k.time,0,duration,'Key time');const s=patchState(r,keysOf(r).length?sample(r,k.time):base,k);putKey(keysOf(r),keyFromState(s,k.time,!!r.character,k.ease??next.timeline.interpolation));newKeys++;}
     ensureZero(r,base);if(r.character){r.character.live=false;r.character.manual=true;}animated.add(r.id);log.push('Key '+r.name+' · '+c.keys.length+' frames'+(replace?' (replace track)':' (merge)'));break;
    }
    case 'motion':{
     const r=find(c.id);r.rotationMode=choice(c.rotationMode||'shortest',['shortest','spins'],'rotation mode');if(!r.character)throw new Error('Motion requires a built-in character. Use animate for imported models.');const preset=choice(c.preset,POSES,'motion'),start=num(c.start,0,duration,'Motion start'),end=num(c.end,0,duration,'Motion end');if(end-start<.1)throw new Error('Motion must last at least 0.1 seconds.');const grounded=c.grounded===undefined?false:bool(c.grounded,'Grounded'),speed=num(c.speed??1,.2,3,'Motion speed'),base=sample(r,start),from=c.from===undefined?base.transform.position:vec(c.from,-50,50,'Motion from'),to=c.to===undefined?from:vec(c.to,-50,50,'Motion to');
     let rotation=base.transform.rotation;if(c.rotation!==undefined)rotation=vec(c.rotation,-7200,7200,'Facing degrees').map(deg);else if(Math.hypot(to[0]-from[0],to[2]-from[2])>.001)rotation=[0,Math.atan2(to[0]-from[0],to[2]-from[2]),0];
     setKeys(r,keysOf(r).filter(k=>k.time<start-KEY_EPS||k.time>end+KEY_EPS));const frames=Math.ceil((end-start)*8);
     for(let i=0;i<=frames;i++){const f=i/frames,time=start+(end-start)*f,s=clone(base);s.transform.position=from.map((n,a)=>n+(to[a]-n)*f);if(grounded)s.transform.position[1]=groundAt(s.transform.position[0],s.transform.position[2]);s.transform.rotation=rotation.slice();s.pose=presetPose(preset,(time-start)*speed,true);putKey(keysOf(r),keyFromState(s,time,true));newKeys++;}
     ensureZero(r,base);r.character.live=false;r.character.manual=true;r.character.preset=preset;animated.add(r.id);log.push(preset+' motion for '+r.name+' · '+start+'–'+end+' s');break;
    }
    case 'camera':{
     if(!Array.isArray(c.keys)||!c.keys.length||c.keys.length>120)throw new Error('Camera needs 1–120 keys.');const replace=c.replace===undefined?true:bool(c.replace,'Replace camera');if(replace){if(next.camera.keys.length)warnings.push('Replaces the '+next.camera.keys.length+' camera keys.');next.camera.keys=[];}
     for(const k of c.keys){sourceKey=k;validateKey(k,true);num(k.time,0,duration,'Camera key time');const position=vec(k.position,-80,80,'Camera position'),target=vec(k.target,-50,50,'Camera target'),fov=num(k.fov??45,1,150,'Camera field of view');if(Math.hypot(...position.map((n,i)=>n-target[i]))<.5)throw new Error('Camera must be at least half a block from its target.');let quaternion;if(k.quaternion!==undefined){quaternion=vec(k.quaternion,-1,1,'Camera quaternion',false,4);if(Math.hypot(...quaternion)<1e-8)throw new Error('Camera quaternion must not be zero.');}putKey(next.camera.keys,{time:k.time,position,target,fov,...(quaternion?{quaternion}:{}),...(k.ease??next.timeline.interpolation?{ease:k.ease??next.timeline.interpolation}:{})});}
     if(next.camera.keys[0].time>KEY_EPS)putKey(next.camera.keys,{time:0,...clone(before.camera.view)});if(c.smooth!==undefined)next.camera.smooth=bool(c.smooth,'Smooth camera');next.timeline.cameraEnabled=true;stats.cameraKeys=c.keys.length;log.push('Camera travel · '+c.keys.length+' keys');break;
    }
    case 'lighting':{
     if(c.preset!==undefined){choice(c.preset,Object.keys(catalog.lights),'lighting preset');Object.assign(next.light,clone(catalog.lights[c.preset]),{preset:c.preset});}
     for(const[field,key,a,b]of[['azimuth','az',-180,180],['elevation','el',5,90],['intensity','power',0,6],['ambient','fill',0,3]])if(c[field]!==undefined)next.light[key]=num(c[field],a,b,field);
     for(const field of['color','sky'])if(c[field]!==undefined){if(typeof c[field]!=='string'||!/^#[\da-f]{6}$/i.test(c[field]))throw new Error(field+' needs #RRGGBB.');next.light[field]=c[field];}
     for(const[field,key]of[['shadows','shadows'],['soft','soft'],['fog','fog'],['toolLighting','toolLit']])if(c[field]!==undefined)next.light[key]=bool(c[field],field);
     if(c.exposure!==undefined)next.light.exposure=num(c.exposure,.2,3,'Exposure');
     if(c.fogColor!==undefined){if(typeof c.fogColor!=='string'||!/^#[\da-f]{6}$/i.test(c.fogColor))throw new Error('fogColor needs #RRGGBB.');next.light.fogColor=c.fogColor;}
     if(Object.keys(c).some(k=>!['op','preset'].includes(k)))next.light.preset='custom';stats.lighting=true;log.push('Adjust lighting'+(c.preset?' · '+c.preset:''));break;
    }
   }
   if(settings.onWarning)for(let w=priorWarnings;w<warnings.length;w++)settings.onWarning(w,c,index+1);
   sourceKey=undefined;
   if(world.size>AI_LIMITS.terrainCells||next.objects.length>AI_LIMITS.objects||newKeys>AI_LIMITS.keys)throw new Error('Scene exceeds safe object, terrain or animation-key limits.');
  }catch(e){throw Object.assign(new Error('Command '+(index+1)+' ('+(c?.op||'?')+'): '+e.message),{command:index+1,sourceKey});}
 }
 if(!plan.commands.length)return{next:clone(before),log:[],warnings:[],stats,title:plan.title,summary:plan.summary};
 for(const r of next.objects){if(r.options?.material?.texture)checkTexture(r.options.material.texture,catalog,next.images);for(const p of r.options?.parts||[])if(p.texture)checkTexture(p.texture,catalog,next.images);}
 next.groups=(next.groups||[]).map(g=>({...g,members:g.members.filter(id=>next.objects.some(r=>r.id===id))})).filter(g=>g.members.length);
 if(stats.committedDrafts)warnings.push('Includes '+stats.committedDrafts+' pending manual edit(s). Undo restores them too.');
 for(const r of next.objects){if(keysOf(r).length>Math.max(2000,keysOf(before.objects.find(o=>o.id===r.id)||{keys:[]}).length))throw new Error(r.name+' has too many keys.');store(r,sample(r,0));r.draft=null;for(const t of[r.transform,...keysOf(r),...(r.character?.held?[r.character.held]:[])])for(const p of['position','rotation','scale'])if(!Array.isArray(t[p])||t[p].length!==3||t[p].some(n=>!Number.isFinite(n)||Math.abs(n)>=1000))throw new Error(r.name+' would have an invalid / out-of-range transform. Use smaller values or replace the old track.');}
 for(const[k,v]of initialMap)if(world.get(k)!==v)stats.changedCells++;for(const[k]of world)if(!initialMap.has(k))stats.changedCells++;
 stats.animatedObjects=animated.size;next.serial=serial;next.world.blocks=[...world];next.timeline.time=playhead??0;next.timeline.playing=false;
 if(next.camera.keys.length)next.camera.view={position:next.camera.keys[0].position.slice(),target:next.camera.keys[0].target.slice(),fov:next.camera.keys[0].fov,...(next.camera.keys[0].quaternion?{quaternion:clone(next.camera.keys[0].quaternion)}:{})};
 const firstNew=next.objects.find(r=>!before.objects.some(o=>o.id===r.id));next.selection={id:firstNew?.id||next.objects.find(r=>r.id===before.selection?.id)?.id||next.objects[0]?.id||null,scope:'root',joint:'head'};next.mode='select';
 return{next,log,warnings,stats,title:plan.title,summary:plan.summary};
}

export function makeSceneContext(snapshot,catalog,query=''){
 const selected=snapshot.objects.find(r=>r.id===snapshot.selection.id),ordered=selected?[selected,...snapshot.objects.filter(r=>r!==selected)]:snapshot.objects,shown=ordered.slice(0,100);
 const surfaces=new Map(),counts={};let bounds=null;
 for(const[k,block]of snapshot.world.blocks){const[x,y,z]=k.split(',').map(Number);counts[block]=(counts[block]||0)+1;const key=x+','+z;if(!surfaces.has(key)||surfaces.get(key)[2]<y)surfaces.set(key,[x,z,y,block]);if(!bounds)bounds={min:[x,y,z],max:[x,y,z]};else{[x,y,z].forEach((n,i)=>{bounds.min[i]=Math.min(bounds.min[i],n);bounds.max[i]=Math.max(bounds.max[i],n);});}}
 const anchor=selected?.transform.position||snapshot.camera.view.target,surface=[...surfaces.values()].sort((a,b)=>Math.hypot(a[0]-anchor[0],a[1]-anchor[2])-Math.hypot(b[0]-anchor[0],b[1]-anchor[2])).slice(0,650);
 const convert=t=>({position:t.position,rotation:t.rotation.map(rad),scale:t.scale});
 return{apiVersion:'5.0',scope:'active scene only — film editing is not scriptable',sceneInfo:snapshot.sceneInfo,groups:snapshot.groups,settings:snapshot.settings,images:snapshot.images,scene:snapshot.sceneName,duration:snapshot.timeline.duration,time:snapshot.timeline.time,selection:snapshot.selection,
 objects:shown.map(r=>({ref:r.id,name:r.name,kind:r.type,rotationMode:r.rotationMode||'shortest',...convert(r.transform),options:Object.fromEntries(['block','asset','autumn','terrainCell','material','light','attach','visibility'].filter(k=>r.options?.[k]!==undefined).map(k=>[k,r.options[k]])),tool:r.character?.tool,pose:r.character?.pose,held:r.character?.held?convert(r.character.held):null,keyCount:keysOf(r).length,keyframes:keysOf(r).slice(0,12).map(k=>({time:k.time,...convert(k)})),hasUnappliedEdit:!!r.draft})),omittedObjects:ordered.length-shown.length,
 terrain:{cellCount:snapshot.world.blocks.length,bounds,counts,surfaceColumns:surface,columnFormat:'[x,z,topCellY,blockType]; standing feet Y = topCellY+1',omittedColumns:surfaces.size-surface.length},
 camera:{view:snapshot.camera.view,smooth:snapshot.camera.smooth,keyCount:snapshot.camera.keys.length,keys:snapshot.camera.keys.slice(0,24)},lighting:snapshot.light,availableBlocks:catalog.blocks.filter(b=>b.root!==false).map(b=>b.id===b.label?b.id:b.id+' = '+b.label),availableItems:catalog.inventoryTools||catalog.tools,sourceModels:(catalog.sourceModels||[]).filter(name=>query.toLowerCase().split(/\W+/).filter(w=>w.length>=3&&!['the','and','with','make','scene','block','blocks','model','models','item','items'].includes(w)).some(w=>name.toLowerCase().includes(w))).slice(0,40),assetNotes:'All listed block names can also be held as items. Exact state/part names and listed Model: assets are supported. Only metadata is sent, not images or geometry.',availableJoints:JOINTS,limits:AI_LIMITS};
}
export function systemInstruction(catalog){return `Local Bloxd Studio Plus command plan API 5.0. Return {title,summary,commands} data only, matching PLAN_SCHEMA. Commands are validated transactionally; no network, host APIs or executable code. Use catalog IDs supplied in the scene context, never guessed assets. Y is up; angles are degrees; object/terrain bounds ±50, camera position ±80; duration 2–7,200 seconds. Scene editing is isolated to the active scene; film editing is not scriptable. Commands: ${COMMAND_HELP.map(([name,help])=>name+': '+help).join('\n')}. The current PLAN_SCHEMA and independent validator define arguments and limits. For pasteable scripts instead use the Code Editor API reference, not this JSON interface.`;}
export const OFFLINE_PLAN={title:'A little mining adventure',summary:'Local command example. A second Bob walks along a wooden path, waves, and watches a rotating diamond pickaxe. Golden light and a camera dolly complete the shot.',commands:[
 {op:'duration',seconds:10},{op:'terrain_fill',from:[-4,0,-1],to:[3,0,0],block:'planks'},
 {op:'add',id:'walker',kind:'character',name:'Bob the explorer',position:[-3,1,0],tool:'Diamond Sword',grounded:true},
 {op:'motion',id:'walker',preset:'walk',start:0,end:5,from:[-3,1,0],to:[1,1,0],grounded:true},
 {op:'motion',id:'walker',preset:'wave',start:5,end:10,rotation:[0,0,0]},
 {op:'add',id:'treasure',kind:'tool',name:'Floating diamond pickaxe',asset:'Diamond Pickaxe',position:[3,2.2,0]},
 {op:'animate',id:'treasure',rotationMode:'spins',keys:[{time:0,rotation:[0,0,0]},{time:5,position:[3,2.8,0],rotation:[0,180,0]},{time:10,position:[3,2.2,0],rotation:[0,360,0]}]},
 {op:'camera',smooth:true,keys:[{time:0,position:[12,8,14],target:[0,1.8,0],fov:45},{time:5,position:[8,5,12],target:[.5,2,0],fov:45},{time:10,position:[-7,5,11],target:[1,2,0],fov:45}]},
 {op:'lighting',preset:'golden',azimuth:-50,shadows:true}
]};
