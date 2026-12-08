// Complete, independently runnable scripts using the local adapter.
export const CODE_EXAMPLES=[
 {category:'Filmmaking / scene setup',name:'A lit character shot',description:'API 5.0: a named source scene, customized Bob, neutral pose reset and two real grouped lights. Add the scene to your film from the Video Editor.',code:`async function main(api) {
  const {scene, timeline, camera, lights} = api;
  api.project.setGeneratedMode("replace");
  scene.rename("The introduction");
  timeline.setDuration(8);
  const hero = scene.addCharacter({id:"lead", position:{y:1}});
  scene.equip(hero, "none");
  scene.setAppearance(hero, {tint:"frost", armor:{helmet:"iron"}});
  timeline.keyPose(hero, {time:0, parts:{rightArm:{rotation:{x:0}}}});
  timeline.keyPose(hero, {time:3, parts:{rightArm:{rotation:{x:-90}}}}, {ease:"smooth"});
  timeline.keyPose(hero, {time:6, parts:{rightArm:{rotation:{x:0}}}});
  const key = lights.addPoint({id:"key", position:{x:2,y:4,z:3}, light:{color:"#ffe0b0",intensity:14,range:12}});
  const rim = lights.addSpot({id:"rim", position:{x:-2,y:5,z:-2}, light:{color:"#99bbff",intensity:18,angle:32,soft:.5}});
  scene.group({id:"shotLights",name:"Shot lights"}, [key,rim]);
  scene.setSky({enabled:true,color:"#253644"});
  camera.set({position:{x:3,y:2.5,z:6},target:{y:1.7},fov:42});
  timeline.setPlayhead(0);
}`},
 {category:'Custom meshes',name:'Cloned face geometry',description:'A real quad, correctly triangulated; cloned parts are independent, with materials and full-spin animation.',code:`async function main(api) {
  const {scene, mesh, timeline} = api;
  const panel = mesh.group("Panel").faces({vertices:[[-1,0,0],[1,0,0],[1,1,0],[-1,1,0]],faces:[[0,1,2,3]],color:"#e5bb74",emissive:"#aa5522",emissiveIntensity:2});
  const twin = panel.clone("Twin").edit(0,{color:"#79bddd",position:{y:1.2}});
  panel.combine(twin);
  const sign = scene.addMesh(panel,{id:"sign",position:{y:1}});
  scene.setRotationMode(sign,"spins");
  timeline.key(sign,{time:0,rotation:{y:0}});
  timeline.key(sign,{time:4,rotation:{y:360}},{ease:"linear"});
}`},
 {category:'Camera',name:'Long scene with a held shot',description:'API 5.0 long duration, loop, Hold, smoothing and lens-distortion keys. Times remain in seconds.',code:`async function main(api) {
  const {timeline,camera} = api;
  api.project.setGeneratedMode("replace");
  timeline.setDuration(90);
  timeline.setFPS(24);
  timeline.setLoop(false);
  camera.setSmooth(false);
  timeline.keyCamera({time:0,position:{x:6,y:3,z:8},target:{y:1},fov:45},{ease:"hold"});
  timeline.keyCamera({time:30,position:{x:-4,y:2,z:6},target:{y:1},fov:38},{ease:"smooth"});
  timeline.keyCamera({time:90,position:{x:3,y:4,z:10},target:{y:1},fov:50});
  camera.setDistortion([{time:0,amount:0},{time:40,amount:.15},{time:90,amount:0}]);
}`} ,

 {category:'Basics',name:'Create a character',description:'Add an editable character at the origin.',code:`async function main(api) {
  await api.scene.addCharacter({ id: "hero", name: "Hero", position: { x: 0, y: 1, z: 0 } });
}`},
 {category:'Basics',name:'Two characters',description:'Place two individually editable characters.',code:`async function main(api) {
  await api.scene.addCharacter({ id: "hero", position: { x: -2, y: 1, z: 0 } });
  await api.scene.addCharacter({ id: "friend", position: { x: 2, y: 1, z: 0 } });
}`},
 {category:'Basics',name:'Block transforms',description:'Create a block and key its movement, rotation and scale.',code:`async function main(api) {
  const block = api.scene.addAsset("stone", { id: "block", position: { x: 0, y: 1, z: 0 } });
  api.timeline.key(block, { time: 2, position: { x: 2, y: 2, z: 0 }, rotation: { y: 90 }, scale: 1.5 });
}`},
 {category:'Character animations',name:'Walk and wave',description:'Bake a walk, then add an editable wave.',code:`async function main(api) {
  const hero = await api.scene.addCharacter({ id: "hero", position: { x: 0, y: 1, z: 0 } });
  api.timeline.preset(hero, "Walk", { time: 0, duration: 3, from: { x: 0, y: 1, z: 0 }, to: { x: 0, y: 1, z: 3 } });
  api.timeline.preset(hero, "Wave", { time: 3.2, duration: 2 });
}`},
 {category:'Camera',name:'Camera orbit and shot',description:'Set an orbit view and key a second camera shot.',code:`async function main(api) {
  api.camera.orbit({ target: { x: 0, y: 1, z: 0 }, azimuth: 45, elevation: 20, radius: 12 });
  api.timeline.keyCamera({ time: 4, position: { x: 4, y: 3, z: 6 }, target: { x: 0, y: 1, z: 0 }, fov: 40 });
}`},
 {category:'Environment',name:'Desert terrain',description:'Generate seeded desert terrain.',code:`async function main(api) {
  api.terrain.generate({ width: 16, depth: 16, biome: "desert", seed: 7 });
}`},
 {category:'Lighting',name:'Golden hour',description:'Set warm lighting and animate the sun.',code:`async function main(api) {
  api.lights.setEnvironment({ preset: "golden hour" });
  api.timeline.keySun({ time: 0, azimuth: -38, elevation: 42, intensity: 3 });
  api.timeline.keySun({ time: 8, azimuth: 120, elevation: 12, intensity: 1, color: "#ffb27a" });
}`},
 {category:'Custom meshes',name:'Simple sword',description:'Create an editable two-part mesh sword.',code:`async function main(api) {
  const sword = api.mesh.group("Sword")
    .box({ size: { x: 0.15, y: 1, z: 0.1 }, color: "#c8ccd4" })
    .box({ size: { x: 0.5, y: 0.1, z: 0.15 }, position: { y: -0.5 }, color: "#bd913e" });
  api.scene.addMesh(sword, { id: "sword", position: { x: 0, y: 2, z: 0 } });
}`},
 {category:'Advanced',name:'Character with sword',description:'Attach a custom sword to an editable character arm.',code:`async function main(api) {
  const hero = await api.scene.addCharacter({ id: "hero", position: { x: 0, y: 1, z: 0 } });
  const sword = api.scene.addMesh(api.mesh.group("Sword").box({ size: { x: 0.12, y: 1, z: 0.1 }, color: "#c8ccd4" }), { id: "sword" });
  api.scene.attach(sword, api.scene.get("hero:rightArm"));
  api.timeline.keyPose(hero, { time: 1, parts: { rightArm: { rotation: { x: -90 } } } });
}`},
 {category:'Environment',name:'Clearing with a stone house',description:'Seed the ground, build a hollow house, open a door and lay a road.',code:`async function main(api) {
  const {terrain} = api;
  terrain.generate({width:16, depth:16, biome:"plains", amplitude:0, decorate:false});
  terrain.fill({from:{x:-3,y:0,z:-3}, to:{x:3,y:4,z:2}, blockName:"stone", hollow:true});
  terrain.fill({from:{x:0,y:1,z:2}, to:{x:0,y:2,z:2}, blockName:"air"});
  terrain.fill({from:{x:-1,y:0,z:3}, to:{x:1,y:0,z:7}, blockName:"stone"});
  terrain.setBlock({x:2,y:1,z:4,blockName:"grass"});
  terrain.removeBlock({x:2,y:1,z:4});
}`},
 {category:'Environment',name:'Courtyard wall',description:'Make a solid wall with two inclusive corners.',code:`async function main(api) {
  api.terrain.fill({from:{x:-4,y:0,z:0},to:{x:4,y:3,z:0},blockName:"stone"});
}`},
 {category:'Character animations',name:'Run to camera',description:'An eight-second run, wave and camera shot.',code:`async function main(api) {
  api.timeline.setDuration(8);
  const hero = api.scene.addCharacter({id:"runner"});
  api.timeline.preset(hero,"Run",{time:0,duration:4,from:{z:-4},to:{z:0},grounded:true});
  api.timeline.preset(hero,"Wave",{time:4.2,duration:3});
  api.lights.setEnvironment({preset:"golden hour"});
  api.timeline.keyCamera({time:0,position:{y:3,z:7},target:{y:1}});
  api.timeline.keyCamera({time:8,position:{x:2,y:2,z:4},target:{y:1}});
}`},
 {category:'Camera',name:'Portrait thumbnail',description:'Stage a character portrait and warm studio lighting.',code:`async function main(api) {
  api.project.setMode("thumbnail");
  api.scene.addCharacter({id:"subject",position:{y:1}});
  api.lights.setEnvironment({preset:"studio"});
  api.camera.set({position:{x:2,y:2,z:4},target:{y:1.7},fov:35});
  api.timeline.setPlayhead(0);
}`}
];
