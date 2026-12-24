import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { fileInfo, verifyFiles } from '../../src/verify-files.ts';
import { coverFile, pictureFile } from '../../src/world/card.ts';
import { cityManifest } from '../../src/world/cities/registry.ts';
import { edition } from '../../src/world/game.ts';
import { library } from '../../src/world/library.ts';
import { archive, artFile, binaryHash, example, extras, label, payload, release, sample, temporary } from './world-bundle.ts';
import { boardFirst, fareReply, turnBack } from './world-integration-play.ts';
import { checkReleaseText, project, runtimeFiles, worldVersion } from './world-files.ts';
import { reader, firstLine, answers, requestPlace, idea, reply, roomFromPrompt } from './world-talk.ts';
import { mockModel } from './world-model.ts';
import {fromKilnStairs,kilnReply,toKilnStairs} from './world-shortcut-play.ts';
import {returnToWatch,toWatch,watchReply} from './world-watch-play.ts';
import { verifyBare } from './world-bare.ts';
import {filmPage} from './world-film.ts';
import { verifyTavern, type Restart } from './world-tavern.ts';

const system=join(process.env.SystemRoot!,'System32');
const shell=join(system,'cmd.exe');
const address='http://127.0.0.1:47835';
const clean={SystemRoot:process.env.SystemRoot!,ComSpec:shell,PATH:system,TMP:tmpdir(),TEMP:tmpdir(),SOUL_NO_OPEN:'1'};
export function extract(target:string) {
  mkdirSync(target);
  const hash=fileInfo(release,archive).sha256;
  assert.equal(readFileSync(join(release,archive+'.sha256'),'utf8').trim(),hash+'  '+archive);
  const list=execFileSync('tar.exe',['-tf',join(release,archive)],{windowsHide:true}).toString('latin1');
  for(const item of list.trim().split(/\r?\n/)) {
    assert.ok(item.startsWith(label+'/') && !item.includes('..') && !/[\\:]/.test(item),'压缩包内路径无效');
  }
  execFileSync('tar.exe',['-xf',join(release,archive),'-C',target],{windowsHide:true});
  assert.deepEqual(readdirSync(target),[label]);
  const root=join(target,label);
  const files=readdirSync(root,{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory()).map(f=>{
    assert.ok(f.isFile());return relative(root,join(f.parentPath,f.name)).split(sep).join('/');
  });
  const content=readFileSync(join(root,'manifest.json'));
  assert.ok(content.equals(readFileSync(join(release,label+'.manifest.json'))));
  const {version,edition:rules}=JSON.parse(content.toString('utf8'));
  assert.equal(version,worldVersion);assert.equal(rules,edition(library));
  const manifest=verifyFiles(root);
  const art=readFileSync(join(root,artFile));
  assert.ok(art.equals(readFileSync(join(release,label+'.assets.json'))));
  const index=JSON.parse(art.toString('utf8'));
  assert.equal(index.version,worldVersion);
  assert.deepEqual(index.scene.totals,JSON.parse(content.toString('utf8')).art);
  assert.equal(index.characters.files.length,84);
  for (const {source,assembly} of index.scene.generated) for(const f of [source,assembly])
    assert.deepEqual(fileInfo(root,f.path),f);
  assert.equal(index.cover.original,fileInfo(project,coverFile).sha256);
  assert.equal(cityManifest.cities.length,8);
  assert.equal(index.scene.cities.length,65); // 八城各八件，另有布莱克韦尔的对岸模块。
  for(const {id} of cityManifest.cities) {
    const prefix='web/world/scene-assets/cities/'+id+'/';
    assert.deepEqual(index.scene.cities.filter((f:{path:string})=>f.path.startsWith(prefix))
      .map((f:{path:string})=>f.path.slice(prefix.length)).sort(),
      [...(id==='blackwell'?['banks.js']:[]),'districts.js','facades.js','hooks.json','index.js','interiors.js','landmarks.js','materials.js','props.js']);
  }
  const scenery=[...index.scene.adapters,...index.scene.cities,...index.scene.kits,
    ...index.scene.batches.flatMap((b:{files:unknown[]})=>b.files)];
  assert.equal(scenery.length,index.scene.totals.files);
  assert.equal(scenery.reduce((n,f)=>n+f.bytes,0),index.scene.totals.bytes);
  const inventory=[...index.sheets,index.cover,...index.characters.files,...scenery];
  assert.deepEqual(inventory.map(f=>f.path).sort(),[...runtimeFiles.filter(s=>s.endsWith('.png') ||
    s.includes('/scene-assets/') || s.includes('/characters/') || s.endsWith('/scene-catalog.js')),'tavern/'+pictureFile].sort());
  for(const {path,bytes,sha256} of inventory) assert.deepEqual(fileInfo(root,path),{path,bytes,sha256});
  assert.equal(manifest.find(f=>f.path==='runtime/node.exe')?.sha256,binaryHash);
  assert.deepEqual(files.sort(),[...payload,'manifest.json'].sort());
  assert.deepEqual(manifest.map(f=>f.path),payload);
  for(const path of files) {
    if (runtimeFiles.includes(path) || extras.includes(path) || path==='src/verify-files.ts' || path.startsWith('tavern/')) {
      const original=path.replace(/^tavern\/(?!world\/)/,'tavern/world/');
      assert.equal(fileInfo(project,original).sha256,fileInfo(root,path).sha256,'打包后有改动 '+path);
    }
    if(!path.endsWith('.exe') && !path.endsWith('.png') && !path.endsWith('.glb')) {
      const s=readFileSync(join(root,path),'utf8');
      checkReleaseText(path,s);
    }
  }
  assert.equal(fileInfo(root,'开始游玩.txt').sha256,fileInfo(project,'release-assets/生成世界-开始游玩.txt').sha256);
  console.log(files.length+' 个文件解压并核对通过。',hash);
  return root;
}

export function utility(root:string,entry:string,success=true) {
  const result=spawnSync(shell,['/d','/c',entry],{env:clean,cwd:root,encoding:'utf8',windowsHide:true,windowsVerbatimArguments:true,timeout:18000});
  assert.ifError(result.error);
  const output=result.stdout+result.stderr;
  assert.equal(result.status===0,success,output);
  return output;
}

type Launcher='World.cmd'|'Model.cmd'|'Tavern.cmd';
type Model={model:string;url:string};
async function begin(root:string,entry:Launcher,mock?:Model) {
  const proc=spawn(shell,['/d','/c',entry],{env:{...clean,SOUL_WORLD_PORT:'1',SOUL_WORLD_DATA:'不使用的目录',
    SOUL_MODEL:mock?.model??'inactive',SOUL_MODEL_URL:mock?.url??'http://127.0.0.1:1/unused'},cwd:root,windowsHide:true});
  let output='';
  proc.stdin.on('error',()=>{});
  proc.stderr.setEncoding('utf8').on('data',chunk=>{output+=chunk;});
  const close=new Promise<number|null>((resolve,reject)=>{proc.once('close',resolve);proc.once('error',reject);});
  try {
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('启动超时 '+output)),15000);
      void close.then(()=>{clearTimeout(timer);reject(Error('提前退出 '+output));},reject);
      proc.stdout.setEncoding('utf8').on('data',chunk=>{
        output+=chunk;
        if (output.includes('按回车退出')) {clearTimeout(timer);resolve();}
      });
    });
    assert.ok(output.includes(address));
    assert.match(output,entry==='Model.cmd'?/独立模型已配置/:/使用本地叙事/);
    return async()=>{
      if (!proc.stdin.writableEnded) proc.stdin.end('\r\n');
      assert.equal(await close,0,output);
    };
  } catch (e) {
    proc.stdin.end('\r\n');await close;throw e;
  }
}

