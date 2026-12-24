import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {zipSync} from 'fflate';
import {mapIndex,valid,limit} from '../st/fixed.mjs';
import {packMap} from '../st/map/packs.mjs';

const sha=(data:Uint8Array)=>createHash('sha256').update(data).digest('hex');
const kits=['arch','interior','nature','street'].map(k=>'map/scene-assets/models/'+k+'/');
function example(){
  const core=['map.html','map/app.js','map/world.css','NOTICE.txt','map/scene-assets/textures/manifest.json',
    ...kits.map(k=>k+'manifest.json')];
  const map:Record<string,Uint8Array>=Object.fromEntries(core.map(p=>[p,Buffer.from('{}')]));
  for(const [i,kit] of kits.entries())map[kit+'gate.glb']=Buffer.from([i+1]);
  map['map/small.png']=Buffer.from('s');
  map['map/art.png']=new Uint8Array(200000).fill(1);
  return map;
}

test('单卡分卷不受遍历顺序影响，只重建变动的套件，更新预检识别缺卷和路径冲突',()=>{
  const map=example(),{output,targets}=packMap(map);
  const reversed=packMap(Object.fromEntries(Object.entries(map).reverse()));
  assert.deepEqual(reversed,{output,targets});
  const keys=Object.keys(output);
  const check=(only:boolean,skip?:string)=>{
    const index=mapIndex(only);
    for(const name of [...keys].reverse())if(name!==skip)index.add(name,{target:targets[name]},output[name]);
    return index.finish();
  };
  const files=check(false);
  assert.deepEqual(Object.keys(files).sort(),Object.keys(map).sort());
  for(const [key,data] of Object.entries(map))assert.ok(Buffer.from(data).equals(files[key]));
  assert.ok(Object.values(check(true)).every(v=>v===true));
  for(const name of keys)assert.throws(()=>check(true,name),/清单不一致/);
  const index=mapIndex(true);
  index.add('map.bin',{},output['map.bin']);
  const pack=keys.find(name=>name.startsWith('pack-'))!;
  index.add(pack,{},output[pack]);
  assert.throws(()=>index.add(pack,{},output[pack]),/重复/);
  assert.throws(()=>index.add('bad.bin',{},zipSync({'map/../x.png':new Uint8Array([1])})),/路径/);
  const changed=packMap({...map,[kits[0]+'gate.glb']:Buffer.from([99])});
  assert.equal(keys.filter(key=>!changed.output[key]).length,1);
});

test('单卡清单逐件限制大小、摘要、名称和图片路径',()=>{
  const {output,targets}=packMap(example());
  for(const name of ['engine.js','runtime.js','engine.wasm']) output[name]=Buffer.from(name);
  const files=Object.fromEntries(Object.entries(output).map(([key,data])=>[key,
    {bytes:data.length,sha256:sha(data),...(targets[key]?{target:targets[key]}:{})}]));
  const m={repo:'Adirm007/Soul-Paradise',schema:1,version:'1.2.0',contentId:'world',cardId:'a'.repeat(64),files};
  assert.ok(valid(m));
  const pack=Object.keys(files).find(name=>name.startsWith('pack-'))!;
  const art=Object.keys(targets)[0]!;
  const replace=(key:string,f:object)=>valid({...m,files:{...files,[key]:{...files[key],...f}}});
  for(const bytes of [0,-1,.5,limit+1,Infinity])assert.ok(!replace(pack,{bytes}));
  assert.ok(!replace(pack,{sha256:'0'.repeat(64)}));
  assert.ok(!replace(art,{target:'map/../x.png'}));
  assert.ok(!replace('engine.js',{target:'map/x.png'}));
  assert.ok(!valid({...m,files:{...files,'nested/extra.bin':files[pack]}}));
});
