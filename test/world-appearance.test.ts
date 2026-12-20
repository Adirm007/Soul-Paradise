import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crc32, inflateSync } from 'node:zlib';
import { previewGuest } from '../src/guest-files.ts';
import { guestId, guestIndex, prepareGuest } from '../src/guest-store.ts';
import { baseArt, creatureArt, isCreatureArt, isResidentArt, legacyArt, residentArt, residentArtKeys,
  residentCatalog, travelerArt } from '../src/world/appearance.ts';
import { WorldGame } from '../src/world/game.ts';
import { library, validateLibrary } from '../src/world/library.ts';
import { staticFiles } from '../src/world/server.ts';
import { aliases, artOf, castKeys, characterFiles, dialogueArt, residents, traveler } from '../web/world/characters/catalog.js';
import { anchors, cell, clips, directionFor, faces, idleSlots, phaseFor, poseAt, poses, rectAt } from '../web/world/characters/motion.js';
import { bytes, pixel } from './fixtures/visitors.ts';
import { solo } from './fixtures/world-journey.ts';

const source=(file:string)=>readFileSync(new URL('../web/world/characters/'+file,import.meta.url));
const digest=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
function indexed(file:string,width:number,height:number) {
  const src=source(file);
  assert.equal(src.readUInt32BE(16),width,file);assert.equal(src.readUInt32BE(20),height,file);
  assert.equal(src[24],8);assert.equal(src[25],3);
  const parts:Buffer[]=[];
  let alpha:Buffer|undefined;
  for(let at=8;at<src.length;) {
    const end=at+8+src.readUInt32BE(at),name=src.toString('ascii',at+4,at+8);
    assert.equal(crc32(src.subarray(at+4,end)),src.readUInt32BE(end),file+' '+name);
    const body=src.subarray(at+8,end);
    if(name==='tRNS') alpha=body;
    if(name==='IDAT') parts.push(body);
    at=end+4;
  }
  assert.deepEqual(alpha,Buffer.from([0]));
  const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:(width+1)*height});
  assert.equal(raw.length,(width+1)*height);
  // 本批原生色表使用 0 行过滤，索引 0 是完全透明，以下逐格检查不依赖浏览器缩放。
  for(let j=0;j<height;j++) assert.equal(raw[j*(width+1)],0);
  return (x:number,y:number,w:number,h:number)=>{
    const result=Buffer.alloc(w*h);
    for(let j=0;j<h;j++) {
      const at=(y+j)*(width+1)+1+x;
      raw.copy(result,j*w,at,at+w);
    }
    return result;
  };
}

