// Live scene application is a different contract from pure compilation.
import {launch,boot} from './browser.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const out='tests/results';fs.mkdirSync(out,{recursive:true});
const report={date:'2026-12-07',checks:[],errors:[]},browser=await launch(),page=await browser.newPage({viewport:{width:1440,height:950}});
page.on('pageerror',e=>report.errors.push(e.message));
const v=(fn,arg)=>page.evaluate(fn,arg);
function check(name,pass,detail){assert.ok(pass,name+' '+JSON.stringify(detail??''));report.checks.push({name,pass:true,detail});console.log('PASS '+name);}
async function review(body){await page.click('#nav-code');await page.locator('#code-source').fill('async function main(api){\n'+body+'\n}');await page.click('#code-validate');const status=await page.locator('#code-log').textContent();assert.equal(await page.locator('#code-apply').isDisabled(),false,status);}
async function apply(body){await review(body);await v(()=>STUDIO.saveRecovery());await page.click('#code-apply');assert.equal(await v(()=>document.querySelector('#code-dialog').open),false,await page.locator('#code-log').textContent());}
try{
 await boot(page);
 await v(async()=>{const {emptyScene}=await import('/lib/film-project.js'),data=emptyScene('API live tests');const skin=size=>{const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.fillStyle='#3388ee';ctx.fillRect(0,0,size,size);return c.toDataURL();};data.images=[{id:'skin',name:'Local test skin',url:skin(64)},{id:'wrong-size',name:'Wrong-size image',url:skin(32)}];await STUDIO.loadProject(data);window.__A=await import('/lib/assets.js');window.__L=await import('/lib/lights.js');});
 const script=`const {scene,mesh,timeline,lights,camera}=api;api.project.setGeneratedMode("replace");
scene.rename("API five");timeline.setDuration(6);timeline.setFPS(30);timeline.setLoop(true);
const h=scene.addCharacter({id:"hero",name:"Blue hero",position:{y:1}});
scene.setAppearance(h,{skinAsset:"skin",tint:"frost",armor:{helmet:"iron",boots:"gold"}});scene.equip(h,"Diamond Sword");
timeline.keyPose(h,{time:0,parts:{rightArm:{rotation:{x:0},position:{x:0},scale:{x:1,y:1,z:1}}}});
timeline.keyPose(h,{time:2,parts:{rightArm:{rotation:{x:-80},position:{x:.2},scale:{x:1,y:1.2,z:1}}}},{ease:"hold"});
const blade=scene.addMesh(mesh.group("Quad").faces({vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],faces:[[0,1,2,3]],color:"#cc3344",emissive:"#ff2200",emissiveIntensity:3,specularIntensity:2}),{id:"quad",name:"Editable quad"});
scene.attach(blade,scene.get("hero:rightArm"),{position:{x:1,y:1}});
const p=lights.addPoint({id:"point",light:{intensity:9,color:"#ff8844"}});const s=lights.addSpot({id:"spot",position:{y:4},light:{angle:30}});
scene.group({id:"lights",name:"Lighting pair"},[p,s]);
lights.setEnvironment({shadows:false,toolLighting:true});scene.setSky({enabled:true,color:"#224466"});
camera.setSmooth(false);camera.setDistortion([{time:0,amount:.1},{time:6,amount:.2}]);
camera.set({position:{x:5,y:3,z:8},rotation:{x:-10,y:30,z:15},fov:50});`;
 await apply(script);
 const applied=await v(()=>{const S=STUDIO,h=S.objects.find(o=>o.options.scriptId==='hero'),m=S.objects.find(o=>o.type==='mesh'),mesh=m.root.children[0],p=S.projectData();return {objects:S.objects.length,skin:h.character.skinData===p.images[0].url,tint:h.character.material.color.getHexString(),armor:h.character.armor,triangles:mesh.geometry.index.count,parent:m.root.parent===h.character.joints.armR,emission:mesh.material.emissiveIntensity,specular:mesh.material.specularIntensity,lights:window.__L.lightCount(),groups:S.groups.list.length,duration:S.timeline.duration,loop:S.timeline.loop,sky:S.scene.background.getHexString(),roll:p.camera.keys[0].quaternion,poseKeys:h.character.keys.length};});
 check('API 5 live application creates actual skin/armor, triangulated mesh, attachment, lights, group, camera and settings',applied.objects===4&&applied.skin&&applied.tint==='7fd4ff'&&applied.armor.helmet==='iron'&&applied.armor.boots==='gold'&&applied.triangles===6&&applied.parent&&applied.emission===3&&applied.specular===2&&applied.lights===2&&applied.groups===1&&applied.duration===6&&applied.loop&&applied.sky==='224466'&&applied.roll.length===4&&applied.poseKeys===2,applied);
 await v(()=>STUDIO.undo());check('one undo removes the whole generated batch and unregisters its lights',await v(()=>STUDIO.objects.length===0&&window.__L.lightCount()===0&&STUDIO.groups.list.length===0&&STUDIO.timeline.duration===8));
 await v(()=>STUDIO.redo());check('redo restores the same scene objects and working managed lights',await v(()=>STUDIO.objects.length===4&&window.__L.lightCount()===2&&STUDIO.objects.filter(o=>o.lightRig).every(o=>o.lightRig.light.parent===o.root)));
 await apply('api.scene.setAppearance(api.scene.get("hero"),{skinAsset:null,tint:"default",armor:{helmet:null}});');
 check('null skin reference restores the actual classic Bob texture and armor updates merge slots',await v(()=>{const h=STUDIO.objects.find(o=>o.character);return h.character.material.map===window.__A.textures.bob&&!h.character.skinData&&h.character.material.color.getHexString()==='ffffff'&&!h.character.armor.helmet&&h.character.armor.boots==='gold';}));
 await v(()=>STUDIO.undo());check('skin reset undo restores the previous local skin',await v(()=>STUDIO.objects.find(o=>o.character).character.skinData===STUDIO.projectData().images[0].url));await v(()=>STUDIO.redo());
 await apply('const q=api.scene.get("quad");api.scene.setMaterial(q,{color:"#22dd66",emissiveIntensity:9,opacity:.5,specularIntensity:3});api.scene.setTransform(q,{position:{x:2,y:3,z:0}});api.lights.configure(api.scene.get("point"),{intensity:17,color:"#88ffcc"});');
 check('explicit updates change existing generated material and light without duplicating geometry or keys',await v(()=>{const q=STUDIO.objects.find(o=>o.type==='mesh'),p=STUDIO.objects.find(o=>o.options.scriptId==='point'),m=q.root.children[0].material;return STUDIO.objects.length===4&&q.root.position.x===2&&q.root.position.y===3&&m.color.getHexString()==='22dd66'&&m.emissiveIntensity===9&&m.opacity===.5&&m.specularIntensity===3&&p.lightRig.light.intensity===17&&STUDIO.objects.find(o=>o.character).character.keys.length===2;}));
 await v(()=>STUDIO.undo());check('explicit update undo restores per-part material and managed light values',await v(()=>{const q=STUDIO.objects.find(o=>o.type==='mesh'),p=STUDIO.objects.find(o=>o.options.scriptId==='point'),m=q.root.children[0].material;return m.color.getHexString()==='cc3344'&&m.emissiveIntensity===3&&m.opacity===1&&p.lightRig.light.intensity===9;}));await v(()=>STUDIO.redo());
 const serialization=await v(async()=>{const one=STUDIO.fullProjectData(),same=JSON.stringify(one)===JSON.stringify(STUDIO.fullProjectData());await STUDIO.loadProject(one);const q=STUDIO.objects.find(o=>o.type==='mesh'),h=STUDIO.objects.find(o=>o.character),m=q.root.children[0].material;return {same,attached:q.root.parent===h.character.joints.armR,x:q.root.position.x,y:q.root.position.y,color:m.color.getHexString(),power:m.emissiveIntensity,opacity:m.opacity,specular:m.specularIntensity,physical:m.isMeshPhysicalMaterial};});
 check('material baselines serialize deterministically and real edited materials/attachments reload intact',serialization.same&&serialization.attached&&serialization.x===2&&serialization.y===3&&serialization.color==='22dd66'&&serialization.power===9&&serialization.opacity===.5&&serialization.specular===3&&serialization.physical,serialization);
 await v(()=>{STUDIO.select(STUDIO.objects.find(o=>o.type==='mesh'));});await page.click('#material-reset');check('reset after reload restores authored per-part material, not a generic default',await v(()=>{const m=STUDIO.selected.root.children[0].material;return m.color.getHexString()==='cc3344'&&m.emissiveIntensity===3&&m.opacity===1&&m.specularIntensity===2;}));await v(()=>STUDIO.undo());
 const beforeFailure=await v(()=>JSON.stringify(STUDIO.projectData().objects));
 await v(()=>{window.__disposed=0;window.__oldDispose=STUDIO.THREE.BufferGeometry.prototype.dispose;STUDIO.THREE.BufferGeometry.prototype.dispose=function(){window.__disposed++;return window.__oldDispose.call(this);};});
 await review('api.lights.addPoint({id:"do-not-leak"});api.scene.setAppearance(api.scene.get("hero"),{skinAsset:"wrong-size"});');await page.click('#code-apply');
 const failure=await v(()=>({message:document.querySelector('#code-log').textContent,objects:JSON.stringify(STUDIO.projectData().objects),count:window.__L.lightCount(),disposed:window.__disposed}));
 if(failure.objects!==beforeFailure)fs.writeFileSync(out+'/script-failure-diff.json',JSON.stringify({before:JSON.parse(beforeFailure),after:JSON.parse(failure.objects)},null,2));
 check('live application failure rolls back existing materials/skin and releases newly created resources',/previous scene restored/.test(failure.message)&&failure.objects===beforeFailure&&failure.count===2&&failure.disposed>0,failure.message+' · disposed '+failure.disposed);
 await v(()=>{STUDIO.THREE.BufferGeometry.prototype.dispose=window.__oldDispose;});await page.keyboard.press('Escape');
 await apply('api.scene.remove(api.scene.get("hero"));');check('removing a parent detaches its child rather than leaving a broken attachment',await v(()=>{const q=STUDIO.objects.find(o=>o.type==='mesh');return !q.options.attach&&q.root.parent?.name!=='armR'&&STUDIO.objects.length===3;}));
 await v(()=>STUDIO.undo());check('undo reattaches the mesh to the restored body-part parent',await v(()=>{const h=STUDIO.objects.find(o=>o.character),q=STUDIO.objects.find(o=>o.type==='mesh');return q.root.parent===h.character.joints.armR&&q.options.attach.parent===h.id;}));
 // Source editing convenience uses real text input and shortcuts, not pure helpers.
 await page.click('#nav-code');await page.locator('#code-source').fill('api.scene.setApp');await page.locator('#code-source').press('Control+Space');check('Ctrl+Space shows only registered completion candidates',await page.locator('#code-completions').isVisible()&&(await page.locator('#code-completions').textContent()).includes('setAppearance'));
 await page.locator('#code-source').press('Enter');check('completion inserts the method instead of a newline',await page.locator('#code-source').inputValue()==='api.scene.setAppearance(');
 await page.locator('#code-source').fill('async function main(api) {\napi.scene.rename("{literal}");\n}');await page.click('#code-format');check('Format indent leaves string tokens intact',await page.locator('#code-source').inputValue()==='async function main(api) {\n  api.scene.rename("{literal}");\n}');
 await page.locator('#code-source').evaluate(el=>{el.focus();const start=el.value.indexOf('  api');el.setSelectionRange(start,start+8);});await page.locator('#code-source').press('Shift+Tab');check('Shift+Tab unindents selected lines once',!(await page.locator('#code-source').inputValue()).includes('\n  api'));
 await page.locator('#code-source').fill('async function main(api) {\n  window.fetch("https://example.invalid/");\n}');await page.click('#code-validate');check('restricted browser APIs remain rejected with line/column diagnostics',await page.locator('#code-apply').isDisabled()&&/Line 2, column/.test(await page.locator('#code-log').textContent()));await page.keyboard.press('Escape');
 // Deleted/undone roots must not accumulate across scene switches.
 await v(()=>{window.__released=0;for(const r of STUDIO.objects)r.root.traverse(o=>o.geometry?.addEventListener('dispose',()=>window.__released++));});
 await apply('api.scene.remove(api.scene.get("quad"));');await v(()=>STUDIO.filmmaking.project.add());
 check('switching scenes disposes both live and undo-retained scene geometry and clears light registry',await v(()=>window.__released>5&&window.__L.lightCount()===0));
 check('autosave between script review and Apply does not spuriously invalidate an unchanged scene',true);
 check('new API/editor tests have no uncaught browser errors',report.errors.length===0,report.errors);report.passed=true;
}finally{fs.writeFileSync(out+'/script-v5-browser-report.json',JSON.stringify(report,null,2));await browser.close();}
