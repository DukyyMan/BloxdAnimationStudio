// Render source scenes without changing the authoring workspace. This is a
// scene-data adapter, not another renderer: the studio lends its ONE WebGL
// context while the Film/Scenes workspace is visible. At most two hydrated
// scenes are retained (for dissolves). All sampling uses the studio tracks.
import * as THREE from 'three';
import {makeBlock,makeTool,makeLamp,textures,pixelTexture,setLocalToolLighting,animatedAssetTexture,sharedAssetResources} from './assets.js';
import {VoxelWorld,createTree,createRock} from './world.js';
import {createCharacter,applyPose,copyPose,presetPose,equip,setDetached,JOINTS} from './character.js';
import {applyAppearance} from './character-look.js';
import {wearArmor} from './armor.js';
import {createEmitter,setEmitterTexture} from './fx.js';
import {CameraTrack,samplePose,sampleTransform,sampleScalar,keyInterval} from './tracks.js';
import {applyMaterialSpec,applyGlobalMaterialOverrides,prepareLoadedMaterials} from './scene-materials.js';
import {normalizeLightConfig,flickerGain,LIGHT_PRESETS,MAX_DYNAMIC_LIGHTS,MAX_EMITTER_LIGHTS} from './lights.js';
import {renderDistanceUniform,clampRenderDistance,applyRenderDistance} from './render-dist.js';
import {setWaterTime,updateWaterEnv} from './water.js';
import {disposeSceneRoots} from './dispose-scene.js';
import {DEFAULT_LIGHT} from './film-project.js';
const setTransform=(root,t)=>{root.position.fromArray(t.position);root.rotation.set(...t.rotation);root.scale.fromArray(t.scale);};
const loadTexture=async url=>pixelTexture(await new THREE.TextureLoader().loadAsync(url));
const check=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
function sampleSun(keys,t){const a=keyInterval(keys||[],t);if(!a)return {};const [l,r,f]=a,out={};for(const [key,target] of [['azimuth','az'],['elevation','el'],['intensity','power']])if(l[key]!=null)out[target]=THREE.MathUtils.lerp(l[key],r[key]??l[key],f);if(l.color)out.color='#'+new THREE.Color(l.color).lerp(new THREE.Color(r.color||l.color),f).getHexString();return out;}
export class FilmSceneRenderer {
  constructor(renderer,{baseBlockMaps=()=>null}={}){this.renderer=renderer;this.baseBlockMaps=baseBlockMaps;this.cache=new Map();this.ownedTextures=new Set();}
  async get(entry,signal){
    check(signal);const key=entry.id+':'+entry.revision;
    if(this.cache.has(key)){const value=this.cache.get(key);this.cache.delete(key);this.cache.set(key,value);return value;}
    // Revisions invalidate obsolete source runtimes immediately.
    for(const [k,v] of this.cache)if(k.startsWith(entry.id+':')){this.disposeRuntime(v);this.cache.delete(k);}
    const v={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(45,1,.1,4000),records:[],textures:[],data:entry.data};
    try{await this.hydrate(v,signal);check(signal);this.cache.set(key,v);while(this.cache.size>2){const [k,r]=this.cache.entries().next().value;this.disposeRuntime(r);this.cache.delete(k);}return v;}catch(e){this.disposeRuntime(v);throw e;}
  }
  async hydrate(v,signal){
    const d=v.data;
    v.lightCount=0;v.emitterLightCount=0;v.images=[];for(const a of d.images||[]){check(signal);const tex=await loadTexture(a.url);v.textures.push(tex);v.images.push({...a,tex});}
    const overrides=new Map();for(const [key,url] of Object.entries(d.customTextures||{})){const tex=await loadTexture(url);v.textures.push(tex);overrides.set(key,tex);}
    v.world=new VoxelWorld();v.world.map=new Map(d.world.blocks);v.world.rebuild();v.scene.add(v.world.group);
    v.sun=new THREE.DirectionalLight(0xffffff,3);v.sun.shadow.mapSize.set(1024,1024);v.sun.shadow.normalBias=.025;v.sun.shadow.bias=-.00008;Object.assign(v.sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:.5,far:300});v.sun.shadow.camera.updateProjectionMatrix();v.sun.target.position.set(0,1,0);
    v.hemi=new THREE.HemisphereLight(0xe8f4f5,0x84917c,1.5);v.scene.add(v.sun,v.sun.target,v.hemi);
    v.floor=new THREE.Mesh(new THREE.PlaneGeometry(1250,1250),new THREE.MeshStandardMaterial({color:0xabb9a9,roughness:1}));v.floor.rotation.x=-Math.PI/2;v.floor.position.y=-3.04;v.floor.receiveShadow=true;v.scene.add(v.floor);
    if(d.skybox){v.sky=await loadTexture(d.skybox);v.sky.mapping=THREE.EquirectangularReflectionMapping;v.textures.push(v.sky);}
    v.track=new CameraTrack();v.track.keys=structuredClone(d.camera.keys);v.track.smooth=d.camera.smooth!==false;v.track.rebuild();
    for(const source of d.objects){
      check(signal);const r={...source,options:source.options||{}};let root;
      if(r.type==='character'){
        const c=r.character=createCharacter(r.name),a=source.character;
        const skin=(r.options.appearance?.skinAsset?v.images.find(x=>x.id===r.options.appearance.skinAsset)?.url:null)||a.skin||r.options.appearance?.skin;if(skin){c.material.map=await loadTexture(skin);v.textures.push(c.material.map);c.skinData=skin;}
        for(const [joint,base] of Object.entries(a.detached||{}))if(JOINTS[joint])setDetached(c,joint,base);
        equip(c,a.tool||'none');wearArmor(c,a.armor);applyAppearance(c,r.options.appearance||{tint:r.options.skin});applyPose(c,a.pose);c.markers.visible=false;
        if(a.held&&c.mount.children[0])setTransform(c.mount.children[0],a.held);
        r.characterData=a;root=c.root;
      }else if(r.object){root=prepareLoadedMaterials(await new THREE.ObjectLoader().parseAsync(r.object));if((r.animPlaying||r.mixerTime>0)&&root.animations.length){r.mixer=new THREE.AnimationMixer(root);r.mixer.clipAction(root.animations[0]).play();r.mixer.setTime(r.mixerTime||0);}}
      else if(r.type==='block')root=makeBlock(r.options.block);
      else if(r.type==='tool')root=makeTool(r.options.asset,1.2);
      else if(r.type==='tree')root=createTree(!!r.options.autumn);
      else if(r.type==='rock')root=createRock();
      else if(r.type==='lamp')root=makeLamp();
      else if(['point-light','spot-light'].includes(r.type))root=new THREE.Group();
      else if(r.type==='particles'){r.emitter=createEmitter(r.options.ptype||'fire',r.options.seed||42);root=r.emitter.root;const tex=v.images.find(a=>a.id===r.options.ptex)?.tex;if(tex)setEmitterTexture(r.emitter,tex);}
      else throw new Error('Cannot render '+r.name+' ('+r.type+'). Reopen and repair the source scene.');
      r.root=root;setTransform(root,r.transform);root.visible=r.options.visibility!==false;root.name=r.name;v.records.push(r);v.scene.add(root);
      // Film lights are local; they do not consume the live studio registry's
      // global light budget or alter its deterministic flicker seed.
      const preset=r.type==='particles'?(r.options.ptype||'fire'):r.type;
      if((LIGHT_PRESETS[preset]||r.options.light)&&v.lightCount<MAX_DYNAMIC_LIGHTS&&(r.type!=='particles'||v.emitterLightCount<MAX_EMITTER_LIGHTS)){const cfg=normalizeLightConfig(r.options.light,preset);const light=cfg.kind==='spot'?new THREE.SpotLight(cfg.color,cfg.intensity,cfg.range,THREE.MathUtils.degToRad(cfg.angle),cfg.soft,cfg.decay):new THREE.PointLight(cfg.color,cfg.intensity,cfg.range,cfg.decay);light.position.fromArray(cfg.position);if(light.isSpotLight){const target=new THREE.Object3D();target.position.set(0,-1,0);root.add(target);light.target=target;}root.add(light);r.light={light,cfg,seed:v.lightCount++};if(r.type==='particles')v.emitterLightCount++;}
    }
    // Material instances are never shared between a film runtime and the
    // authoring workspace, including unedited block prototype materials.
    setLocalToolLighting(!!d.light?.toolLit,v.scene);
    const shared=sharedAssetResources();v.animated=[];
    v.scene.traverse(o=>{if(!o.material)return;const clone=m=>{if(!shared.has(m))return m;const n=m.clone();n.userData={...m.userData,__ownedMaterial:true};delete n.userData.__materialOriginal;
      if(m.isShaderMaterial)n.uniforms=m.uniforms;else applyRenderDistance(n);
      // Shader uniforms are shared deliberately: film and studio rendering are
      // serialized, and water time/environment are set immediately before draw.
      if(animatedAssetTexture(m,0))v.animated.push({source:m,mesh:o,material:n,block:o.userData.blockType||o.userData.block});return n;};o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);});
    const blockTextures=(root,type)=>root.traverse(o=>{const block=o.userData.blockType||o.userData.block||type;if(!o.material||!block)return;const baseline=this.baseBlockMaps(block);const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m,i)=>{if(overrides.has(block))m.map=overrides.get(block);else if(baseline)m.map=baseline[i]||null;m.needsUpdate=true;});});
    blockTextures(v.world.group);for(const r of v.records)blockTextures(r.root,r.type==='block'?r.options.block:null);
    for(const r of v.records){if(r.options.material)applyMaterialSpec(r.root,r.options.material,{textures,imageAssets:v.images});const a=r.options.attach;if(a){const parent=v.records.find(p=>p.id===a.parent);const anchor=a.part&&parent?.character?.joints[a.part]||parent?.root;if(!anchor)throw new Error('Missing scene attachment parent.');anchor.add(r.root);}}
    applyGlobalMaterialOverrides(v.records,d.settings,{textures,imageAssets:v.images});
    v.animated=v.animated.filter(a=>!overrides.has(a.block)&&!d.settings?.material?.texture&&!v.records.some(r=>r.options.material?.texture&&(()=>{let o=a.mesh;while(o){if(o===r.root)return true;o=o.parent;}return false;})()));
  }
  async render(entry,time,width,height,signal){
    const v=await this.get(entry,signal),d=v.data,renderer=this.renderer;check(signal);
    if(renderer.getContext().isContextLost())throw new Error('WebGL context lost. Save your project, reload and use a lower preview/export resolution.');
    const t=Math.max(0,Math.min(d.timeline.duration,time));for(const a of v.animated){const map=animatedAssetTexture(a.source,t);const mats=Array.isArray(a.mesh.material)?a.mesh.material:[a.mesh.material];for(const m of mats)if(m===a.material||m.userData===a.material.userData){m.map=map;if(m.emissiveMap)m.emissiveMap=map;}}setWaterTime(t);
    for(const r of v.records){
      if(r.character){const a=r.characterData,s=samplePose(a.keys||[],t,r.rotationMode);if(s){setTransform(r.root,s);applyPose(r.character,s.pose);if(s.held&&r.character.mount.children[0])setTransform(r.character.mount.children[0],s.held);}else{setTransform(r.root,r.transform);applyPose(r.character,a.live?presetPose(a.preset,t*a.speed,true):a.pose);}}
      else{const s=sampleTransform(r.keys||[],t,r.rotationMode);setTransform(r.root,s||r.transform);}
      r.emitter?.update(t);r.mixer?.setTime(r.animPlaying?t:(r.mixerTime||0));if(r.light){const {cfg,light,seed}=r.light;light.intensity=cfg.enabled?cfg.intensity*flickerGain(t,cfg.flicker,seed):0;}
    }
    const k=d.timeline.cameraEnabled!==false?v.track.sample(t):null,c=v.camera;
    if(k){c.position.copy(k.position);c.quaternion.copy(k.quaternion);c.fov=k.fov;}else{const view=d.camera.view||d.camera.keys[0];c.position.fromArray(view.position);if(view.quaternion)c.quaternion.fromArray(view.quaternion);else c.lookAt(new THREE.Vector3().fromArray(view.target));c.fov=view.fov;}
    const amount=sampleScalar(d.camera.distortion||[],t);if(amount){c.fov=Math.min(150,c.fov*(1+amount*.85)+amount*amount*14);c.rotateZ(Math.sin(t*1.7)*amount*.05);}c.aspect=width/height;c.updateProjectionMatrix();
    const L={...DEFAULT_LIGHT,...d.light,...sampleSun(d.light?.keys,t)},az=L.az*Math.PI/180,el=L.el*Math.PI/180;
    v.sun.position.set(Math.sin(az)*Math.cos(el)*36,Math.sin(el)*36,Math.cos(az)*Math.cos(el)*36);v.sun.color.set(L.color);v.sun.intensity=L.power;v.sun.castShadow=L.shadows;v.hemi.intensity=L.fill;
    const sky=d.settings?.sky?.enabled?d.settings.sky.color:L.sky;v.scene.background=v.sky||new THREE.Color(sky);v.floor.material.color.set(sky).multiplyScalar(.88);renderDistanceUniform.value=clampRenderDistance(L.renderDist);v.scene.fog=L.fog?new THREE.Fog(d.settings?.sky?.enabled?sky:(L.fogColor||sky),Math.max(4,renderDistanceUniform.value*.45),Math.max(20,renderDistanceUniform.value*1.02)):null;
    updateWaterEnv({sunDir:v.sun.position,sky,fog:v.scene.fog?{color:sky,near:v.scene.fog.near,far:v.scene.fog.far}:null});renderer.toneMappingExposure=L.exposure;renderer.shadowMap.enabled=L.shadows;renderer.shadowMap.type=L.soft?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
    renderer.setPixelRatio(1);if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
    renderer.render(v.scene,c);return renderer.domElement;
  }
  disposeRuntime(v){for(const r of v.records){r.mixer?.stopAllAction();r.mixer?.uncacheRoot(r.root);}v.sun?.shadow.map?.dispose();disposeSceneRoots([v.scene]);for(const tex of v.textures)tex.dispose();v.scene.clear();}
  clear(){for(const v of this.cache.values())this.disposeRuntime(v);this.cache.clear();}
}
