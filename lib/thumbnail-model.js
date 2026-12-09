export const THUMBNAIL_VERSION=2;
export const THUMBNAIL_SIZES=Object.freeze([[1280,720],[1920,1080],[3840,2160],[1080,1920],[1080,1080],[2560,1080]]);
export const cloneThumbnail=value=>structuredClone(value);
export function createThumbnailDocument(width=1280,height=720){
  validateThumbnailSize(width,height);
  return {format:'bloxd-thumbnail',version:THUMBNAIL_VERSION,width,height,background:{type:'transparent',color:'#172126',to:'#43584b'},layers:[]};
}
export function validateThumbnailSize(width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width>4096||height>4096)throw new Error('Thumbnail dimensions must be whole numbers from 64 to 4096 pixels.');
  return {width,height};
}
export function normalizeThumbnailDocument(input){
  if(input?.version===1&&!input.format&&Array.isArray(input.layers))input={...input,format:'bloxd-thumbnail',layers:input.layers.map(l=>({...l,fill:l.fill||l.color,mask:l.mask||[]}))};
  if(!input||input.format!=='bloxd-thumbnail'||![1,THUMBNAIL_VERSION].includes(input.version))throw new Error('Unsupported thumbnail project.');
  const {width,height}=validateThumbnailSize(+input.width,+input.height);
  if(!Array.isArray(input.layers)||input.layers.length>500)throw new Error('A thumbnail project can contain up to 500 layers.');
  let embeddedChars=0,maskPoints=0;const ids=new Set();for(const layer of input.layers){
    if(!layer||typeof layer.id!=='string'||!layer.id||ids.has(layer.id))throw new Error('Invalid or duplicate layer ID.');ids.add(layer.id);
    if(layer.type==='image'){if(typeof layer.src!=='string'||!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(layer.src)||layer.src.length>48*1024*1024)throw new Error('Thumbnail images must be embedded PNG, JPEG, WebP or GIF files under 36 MB each.');embeddedChars+=layer.src.length;if(embeddedChars>80*1024*1024)throw new Error('Embedded thumbnail images exceed the 80 MiB portable-project budget.');}
    if(!['image','text','shape'].includes(layer.type))throw new Error('Unsupported thumbnail layer type.');
    for(const k of ['x','y','w','h','opacity','rotation'])if(layer[k]!=null&&!Number.isFinite(layer[k]))throw new Error(`Invalid layer ${k}.`);
    if((layer.w!=null&&layer.w<=0)||(layer.h!=null&&layer.h<=0)||(layer.w!=null&&layer.w>20000)||(layer.h!=null&&layer.h>20000))throw new Error('Layer dimensions must be positive and no larger than 20,000 pixels.');
    if(layer.opacity!=null&&(layer.opacity<0||layer.opacity>1))throw new Error('Layer opacity must be between zero and one.');
    if(layer.name!=null&&(typeof layer.name!=='string'||layer.name.length>100))throw new Error('Layer names are limited to 100 characters.');
    if(layer.type==='text'&&(typeof layer.text!=='string'||layer.text.length>10000))throw new Error('Thumbnail text must be 10,000 characters or fewer.');
    if(layer.mask!=null&&(!Array.isArray(layer.mask)||layer.mask.length>1000||layer.mask.some(s=>!s||!Array.isArray(s.points)||s.points.length>10000||!Number.isFinite(s.width)||s.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>!Number.isFinite(n))))))throw new Error('Invalid or oversized layer mask.');if(layer.mask)maskPoints+=layer.mask.reduce((n,s)=>n+s.points.length,0);if(maskPoints>100000)throw new Error('Thumbnail project contains too many mask points.');
  }
  const doc={...input,version:THUMBNAIL_VERSION,width,height,layers:input.layers.map(l=>({...l,visible:l.visible!==false,locked:!!l.locked,opacity:l.opacity??1,rotation:l.rotation||0,mask:Array.isArray(l.mask)?l.mask:[]}))};
  if(!doc.background||!['transparent','solid','gradient'].includes(doc.background.type))doc.background={type:'transparent',color:'#172126',to:'#43584b'};
  return doc;
}
export function reorderThumbnailLayer(layers,id,direction){
  const i=layers.findIndex(l=>l.id===id);if(i<0)return false;const j=i+direction;if(j<0||j>=layers.length)return false;[layers[i],layers[j]]=[layers[j],layers[i]];return true;
}
export function duplicateThumbnailLayer(layers,id,newId){
  const i=layers.findIndex(l=>l.id===id);if(i<0)return null;const copy=cloneThumbnail(layers[i]);copy.id=newId;copy.name=(copy.name||copy.type)+' copy';copy.x+=24;copy.y+=24;layers.splice(i+1,0,copy);return copy;
}
export function addMaskStroke(layer,points,width=24){
  if(!layer||layer.locked||!Array.isArray(points)||points.length<1)return false;
  layer.mask??=[];layer.mask.push({points:points.map(([x,y])=>[Math.max(0,Math.min(1,x)),Math.max(0,Math.min(1,y))]),width:Math.max(1,Math.min(256,width))});return true;
}
export function safeThumbnailData(doc){const json=JSON.stringify(normalizeThumbnailDocument(doc));if(json.length>95*1024*1024)throw new Error('Thumbnail project exceeds the 95 MiB portable-file limit.');return json;}
