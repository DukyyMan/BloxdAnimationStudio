import {launch} from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),results=path.join(root,'tests/results'),html=fs.readFileSync(path.join(root,'START-HERE.html'),'utf8');
fs.mkdirSync(results,{recursive:true});
const checks=[],errors=[],network=[],policyNotes=[];function check(name,pass,detail=''){checks.push({name,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+name+(detail?' — '+detail:''));}
const browser=await launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const context=await browser.newContext({deviceScaleFactor:Number(process.env.STUDIO_TEST_DPR||1),viewport:{width:1440,height:900},offline:true,acceptDownloads:true});
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){const text=m.text();if(text==='Permissions policy violation: focus-without-user-activation is not allowed in this document.')policyNotes.push(text);else errors.push(text);}});page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});}
try{
 const page=await context.newPage();watch(page);await page.addInitScript(()=>localStorage.setItem('studioDevice','desktop'));
 await page.goto('file://'+path.join(root,'START-HERE.html'));await page.waitForFunction(()=>window.STUDIO?.ready,null,{timeout:60000});await page.waitForFunction(()=>!document.querySelector('#loader'));await page.evaluate(()=>{const b=document.querySelector('.dock [data-panel="library"]'),i=document.querySelector('.dock [data-panel="inspector"]'),t=document.querySelector('.dock [data-panel="timeline"]');b.click();i.click();t.click();});await page.waitForTimeout(500);
 const starter=await page.evaluate(()=>STUDIO.projectData());check('standalone opens with the network disabled',starter.version===4&&starter.objects.length===9);

 await page.screenshot({path:path.join(results,'offline-editor.png')});
 await page.evaluate(()=>{const b=document.querySelector('.dock [data-panel="library"]'),i=document.querySelector('.dock [data-panel="inspector"]'),t=document.querySelector('.dock [data-panel="timeline"]');b.click();i.click();t.click();});
 await page.waitForTimeout(500);
 await page.evaluate(()=>{const r=STUDIO.addProp('block',new STUDIO.THREE.Vector3(2,3,4),{block:'stone'});STUDIO.select(r);});
 await page.locator('#rot-y').fill('90');await page.locator('#key-time').fill('3');await page.locator('#key-time').press('Tab');
 check('standalone keeps a typed rotation while selecting the key time',await page.evaluate(()=>Math.abs(STUDIO.selected.root.rotation.y-Math.PI/2)<1e-6&&!!STUDIO.selected.draft));
 await page.locator('#key-pose').click();await page.evaluate(()=>STUDIO.seek(1.5));
 check('standalone fixes the first-late-key animation, not only the modular app',await page.evaluate(()=>STUDIO.selected.keys.length===2&&STUDIO.selected.keys[0].time===0&&Math.abs(STUDIO.selected.root.rotation.y-Math.PI/4)<1e-6));
 await page.locator('#open-export').click();const promise=page.waitForEvent('download',{timeout:60000});await page.locator('#export-mp3').click();const download=await promise;await download.saveAs(path.join(results,'offline-soundtrack.mp3'));
 const bytes=fs.readFileSync(path.join(results,'offline-soundtrack.mp3'));check('standalone can encode and download MP3 fully offline',bytes[0]===255&&bytes.length>100000,bytes.length+' bytes');await page.locator('#export-dialog .dialog-close').click();
 const legacy=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/v1-project.json')));await page.evaluate(d=>STUDIO.loadProject(d),legacy);
 check('version 1 projects migrate without losing tool stands',await page.evaluate(()=>STUDIO.objects.filter(r=>r.type==='tool').length===2&&STUDIO.objects.filter(r=>r.type==='block'&&r.options.block==='log').length===2&&STUDIO.world.count===956));
 await page.evaluate(d=>STUDIO.loadProject(d),starter);await page.evaluate(()=>{const i=document.querySelector('.dock [data-panel="inspector"]');if(!document.body.classList.contains('panel-inspector'))i.click();});await page.locator('#scope-held').click();await page.waitForTimeout(200);
 check('scope buttons correctly identify the selected held item',await page.locator('#scope-held').evaluate(el=>el.classList.contains('active'))&&!(await page.locator('#whole-player').evaluate(el=>el.classList.contains('active'))));
 await page.evaluate(()=>STUDIO.focusObject(STUDIO.selected));await page.screenshot({path:path.join(results,'offline-bob-closeup.png')});
 const videoFile=path.join(results,'Maple-clearing-demo.webm');if(fs.existsSync(videoFile)){
  const video=await page.evaluate(async bytes=>{const data=new Uint8Array(bytes),url=URL.createObjectURL(new Blob([data],{type:'video/webm'})),v=document.createElement('video');v.muted=true;const metadata=new Promise((resolve,reject)=>{v.onloadedmetadata=()=>resolve({duration:v.duration,width:v.videoWidth,height:v.videoHeight});v.onerror=()=>reject(new Error('WebM video did not decode'));});v.src=url;const info=await metadata;URL.revokeObjectURL(url);const audio=await STUDIO.soundtrack.context().decodeAudioData(data.buffer.slice(0)),s=audio.getChannelData(0);let sum=0;for(const n of s)sum+=n*n;return{...info,audioDuration:audio.duration,rms:Math.sqrt(sum/s.length)};},[...fs.readFileSync(videoFile)]);
  // The normal export is frame-based: verify clip timing, allowing codec padding.
  check('WebM export contains decodable moving-picture and audio tracks',video.width>500&&video.height>300&&Number.isFinite(video.duration)&&Math.abs(video.duration-8)<.05&&Math.abs(video.audioDuration-8)<.05&&video.rms>.003,JSON.stringify(video));
 }
 const filmOffline=await page.evaluate(async()=>{const F=STUDIO.filmmaking;await F.project.add(F.project.active.id);await F.open('film');for(const s of F.project.project.scenes)F.addScene(s.id);F.addTitle('subtitle');const f=F.project.project.film;f.clips[0].duration=.25;f.clips[1].start=.25;f.clips[1].duration=.25;f.clips[2].start=0;f.clips[2].duration=.5;F.renderAll();await F.seek(.3);const full=STUDIO.fullProjectData(),r=await F.exportFilm({format:'webm',width:160,height:90,fps:12,bitrate:400000,audio:false});return {scenes:full.scenes.length,clips:full.film.clips.length,version:full.version,bytes:r.blob.size,frames:r.frames,format:r.format};});
 check('standalone renders a two-scene film with a subtitle entirely offline',filmOffline.scenes===2&&filmOffline.clips===3&&filmOffline.version===5&&filmOffline.bytes>1000&&filmOffline.format==='webm',JSON.stringify(filmOffline));
 await page.evaluate(d=>STUDIO.loadProject(d),starter);
 // v4.1 removed the unused AI command dialog; the AI Prompt Builder and Code Editor stay. The local command compiler still validates offline.
 check('unused AI command dialog is removed (no API key UI anywhere)',await page.evaluate(()=>!document.querySelector('#open-ai')&&!document.querySelector('#ai-dialog')&&!document.querySelector('#ai-key')));
 check('local command compiler still validates a plan without networking',await page.evaluate(()=>{const r=STUDIO.ai.compile({title:'Offline',summary:'',commands:[{op:'seek',time:2}]});return !!r&&STUDIO.objects.length===9;}));
 // Stop the first software-rendered context before opening the opaque iframe.
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;STUDIO.soundtrack.stopPreview();});const host=await context.newPage();watch(host);
 await host.setContent('<html><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe></body></html>');
 const locked=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src data: blob:; media-src data: blob:;">');await host.locator('iframe').evaluate((el,text)=>el.srcdoc=text,locked);
 const handle=await host.locator('iframe').elementHandle(),frame=await handle.contentFrame();await frame.waitForFunction(()=>window.STUDIO?.ready,null,{timeout:90000});
 // The sandboxed preview has no localStorage, so the device gate must be answered in-page.
 await frame.evaluate(()=>{if(document.querySelector('#device-dialog')?.open)document.querySelector('#choose-desktop').click();});
 const opaque=await frame.evaluate(async()=>{const B=STUDIO,mp3=await B.soundtrack.mp3(2);B.setScope('held');B.setMode('rotate');B.cleanRender();return{blocks:B.world.count,tools:B.toolNames.length,png:document.querySelector('#scene').toDataURL().length,mp3:mp3.size,held:B.gizmo.object===B.selected.character.mount.children[0],downloadNote:!document.querySelector('#sandbox-note').hidden};});
 check('opaque sandbox preview renders all local assets',opaque.blocks===956&&opaque.tools>=2406&&opaque.png>30000,JSON.stringify(opaque));
 check('rotation and MP3 encoding work inside the restricted preview',opaque.held&&opaque.mp3>30000);
 check('embedded preview explains the download restriction',opaque.downloadNote);
 await frame.evaluate(()=>{const b=document.querySelector('.dock [data-panel="library"]'),i=document.querySelector('.dock [data-panel="inspector"]'),t=document.querySelector('.dock [data-panel="timeline"]');b.click();i.click();t.click();const r=STUDIO.addProp('block',new STUDIO.THREE.Vector3(2,3,4),{block:'stone'});STUDIO.select(r);});await frame.waitForTimeout(500);await frame.locator('#rot-y').fill('90');await frame.locator('#key-time').fill('3');await frame.locator('#key-time').press('Tab');await frame.locator('#key-pose').click();await frame.evaluate(()=>STUDIO.seek(1.5));
 check('fixed edit-first / time-second workflow animates inside the opaque preview',await frame.evaluate(()=>STUDIO.selected.keys.length===2&&Math.abs(STUDIO.selected.root.rotation.y-Math.PI/4)<1e-6));
 check('opaque preview has no AI command dialog or API key interface',await frame.evaluate(()=>!document.querySelector('#ai-dialog')&&!document.querySelector('#ai-key')));
 check('local command compiler also works in the opaque file preview',await frame.evaluate(()=>!!STUDIO.ai.compile({title:'Offline',summary:'',commands:[{op:'seek',time:1}]})));
 await frame.locator('#duration').fill('2');await frame.locator('#duration').press('Tab');await frame.locator('#open-export').click();await frame.locator('#video-size').selectOption('640x360');await frame.locator('#video-format').selectOption('webm');await frame.locator('#record-audio').uncheck();await frame.locator('#rec').click();await frame.waitForFunction(()=>!STUDIO.video.busy,null,{timeout:120000});
 check('restricted preview can retain a locally rendered clip without an auto-download',await frame.evaluate(()=>!!STUDIO.video.result&&STUDIO.video.result.blob.size>1000&&!document.querySelector('#video-ready').hidden&&document.querySelector('#video-download').href.startsWith('blob:')));
 check('restricted preview still explains that its parent can block downloads',await frame.evaluate(()=>!document.querySelector('#sandbox-note').hidden&&document.querySelector('#sandbox-note').textContent.includes('block downloads')));
 check('no remote runtime requests',network.length===0,network.join(' | '));check('no offline or sandbox application errors (host focus-policy notices reported separately)',errors.length===0,errors.join(' | '));
}catch(e){check('offline runner completed',false,e.stack);}
finally{await browser.close();fs.writeFileSync(path.join(results,'offline-v2-report.json'),JSON.stringify({date:'2026-12-07',version:'5.0.0',checks,errors,network,policyNotes},null,2));const failures=checks.filter(c=>!c.pass);console.log(`\n${checks.length-failures.length}/${checks.length} offline checks passed.`);process.exitCode=failures.length?1:0;}
