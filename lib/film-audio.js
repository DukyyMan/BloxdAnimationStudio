import {audibleTracks,clipEnd,clamp} from './film-timeline.js';
export function dataBytes(url){const raw=atob(url.slice(url.indexOf(',')+1)),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out.buffer;}
const check=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
const gainAt=(c,local)=>(c.volume??1)*Math.max(0,Math.min(1,c.fadeIn?local/c.fadeIn:1,c.fadeOut?(c.duration-local)/c.fadeOut:1));
export class FilmAudio {
  constructor(){this.ctx=null;this.buffers=new Map();this.nodes=[];this.generation=0;this.bytes=0;this.maxBytes=192*1024*1024;this.clock=null;}
  context(){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw new Error('Web Audio is unavailable. Use a browser with Web Audio support.');return this.ctx||(this.ctx=new C());}
  async decode(asset,signal){
    check(signal);if(this.buffers.has(asset.id)){const b=this.buffers.get(asset.id);this.buffers.delete(asset.id);this.buffers.set(asset.id,b);return b;}
    let b;try{b=await this.context().decodeAudioData(dataBytes(asset.dataURL));}catch(e){throw new Error('Cannot decode “'+asset.name+'”. Try a browser-compatible WAV, MP3, Ogg or AAC file. '+e.message);}check(signal);
    const bytes=b.length*b.numberOfChannels*4;if(bytes>this.maxBytes)throw new Error('“'+asset.name+'” needs more than 192 MB of decoded audio. Use a shorter/lower-rate file.');
    while(this.bytes+bytes>this.maxBytes&&this.buffers.size){const [key,old]=this.buffers.entries().next().value;this.bytes-=old.length*old.numberOfChannels*4;this.buffers.delete(key);}this.buffers.set(asset.id,b);this.bytes+=bytes;return b;
  }
  release(id){const b=this.buffers.get(id);if(b){this.bytes-=b.length*b.numberOfChannels*4;this.buffers.delete(id);}}
  clips(film){const tracks=new Set(audibleTracks(film,'audio').map(t=>t.id));return film.clips.filter(c=>c.kind==='audio'&&tracks.has(c.trackId));}
  async prepare(film,from=0,to=Infinity,signal){const clips=this.clips(film).filter(c=>clipEnd(c)>from&&c.start<to);const buffers=new Map();let total=0;for(const c of clips){if(buffers.has(c.sourceId))continue;const asset=film.media.find(m=>m.id===c.sourceId);if(!asset)throw new Error('Missing audio: '+c.name);const b=await this.decode(asset,signal);total+=b.length*b.numberOfChannels*4;if(total>this.maxBytes)throw new Error('Active audio exceeds the 192 MB playback budget. Use shorter or lower-rate audio files.');buffers.set(c.sourceId,b);}return {clips,buffers};}
  schedule(ctx,destination,c,buffer,from,to,origin){
    const begin=Math.max(c.start,from),end=Math.min(clipEnd(c),to,c.start+buffer.duration-c.in);if(end<=begin)return null;
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.connect(gain);gain.connect(destination);
    const local=begin-c.start,startAt=origin+begin-from;
    gain.gain.setValueAtTime(gainAt(c,local),startAt);
    const points=[c.fadeIn||0,c.duration-(c.fadeOut||0),c.fadeIn&&c.fadeOut?c.fadeIn*c.duration/(c.fadeIn+c.fadeOut):0,end-c.start];
    for(const p of [...new Set(points)].sort((a,b)=>a-b))if(p>local&&p<=end-c.start)gain.gain.linearRampToValueAtTime(gainAt(c,p),origin+c.start+p-from);
    source.start(startAt,c.in+local,end-begin);
    source.onended=()=>{source.disconnect();gain.disconnect();};return {source,gain};
  }
  stop(){this.generation++;for(const {source,gain} of this.nodes){try{source.stop();}catch{}source.disconnect();gain.disconnect();}this.nodes=[];this.clock=null;}
  async play(film,time=0){this.stop();const token=this.generation,ctx=this.context();await ctx.resume();const prepared=await this.prepare(film,time);if(token!==this.generation)return false;const origin=ctx.currentTime+.05;for(const c of prepared.clips){const n=this.schedule(ctx,ctx.destination,c,prepared.buffers.get(c.sourceId),time,Infinity,origin);if(n)this.nodes.push(n);}this.clock={origin,time};return true;}
  time(){return this.clock?Math.max(this.clock.time,this.clock.time+this.context().currentTime-this.clock.origin):null;}
  async *chunks(film,duration,signal,onProgress=()=>{}){
    const C=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;if(!C)throw new Error('Offline audio mixing is unavailable in this browser.');
    // Eight-second stereo chunks are fed sequentially to the native encoder:
    // no duration-sized PCM allocation, even for a long film.
    for(let from=0;from<duration;from+=8){check(signal);const length=Math.min(8,duration-from),ctx=new C(2,Math.ceil(length*48000),48000),p=await this.prepare(film,from,from+length,signal);for(const c of p.clips)this.schedule(ctx,ctx.destination,c,p.buffers.get(c.sourceId),from,from+length,0);const buffer=await ctx.startRendering();check(signal);onProgress((from+length)/duration);yield buffer;}
  }
  async stream(film,signal){const ctx=this.context();await ctx.resume();const p=await this.prepare(film,0,Infinity,signal),dest=ctx.createMediaStreamDestination(),nodes=[];return {stream:dest.stream,start:()=>{const origin=ctx.currentTime;for(const c of p.clips){const n=this.schedule(ctx,dest,c,p.buffers.get(c.sourceId),0,Infinity,origin);if(n)nodes.push(n);}},stop:()=>{for(const {source,gain} of nodes){try{source.stop();}catch{}source.disconnect();gain.disconnect();}dest.stream.getTracks().forEach(t=>t.stop());dest.disconnect();}};}
  clear(){this.stop();this.buffers.clear();this.bytes=0;}
}
