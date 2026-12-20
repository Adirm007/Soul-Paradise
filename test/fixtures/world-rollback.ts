// 只使用前后两份发行包的空白副本，旧卡与旧聊天始终留在同一个隔离宿主内。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,readdirSync,readFileSync,renameSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {fileInfo,verifyFiles} from '../../src/verify-files.ts';
import {extract,launch,utility} from './check-world-bundle.ts';
import {example,release,temporary} from './world-bundle.ts';
import {isolated,importCard,reopenCard} from './isolated.ts';
import {reader} from './world-talk.ts';

const previous='SoulParadise-World-0.4.0-draft.12-win-x64';
const oldHash='910d835713fbed1a7ebc34268d7ca12680adc51c09a238bbb74c97e37d8cdf16';
const url='http://127.0.0.1:47835';
function priorInstall(dir:string) {
  const archive=previous+'.zip';
  assert.equal(fileInfo(release,archive).sha256,oldHash);
  assert.equal(readFileSync(join(release,archive+'.sha256'),'utf8').trim(),oldHash+'  '+archive);
  const list=execFileSync('tar.exe',['-tf',join(release,archive)],{windowsHide:true}).toString('latin1');
  for(const file of list.trim().split(/\r?\n/)) {
    assert.ok(file.startsWith(previous+'/') && !file.includes('..') && !/[\\:]/.test(file));
  }
  mkdirSync(dir);
  execFileSync('tar.exe',['-xf',join(release,archive),'-C',dir],{windowsHide:true});
  assert.deepEqual(readdirSync(dir),[previous]);
  const root=join(dir,previous);
  const manifest=readFileSync(join(root,'manifest.json'));
  assert.deepEqual(manifest,readFileSync(join(release,previous+'.manifest.json')));
  assert.match(JSON.parse(manifest.toString('utf8')).edition,/^world-12-/);
  verifyFiles(root);
  assert.match(utility(root,'Verify.cmd'),/已核对/);
  return root;
}

const host=process.argv[2];
if (!host) throw Error('请提供专用的隔离酒馆安装目录。');
await temporary('换回旧旅程-',async temp=>{
  const old=priorInstall(join(temp,'旧版 原位置')),fresh=extract(join(temp,'新版 独立位置'));
  const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
  const folder=join(old,'tavern'),name=read(join(folder,'天亮只到城门.json')).data.name;
  const book=read(join(folder,'天亮只到城门-世界见闻.json'));
  assert.equal(Object.keys(book.entries).length,26);
  const greeting=/是多久，还是多远/;
  await isolated(resolve(host),async page=>{
    const other=await page.context().browser()!.newPage();
    const start=async (current:number,goal:number)=>{
      await other.goto(url);
      const v=reader(other);
      await v.version(current);
      for(let n=current+1;n<=goal;n++) {await v.click('#lamp');await v.version(n);}
      const site=await v.el('#site').innerText();
      await other.goto('about:blank');
      return site;
    };
    let oldSite='',chatSite='';
    await launch(old,'World.cmd',async()=>{oldSite=await start(0,1);});
    const {button,errors}=await importCard(page,folder,book,name,'#soul-paradise-world button',greeting);
    const enter=async()=>{
      if(await page.locator('#world_editor_select').isVisible()) await page.click('#WIDrawerIcon');
      await button.click();
    };
    const chat=reader(page.frameLocator('#soul-world'));
    const leave=async()=>{await button.click();await page.locator('#soul-world').waitFor({state:'detached'});};
    await launch(old,'Tavern.cmd',async()=>{
      await enter();await chat.version(0);
      await chat.click('#lamp');await chat.version(1);
      await chat.click('#lamp');await chat.version(2);
      chatSite=await chat.el('#site').innerText();await leave();
    });
    assert.match(utility(old,'Backup.cmd'),/1 条分支、1 份行动回执/);
    const saved=readdirSync(old).find(s=>s.endsWith('.soul'))!;
    assert.match(read(join(old,saved)).edition,/^world-12-/);
    const snapshot=()=>[saved,'data-world/world.sqlite','tavern/天亮只到城门.json'].map(file=>fileInfo(old,file));
    const before=snapshot();
    for (const op of ['CheckSave','Restore']) {
      assert.match(utility(fresh,op+'.cmd "'+join(old,saved)+'"',false),/不匹配/);
      assert.ok(!existsSync(join(fresh,'data-world','world.sqlite')));
    }
    console.log('新版试读及导入旧规则备份均拒绝，未创建新库。');
    const data=resolve(fresh,'data-world'),kept=resolve(fresh,'升级前的自制包旅程');
    assert.ok(data.startsWith(resolve(temp)+sep) && kept.startsWith(resolve(temp)+sep));
    const addPack=()=>{
      mkdirSync(data,{recursive:true});
      copyFileSync(join(fresh,example),join(data,'content-pack.json'));
    };
    addPack();
    let nextSite='';
    await launch(fresh,'World.cmd',async()=>{nextSite=await start(0,3);});
    assert.match(utility(fresh,'Backup.cmd'),/1 条分支、3 份行动回执/);
    const backup=join(fresh,readdirSync(fresh).find(s=>s.endsWith('.soul'))!);
    assert.match(read(backup).edition,/^world-13-/);
    assert.ok(!existsSync(kept));
    renameSync(data,kept);
    assert.match(utility(fresh,'CheckSave.cmd "'+backup+'"',false),/不匹配/);
    assert.match(utility(fresh,'Restore.cmd "'+backup+'"',false),/不匹配/);
    assert.ok(!existsSync(join(data,'world.sqlite')));
    addPack();
    for (const op of ['CheckSave','Restore'])
      assert.match(utility(fresh,op+'.cmd "'+backup+'"'),/1 条分支、3 份行动回执/);
    await launch(fresh,'World.cmd',async()=>{assert.equal(await start(3,3),nextSite);});
    assert.deepEqual(snapshot(),before);
    console.log('新版潮尺工坊自制包另开三步。缺包拒绝，原包恢复后重开位置一致，旧档、旧卡及旧备份摘要未变。');
    const newFile=fileInfo(fresh,'data-world/world.sqlite');
    await launch(old,'World.cmd',async()=>{assert.equal(await start(1,1),oldSite);});
    await launch(old,'Tavern.cmd',async()=>{
      await reopenCard(page,name,greeting);await enter();await chat.version(2);
      assert.equal(await chat.el('#site').innerText(),chatSite);
      assert.equal(await page.locator('#soul-world').count(),1);
      await leave();
    });
    assert.deepEqual(fileInfo(fresh,newFile.path),newFile);
    assert.deepEqual(errors,[]);
    console.log('换回 draft.12 独立端第 1 步、原卡 26 条见闻及原聊天第 2 步。两处位置正确，新库摘要未变。');
  });
});
