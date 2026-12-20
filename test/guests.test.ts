import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bytes, chunk, guestCard, pixel, pictureWithCard } from './fixtures/visitors.ts';
import { startGame } from '../src/server.ts';
import { previewGuest } from '../src/guest-files.ts';
import { Game } from '../src/game.ts';
import { firstLight, read, seed, solo } from './fixtures/first-light.ts';
import { mkdtempSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { archiveVersion, checksum } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';

test('V2 JSON 和双份元数据的 PNG 都只保留人物原稿，外观可携带，脚本不随图进入',()=>{
  const plain=previewGuest({file:bytes(guestCard)});
  const source=plain.source;
  assert.equal(source.original.name,'借宿人');
  assert.equal(source.original.description,guestCard.data.description);
  assert.equal(source.original.first_mes,guestCard.data.first_mes);
  assert.equal(plain.profile.greeting,guestCard.data.first_mes);
  assert.deepEqual(source.images,{});
  const png=pixel(98,guestCard);
  const both=Buffer.concat([png.subarray(0,-12),chunk('tEXt',Buffer.from('ccv3\0'+bytes({data:{name:'另一版'}}))),png.subarray(-12)]);
  const preview=previewGuest({file:both.toString('base64')});
  assert.deepEqual(preview.source.original,source.original);
  assert.equal(preview.source.images.portrait,pixel().toString('base64'));
  assert.doesNotMatch(JSON.stringify(preview),/脚本文字|系统提示|配置|另一版/);
  assert.ok(preview.notes.length);
  const edited={...preview.profile,name:'制灯师',nightborn:true};
  const pack={format:'soul-paradise/guest',version:1,...preview.source,profile:edited};
  const again=previewGuest({file:bytes(pack)});
  assert.deepEqual(again.source,preview.source);
  assert.deepEqual(again.profile,edited);
  assert.equal(again.source.original.name,'借宿人');
});

test('单独肖像和手写文字可一起预览，原稿与本地名字互不改写，缺图补通用形象',()=>{
  const text={name:'缝补匠',description:'她把鞋垫从中间折起来，摊开又看了一眼。',first_mes:'夜里好。'};
  const manual=previewGuest({draft:text,images:{portrait:pixel(50,guestCard).toString('base64')}});
  assert.equal(manual.source.images.portrait,pixel(50).toString('base64'));
  assert.equal(manual.source.original.name,text.name);
  assert.equal(manual.profile.greeting,text.first_mes);
  manual.profile.name='桥下的缝补匠';
  assert.equal(manual.source.original.name,text.name);
  const bare=previewGuest({draft:text});
  assert.equal(bare.profile.talent,'guide');
  assert.match(bare.notes.join(''),/姓名棋子/);
  const changed=previewGuest({file:bytes(guestCard),images:{portrait:pixel(77).toString('base64')}});
  assert.equal(changed.source.images.portrait,pixel(77).toString('base64'));
  assert.equal(changed.profile.name,'借宿人');
});

test('完整包只认本地图片和通用能力，未知能力提示改用向导，损坏或格式不符时给出原因',()=>{
  const card={format:'soul-paradise/guest',version:1,original:guestCard.data,profile:{name:'借火',talent:'归潮'},
    images:{token:pixel(80).toString('base64'),illustration:pixel(100).toString('base64')},script:'脚本文字'};
  const full=previewGuest({file:bytes(card)});
  assert.deepEqual(full.source.images,card.images);
  assert.equal(full.profile.talent,'guide');
  assert.match(full.notes.join(''),/向导/);
  assert.doesNotMatch(JSON.stringify(full),/脚本文字/);
  assert.throws(()=>previewGuest({file:bytes({...card,version:2})}),/guest_version/);
  assert.throws(()=>previewGuest({file:bytes({...guestCard,spec:'chara_card_v3'})}),/guest_version/);
  assert.throws(()=>previewGuest({file:bytes({name:'无版本'})}),/guest_version/);
  assert.throws(()=>previewGuest({draft:{name:'  '}}),/guest_name/);
  assert.throws(()=>previewGuest({draft:{name:'旅人'},images:{portrait:'file.png'}}),/invalid_guest/);
  assert.throws(()=>previewGuest({file:pixel().toString('base64')}),/missing_card/);
  const png=pixel(42,guestCard);
  const broken=Buffer.from(png); broken[40]=broken[40]!^1;
  for (const data of [broken,png.subarray(0,-1),Buffer.concat([png,Buffer.of(0)])])
    assert.throws(()=>previewGuest({file:data.toString('base64')}),/invalid_png/);
  const header=Buffer.from(png.subarray(16,29));header.writeUInt32BE(65535,0);
  const large=Buffer.concat([png.subarray(0,8),chunk('IHDR',header),png.subarray(33)]);
  assert.throws(()=>previewGuest({file:large.toString('base64')}),/guest_too_large/);
  const duplicate=Buffer.concat([png.subarray(0,-12),chunk('tEXt',Buffer.from('chara\0'+bytes(guestCard))),png.subarray(-12)]);
  assert.throws(()=>previewGuest({file:duplicate.toString('base64')}),/ambiguous_card/);
});

async function archiveOf(game:Game) {
  const packed=await game.handle({...solo,op:'export'});
  assert.ok('data' in packed);
  return packed;
}

test('预览不落档，同名同图新建分开编号，重送不复制，食堂可见，出门后不会跟来',async t=>{
  const game=new Game(':memory:',undefined,'guesthouse');
  t.after(()=>game.close());
  const start=await read(game);
  const before=await archiveOf(game);
  const preview=await game.handle({...solo,op:'guestPreview',expectedVersion:0,file:pixel(63,guestCard).toString('base64')});
  assert.ok('profile' in preview && preview.profile.name==='借宿人');
  assert.deepEqual(await archiveOf(game),before);
  const enter={...solo,op:'guestSave',mode:'create',actionId:'invite-one',expectedVersion:0,
    source:preview.source,profile:{...preview.profile,origin:'苇湾'}};
  const one=await game.handle(enter);
  assert.ok('result' in one && one.result.ok);
  assert.equal(one.guests.length,1);
  const first=one.guests[0]!;
  assert.equal(first.name,'借宿人');
  assert.equal(one.scene.guests[0]!.id,first.id);
  assert.deepEqual(one.state.balances,start.state.balances);
  assert.equal(one.scene.clock,start.scene.clock);
  assert.doesNotMatch(JSON.stringify(one),/iVBOR|屋檐下|苇湾/);
  assert.deepEqual(await game.handle(enter),one);
  const conflict=await game.handle({...enter,profile:{...preview.profile,name:'另一个人'}});
  assert.ok('result' in conflict && !conflict.result.ok && conflict.result.reason==='action_id_conflict');
  const two=await game.handle({...enter,expectedVersion:1,actionId:'invite-again'});
  assert.ok('result' in two && two.result.ok);
  assert.equal(two.guests.length,2);
  assert.notEqual(two.guests[1]!.id,first.id);
  assert.equal(two.guests[1]!.name,first.name);
  const pack=await game.handle({...solo,op:'guestBook',id:first.id,expectedVersion:2});
  assert.ok('guestPack' in pack);
  assert.deepEqual(pack.guestPack.original,preview.source.original);
  assert.deepEqual(pack.guestPack.images,preview.source.images);
  assert.deepEqual(pack.guestPack.profile,enter.profile);
  const walk=await game.handle({...solo,op:'act',actionId:'leave',expectedVersion:2,action:{type:'travel',to:'bridge'}});
  assert.ok('result' in walk && walk.result.ok);
  assert.equal(walk.guests.length,2);
  assert.deepEqual(walk.scene.guests,[]);
  const watch=await game.handle({...solo,op:'observe',viewer:'witness',expectedVersion:3});
  assert.ok('clock' in watch && !JSON.stringify(watch).includes('借宿人'));
});

test('援护缩图默认取棋子，也能单取肖像代用，不返回原稿或立绘',async t=>{
  const game=new Game(':memory:',undefined,'road');
  t.after(()=>game.close());
  await read(game);
  const images={portrait:pixel(20).toString('base64'),token:pixel(40).toString('base64'),illustration:pixel(60).toString('base64')};
  const draft=previewGuest({draft:{name:'灰港的引路人'},images});
  const view=await game.handle({...solo,op:'guestSave',mode:'create',actionId:'guide',expectedVersion:0,
    source:draft.source,profile:draft.profile});
  assert.ok('result' in view && view.result.ok);
  const art={...solo,op:'guestArt',id:view.guests[0]!.id,expectedVersion:1};
  assert.deepEqual(await game.handle(art),{image:images.token});
  assert.deepEqual(await game.handle({...art,portraitOnly:true}),{image:images.portrait});
});

test('补图不换编号。移除后仍能翻旧稿和从当时分支，其他聊天看不到图',async t=>{
  const game=new Game(':memory:',undefined,'album');
  t.after(()=>game.close());
  await read(game);
  const first=previewGuest({file:pixel(80,guestCard).toString('base64')});
  const start={...solo,op:'guestSave',mode:'create',actionId:'register',expectedVersion:0,source:first.source,profile:first.profile};
  const view=await game.handle(start);
  assert.ok('result' in view && view.result.ok);
  const id=view.guests[0]!.id;
  const changed={...start,mode:'update',id,expectedVersion:1,actionId:'replace',
    profile:{...first.profile,name:'借灯人'},source:{...first.source,images:{portrait:pixel(35).toString('base64')}}};
  const other=await game.handle(changed);
  assert.ok('result' in other && other.result.ok);
  assert.equal(other.guests[0]!.id,id);
  assert.equal(other.guests[0]!.name,'借灯人');
  assert.notEqual(view.guests[0]!.images.portrait,other.guests[0]!.images.portrait);
  assert.match(other.steps[0]!.label,/借宿人/);
  assert.match(other.steps[1]!.label,/借灯人/);
  const book={...solo,op:'guestBook',id,expectedVersion:2};
  const art=await game.handle({...book,op:'guestArt'});
  assert.ok('image' in art && art.image===changed.source.images.portrait);
  const chat={...solo,saveId:'chat'};
  await read(game,chat);
  await assert.rejects(game.handle({...book,...chat,expectedVersion:0,op:'guestArt'}),/invalid_target/);
  const previous=await game.handle({...book,expectedVersion:1});
  assert.ok('guestPack' in previous && previous.guestPack.images.portrait===first.source.images.portrait);
  const leave={...solo,op:'act',expectedVersion:2,actionId:'out',action:{type:'guest',move:'remove',id}};
  const removed=await game.handle(leave);
  assert.ok('result' in removed && removed.result.ok);
  assert.deepEqual(removed.scene.guests,[]);
  assert.ok(removed.guests[0]!.removed);
  assert.match(removed.steps.at(-1)!.label,/借灯人/);
  const after=await game.handle({...book,expectedVersion:3});
  assert.ok('guestPack' in after && after.guestPack.original.name===first.source.original.name);
  const denied=await game.handle({...changed,expectedVersion:3,actionId:'too-late'});
  assert.ok('result' in denied && !denied.result.ok);
  const fork=await game.handle({...solo,op:'fork',atVersion:1,newBranch:'before'});
  assert.ok('state' in fork);
  assert.deepEqual(fork.guests,view.guests);
  assert.equal(fork.scene.guests.length,1);
  assert.deepEqual((await read(game)).guests,removed.guests);
});

test('迁档只带独立端用过的原稿与图像，历史图片仅存一次，关库重开两条分支仍可补图',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'soul-guests-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const game=new Game(join(folder,'旧港.sqlite'),{url:'仅本机',model:'仅本机',key:'不随人物'} ,'new-inn');
  const draft=previewGuest({file:pixel(65,guestCard).toString('base64')});
  const chat={...solo,saveId:'other'};
  const start={op:'guestSave',mode:'create',actionId:'register',expectedVersion:0,source:draft.source,profile:draft.profile};
  const update={...solo,...start,mode:'update',actionId:'change',expectedVersion:1,
    source:{...draft.source,images:{portrait:pixel(40).toString('base64')}}};
  const branch={...solo,branchId:'old-picture'};
  const save=await (async()=>{
    await read(game);
    await read(game,chat);
    await game.handle({...chat,...start,profile:{...start.profile,name:'另一聊天'}});
    const a=await game.handle({...solo,...start});
    assert.ok('guests' in a);
    const id=a.guests[0]!.id;
    await game.handle({...solo,op:'fork',newBranch:branch.branchId,atVersion:1});
    await game.handle({...update,id});
    await game.handle({...solo,op:'act',actionId:'check-out',expectedVersion:2,action:{type:'guest',move:'remove',id}});
    const lost=await game.handle({...update,id,actionId:'late',profile:{...start.profile,name:'迟到的补图'}});
    assert.ok('result' in lost && !lost.result.ok && lost.result.reason==='stale_version');
    return {packed:await archiveOf(game),id};
  })().finally(()=>game.close());
  const {packed,id}=save;
  const data=packed.data, text=JSON.stringify(data);
  assert.equal(text.split(draft.source.images.portrait!).length,2);
  assert.equal(text.split(update.source.images.portrait).length,2);
  assert.doesNotMatch(text,/脚本文字|系统提示|配置|不随人物|仅本机|另一聊天|迟到的补图/);
  assert.equal(packed.version,archiveVersion);
  const target=join(folder,'新的 补给站');
  const report=await restoreSolo(JSON.parse(JSON.stringify(packed)),target);
  assert.equal(report.branches,2);
  const moved=new Game(join(target,'game.sqlite'));
  try {
    assert.deepEqual(await archiveOf(moved),packed);
    const old=await moved.handle({...branch,op:'guestBook',expectedVersion:1,id});
    assert.ok('guestPack' in old && old.guestPack.images.portrait===draft.source.images.portrait);
    const newer=await moved.handle({...solo,op:'guestBook',expectedVersion:3,id});
    assert.ok('guestPack' in newer && newer.guestPack.images.portrait===update.source.images.portrait);
    const retry=await moved.handle({...update,id});
    assert.ok('result' in retry && retry.result.ok && retry.result.version===2 && retry.state.version===3);
    const late=await moved.handle({...update,id,actionId:'late',profile:{...start.profile,name:'迟到的补图'}});
    assert.ok('result' in late && !late.result.ok && late.result.reason==='stale_version');
    const changed=await moved.handle({...update,id,actionId:'late'});
    assert.ok('result' in changed && !changed.result.ok && changed.result.reason==='action_id_conflict');
    const replacement=await moved.handle({...update,...branch,id});
    assert.ok('result' in replacement && replacement.result.ok && replacement.guests[0]!.id===id);
  } finally { moved.close(); }
  await assert.rejects(restoreSolo({...packed,version:1},join(folder,'标号不符')),/版本/);
  const broken=structuredClone(data);
  broken.guestFiles!.pop();
  await assert.rejects(restoreSolo({...packed,data:broken,sha256:checksum(broken)},join(folder,'缺图')),/来客/);
  const swapped=structuredClone(data);
  const original=swapped.snapshots.find(row=>row.branchId==='main' && row.version===1)!.state.guests![id]!;
  const edited=swapped.snapshots.find(row=>row.branchId==='main' && row.version===2)!.state.guests![id]!;
  edited.images=original.images;
  await assert.rejects(restoreSolo({...packed,data:swapped,sha256:checksum(swapped)},join(folder,'补错图')),/来客/);
});

