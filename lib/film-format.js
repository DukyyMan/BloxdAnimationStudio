// Named output formats are metadata around the existing pixel dimensions. Changing
// them never rewrites scene cameras or their animation keys.
export const FILM_FORMATS = Object.freeze({
  landscape:{name:'Landscape',ratio:'16:9',width:1920,height:1080},
  portrait:{name:'Portrait',ratio:'9:16',width:1080,height:1920},
  square:{name:'Square',ratio:'1:1',width:1080,height:1080},
  ultrawide:{name:'Ultrawide',ratio:'21:9',width:2560,height:1080},
  custom:{name:'Custom',ratio:'Custom',width:1280,height:720}
});
export const RESOLUTION_PRESETS = Object.freeze([
  {label:'HD · 1280 × 720',width:1280,height:720},
  {label:'Full HD · 1920 × 1080',width:1920,height:1080},
  {label:'4K · 3840 × 2160',width:3840,height:2160},
  {label:'Portrait · 1080 × 1920',width:1080,height:1920},
  {label:'Portrait 4K · 2160 × 3840',width:2160,height:3840},
  {label:'Square · 1080 × 1080',width:1080,height:1080},
  {label:'Ultrawide · 2560 × 1080',width:2560,height:1080}
]);
export function validateDimensions(width,height,{min=64,max=4096,even=true}={}){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<min||height<min||width>max||height>max||(even&&(width%2||height%2)))
    throw new Error(`Output dimensions must be even whole numbers from ${min} to ${max} pixels.`);
  return {width,height};
}
export function inferFilmFormat(width,height){
  const ratio=width/height;
  if(Math.abs(ratio-16/9)<.012)return 'landscape';
  if(Math.abs(ratio-9/16)<.012)return 'portrait';
  if(Math.abs(ratio-1)<.012)return 'square';
  if(Math.abs(ratio-21/9)<.045)return 'ultrawide';
  return 'custom';
}
export function applyFilmFormat(film,format,width,height){
  if(!FILM_FORMATS[format])throw new Error('Choose a supported output format.');
  const dims=validateDimensions(+width,+height);
  const actual=inferFilmFormat(dims.width,dims.height);
  if(format!=='custom'&&actual!==format)throw new Error(`The selected ${FILM_FORMATS[format].name} format needs a ${FILM_FORMATS[format].ratio} aspect ratio. Choose a matching resolution or Custom.`);
  Object.assign(film,dims,{aspect:format==='custom'?actual:format});
  // The existing export override remains independent. Only project dimensions
  // are adjusted here, so an explicitly chosen export size is preserved.
  return film;
}
export function framingSummary(format){
  return ({landscape:'Wide horizontal composition',portrait:'Vertical composition; inspect subject headroom manually',square:'Centered square composition',ultrawide:'Wide cinematic composition',custom:'Custom composition'})[format]||'Custom composition';
}
export function drawCompositionGuides(ctx,width,height,mode='none'){
  if(mode==='none')return;
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.62)';ctx.fillStyle='rgba(255,255,255,.72)';ctx.lineWidth=Math.max(1,Math.min(width,height)/900);ctx.setLineDash([Math.max(3,width/240),Math.max(3,width/240)]);
  if(mode==='center'||mode==='thirds'){
    const divisions=mode==='center'?[.5]:[1/3,2/3];
    for(const x of divisions){ctx.beginPath();ctx.moveTo(width*x,0);ctx.lineTo(width*x,height);ctx.stroke();}
    for(const y of divisions){ctx.beginPath();ctx.moveTo(0,height*y);ctx.lineTo(width,height*y);ctx.stroke();}
  }
  if(mode==='safe'){
    ctx.strokeRect(width*.05,height*.05,width*.9,height*.9);ctx.setLineDash([Math.max(2,width/350),Math.max(2,width/350)]);
    ctx.strokeRect(width*.1,height*.1,width*.8,height*.8);ctx.strokeRect(width*.15,height*.15,width*.7,height*.7);
  }
  ctx.restore();
}
