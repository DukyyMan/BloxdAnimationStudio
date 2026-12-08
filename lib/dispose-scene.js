import {sharedAssetResources} from './assets.js';
import {disposeLightsOf} from './lights.js';
export function disposeSceneRoots(roots, keep=[], resources=[]) {
  const protectedResources=sharedAssetResources(),owned=new Set();
  resources.filter(Boolean).forEach(r=>protectedResources.add(r));
  const collect=(root,set)=>root?.traverse?.(o=>{if(o.geometry)set.add(o.geometry);if(o.isInstancedMesh)set.add(o);if(o.skeleton?.boneTexture)set.add(o.skeleton.boneTexture);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){set.add(m);for(const v of Object.values(m))if(v?.isTexture)set.add(v);const original=o.userData?.__materialSwapBack?.original;for(const v of (Array.isArray(original)?original:[original]))if(v)set.add(v);}});
  keep.forEach(r=>collect(r,protectedResources));
  for(const r of roots){r.traverse?.(disposeLightsOf);collect(r,owned);r.removeFromParent?.();}
  for(const r of owned)if(!protectedResources.has(r))r.dispose?.();
}
