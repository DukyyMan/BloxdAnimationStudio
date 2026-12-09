import {visibleClips,transitionState,clamp} from './film-timeline.js';
const abort=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
export function waitMedia(el,event,signal,timeout=15000){return new Promise((resolve,reject)=>{let timer;const clear=()=>{clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener('error',fail);signal?.removeEventListener('abort',cancel);};const ok=()=>{clear();resolve();},fail=()=>{clear();reject(new Error('This browser cannot decode this media file. Try WAV/MP3 for sound or VP8/VP9 WebM / H.264 MP4 for video.'));},cancel=()=>{clear();reject(new DOMException('Cancelled','AbortError'));};abort(signal);el.addEventListener(event,ok,{once:true});el.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>{clear();reject(new Error('Media decoding timed out. The file may be damaged or use an unsupported codec.'));},timeout);});}
export class FilmCompositor {
  constructor(project,sceneRenderer){this.project=project;this.sceneRenderer=sceneRenderer;this.frames=new Map();this.bytes=0;this.maxBytes=48*1024*1024;this.media=new Map();this.mediaBytes=0;this.maxMediaBytes=96*1024*1024;this.layer=document.createElement('canvas');}
  async mediaElement(asset,signal){
    if(this.media.has(asset.id)){const m=this.media.get(asset.id);this.media.delete(asset.id);this.media.set(asset.id,m);return m.el;}
    const el=document.createElement(asset.kind==='image'?'img':'video');el.decoding='async';if(asset.kind==='video'){el.muted=true;el.preload='auto';el.playsInline=true;}
    const p=waitMedia(el,asset.kind==='image'?'load':'loadeddata',signal);el.src=asset.dataURL;try{await p;}catch(e){el.removeAttribute('src');throw e;}
    const bytes=(el.videoWidth||el.naturalWidth)*(el.videoHeight||el.naturalHeight)*4;
    if(!bytes||bytes>this.maxMediaBytes){el.pause?.();el.removeAttribute('src');el.load?.();throw new Error('Media dimensions exceed the 96 MB decoded-frame budget. Use a smaller image/video (4K or below is recommended).');}
    while(this.media.size>=6||this.mediaBytes+bytes>this.maxMediaBytes)this.releaseMedia(this.media.keys().next().value);
    this.media.set(asset.id,{el,bytes});this.mediaBytes+=bytes;return el;
  }
  releaseMedia(id){const m=this.media.get(id);if(!m)return;m.el.pause?.();m.el.removeAttribute('src');m.el.load?.();this.mediaBytes-=m.bytes;this.media.delete(id);}
  async source(c,t,w,h,signal,cache){
    abort(signal);const project=this.project(),local=c.in+t-c.start;
    if(c.kind==='scene'){
      const entry=project.scenes.find(s=>s.id===c.sourceId);if(!entry)throw new Error('Missing source scene: '+c.name);
      // Source duration changes are non-destructive. Clips beyond it hold the
      // final frame; the UI marks the overrun instead of silently retrimming.
      const at=clamp(local,0,entry.data.timeline.duration),key=[entry.id,entry.revision,at.toFixed(6),w,h].join(':');
      if(cache&&this.frames.has(key)){const item=this.frames.get(key);this.frames.delete(key);this.frames.set(key,item);return item;}
      const source=await this.sceneRenderer.render(entry,at,w,h,signal);
      if(!cache)return source;
      const image=document.createElement('canvas');image.width=w;image.height=h;image.getContext('2d').drawImage(source,0,0);this.frames.set(key,image);this.bytes+=w*h*4;
      while(this.bytes>this.maxBytes&&this.frames.size>1){const [key,img]=this.frames.entries().next().value;this.bytes-=img.width*img.height*4;img.width=img.height=1;this.frames.delete(key);}return image;
    }
    const asset=project.film.media.find(m=>m.id===c.sourceId);if(!asset)throw new Error('Missing media: '+c.name);const el=await this.mediaElement(asset,signal);
    if(c.kind==='video'){const seek=clamp(local,0,Math.max(0,el.duration-.001));if(Math.abs(el.currentTime-seek)>.0001||el.readyState<2){const p=waitMedia(el,'seeked',signal);el.currentTime=seek;await p;}}
    return el;
  }
  async render(time,canvas,{signal,cache=true}={}) {
    abort(signal);const f=this.project().film,w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
    ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';ctx.fillStyle=f.background;ctx.fillRect(0,0,w,h);
    let clips=visibleClips(f,time);
    // Don't render occluded scenes under a fully opaque full-frame shot.
    for(let i=clips.length-1;i>=0;i--){const c=clips[i],tr=transitionState(c,time);if(c.kind==='scene'&&tr.alpha===1&&tr.wipe===1&&tr.scale===1&&!tr.offsetX&&!tr.offsetY&&(c.x??0)===0&&(c.y??0)===0&&(c.w??1)===1&&(c.h??1)===1){clips=clips.slice(i);break;}}
    if(this.layer.width!==w||this.layer.height!==h){this.layer.width=w;this.layer.height=h;}const layer=this.layer,lc=layer.getContext('2d');
    try{for(const c of clips){
      abort(signal);const tr=transitionState(c,time);if(tr.alpha<=0||tr.wipe<=0)continue;
      lc.clearRect(0,0,w,h);lc.save();lc.globalAlpha=1;lc.globalCompositeOperation='source-over';lc.filter='none';
      const e=c.effects||{};try{if(c.kind==='text'){
        if(c.card){lc.fillStyle=c.background;lc.fillRect(0,0,w,h);}
        const size=c.size*h/720;lc.font=(c.bold?'700 ':'400 ')+size+'px '+c.font;lc.textAlign=c.align;lc.textBaseline='middle';lc.fillStyle=c.color;lc.shadowColor='#000000';lc.shadowBlur=c.card?0:6*h/720;lc.shadowOffsetY=c.card?0:2;
        const lines=c.text.split('\n'),lineHeight=size*1.2;lines.forEach((line,i)=>lc.fillText(line,c.x*w,c.y*h+(i-(lines.length-1)/2)*lineHeight,w*.94));
      }else if(c.kind==='shape'){
        lc.fillStyle=c.color;const x=(c.x??.25)*w,y=(c.y??.25)*h,cw=(c.w??.5)*w,ch=(c.h??.5)*h;
        if(c.shape==='ellipse'){lc.beginPath();lc.ellipse(x+cw/2,y+ch/2,cw/2,ch/2,0,0,Math.PI*2);lc.fill();}else lc.fillRect(x,y,cw,ch);
      }else{
        const source=await this.source(c,time,w,h,signal,cache);const x=(c.x??0)*w,y=(c.y??0)*h,cw=(c.w??1)*w,ch=(c.h??1)*h;
        if(c.kind==='image'||c.kind==='video'){const sw=source.videoWidth||source.naturalWidth,sh=source.videoHeight||source.naturalHeight,scale=Math.min(cw/sw,ch/sh);lc.drawImage(source,x+(cw-sw*scale)/2,y+(ch-sh*scale)/2,sw*scale,sh*scale);}else lc.drawImage(source,x,y,cw,ch);
      }
      if(e.tintAmount){lc.globalCompositeOperation='source-atop';lc.globalAlpha=e.tintAmount;lc.fillStyle=e.tint;lc.fillRect(0,0,w,h);lc.globalCompositeOperation='source-over';lc.globalAlpha=1;}
      if(tr.colorAlpha){lc.globalAlpha=tr.colorAlpha;lc.fillStyle=tr.color;lc.fillRect(0,0,w,h);lc.globalAlpha=1;}
      }finally{lc.restore();}ctx.save();ctx.globalAlpha=tr.alpha;
      try{if(tr.wipe<1){ctx.beginPath();ctx.rect(0,0,w*tr.wipe,h);ctx.clip();}
      const filter=`brightness(${(e.brightness??1)*2**(e.exposure??0)}) contrast(${e.contrast??1}) saturate(${e.saturation??1}) blur(${(e.blur??0)*h/720}px)`;
      if(!('filter' in ctx)&&[e.brightness??1,e.contrast??1,e.saturation??1,2**(e.exposure??0),1+(e.blur??0)].some(n=>n!==1))throw new Error('Canvas color effects are not supported in this browser. Reset effects or use a current Chromium/Firefox browser.');
      ctx.filter=filter;const transformScale=tr.scale??1,tx=(tr.offsetX||0)*w,ty=(tr.offsetY||0)*h;ctx.translate(w/2+tx,h/2+ty);ctx.scale(transformScale,transformScale);ctx.drawImage(layer,-w/2,-h/2);}finally{ctx.restore();}
    }}finally{ctx.restore();}
    return canvas;
  }
  invalidate(){for(const img of this.frames.values())img.width=img.height=1;this.frames.clear();this.bytes=0;}
  clear(){this.invalidate();this.sceneRenderer.clear();for(const id of [...this.media.keys()])this.releaseMedia(id);this.layer.width=this.layer.height=1;}
}