test('文件入口读取真实尺寸的 PNG 卡，普通行动维持原上限，预览和确认不接受替写库存',async t=>{
  const server=await startGame({file:':memory:',port:0});
  t.after(()=>server.close());
  async function request(data:object,route='/guests') {
    const response=await fetch(server.url+route,{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({...solo,expectedVersion:0,...data})});
    return {status:response.status,value:await response.json()};
  }
  await request({op:'open'},'/api');
  const input={op:'guestPreview',file:pictureWithCard().toString('base64')};
  assert.equal((await request(input,'/api')).status,413);
  const {value:preview,status}=await request(input);
  assert.equal(status,200);
  assert.equal(preview.source.original.name,'借宿人');
  assert.ok(preview.source.images.portrait.length>1_000_000);
  assert.equal((await request({op:'guestPreview',file:pixel().toString('base64')})).value.error,'missing_card');
  const form={op:'guestSave',mode:'create',actionId:'here',source:preview.source,profile:preview.profile};
  assert.equal((await request({...form,balances:{jug:200}})).status,400);
  assert.equal((await request({op:'act',action:{type:'bowl',take:true}})).status,400);
  const created=await request(form);
  assert.equal(created.status,200);
  assert.equal(created.value.state.balances.jug,8);
  assert.ok(JSON.stringify(created.value).length<65536);
  const art=await request({op:'guestArt',expectedVersion:1,id:created.value.guests[0].id},'/api');
  assert.equal(art.value.image,preview.source.images.portrait);
});