test('造型目录同时约束正式资料、旧六键、两种生物与静态资源',()=>{
  assert.equal(residentArtKeys.length,32);
  assert.equal(new Set(residentArtKeys).size,32);
  assert.deepEqual(aliases,legacyArt);
  assert.deepEqual(residents.map(r=>[r.key,r.role]),residentCatalog.map(([key,role])=>[key,role]));
  assert.deepEqual(castKeys,[travelerArt,...residentArtKeys]);
  assert.deepEqual(new Set(characterFiles).size,characterFiles.length);
  const registry=JSON.parse(readFileSync(new URL('../docs/M10.14/角色交件/角色资源.json',import.meta.url),'utf8')) as {
    files:{path:string;bytes:number;sha256:string}[];
    atlas:{clips:({name:keyof typeof clips;label:string}&typeof clips[keyof typeof clips])[];idleSlots:number[]};
  };
  const resources=registry.files.map(file=>file.path).sort();
  assert.deepEqual(resources,characterFiles.map(file=>'web/world/'+file).sort());
  assert.deepEqual(registry.atlas.idleSlots,idleSlots);
  assert.deepEqual(Object.fromEntries(registry.atlas.clips.map(({name,label,...clip})=>[name,clip])),clips);
  for(const record of registry.files) {
    const body=readFileSync(new URL('../'+record.path,import.meta.url));
    assert.equal(body.length,record.bytes,record.path);
    assert.equal(digest(body),record.sha256,record.path);
  }
  for(const file of characterFiles) {
    assert.ok(staticFiles.includes('web/world/'+file),file);
    assert.ok(!file.includes('..') && file.startsWith('characters/'));
  }
  for(const key of [...residentArtKeys,...Object.keys(legacyArt)]) {
    assert.ok(isResidentArt(key));
    assert.ok(!isCreatureArt(key));
    assert.equal(artOf(key),baseArt(key));
    assert.ok(characterFiles.includes('characters/'+baseArt(key)+'.png'));
  }
  for(const key of creatureArt) assert.ok(isCreatureArt(key) && !isResidentArt(key));
  for(const unknown of [null,undefined,23,{},['sentry'],'','herd-1','wing ','traveler','__proto__','constructor','knight.png']) {
    assert.equal(isResidentArt(unknown),false);
    assert.equal(isCreatureArt(unknown),false);
  }
  const kit=structuredClone(library);
  for(const key of ['flax-pack','fisher','witch','captain']) {
    kit.campaign.residents[0]!.art=key;validateLibrary(kit);
  }
  kit.campaign.residents[0]!.art='uncatalogued';
  assert.throws(()=>validateLibrary(kit));
  kit.campaign.residents[0]!.art='baker';kit.creatures[0]!.art='baker';
  assert.throws(()=>validateLibrary(kit));
});

test('造型只在入册时选择，指定和旧键有明确优先级，相邻同职能错开时不撞轮廓',()=>{
  assert.equal(residentArt('person-0','面包师','flax-rope'),'baker');
  assert.equal(residentArt('person-1','巡路人','knight'),'knight');
  assert.equal(residentArt('person-1','学徒','sentry'),'captain');
  const a=residentArt('same-0','领队'),b=residentArt('same-1','领队',undefined,[a]);
  assert.notEqual(a,b);
  assert.equal(residentArt('same-0','改为守夜',a,[a,b]),a);
  const pool=new Set<string>();
  for(let i=0;i<32;i++) {
    const id='陌生人'+i;
    const art=residentArt(id,'替换的职业',undefined,pool);
    assert.equal(art,residentArt(id,'替换的职业',undefined,pool));
    pool.add(art);
  }
  assert.equal(pool.size,32);
  assert.deepEqual(dialogueArt(traveler,'未提供的表情'),dialogueArt(traveler,'neutral'));
  assert.equal(dialogueArt('未知','neutral'),undefined);
  assert.equal(dialogueArt('climb-unknown','neutral'),undefined);
});

test('原图、人物图集、逐帧脚底及独立轮廓，色差和别名不计入模板数',()=>{
  const portrait=source('traveler-portrait.png'),standing=source('traveler-dialogue.png');
  assert.equal(portrait.readUInt32BE(16),portrait.readUInt32BE(20));
  assert.ok(portrait.readUInt32BE(16)>=512);
  assert.ok(standing.readUInt32BE(20)>standing.readUInt32BE(16));
  assert.equal(portrait[25],6);
  assert.equal(standing[25],6);
  assert.notEqual(digest(portrait),digest(standing));
  const silhouettes=new Set<string>();
  for(const key of castKeys) {
    const take=indexed(key+'.png',cell.w*cell.columns,cell.h*cell.rows);
    const views:Buffer[]=[];
    for(const face of faces) {
      let feet:Buffer|undefined;
      for(let i=0;i<cell.perFace;i++) {
        const {x,y,w,h}=rectAt(face,i);
        const pixels=take(x,y,w,h);
        assert.ok(pixels.includes(0) && pixels.some(Boolean),key+' '+face+' '+i);
        if(i===0) views.push(pixels);
        if(i<10) {
          const sole=pixels.subarray((cell.y-1)*w,cell.y*w);
          assert.ok(sole.some(Boolean));
          feet??=sole;
          assert.deepEqual(sole,feet,key+' '+face+' 呼吸移脚');
          assert.ok(!pixels.subarray(cell.y*w).some(Boolean));
        }
        const pins=anchors(face,i,key);
        for(const [u,v] of [pins.grip,pins.off]) assert.ok(u!>=0 && u!<w && v!>=0 && v!<h);
      }
    }
    assert.equal(new Set(views.map(digest)).size,4,key+' 的四向画稿');
    const mask=Buffer.concat(views);
    for(let i=0;i<mask.length;i++) mask[i]=Number(!!mask[i]);
    silhouettes.add(digest(mask));
  }
  assert.equal(silhouettes.size,castKeys.length);
  for(const [file,width,height,w,h] of [['creatures.png',1024,384,64,48],['equipment.png',320,120,40,40]] as const) {
    const take=indexed(file,width,height);
    for(let y=0;y<height;y+=h) for(let x=0;x<width;x+=w) assert.ok(take(x,y,w,h).some(Boolean));
  }
});

