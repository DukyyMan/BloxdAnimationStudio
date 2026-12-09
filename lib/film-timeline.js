// Film editing is plain, non-destructive data. Scene scripts never receive this
// model. Seconds are authoritative; UI edits quantize to the film frame rate.
import {inferFilmFormat} from './film-format.js';
export const FILM_VERSION = 1;
export const MAX_FILM_SECONDS = 7200;
export const TRANSITIONS = ['cut', 'dissolve', 'black', 'white', 'wipe', 'zoom-in', 'zoom-out', 'slide-left', 'slide-right', 'flash'];
export const id = prefix => prefix + '-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36));
export const copy = value => structuredClone(value);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const quantize = (t, fps = 24) => Math.round(t * fps) / fps;
export const clipEnd = c => c.start + c.duration;
export const filmDuration = film => Math.max(0, ...film.clips.map(clipEnd));
export const trackAccepts = (track, clip) => track && (track.kind === 'audio' ? clip.kind === 'audio' : track.kind === 'overlay' ? ['text', 'shape', 'image'].includes(clip.kind) : ['scene', 'video', 'image'].includes(clip.kind));
export function createFilm() {
  return {version:FILM_VERSION, fps:24, width:1280, height:720, aspect:'landscape', background:'#000000', playhead:0, zoom:70, previewScale:.5,
    tracks:[{id:id('track'),name:'Titles',kind:'overlay',muted:false,solo:false},{id:id('track'),name:'Video 2',kind:'video',muted:false,solo:false},{id:id('track'),name:'Video 1',kind:'video',muted:false,solo:false},{id:id('track'),name:'Music & dialogue',kind:'audio',muted:false,solo:false},{id:id('track'),name:'Sound effects',kind:'audio',muted:false,solo:false}],
    clips:[], media:[], export:{format:'auto',width:1280,height:720,fps:24,bitrate:8000000,audio:true,followProject:true}};
}
const number = (n, min, max, label) => {if(!Number.isFinite(n)||n<min||n>max)throw new Error(label+' must be between '+min+' and '+max+'.');};
const text = (v, max, label) => {if(typeof v!=='string'||v.length>max)throw new Error('Invalid '+label+'.');};
const hex = v => typeof v==='string' && /^#[a-f\d]{6}$/i.test(v);
function unique(list,label) {const ids=new Set();for(const o of list){if(!o||typeof o.id!=='string'||!o.id||o.id.length>100||ids.has(o.id))throw new Error('Invalid / duplicate '+label+' ID.');ids.add(o.id);}return ids;}
export function validateFilm(input, scenes) {
  const f=copy(input);if(!f||f.version!==FILM_VERSION)throw new Error('Unsupported film timeline version.');
  number(f.fps,1,120,'Film FPS');if(!Number.isInteger(f.fps))throw new Error('Film FPS must be an integer.');
  for(const k of ['width','height']){number(f[k],64,4096,'Film '+k);if(!Number.isInteger(f[k])||f[k]%2)throw new Error('Film resolution must use even whole-number dimensions.');}
  f.aspect=['landscape','portrait','square','ultrawide','custom'].includes(f.aspect)?f.aspect:inferFilmFormat(f.width,f.height);
  if(f.aspect!==inferFilmFormat(f.width,f.height)&&f.aspect!=='custom')throw new Error('Selected project format does not match its output dimensions.');
  if(!hex(f.background))throw new Error('Invalid film background.');
  for(const [key,limit] of [['tracks',32],['clips',2000],['media',100]])if(!Array.isArray(f[key])||f[key].length>limit)throw new Error('Invalid / oversized film '+key+'.');
  if(!f.tracks.length)throw new Error('Keep at least one film track.');unique(f.tracks,'track');unique(f.clips,'clip');unique(f.media,'media');
  const tracks=new Map(f.tracks.map(t=>[t.id,t])), media=new Map(f.media.map(m=>[m.id,m])), sceneIds=new Set(scenes.map(s=>s.id));
  for(const t of f.tracks){text(t.name,80,'track name');if(!['video','audio','overlay'].includes(t.kind)||typeof t.muted!=='boolean'||typeof t.solo!=='boolean')throw new Error('Invalid track settings.');}
  let mediaBytes=0;for(const m of f.media){text(m.name,200,'media name');if(!['audio','video','image'].includes(m.kind))throw new Error('Invalid media type.');if(typeof m.dataURL!=='string'||!/^data:(audio|video|image)\/[a-z\d.+-]+;base64,[a-z\d+/=\s]+$/i.test(m.dataURL)||m.dataURL.length>90e6)throw new Error('Media must be embedded, supported local data (under 64 MB each).');const size=Math.floor(m.dataURL.slice(m.dataURL.indexOf(',')+1).replace(/\s/g,'').length*3/4);if(size>64*1024*1024+2)throw new Error('Media file exceeds 64 MB.');mediaBytes+=size;if(mediaBytes>120*1024*1024)throw new Error('Embedded film media exceeds 120 MB.');if(!m.dataURL.toLowerCase().startsWith('data:'+m.kind+'/'))throw new Error('Media MIME type does not match its kind.');if(m.peaks&&(!Array.isArray(m.peaks)||m.peaks.length>1000||m.peaks.some(n=>!Number.isFinite(n)||n<0||n>1)))throw new Error('Invalid waveform data.');if(m.kind!=='image')number(m.duration,.001,MAX_FILM_SECONDS,'Media duration');}
  for(const c of f.clips){
    if(!trackAccepts(tracks.get(c.trackId),c))throw new Error('Clip '+c.id+' is on an incompatible / missing track.');
    text(c.name,200,'clip name');number(c.start,0,MAX_FILM_SECONDS,'Clip start');number(c.duration,1/120,MAX_FILM_SECONDS,'Clip duration');number(c.in,0,MAX_FILM_SECONDS,'Source in-point');number(clipEnd(c),0,MAX_FILM_SECONDS,'Clip end');
    if(c.kind==='scene'&&!sceneIds.has(c.sourceId))throw new Error('Clip references a missing scene.');
    if(['audio','image','video'].includes(c.kind)&&(!media.has(c.sourceId)||media.get(c.sourceId).kind!==c.kind))throw new Error('Clip references missing / incompatible media.');
    if(['audio','video'].includes(c.kind)&&c.in+c.duration>media.get(c.sourceId).duration+.001)throw new Error('Clip trim exceeds source media duration.');
    for(const side of ['transitionIn','transitionOut'])if(!c[side])c[side]={type:'cut',duration:0};else {if(!TRANSITIONS.includes(c[side].type))throw new Error('Unknown transition.');number(c[side].duration,0,c.duration,'Transition length');}
    const e=c.effects||{};for(const [k,min,max] of [['opacity',0,1],['brightness',0,3],['contrast',0,3],['saturation',0,3],['exposure',-4,4],['blur',0,40],['tintAmount',0,1]])if(e[k]!=null)number(e[k],min,max,k);if(e.tint&&!hex(e.tint))throw new Error('Invalid tint.');
    if(c.volume!=null)number(c.volume,0,4,'Volume');for(const k of ['fadeIn','fadeOut'])if(c[k]!=null)number(c[k],0,c.duration,k);
    if(['text','shape','image','video','scene'].includes(c.kind)){for(const k of ['x','y'])if(c[k]!=null)number(c[k],-1,2,k);for(const k of ['w','h'])if(c[k]!=null)number(c[k],.01,2,k);}
    if(c.kind==='text'){text(c.text,6000,'title');number(c.size,8,300,'Text size');if(!['sans-serif','serif','monospace','Arial','Georgia','Impact'].includes(c.font)||!['left','center','right'].includes(c.align)||!hex(c.color)||!hex(c.background))throw new Error('Invalid text style.');}
    if(c.kind==='shape'&&(!['rectangle','ellipse'].includes(c.shape)||!hex(c.color)))throw new Error('Invalid shape.');
  }
  if(f.export){for(const k of ['width','height']){number(f.export[k],64,4096,'Export '+k);if(!Number.isInteger(f.export[k])||f.export[k]%2)throw new Error('Export size must use even whole-number dimensions.');}number(f.export.fps,1,120,'Export FPS');if(!Number.isInteger(f.export.fps))throw new Error('Export FPS must be an integer.');number(f.export.bitrate,250000,80000000,'Bitrate');if(!['auto','mp4','webm'].includes(f.export.format)||typeof f.export.audio!=='boolean'||(f.export.followProject!=null&&typeof f.export.followProject!=='boolean'))throw new Error('Invalid export settings.');}
  number(f.playhead??0,0,MAX_FILM_SECONDS,'Playhead');number(f.zoom??70,4,500,'Timeline zoom');number(f.previewScale??.5,.125,1,'Preview scale');return f;
}
export function makeClip(kind, sourceId, trackId, start=0, duration=4, name='Clip') {
  return {id:id('clip'),kind,sourceId,trackId,start,in:0,duration,name,volume:1,fadeIn:0,fadeOut:0,
    effects:{opacity:1,brightness:1,contrast:1,saturation:1,exposure:0,blur:0,tint:'#ffffff',tintAmount:0},transitionIn:{type:'cut',duration:0},transitionOut:{type:'cut',duration:0}};
}
export const TITLE_PRESETS={
  title:{text:'Your story starts here',size:74,font:'Impact',color:'#ffffff',background:'#10191e',card:true,x:.5,y:.5,align:'center',bold:false},
  lower:{text:'CHARACTER NAME\nA place. A moment.',size:38,font:'sans-serif',color:'#e4f4b7',background:'#10191e',card:false,x:.08,y:.8,align:'left',bold:true},
  subtitle:{text:'Write your caption here.',size:38,font:'sans-serif',color:'#ffffff',background:'#10191e',card:false,x:.5,y:.88,align:'center',bold:false},
  credits:{text:'A BLOXD FILM\n\nDirected by you\n\nThank you for watching',size:46,font:'serif',color:'#ffffff',background:'#10191e',card:true,x:.5,y:.5,align:'center',bold:false}
};
export function splitClip(film, clipId, time) {
  const c=film.clips.find(c=>c.id===clipId);if(!c||time<=c.start+1e-6||time>=clipEnd(c)-1e-6)return null;
  const right={...copy(c),id:id('clip'),start:time,in:c.in+time-c.start,duration:clipEnd(c)-time,transitionIn:{type:'cut',duration:0},fadeIn:0};
  c.duration=time-c.start;c.transitionOut={type:'cut',duration:0};c.fadeOut=0;
  for(const n of [c,right]){n.fadeIn=Math.min(n.fadeIn||0,n.duration);n.fadeOut=Math.min(n.fadeOut||0,n.duration);for(const k of ['transitionIn','transitionOut'])n[k].duration=Math.min(n[k].duration,n.duration);}
  film.clips.push(right);return right;
}
export function deleteClips(film, selected, ripple=false) {
  // Ripple affects ONLY the affected track. Merge overlapping deleted ranges;
  // no audio or title on a different track is silently shifted.
  const removed=film.clips.filter(c=>selected.has(c.id));film.clips=film.clips.filter(c=>!selected.has(c.id));
  if(ripple)for(const t of new Set(removed.map(c=>c.trackId))){const ranges=[];for(const c of removed.filter(c=>c.trackId===t).sort((a,b)=>a.start-b.start)){const last=ranges.at(-1);if(last&&c.start<=last[1])last[1]=Math.max(last[1],clipEnd(c));else ranges.push([c.start,clipEnd(c)]);}for(const c of film.clips.filter(c=>c.trackId===t)){const start=c.start;c.start-=ranges.reduce((sum,[a,b])=>sum+(b<=start?b-a:0),0);}}
}
export function snapTime(film,time,excluded=new Set(),threshold=.1,extra=[]) {
  const targets=[0,film.playhead,...extra,...film.clips.filter(c=>!excluded.has(c.id)).flatMap(c=>[c.start,clipEnd(c)])];let best=time,dist=threshold;for(const t of targets)if(Math.abs(t-time)<dist){best=t;dist=Math.abs(t-time);}return Math.max(0,best);
}
export function audibleTracks(film,kind) {const tracks=film.tracks.filter(t=>kind==='audio'?t.kind==='audio':t.kind!=='audio');const solo=tracks.some(t=>t.solo);return tracks.filter(t=>!t.muted&&(!solo||t.solo));}
export function visibleClips(film,time) {
  // Array order is top-to-bottom in the UI. Draw bottom-to-top. Within a
  // track, the later-starting clip is on top; overlap + dissolve is explicit.
  return audibleTracks(film,'video').slice().reverse().flatMap(t=>film.clips.filter(c=>c.trackId===t.id&&c.start<=time&&clipEnd(c)>time).sort((a,b)=>a.start-b.start||film.clips.indexOf(a)-film.clips.indexOf(b)));
}
export function transitionState(c,t) {
  let alpha=c.effects?.opacity??1,wipe=1,color=null,colorAlpha=0,scale=1,offsetX=0,offsetY=0;const local=t-c.start;
  for(const [side,remaining] of [['transitionIn',local],['transitionOut',c.duration-local]]){const tr=c[side];if(!tr||tr.type==='cut'||!tr.duration||remaining>=tr.duration)continue;const p=clamp(remaining/tr.duration,0,1),enter=side==='transitionIn';
    if(tr.type==='dissolve')alpha*=p;
    else if(tr.type==='wipe')wipe*=p;
    else if(tr.type==='white'||tr.type==='black'){color=tr.type==='white'?'#ffffff':'#000000';colorAlpha=Math.max(colorAlpha,1-p);}
    else if(tr.type==='flash'){color='#ffffff';colorAlpha=Math.max(colorAlpha,enter?1-p:p);}
    else if(tr.type==='zoom-in')scale*=.72+.28*p;
    else if(tr.type==='zoom-out')scale*=1+.22*(1-p);
    else if(tr.type==='slide-left')offsetX+=(enter?1-p:-(1-p));
    else if(tr.type==='slide-right')offsetX+=(enter?-(1-p):(1-p));
  }
  return {alpha,wipe,color,colorAlpha,scale,offsetX,offsetY};
}
export function clipGain(c,t){const local=t-c.start;if(local<0||local>=c.duration)return 0;return (c.volume??1)*Math.min(1,c.fadeIn?local/c.fadeIn:1,c.fadeOut?(c.duration-local)/c.fadeOut:1);}
export class FilmHistory {
  constructor(read,write,onChange=()=>{}){this.read=read;this.write=write;this.onChange=onChange;this.past=[];this.future=[];}
  // Media bytes are immutable; retain references rather than cloning large
  // data URLs on every drag. structuredClone only touches timeline metadata.
  snapshot(){const f=this.read();return {...copy({...f,media:[]}),media:f.media.slice()};}
  begin(){return this.snapshot();}
  commit(label,before){this.past.push({label,before,after:this.snapshot()});if(this.past.length>50)this.past.shift();this.future=[];this.onChange();}
  transact(label,fn){const before=this.begin();try{fn(this.read());this.commit(label,before);}catch(e){this.write(before);throw e;}}
  undo(){const e=this.past.pop();if(e){this.write({...copy({...e.before,media:[]}),media:e.before.media.slice()});this.future.push(e);this.onChange();}return e;}
  redo(){const e=this.future.pop();if(e){this.write({...copy({...e.after,media:[]}),media:e.after.media.slice()});this.past.push(e);this.onChange();}return e;}
  clear(){this.past=[];this.future=[];}
}
