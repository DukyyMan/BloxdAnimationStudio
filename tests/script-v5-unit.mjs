import assert from 'node:assert/strict';
import {compileScript} from '../lib/code-studio.js';
import {generateSceneCode} from '../lib/scene-to-code.js';
import {indentScript,scriptCompletions} from '../lib/script-editor-tools.js';
import {samplePose,sampleTransform} from '../lib/tracks.js';
import {neutralPose} from '../lib/character.js';
const catalog={blocks:[{id:'stone',label:'Stone',solid:true}],tools:['Diamond Pickaxe','none'],textures:['stone.png'],lights:{day:{az:0}},sourceModels:[]};
const base={serial:0,sceneName:'Empty',world:{blocks:[],size:4,seed:1},objects:[],groups:[],settings:{sky:{enabled:false,color:'#c5d6d3'},material:{texture:'',smoothness:null,shininess:null}},light:{az:0,el:45,power:1,fill:1,sky:'#bbccee',exposure:1,keys:[],soft:true,toolLit:false},camera:{keys:[],smooth:true,distortion:[],view:{position:[8,6,12],target:[0,1,0],fov:45}},timeline:{duration:8,time:0,fps:24,loop:false,cameraEnabled:true},selection:{id:null},mode:'select',images:[{id:'skin-image',name:'Skin'}],sceneInfo:{id:'scene-a',scenes:[{id:'scene-a',name:'Empty',duration:8,fps:24}]}};
const run=(body,snapshot=base)=>compileScript('async function main(api){\n'+body+'\n}',snapshot,catalog).result.next;
const script=`const {project,scene,timeline,lights,camera,mesh}=api;
if(project.getAPIVersion()!=="5.0") missingVersion();
if(project.listScenes().length!==1) missingScenes();
if(project.getActiveScene().id!=="scene-a") wrongDestination();
project.setGeneratedMode("replace");
scene.rename("A story with hyphens");timeline.setDuration(180);timeline.setFPS(30);timeline.setLoop(true);
const hero=scene.addCharacter({id:"hero-one",name:"Hero with spaces",position:{y:1}});
scene.setAppearance(hero,{tint:"frost",armor:{helmet:"iron",boots:"gold"}});
scene.setAppearance(hero,{armor:{helmet:null}});
scene.equip(hero,"none");
scene.setRotationMode(hero,"spins");
timeline.keyPose(hero,{time:0,parts:{rightArm:{rotation:{x:-90},position:{x:.1},scale:{y:1.2}}}});
timeline.keyPose(hero,{time:3,rotation:{y:360},parts:{rightArm:{rotation:{x:0},position:{},scale:{x:1,y:1,z:1}}}},{ease:"hold"});
const prop=scene.addProp("lamp",{id:"lamp-one",position:{x:2},light:{intensity:10,color:"#ffcc88"}});
const point=lights.addPoint({id:"point",position:{x:3,y:4},light:{intensity:8,range:10}});
const spot=lights.addSpot({id:"spot",position:{x:-3,y:4},light:{kind:"spot",angle:30}});
lights.configure(spot,{color:"#aaccee",soft:.4});
scene.group({id:"our-lights",name:"Our lights"},[point,spot]);
scene.setSky({enabled:true,color:"#334455"});scene.setGlobalMaterial({smoothness:.2,shininess:.7});
const geometry=mesh.group("Triangle").faces({vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],faces:[[0,1,2,3]],emissive:"#ff0000",emissiveIntensity:8,specularIntensity:2});
const blade=scene.addMesh(geometry,{id:"quad-mesh"});scene.attach(blade,scene.get("hero-one:rightArm"));
camera.setSmooth(false);camera.setEnabled(false);camera.setDistortion([{time:0,amount:.1,ease:"hold"},{time:100,amount:.3}]);
timeline.keyCamera({time:0,position:{x:5,y:3,z:10},target:{y:1},quaternion:[0,0,0,1],fov:60});
timeline.keyCamera({time:100,position:{x:3,y:4,z:8},target:{y:1},fov:50},{ease:"hold"});
lights.setEnvironment({shadows:false,toolLighting:true,exposure:1.2});`;
const scene=run(script),hero=scene.objects.find(o=>o.options.scriptId==='hero-one');
assert.equal(scene.timeline.duration,180);assert.equal(scene.timeline.fps,30);assert.equal(scene.timeline.loop,true);assert.equal(hero.character.armor.helmet,null);assert.equal(hero.character.armor.boots,'gold');assert.equal(scene.camera.smooth,false);assert.equal(scene.timeline.cameraEnabled,false);assert.equal(scene.camera.distortion.length,2);assert.equal(hero.rotationMode,'spins');assert.equal(scene.groups[0].members.length,2);assert.equal(scene.objects.find(o=>o.options.scriptId==='quad-mesh').options.parts[0].faces[0].length,4);
assert.equal(hero.character.keys[1].pose.armR[0],0);assert.deepEqual(hero.character.keys[1].pose.move.armR,[0,0,0]);assert.deepEqual(hero.character.keys[1].pose.scale.armR,[1,1,1]);
const gen=generateSceneCode({snapshot:scene,catalog});assert.equal(gen.code,generateSceneCode({snapshot:scene,catalog}).code);assert.equal(gen.limitations.length,0,gen.limitations.join('\n'));
const rebuilt=compileScript(gen.code,base,catalog).result.next;
for(const original of scene.objects){const other=rebuilt.objects.find(o=>o.name===original.name);assert.ok(other,original.name);assert.deepEqual(other.transform,original.transform);assert.equal(other.type,original.type);assert.deepEqual(other.options.material,original.options.material);if(original.character){for(const t of [0,1,3]){const a=samplePose(original.character.keys,t,'spins'),b=samplePose(other.character.keys,t,'spins');for(const joint of Object.keys(neutralPose()).filter(k=>k!=='offset'))assert.deepEqual(a.pose[joint],b.pose[joint],joint+' at '+t);assert.deepEqual(a.pose.move,b.pose.move);assert.deepEqual(a.pose.scale,b.pose.scale);}}}
assert.equal(rebuilt.timeline.cameraEnabled,false);assert.equal(rebuilt.groups.length,1);assert.equal(rebuilt.settings.sky.color,'#334455');assert.deepEqual(rebuilt.camera.keys,scene.camera.keys);assert.deepEqual(rebuilt.camera.distortion,scene.camera.distortion);
const a=run('const h=api.scene.addCharacter({id:"h"});api.scene.setAppearance(h,{skinAsset:"skin-image"});');assert.equal(a.objects[0].options.appearance.skinAsset,'skin-image');
for(const [bad,pattern] of [
 ['api.scene.setSky({enabled:"yes"});',/true\/false/],
 ['api.lights.addPoint({id:"p",light:{kind:"spot"}});',/kind/],
 ['api.scene.setGlobalMaterial({texture:"https://example.com/a.png"});',/texture/],
 ['api.lights.setEnvironment({grade:"cinema"});',/Unsupported/],
 ['api.project.switchScene("other");',/not available|not callable|Unknown/i],
 ['const p=api.scene.addProp("rock",{id:"p"});api.scene.setAppearance(p,{tint:"frost"});',/Bob/],
 ['const a=api.scene.addProp("rock",{id:"a"});const b=api.scene.addProp("rock",{id:"b"});api.scene.attach(a,b);api.scene.attach(b,a);',/cycle/],
 ['const h=api.scene.addCharacter({id:"h"});api.scene.setAppearance(h,{armor:{helmet:"fabricated"}});',/armor/]
]){assert.throws(()=>run(bad),e=>{assert.ok(e.line,'located error: '+e.message);return pattern.test(e.message);});}
assert.deepEqual(base.objects,[],'compilation is atomic');
const input='async function main(api) {\nconst x = "}";\nif (true) {\napi.scene.rename("Hello");\n}\n}';
const formatted=indentScript(input);assert.ok(formatted.includes('  const x = "}";\n  if (true) {\n    api.scene.rename'));assert.equal(indentScript(formatted),formatted);assert.ok(indentScript('const x = `A\n  B\nC`;').includes('`A\n  B\nC`'),'template whitespace is untouched');
const completion=scriptCompletions('api.scene.setApp',16);assert.equal(completion.items[0].name,'setAppearance');assert.equal(scriptCompletions('window.fetch',12),null);
console.log('PASS API 5.0: new methods, strict/located validation, immutable compilation, full-spin poses, neutral move/scale resets, materials/faces, groups/lights/sky/camera, supported generation round-trip, formatter and registration-derived completions.');
