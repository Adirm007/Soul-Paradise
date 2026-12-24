import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hd2dFiles } from '../../src/world/server.ts';

type HashedAsset={file:string;sha256:string};
type Channel='albedo'|'normal'|'orm'|'emissive';
type Texture=Record<Channel,string|null>&{sha256:Partial<Record<Channel,string>>};
type Model=HashedAsset & {lod1?:HashedAsset;usedBy?:string[]};
const project=resolve(import.meta.dirname,'../..');
const originalExtras=new Set(('cobble terracotta herringbone checkerMarble wainscot wallpaper carpet shoji grass mudShingle snowSpring slagSeam '+
  'rootLoam glacier ochreCliff fenMud tidalSand lavaGlass pilgrimSlab reedRoof kilnTile splitLog driftSnow laneAlden laneAshport laneVelk laneKalmor laneSylvane laneBlackwell laneMornhall laneYoimi').split(' '));
const digest=(data:string|Buffer)=>createHash('sha256').update(data).digest('hex');

// 69baeb1 与新增集分别固定「类别、ID、相对路径、文件摘要」的有序集合。来源信息不参与二进制版本判定。
export function checkedHd2dAssets() {
  const root='web/world/scene-assets/';
  const listed=[root+'models.js'];
  const hashes=new Map<string,string>(),baseline:string[]=[],added:string[]=[];
  function manifest(directory:string) {
    const file=root+directory+'/manifest.json';
    listed.push(file);
    return JSON.parse(readFileSync(join(project,file),'utf8'));
  }
  function add(directory:string,group:string,id:string,{file,sha256}:HashedAsset,original:boolean) {
    const path=root+directory+'/'+file;
    assert.ok(!hashes.has(path),path+' 在清单中重复');
    hashes.set(path,sha256);
    (original?baseline:added).push([group,id,directory+'/'+file,sha256].join('|'));
  }
  const atlas:{shared:Record<string,HashedAsset>;materials:Record<string,Texture>;extras:Record<string,Texture>}=manifest('textures');
  for(const [id,asset] of Object.entries(atlas.shared)) add('textures','shared',id,asset,true);
  assert.equal(Object.keys(atlas.materials).length,46);
  assert.equal(Object.keys(atlas.extras).length,originalExtras.size+75);
  for(const group of ['materials','extras'] as const) for(const [id,texture] of Object.entries(atlas[group])) {
    for(const channel of ['albedo','normal','orm','emissive'] as const) {
      const file=texture[channel],sha256=texture.sha256[channel];
      if(channel==='emissive' && file===null && sha256===undefined) continue;
      assert.ok(file && sha256,'纹理缺少路径或哈希 '+channel);
      add('textures',group,id,{file,sha256},group==='materials'||originalExtras.has(id));
    }
  }
  const totals=[[0,0],[0,0]];
  for(const [kit,count] of Object.entries({arch:479,interior:241,nature:211,street:138})) {
    const directory='models/'+kit;
    const {assets}:{assets:Record<string,Model>}=manifest(directory);
    assert.equal(Object.keys(assets).length,count,kit);
    for(const [id,asset] of Object.entries(assets)) {
      const original=!Object.hasOwn(asset,'usedBy');
      if(!original) assert.ok(Array.isArray(asset.usedBy)&&asset.usedBy.every(path=>typeof path==='string'),id);
      const tally=totals[original?0:1]!;
      tally[0]!++;
      add(directory,'assets',id,asset,original);
      if(asset.lod1) {tally[1]!++;add(directory,'assets',id,asset.lod1,original);}
    }
  }
  assert.deepEqual(totals,[[320,60],[749,225]]);
  assert.equal(baseline.length,380+243);
  assert.equal(digest(baseline.sort().join('\n')),'6f7e799f7fd59853811266c040c90cfa9a126f4351af4bd2aba60501dbaccb55');
  // F4T 重绘新增集 9 组坡面与岸脚材质的 27 张 PNG，旧模型和旧材质摘要保持不变。
  assert.equal(digest(added.sort().join('\n')),'627f97a2037c57306c6ecc8d6959125aa906fd8386e22cbb4a8ce055c90bb5ad');
  const published=hd2dFiles.filter(path=>path.startsWith(root));
  assert.deepEqual(published.sort(),[...listed,...hashes.keys()].sort(),'HD-2D 资源与发行清单不一致');
  for(const directory of ['models','textures']) {
    const folder=root+directory+'/';
    const disk=readdirSync(join(project,folder),{recursive:true,encoding:'utf8'})
      .filter(f=>/\.(glb|png)$/.test(f)).map(f=>folder+f.replaceAll('\\','/'));
    assert.deepEqual(disk.sort(),[...hashes.keys()].filter(p=>p.startsWith(folder)).sort());
  }
  for(const [path,sha256] of hashes) assert.equal(digest(readFileSync(join(project,path))),sha256,path);
  const models=published.filter(p=>p.endsWith('.glb')),textures=published.filter(p=>p.endsWith('.png'));
  assert.deepEqual([models.length,textures.length],[1354,472]);
  return {published,models,textures,hashes};
}