export async function launch(root:string,entry:Launcher,run:(restart:Restart)=>Promise<void>,mock?:Model) {
  let stop=await begin(root,entry,mock);
  try {
    await run(async offline=>{
      await stop();
      await offline();
      stop=await begin(root,entry,mock);
    });
  } finally {await stop();}
}

async function check(root:string,fresh:string,host?:string) {
  assert.match(utility(root,'Verify.cmd'),/已核对/);
  assert.match(utility(root,'CheckContent.cmd "'+join(root,example)+'"'),/潮尺工坊.*通过资料校验/);
  assert.match(utility(root,'CheckSave.cmd "'+join(root,sample)+'"'),/2 条分支、1 份行动回执、1 页正文/);
  assert.ok(!existsSync(join(root,'data-world')));
  const note=join(fresh,'开始游玩.txt'),original=readFileSync(note);
  try {
    writeFileSync(note,original.subarray(0,135));
    assert.match(utility(fresh,'Verify.cmd',false),/内容不一致\s+开始游玩\.txt/);
  } finally {writeFileSync(note,original);}
  assert.match(utility(fresh,'Backup.cmd',false),/找不到世界存档/);
  assert.ok(!existsSync(join(fresh,'data-world')));
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  const target='零件间';
  const mock=await mockModel((n):string=>{
    if (n===13) return fareReply(prompts[n-1]!);
    if (n===12) return watchReply(prompts[n-1]!);
    if (n>8) return kilnReply(n-8);
    if (n===7) return JSON.stringify(roomFromPrompt(prompts[n-1]!,target,'east'));
    if (n===8) return JSON.stringify({annex:{name:target}});
    if (n===6) return JSON.stringify({choice:Number(prompts[n-1]!.match(/^(\d+) 用随身的一份发光树脂照亮这间屋 /m)?.[1])});
    if (n!==5) return JSON.stringify(reply(n));
    const row=prompts[n-1]!.split('\n').find(line=>/^\d+ 拟在/.test(line) && line.includes(errand.role));
    return JSON.stringify({choice:Number(row?.split(' ')[0])});
  }),{prompts}=mock;
  const errand=library.errands.find(e=>e.id===idea.event.motive)!;
  try {
    const page=await browser.newPage({viewport:{width:1320,height:820},reducedMotion:'reduce'});
    await filmPage(page,{name:'独立解压版，直连模拟补全、断线恢复及另目录还原'},[7,8],
      'bundle','unpacked-mock-model');
    page.setDefaultTimeout(12000);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    const v=reader(page);
    await launch(root,'Model.cmd',async()=>{
      await page.goto(address);await v.version(0);
      await v.choose('model');await v.ask(firstLine);
      assert.ok((await v.story()).includes(answers[0]!));
      await v.click('#retell');assert.ok((await v.story()).includes(answers[1]!));
      await v.click('#previous');await v.proposal();
      assert.equal(prompts.length,3);
      assert.ok(prompts[2]!.includes(answers[0]!) && prompts[2]!.includes(requestPlace) && !prompts[2]!.includes(answers[1]!));
    },mock.options);
    const before=await v.el('#jug').innerText();
    const item=library.items.find(i=>i.tags.includes(errand.need))!;
    const paid=Number(before)+errand.reward;
    const stock=async(n:number)=>{
      await v.click('[data-tab=bag]');
      assert.ok((await v.el('[data-use="'+item.id+'"]').innerText()).includes(item.name+' × '+n));
    };
    let byItem:string|null=null,byDoor:string|null=null;
    let revisit:string|null=null,room='',annex='';
    let byShortcut:string|null=null,stairs:Awaited<ReturnType<typeof toKilnStairs>>;
    let byWatch:string|null=null,watch:Awaited<ReturnType<typeof toWatch>>;
    let byRoad:string|null=null,seat:Awaited<ReturnType<typeof boardFirst>>;
    const readRoad=async()=>{
      const res=await page.request.post(address+'/api',{data:{op:'open',saveId:'solo',branchId:byRoad}});
      assert.ok(res.ok());
      return res.json();
    };
    const readWatch=async()=>{
      const res=await page.request.post(address+'/api',{data:{op:'open',saveId:'solo',branchId:byWatch}});
      assert.ok(res.ok());
      return res.json();
    };
    const checkDelivery=async()=>{
      await v.version(5);
      assert.equal(await v.el('#site').innerText(),idea.name);
      assert.equal(Number(await v.el('#jug').innerText()),paid);
      assert.match(await v.el('#detail').innerText(),/结清/);
      assert.equal(await v.el('[data-op=report]').count(),0);
      await stock(item.charges-1);
      assert.ok((await v.el('.objective').innerText()).includes('已交付一份'+item.name));
    };
    await v.click('#lamp');await v.el('#reconnect').waitFor();
    await launch(root,'Model.cmd',async()=>{
      await v.click('#reconnect');await v.version(4);
      assert.equal(await v.el('#jug').innerText(),before);
      await page.reload();await v.study();
      await v.choose('model');await v.ask('楼上能看见什么？');
      assert.equal(prompts.length,4);
      assert.ok(prompts[3]!.includes('记号指向旧钟表铺') && !prompts[3]!.includes(answers[0]!));
      await v.click('#save');await v.el('#version').selectOption('0');await v.click('#fork');await v.version(0);
      await v.click('#lamp');await v.version(1);
      // 从初始街面走进算法生成的屋子。只看一眼附室，离开再来，按这次旅程的实际选项提出委托。
      revisit=await v.el('main').getAttribute('data-branch');
      assert.ok(revisit && revisit!=='main');
      const rooms=library.places.filter(p=>p.kind==='room').map(p=>p.name);
      await v.click('[data-tab=route]');
      const door=v.el('[data-go]').filter({hasText:new RegExp(rooms.join('|'))}).first();
      const doorId=await door.getAttribute('data-go'),portal=await door.getAttribute('data-exit');
      assert.ok(doorId && portal);
      await door.click();await v.click('#confirm');await v.version(2);
      room=await v.el('#site').innerText();
      assert.equal(await v.el('[data-op=errand]').count(),0);
      // 同一门厅可兼有楼上和地下室。按方向原路返回，再按双向门号核对进出。
      const up=await v.el('[data-way=up]').count()===1;
      await v.click(up?'[data-way=up]':'[data-way=down]');await v.version(3);
      annex=await v.el('#site').innerText();
      await v.click(up?'[data-way=down]':'[data-way=up]');await v.version(4);
      assert.equal(await v.el('#site').innerText(),room);
      await v.click('[data-tab=route]');await v.click('[data-go][data-exit="'+portal+'"]');await v.click('#confirm');await v.version(5);
      await v.click('[data-tab=route]');await v.click('[data-go="'+doorId+'"][data-exit="'+portal+'"]');await v.click('#confirm');await v.version(6);
      assert.equal(await v.el('#site').innerText(),room);
      await v.choose('model');await v.ask('回到这里了。能找位'+errand.role+'聊聊'+annex+'的事吗？');
      assert.ok(prompts[4]!.includes('旧址委托') && (await v.story()).includes('待确认'));
      await v.click('#offer');await v.click('#confirm');await v.version(7);
      await v.click('[data-op=accept]');await v.click('#confirm');await v.version(8);
      assert.ok((await v.el('#detail').innerText()).includes(annex));
      await stock(item.charges);
      await v.choose('model');await v.ask('我想把随身的一份发光树脂放在地面照明。');
      assert.equal(prompts.length,6);
      await v.click('#offer');assert.match(await v.el('#body').innerText(),/随身的发光树脂.*2 → 1/s);
      await v.click('#confirm');await v.version(9);
      await v.click('#lamp');await v.version(10);
      assert.match(await v.el('#light').innerText(),/室内光源余 2 段/);
      await v.click('#save');await v.click('[data-branch=main]');await v.version(6);
      // 在原先的楼上另走一支。让模型按此刻可用的方向探路，再用门牌问路。
      await v.click('#save');await v.el('#version').selectOption('4');await v.click('#fork');await v.version(4);
      byDoor=await v.el('main').getAttribute('data-branch');
      assert.ok(byDoor && byDoor!=='main' && byDoor!==revisit);
      await v.choose('model');await v.ask('从修表间继续找零件间，看看有没有留记号的行李箱。');
      assert.match(await v.story(),/待确认.*修表间.*零件间/);
      await v.click('#offer');assert.equal(await v.el('[data-passage]').count(),1);
      await v.click('#close');await v.version(4);
      assert.ok(!(await v.el('#links').innerText()).includes(target));
      await v.click('#offer');await v.click('#confirm');await v.version(5);
      assert.equal(await v.el('#site').innerText(),'修表间');
      assert.ok((await v.el('#links').innerText()).includes(target));
      await v.ask('沿刚才找到的路去零件间。');
      await v.click('#offer');await v.click('#confirm');await v.version(6);
      assert.equal(await v.el('#site').innerText(),target);
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(6);
      assert.equal(await v.el('#site').innerText(),'修表间');
      assert.ok(!(await v.el('#links').innerText()).includes(target));
      // 第五条旅程从第 0 步开始，停在新梯段的中间。换一份解压目录再走完。
      await v.click('#save');await v.el('#version').selectOption('0');await v.click('#fork');await v.version(0);
      byShortcut=await v.el('main').getAttribute('data-branch');
      assert.ok(byShortcut && !['main',byDoor,revisit].includes(byShortcut));
      stairs=await toKilnStairs(v,'model');
      assert.match(prompts[10]!,/从彩绘室找通往拉坯间的近路/);
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(6);
      await v.click('#save');await v.el('#version').selectOption('0');await v.click('#fork');await v.version(0);
      byWatch=await v.el('main').getAttribute('data-branch');
      assert.ok(byWatch && !['main',byDoor,revisit,byShortcut].includes(byWatch));
      watch=await toWatch(v,readWatch,'model');
      assert.ok(prompts[11]!.includes(watch.voice));
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(6);
      await v.click('#save');await v.el('#version').selectOption('0');await v.click('#fork');await v.version(0);
      byRoad=await v.el('main').getAttribute('data-branch');
      assert.ok(byRoad && byRoad!==byWatch);
      seat=await boardFirst(v,readRoad,'model');
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(6);
      // 还没上楼的第 3 步另走交物这条路。保留主支未交付，迁档后再核对记号。
      await v.click('#save');await v.el('#version').selectOption('3');await v.click('#fork');await v.version(3);
      byItem=await v.el('main').getAttribute('data-branch');
      assert.ok(byItem && byItem!=='main');
      await v.click('[data-op=accept]');await v.click('#confirm');await v.version(4);
      await v.click('[data-give="'+item.id+'"]');
      const trial=await v.el('#body').innerText();
      assert.ok(trial.includes(item.charges+' → '+(item.charges-1)) && trial.includes(before+' → '+paid));
      await v.click('#confirm');await checkDelivery();
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(6);
      assert.equal(await v.el('#jug').innerText(),before);
      await stock(item.charges);
    },mock.options);
    console.log('独立端经本机模拟补全生成楼层，重述、确认、真实停服与重连、续写和切支通过。');
    if (host) {
      await verifyBare(host,join(root,'tavern'));
      await launch(root,'Tavern.cmd',restart=>verifyTavern(host,join(root,'tavern'),undefined,pictureFile,
        offline=>restart(async()=>{
          await offline();
          // 只在本次临时解压副本中，停服后留存原目录，再从整份备份复原到空位置。
          const data=resolve(root,'data-world'),backup=resolve(root,'停服时的资料');
          assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep) && resolve(root).endsWith(sep+label));
          assert.equal(data,resolve(root)+sep+'data-world');
          assert.ok(!existsSync(backup) && existsSync(join(data,'world.sqlite')));
          renameSync(data,backup);
          cpSync(backup,data,{recursive:true,force:false,errorOnExist:true});
          const inventory=(dir:string)=>readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
            .map(e=>relative(dir,join(e.parentPath,e.name)).split(sep).join('/')).sort().map(f=>fileInfo(dir,f));
          assert.deepEqual(inventory(data),inventory(backup));
          console.log('停服后完整复原 data-world，'+inventory(backup).length+' 个文件摘要一致，沿用原卡与原聊天重连。');
        })));
    } else {
      await launch(root,'Tavern.cmd',async()=>{assert.ok((await fetch(address)).ok);});
      console.log('未提供隔离安装目录，仅核对 Tavern.cmd 已启动，未运行酒馆导入与聊天。');
    }
    const first=utility(root,'Backup.cmd');
    const summary=first.match(/\d+ 条分支、\d+ 份行动回执、\d+ 页正文/)?.[0];
    assert.equal(summary,'7 条分支、'+(32+watch!.step)+' 份行动回执、13 页正文');
    const backup=readdirSync(root).find(f=>f.endsWith('.soul'));
    assert.ok(backup);
    console.log('独立备份 '+fileInfo(root,backup).bytes+' 字节，停服后数据库 '+fileInfo(root,'data-world/world.sqlite').bytes+' 字节。');
    const restore='Restore.cmd "'+join(root,backup)+'"';
    assert.match(utility(root,restore,false),/已有存档/);
    const bytes=readFileSync(join(root,backup));
    const lead=bytes.findIndex(b=>b>=0xc2);
    assert.ok(lead>0 && bytes.at(-1)===125);
    // 分别在多字节字符中间及 JSON 末尾截断。只用固定字节数会随种子改变截断位置。
    for(const [name,cut] of [['缺半个字',lead+1],['缺闭合括号',bytes.length-1]] as const) {
      const broken=join(root,name+' 的备份.soul');
      writeFileSync(broken,bytes.subarray(0,cut),{flag:'wx'});
      assert.match(utility(fresh,'Restore.cmd "'+broken+'"',false),/请使用完整的 UTF-8 世界存档/);
      assert.ok(!existsSync(join(fresh,'data-world','world.sqlite')));
    }
    const older=join(root,'版本不同.soul');
    writeFileSync(older,JSON.stringify({...JSON.parse(readFileSync(join(root,backup),'utf8')),edition:'other'}),{flag:'wx'});
    assert.match(utility(fresh,'Restore.cmd "'+older+'"',false),/不匹配/);
    assert.ok(!existsSync(join(fresh,'data-world','world.sqlite')));
    console.log('文件内容异常、未建独立档、截断备份均有提示，恢复失败未创建存档。');
    assert.ok(utility(fresh,restore).includes(summary));
    assert.match(utility(fresh,restore,false),/已有存档/);
    assert.match(utility(fresh,'Backup.cmd'),/已导出/);
    const roundTrip=readdirSync(fresh).find(f=>f.endsWith('.soul'))!;
    assert.ok(readFileSync(join(root,backup)).equals(readFileSync(join(fresh,roundTrip))));
    await launch(fresh,'World.cmd',async()=>{
      await page.goto(address);await v.version(6);
      assert.equal(await v.el('#site').innerText(),'修表间');
      assert.ok(await v.el('#mode option[value=model]').isDisabled());
      assert.ok(await v.el('#mode option[value=tavern]').isDisabled());
      await v.click('#send');assert.match(await v.story(),/记号指向旧钟表铺/);
      await v.turnIn();
      await page.reload();await v.version(9);
      assert.match(await v.el('#detail').innerText(),/结清/);
      await stock(item.charges);
      await v.click('#save');await v.click('#body [data-branch="'+byItem+'"]');await checkDelivery();
      await v.click('#save');await v.click('#body [data-branch="'+byDoor+'"]');await v.version(6);
      assert.equal(await v.el('#site').innerText(),target);
      assert.ok(!(await v.el('#detail').innerText()).includes(library.signs[2]!.text));
      await v.click('[data-tab=objects]');await v.click('[data-part=crate]');await v.click('[data-op=study]');await v.version(7);
      const note=await v.el('[data-examined]').innerText();
      assert.ok(note.includes(library.signs[2]!.text) && note.includes('记号指向修表间'));
      await v.click('[data-way]');await v.version(8);await page.reload();await v.version(8);
      assert.equal(await v.el('#site').innerText(),'修表间');
      assert.ok((await v.el('#links').innerText()).includes(target));
      console.log('第 7 次补全从修表间提议新屋，第 8 次用门牌指路。第 6 步迁档后离线查看新记号，第 8 步回到修表间，主支保留原路。');
      await v.click('#save');await v.click('#body [data-branch="'+revisit+'"]');await v.version(10);
      assert.equal(await v.el('#site').innerText(),room);
      assert.match(await v.el('#detail').innerText(),/地面的发光树脂.*2 段/);
      assert.equal(await v.el('#lamp').getAttribute('aria-pressed'),'false');
      assert.ok((await v.el('#detail').innerText()).includes(annex));
      assert.equal(await v.el('[data-op=errand],[data-op=accept]').count(),0);
      await v.click('[data-give="'+item.id+'"]');await v.click('#confirm');await v.version(11);
      await page.reload();await v.version(11);
      assert.match(await v.el('#detail').innerText(),/结清/);
      assert.equal(Number(await v.el('#jug').innerText()),paid);
      await stock(item.charges-1);
      console.log('旧址分支重访'+room+'，保留'+annex+'的委托。按第 6 次模拟补全的提案放下发光树脂，熄灯后迁档，第 11 步当面结清。');
      await v.click('#save');await v.click('#body [data-branch="'+byShortcut+'"]');
      await fromKilnStairs(v,stairs,'local');
      await page.reload();await v.version(14);assert.match(await v.el('#detail').innerText(),/结清/);
      console.log('第 9 至 11 次补全生成陶器店、按原路指路、提议近路。第 11 步从踏步 '+stairs.midway+' 迁入，离线下楼，第 14 步当面结清。');
      await v.click('#save');await v.click('#body [data-branch="'+byWatch+'"]');
      await returnToWatch(v,readWatch,watch);
      await v.click('#save');await v.click('#body [data-branch="'+byRoad+'"]');
      await turnBack(v,readRoad,seat!);
      console.log('第 13 次模拟补全只建议班次。迁档后离线从途中折返，实走两段、一次改向、只收一次票价。');
      await v.click('#save');await v.click('#body [data-branch=main]');await v.version(9);
      assert.equal(Number(await v.el('#jug').innerText()),paid);
      console.log('迁入新目录后离线返回委托人处，先查后接并结清，重开保留第 9 步。');
      console.log('第 3 步另交一份'+item.name+'，迁档后仍在第 5 步，壶与余物相符，不能再交付。');
    });
    assert.equal(prompts.length,13);
    assert.deepEqual(errors,[]);
    assert.match(utility(fresh,'Verify.cmd'),/已核对/);
    console.log('两份中文空格路径。独立档 '+summary+'，二次导出字节一致。两次覆盖均被拒绝。离线重开与复验通过。');
  } finally {mock.close();await browser.close();}
}
if (import.meta.main) await temporary('世界主卡 解压复验-',async temp=>{
  const root=extract(join(temp,'第一份 游戏')),fresh=extract(join(temp,'第二份 恢复'));
  const install=process.argv[2];
  await check(root,fresh,install?resolve(install):undefined);
  // 仅在本次生成的第二个临时解压目录撤去随包文件，保留独立备份、个人资料和数据库。
  assert.equal(resolve(fresh),resolve(temp,'第二份 恢复',label));
  const backup=readdirSync(fresh).find(name=>name.endsWith('.soul'))!;
  const copy='自制原件.json';
  copyFileSync(join(fresh,example),join(fresh,copy));
  const kept=[backup,copy,'data-world/world.sqlite'];
  const before=kept.map(path=>fileInfo(fresh,path));
  for(const path of [...payload,'manifest.json']) {
    const target=resolve(fresh,path);
    assert.ok(target.startsWith(fresh+sep) && !path.startsWith('data-world/') && !kept.includes(path));
    unlinkSync(target);
  }
  assert.deepEqual(kept.map(path=>fileInfo(fresh,path)),before);
  assert.match(utility(root,'Verify.cmd'),/已核对/);
  assert.match(utility(root,'CheckSave.cmd "'+join(fresh,backup)+'"'),/7 条分支/);
  console.log('移除第二份程序后资料完整，原目录仍可校验保留的独立备份。');
});