test('停表四向、斜路缓冲、双轮错相、距离驱动、直梯续站和一次性动作收势',()=>{
  assert.equal(poses.length,cell.perFace);assert.equal(idleSlots.length,48);
  assert.deepEqual(Array.from({length:4},(_,i)=>directionFor(0,-i*Math.PI/2,undefined)),faces);
  assert.equal(directionFor(.8,0,undefined),'right');
  assert.equal(directionFor(.8,0,'front'),'front');
  assert.equal(directionFor(1.1,0,'front'),'right');
  const ids=['一人','另一人','追随者','守门人','来客一号'];
  assert.ok(new Set(ids.map(id=>phaseFor(id)%48)).size>1);
  for(const id of ids) {
    const cycle=(offset:number)=>Array.from({length:48},(_,i)=>poseAt('player',{id,ms:offset+100*i}).slot);
    assert.deepEqual(cycle(0),cycle(4800));
    assert.ok(new Set(cycle(0)).size>=8);
    assert.equal(poseAt('player',{id,reduced:true,ms:1312}).slot,0);
    assert.equal(poseAt('player',{id,motion:'walk',distance:1.25,ms:2000}).slot,15);
    assert.equal(poseAt('player',{id,motion:'walk',distance:1.25,ms:0}).slot,15);
    assert.equal(poseAt('climb-lit-left',{id,ms:3900}).slot,42);
    assert.equal(poseAt('climb-lit-left',{id,ms:1000}).lit,true);
    assert.equal(poseAt('player',{id,motion:'climb',distance:1}).slot,42);
    assert.equal(poseAt('player',{id,motion:'fall',progress:1}).slot,83);
    assert.equal(poseAt('player',{id,motion:'fall',reduced:true}).slot,83);
    assert.equal(poseAt('player',{id,motion:'hold'}).lit,true);
    assert.equal(poseAt('player',{id,motion:'stop',ms:200}).slot,0);
    assert.equal(poseAt('player',{id,motion:'turn',progress:1}).slot,0);
  }
  for(const [motion,clip] of Object.entries(clips)) {
    assert.ok(clip.first>=0 && clip.first+clip.count<=cell.perFace && clip.duration>0);
    if(clip.loop || motion==='stop'||motion==='turn') continue;
    assert.equal(poseAt('player',{motion,progress:1}).slot,clip.first+clip.count-1);
  }
});