test('试读伊沃后移除，旧街日出和登记厅都可以继续。两支共用一份原稿与两张图',async t=>{
  const game=new Game(':memory:',undefined,seed);
  t.after(()=>game.close());
  await read(game);
  const draft=await game.handle({...solo,op:'guestPreview',sample:true,expectedVersion:0});
  assert.ok('profile' in draft);
  const create=await game.handle({...solo,op:'guestSave',mode:'create',actionId:'add-ivo',expectedVersion:0,
    source:draft.source,profile:draft.profile});
  assert.ok('result' in create && create.result.ok);
  const id=create.guests[0]!.id;
  const remove=await game.handle({...solo,op:'act',expectedVersion:1,actionId:'remove-ivo',action:{type:'guest',id,move:'remove'}});
  assert.ok('result' in remove && remove.result.ok);
  const {street,lodging}=await firstLight(game,2);
  assert.equal(street.state.version,33);
  assert.equal(street.scene.here.source,'sun');
  assert.equal(lodging.state.version,28);
  assert.equal(lodging.scene.layout?.bedding?.length,4);
  for (const view of [street,lodging]) {
    assert.equal(view.guests.length,1);
    assert.equal(view.guests[0]!.id,id);
    assert.ok(view.guests[0]!.removed);
    assert.doesNotMatch(JSON.stringify(view.pages),/伊沃|两股白麻|iVBOR/);
  }
  const pack=await archiveOf(game);
  assert.equal(pack.version,archiveVersion);
  assert.deepEqual(pack.data.guestFiles?.map(f=>f.kind).sort(),['png','png','sheet']);
  const folder=mkdtempSync(join(tmpdir(),'soul-ivo-'));
  t.after(()=>rmSync(folder,{force:true,recursive:true}));
  await restoreSolo(pack,join(folder,'旅途'));
  const other=new Game(join(folder,'旅途','game.sqlite'));
  try {
    const book=await other.handle({...solo,op:'guestBook',id,expectedVersion:1});
    assert.ok('guestPack' in book);
    assert.deepEqual(book.guestPack.images,draft.source.images);
    assert.deepEqual(book.guestPack.original,draft.source.original);
    assert.deepEqual(await archiveOf(other),pack);
  } finally { other.close(); }
});

test('导入姓名只作文字显示。写入日志或请求酒馆叙述不带模板、图片与原稿，资料仍保留原字',async t=>{
  const game=new Game(':memory:',undefined,'ink');
  t.after(()=>game.close());
  await read(game);
  const name='艾露 <b>{{char}}</b>';
  const draft=previewGuest({draft:{name,description:'只留在原稿',personality:'只留在资料里'},images:{token:pixel().toString('base64')}});
  const result=await game.handle({...solo,op:'guestSave',mode:'create',expectedVersion:0,actionId:'register',
    source:draft.source,profile:draft.profile});
  assert.ok('result' in result && result.result.ok);
  const guest=result.guests[0]!;
  assert.equal(guest.name,name);
  for (const mode of ['local','tavern']) {
    const response=await game.handle({...solo,op:'tell',requestId:'view-'+mode,mode,expectedVersion:1});
    const text='page' in response?response.page.text:'prompt' in response?response.prompt:'';
    assert.match(text,/艾露/);
    assert.doesNotMatch(text,/只留在|iVBOR|\{\{|<b>|guest-[\da-f]/);
  }
});
