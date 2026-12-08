"""Reproducible geometry/provenance inventory. Never promotes icons to rigs.
Uses only the packaged pack and the official Code API snapshot; no network.
"""
from pathlib import Path
import json, struct, re, hashlib, math
ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'assets'
settings=(A/'catalog-sources/mob-settings-audit.md').read_text()
section=settings.split('Some mob types support variations')[1].split('```')[1]
names=re.findall(r'^([^:\n]+): ', section, re.M)
manifest=json.loads((A/'default-pack-manifest.json').read_text())
byfile={r['path']:r for r in manifest['files']}
registry=json.loads((A/'catalog-sources/game-asset-registry.json').read_text())
pack=A/'default-pack'
normal=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
def inspect(p):
 b=p.read_bytes();size=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+size]);rel=str(p.relative_to(A))
 binary=b'';offset=20+size
 while offset+8<=len(b):
  length,kind=struct.unpack_from('<II',b,offset)
  if kind==0x004e4942:binary=b[offset+8:offset+8+length]
  offset+=8+length
 def accessor_info(i):
  a=d['accessors'][i];out={'accessor':i,'count':a['count'],'type':a['type'],'componentType':a['componentType'],'min':a.get('min'),'max':a.get('max')}
  # Read original, uncompressed coordinates/UVs, not the flattened display bank.
  if 'bufferView' not in a or a.get('sparse') or a['count']>1000000:
   out['binaryInspection']='No directly readable base buffer (sparse/compressed/oversized).';return out
  view=d['bufferViews'][a['bufferView']];component={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}.get(a['componentType']);channels={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}.get(a['type'])
  if not component or not channels or view.get('buffer',0)!=0:return out
  fmt='<'+component*channels;step=view.get('byteStride',struct.calcsize(fmt));start=view.get('byteOffset',0)+a.get('byteOffset',0)
  if start+step*max(0,a['count']-1)+struct.calcsize(fmt)>len(binary):out['binaryInspection']='Buffer range is not directly readable.';return out
  points=[struct.unpack_from(fmt,binary,start+n*step) for n in range(a['count'])]
  out['binaryInspection']='Read original GLB buffer';out['finite']=all(math.isfinite(x)for row in points for x in row)
  if points:out['measuredMin']=[min(row[k]for row in points)for k in range(channels)];out['measuredMax']=[max(row[k]for row in points)for k in range(channels)]
  return out
 positions=sorted({pr['attributes']['POSITION']for m in d.get('meshes',[])for pr in m.get('primitives',[])if 'POSITION'in pr.get('attributes',{})})
 uvs=sorted({i for m in d.get('meshes',[])for pr in m.get('primitives',[])for k,i in pr.get('attributes',{}).items()if k.startswith('TEXCOORD_')})
 # Manifest keys use upstream default/, not local default-pack/.
 upstream='default/'+str(p.relative_to(pack)) if p.is_relative_to(pack) else None
 record=byfile.get(upstream,{})
 live=next((r for r in json.loads((A/'catalog-sources/live-item-models-manifest.json').read_text())if r.get('file')==rel),{})
 return {'file':'assets/'+rel,'source':f'https://github.com/Bloxdy/texture-packs/blob/{manifest["revision"]}/{upstream}' if upstream else live.get('url'),
  'sha256':hashlib.sha256(b).hexdigest(),'gitBlob':record.get('gitBlob'),
  'gitBlobVerified':hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==record['gitBlob'] if record.get('gitBlob') else None,
  'nodes':[{'name':n.get('name'),'mesh':n.get('mesh'),'children':n.get('children',[]),'translation':n.get('translation',[0,0,0]),'rotation':n.get('rotation',[0,0,0,1]),'scale':n.get('scale',[1,1,1])} for n in d.get('nodes',[])],
  'primitiveAttributes':[{'mesh':i,'attributes':p.get('attributes',{}),'uvSets':[k for k in p.get('attributes',{}) if k.startswith('TEXCOORD_')],'jointSets':[k for k in p.get('attributes',{}) if k.startswith('JOINTS_')],'weightSets':[k for k in p.get('attributes',{}) if k.startswith('WEIGHTS_')],'material':p.get('material')} for i,m in enumerate(d.get('meshes',[])) for p in m.get('primitives',[])],
  'skeletons':[{'root':s.get('skeleton'),'joints':s.get('joints',[]),'inverseBindMatrices':s.get('inverseBindMatrices')} for s in d.get('skins',[])],
  'animationClips':[{'name':a.get('name'),'channels':[c.get('target') for c in a.get('channels',[])]} for a in d.get('animations',[])],
  'imageSources':[{'mimeType':im.get('mimeType'),'embedded':im.get('bufferView') is not None or str(im.get('uri','')).startswith('data:'),'bufferView':im.get('bufferView')} for im in d.get('images',[])],
  'coordinateConvention':'glTF: right-handed, Y-up; physical game scale/anatomical pivots not verified',
  'meshes':len(d.get('meshes',[])),'skins':len(d.get('skins',[])),'animations':len(d.get('animations',[])),
  'embeddedImages':len(d.get('images',[])),
  'positionAccessors':[{'vertices':d['accessors'][i]['count'],**accessor_info(i)}for i in positions],
  'uvAccessors':[accessor_info(i)for i in uvs],
  'classification':'unrigged combined 3D mesh; anatomical partition/pivots not verified'if p.stem=='67' else 'inventory/prop geometry, not the living creature'}