test('交件表按方向、姿势和体态定位到同一原格',()=>{
  const rows=(file:string)=>readFileSync(new URL('../docs/M10.14/角色交件/'+file,import.meta.url),'utf8')
    .trim().split(/\r?\n/).slice(1).map(row=>row.split(','));
  const frames=rows('帧表.csv');
  assert.equal(frames.length,cell.perFace*faces.length);
  for(const [index,row] of frames.entries()) {
    const face=faces[Math.floor(index/cell.perFace)]!,slot=index%cell.perFace;
    const rect=rectAt(face,slot);
    assert.equal(row[0],face);assert.equal(Number(row[3]),slot);
    assert.deepEqual(row.slice(8,14).map(Number),[rect.x,rect.y,rect.w,rect.h,cell.x,cell.y]);
    const hands=['traveler','granny','child'].flatMap(key=>{
      const {grip,off}=anchors(face,slot,key);
      return [...grip,...off];
    });
    assert.deepEqual(row.slice(14,26).map(Number),hands);
    assert.deepEqual(row.slice(26).map(Number),poses[slot]);
  }
  const times=rows('待机时位.csv');
  assert.deepEqual(times.map(row=>Number(row[3])),idleSlots);
  assert.equal(times.reduce((sum,row)=>sum+Number(row[2]),0),clips.idle.duration);
});

test('来客原图按用途选择，明确选作立绘才读取，更新不改本人，跨分支保留原页',async t=>{
  const game=new WorldGame(':memory:',{seed:'琥珀行囊'});
  t.after(()=>game.close());game.open(solo);
  const images={portrait:pixel(21).toString('base64'),token:pixel(31).toString('base64'),illustration:pixel(46).toString('base64')};
  const base=previewGuest({draft:{name:'同名的旅人'},images});
  const form={...solo,op:'guestSave',mode:'create',expectedVersion:0,actionId:'first',source:base.source,profile:base.profile};
  const made=await game.handle(form);
  assert.ok('result' in made && made.result && typeof made.result==='object' && 'ok' in made.result && made.result.ok===true);
  const id=guestId(solo.saveId,solo.branchId,form.actionId);
  const art={...solo,op:'guestArt',id,expectedVersion:1};
  assert.deepEqual(await game.handle(art),{image:images.token});
  assert.deepEqual(await game.handle({...art,kind:'token'}),{image:images.token});
  assert.deepEqual(await game.handle({...art,kind:'portrait'}),{image:images.portrait});
  assert.deepEqual(await game.handle({...art,portraitOnly:true}),{image:images.portrait});
  assert.deepEqual(await game.handle({...art,kind:'illustration'}),{image:null});
  await assert.rejects(game.handle({...art,kind:'sheet'}));
  const source={...base.source,appearance:{dialogue:'illustration'}};
  const changed=await game.handle({...form,mode:'update',id,source,expectedVersion:1,actionId:'second'});
  assert.ok('result' in changed && changed.result && typeof changed.result==='object' && 'ok' in changed.result && changed.result.ok===true);
  const display={...art,kind:'illustration',expectedVersion:2};
  assert.deepEqual(await game.handle(display),{image:images.illustration});
  assert.deepEqual(await game.handle({...display,expectedVersion:1}),{image:null});
  const book=await game.handle({...art,op:'guestBook',expectedVersion:2});
  assert.ok('guestPack' in book);
  const pack=previewGuest({file:bytes(book.guestPack)});
  assert.deepEqual(pack.source,source);
  const before=game.open(solo);
  game.branch(solo,1,'old');
  assert.deepEqual(await game.handle({...art,branchId:'old',kind:'illustration'}),{image:null});
  assert.deepEqual(game.open(solo).state,before.state);
  game.open({...solo,saveId:'another'});
  await assert.rejects(game.handle({...art,saveId:'another',expectedVersion:0}));
  const prepared=prepareGuest(source,pack.profile);
  const index=guestIndex(prepared.files);
  assert.ok(index.valid(prepared.identity)&&index.complete());
  assert.throws(()=>prepareGuest({...source,appearance:{dialogue:'任意文件路径'}},pack.profile));
  assert.throws(()=>prepareGuest({...source,appearance:{dialogue:'illustration',url:'bad'}},pack.profile));
});