models=sorted([*(pack/'models').glob('*.glb'),*(A/'live-item-models').glob('*.glb')])
textures=sorted([*(pack/'textures').glob('*.png'),*(A/'live-textures').glob('*.png')])
entries=[]
for name in names:
 key=normal(name)
 candidates=[p for p in models if normal(p.stem)==key or normal(p.stem).startswith('caughtmob'+key)]
 tex=[str(p.relative_to(ROOT)) for p in textures if key in normal(p.stem) and ('atlas'in p.stem.lower() or normal(p.stem)==key)]
 mappings=sorted(k for k in registry if key in normal(k))
 entries.append({'name':name,'usable':False,'geometry':[inspect(p) for p in candidates], 'textureCandidates':tex,'gameMappingCandidates':mappings,'reason':'No verified anatomy/rig for the living mob. Inventory icons and texture atlases are not usable mob rigs.'})
report={'audited':'2026-12-07','sources':{'packRevision':manifest['revision'],'officialPackTreeRechecked':'2e793bc63ebffe2333039516c9d9be55f504c20c','codeApiRevision':'fe6e92a78c19ca3ffaecd9b72d37dcfc7aec92ad','codeApiFile':'MOB_SETTINGS.md','codeApiSnapshotSHA256':hashlib.sha256((A/'catalog-sources/mob-settings-audit.md').read_bytes()).hexdigest(),'publicSiteAudit':'assets/catalog-sources/bloxdtools-audit-2026-12-07.json','hubMapping':'assets/catalog-sources/hub-block-registry.json','gameMapping':'assets/catalog-sources/game-asset-registry.json'},'usableCount':0,'limitations':['Public BloxdTools pages were read; no downloadable rig binary or redistribution terms could be obtained. A site label such as fourLeggedMesh is not a verified skeleton.','Live BloxdHub/game hosts are not reachable in this coding environment (outbound allowlist). Local recorded mappings and packaged geometry were inspected.','No original living-creature skeleton or anatomical part meshes verified. No fake rig or replacement art added.','67.glb is genuinely three-dimensional, but its one combined mesh has no skeleton, part hierarchy or animations. It is not promoted to Mobs.'],'mobs':entries}
(A/'mob-audit.json').write_text(json.dumps(report,indent=2)+'\n')
print(f'Audited {len(entries)} official mob types: {sum(len(e["geometry"])for e in entries)} candidate model records, 0 promoted to usable mobs.')

if any(g.get('gitBlobVerified') is False for e in entries for g in e['geometry']):
 raise SystemExit('Asset audit failed: an original model differs from its recorded Git blob.')
