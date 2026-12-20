import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { fileInfo, verifyFiles } from '../../src/verify-files.ts';
import { binaryHash, label as builtLabel, payload, release as builtRelease, sealed } from './bundle.ts';
import { rehearse } from './rehearse.ts';
import { snowRoad } from './snow-road.ts';
import { shadeRoad } from './shade-road.ts';
import { tramRoad } from './tram-road.ts';
import { lampRoad } from './lamp-road.ts';
import { faceDeer, inspectGuide } from './escort-road.ts';
import { homeFromCamp, lightAtDusk } from './night-road.ts';

const cmd = join(process.env.SystemRoot!, 'System32','cmd.exe');
function environment() {
  // 模拟未装全局 node/npm 的电脑。不从父进程带入配置。
  return {SystemRoot:process.env.SystemRoot!, ComSpec:cmd, PATH:join(process.env.SystemRoot!,'System32'),
    TMP:tmpdir(), TEMP:tmpdir(), SOUL_NO_OPEN:'1'};
}

export async function withBundle(run:(root:string)=>Promise<void>,rebuilt=false) {
  const {label,release}=rebuilt?{label:builtLabel,release:builtRelease}:sealed;
  const work = mkdtempSync(join(tmpdir(),'东桥 解压复验-'));
  try {
    const archive = label + '.zip';
    const hash = fileInfo(release,archive).sha256;
    if (!rebuilt) assert.equal(hash,sealed.sha256,'封存包与原始摘要不符');
    assert.equal(readFileSync(join(release,archive + '.sha256'),'utf8').trim(),hash + '  ' + archive);
    execFileSync('tar.exe',['-xf',join(release,archive),'-C',work],{windowsHide:true});
    const root = join(work,label);
    assert.deepEqual(readdirSync(work),[label]);
    const files = readdirSync(root,{recursive:true,withFileTypes:true})
      .filter(f=>!f.isDirectory()).map(f=>{
        assert.ok(f.isFile());
        return relative(root,join(f.parentPath,f.name)).split(sep).join('/');
      });
    assert.deepEqual(readFileSync(join(root,'manifest.json')),readFileSync(join(release,label+'.manifest.json')));
    const manifest = verifyFiles(root);
    assert.equal(manifest.find(f=>f.path==='runtime/node.exe')?.sha256,binaryHash);
    assert.deepEqual(files.sort(),[...manifest.map(f=>f.path),'manifest.json'].sort());
    // 封存包以锁定的 ZIP 及其内置清单为准。只有重打包时才使用当前源码文件表。
    if (rebuilt) assert.deepEqual(manifest.map(f=>f.path),payload);
    for (const path of files.filter(p=>/\.(?:js|ts|json|html|css|txt|soul|cmd)$/.test(p))) {
      const text = readFileSync(join(root,path),'utf8');
      assert.ok(!/[a-z]:[\\/](?:Users|Shungongzuo)\b|\.sqlite-(?:wal|shm)|SOUL_MODEL_KEY\s*=\s*[^\s]+/i.test(text),path);
    }
    console.log('解压到含中文与空格的路径，清单与 ' + files.length + ' 个文件一致。',hash);
    await run(root);
  } finally { rmSync(work,{recursive:true,force:true,maxRetries:3}); }
}

export async function withLauncher(root:string, entry:'Play.cmd'|'Sample.cmd'|'Snow.cmd'|'Week.cmd', run:(url:string)=>Promise<void>) {
  const proc = spawn(cmd,['/d','/c',entry],{cwd:root,windowsHide:true,env:environment()});
  let output = '';
  const close = new Promise<number|null>((resolve,reject)=>{
    proc.once('close',resolve);
    proc.once('error',reject);
  });
  proc.stderr.setEncoding('utf8').on('data',s=>{output+=s;});
  proc.stdin.on('error',()=>{});
  try {
    const url = await new Promise<string>((resolve,reject)=>{
      const timer = setTimeout(()=>reject(new Error('启动超时 ' + output)),15000);
      void close.then(()=>{clearTimeout(timer);reject(new Error('启动失败 ' + output));},reject);
      proc.stdout.setEncoding('utf8').on('data',s=>{
        output+=s;
        const match = output.match(/http:\/\/127\.0\.0\.1:\d+(?=\s)/);
        if (match && output.includes('按回车退出')) { clearTimeout(timer); resolve(match[0]); }
      });
    });
    const port={'Play.cmd':47831,'Sample.cmd':47832,'Snow.cmd':47833,'Week.cmd':47834}[entry];
    assert.equal(url,'http://127.0.0.1:' + port);
    assert.match(output,/本地叙述已就绪/);
    await run(url);
  } finally {
    proc.stdin.end('\r\n');
    assert.equal(await close,0,output);
  }
}

async function check(root:string) {
  const options = {cwd:root,env:environment(),windowsHide:true,encoding:'utf8' as const};
  const verify = () => spawnSync(cmd,['/d','/c','Verify.cmd'],options);
  const cli = (...args:string[]) => execFileSync(join(root,'runtime','node.exe'),['src/save.ts',...args],
    {...options,stdio:'pipe'});
  assert.equal(verify().status,0);
  const copy = cli('check','first-light.soul');
  assert.match(copy,/2 条分支，35 份快照，33 笔回执，7 页/);
  console.log(copy.trim());
  const browser = await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('#world[data-scene=kitchen]');
      assert.equal(await page.innerText('#jugValue'),'8 份');
      await page.click('#take');
      await page.waitForSelector('#jugValue:has-text("5 份")');
    });
    const before = fileInfo(root,'data/game.sqlite');
    // 照随包说明只用解压出的运行时迁移。对照导出内容，不能只以退出码认定恢复了旧进度。
    const exported = '迁移 备份.soul';
    const migrated = '迁移 新目录';
    cli('export',exported,'data');
    cli('import',exported,migrated);
    cli('export','导回.soul',migrated);
    assert.deepEqual(readFileSync(join(root,'导回.soul')),readFileSync(join(root,exported)));
    assert.throws(()=>cli('import','first-light.soul','data'),/目标已有存档/);
    assert.deepEqual(fileInfo(root,'data/game.sqlite'),before);
    console.log('独立档导出、恢复后逐字节一致，原库拒绝覆盖。');
    await withLauncher(root,'Sample.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-east=district] #world[data-scene=street]');
      await page.click('#records');
      await page.selectOption('[aria-label=切换分支]','hall');
      await page.waitForSelector('main[data-beds="4"] #world[data-scene=hall]');
      await page.click('[data-go=bridge]');
      await page.waitForSelector('main[data-place=bridge]');
    });
    await withLauncher(root,'Sample.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('#world[data-scene=bridge]');
      await page.click('#records');
      assert.match(await page.innerText('#content'),/第 27 步/);
    });
    const dawn=fileInfo(root,'data-sample/game.sqlite');
    await withLauncher(root,'Snow.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-fight=available] #world[data-scene=cable]');
      assert.match(await page.innerText('#day'),/19:30/);
      assert.equal(await page.innerText('#jugValue'),'6 份');
      await page.click('#zoom');
      for (const name of ['诺尔','芬恩','听铃鳐']) {
        await page.waitForSelector('#world[data-portrait="'+name+'"]');
        await page.click('#lookAt');
      }
      await page.click('#zoom');
      await page.click('#challenge');
      await page.click('#skirt');
      await page.waitForSelector('main[data-fight=passed] #tram[data-status=ready]');
    });
    await withLauncher(root,'Snow.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-fight=passed] #world[data-scene=cable]');
    });
    const snow = fileInfo(root,'data-snow/game.sqlite');
    const week = fileInfo(root,'first-week.soul');
    assert.match(cli('check','first-week.soul'),/6 条分支，294 份快照，302 笔回执，0 页/);
    await withLauncher(root,'Week.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-place=kitchen] #day:has-text("第 8 日")');
      assert.equal(await page.innerText('#jugValue'),'4 份');
      assert.equal(await page.innerText('#mind'),'76 / 100');
      await page.click('#records');
      const branches = page.locator('[aria-label=切换分支]');
      assert.equal(await branches.locator('option').count(),6);
      await branches.selectOption('dark');
      await page.waitForSelector('#mindInfo[data-mood=hunted] #mind:has-text("12 / 100")');
      assert.match(await page.innerText('#symptom'),/还剩 1 段/);
      await page.click('#records');
      await branches.selectOption('shift');
      await page.waitForSelector('main[data-place=cable] #day:has-text("10:00")');
      await page.click('#records');
      await branches.selectOption('main');
      await page.waitForSelector('#day:has-text("第 8 日")');
      await page.click('#records');
      await page.click('#dayIndex summary');
      assert.match(await page.innerText('#dayIndex [data-day="8"]'),/仓库 315 份/);
      await page.click('#dayIndex [data-day="2"]');
      const evening = page.locator('.entry:focus');
      assert.match(await evening.innerText(),/第 44 步.*仓库余 199 份/s);
      const lamp = page.locator('.entry').filter({hasText:/第 43 步.*拧亮了提灯/s});
      await lamp.getByRole('button',{name:'从行动前分支'}).click();
      await page.waitForSelector('#day:has-text("17:00")');
      await lightAtDusk(page);
    });
    await withLauncher(root,'Week.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('#day:has-text("第 2 日")');
      assert.equal(await page.innerText('#mind'),'46 / 100');
      await page.click('#records');
      assert.equal(await page.locator('[aria-label=切换分支] option').count(),7);
      await page.selectOption('[aria-label=切换分支]','main');
      await page.waitForSelector('#day:has-text("第 8 日")');
      assert.equal(await page.innerText('#jugValue'),'4 份');
    });
    assert.deepEqual(fileInfo(root,'first-week.soul'),week);
    assert.deepEqual(fileInfo(root,'data-snow/game.sqlite'),snow);
    console.log('Week.cmd 在第八日开局。切回熄灯、换班两支，按日期回第一晚重选点灯，重开保留第七支与原进度。');
    assert.deepEqual(fileInfo(root,'data-sample/game.sqlite'),dawn);
    assert.deepEqual(fileInfo(root,'data/game.sqlite'),before);
    assert.equal(verify().status,0);
    // 两条地图路径共用二维旅人图集，缺图后保留简图和可操作的菜单。
    const path = join(root,'web','pilgrims.png');
    renameSync(path,path + '.missing');
    try {
      const missing = verify();
      assert.equal(missing.status,1);
      assert.match(missing.stderr,/web\/pilgrims\.png/);
      await withLauncher(root,'Play.cmd',async url=>{
        const image = await fetch(url + '/pilgrims.png');
        assert.equal(image.status,404);
        assert.deepEqual(await image.json(),{error:'missing_resource'});
        await page.goto(url);
        await page.waitForSelector('main[data-render=flat] #assetNote:visible');
        assert.match(await page.innerText('#assetNote'),/缺图.*简图/);
        assert.equal(await page.innerText('#jugValue'),'5 份');
        await page.click('#retell');
        await page.waitForSelector('#retell:has-text("重述"):enabled');
      });
    } finally { renameSync(path + '.missing',path); }
    assert.equal(verify().status,0);
    console.log('仅包内 Node，Play / Sample / Snow / Week 各启停两次。正式档、日出、白崖和一周四库独立。缺图检测和恢复通过。');
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('#world[data-scene=kitchen]');
      await snowRoad(page);
      await page.click('#guests');
      await page.click('#guestExample');
      await page.click('#guestConfirm');
      await page.waitForSelector('#guestDetail img[data-art=token]');
      assert.match(await page.innerText('#guestDetail'),/伊沃·维恩/);
      await page.reload();
      await page.waitForSelector('main[data-place=ridge] #mail[data-status=installed]');
      await page.click('#guests');
      await page.click('.guestRow');
      await page.waitForSelector('#guestDetail img[data-art=portrait]');
      assert.match(await page.innerText('#guestDetail'),/灰港食堂/);
      console.log('随包来客确认后，雪路重开可查看伊沃原稿、肖像和独立棋子。');
      await page.click('#close');
      await page.click('#party');
      await page.click('[data-member="night"] .partyWait');
      await page.click('[data-member="night"] .partyJoin');
      await page.waitForSelector('[data-member="night"][data-following="true"]');
      await page.click('#partyBonds');
      await page.waitForSelector('#bondIndex');
      await page.click('[data-bond="night"]');
      await page.click('#bondStart');
      await page.click('#bondRecord');
      await page.fill('#bondWords','我们坐在山脊上，看镜灯把回家的路照亮。');
      await page.fill('#bondChange','80');
      await page.click('#bondCommit');
      await page.waitForSelector('#bondRest');
      await page.reload();
      await page.click('#bonds');
      await page.click('[data-bond="night"]');
      await page.waitForSelector('#bondProfile[data-score="80"] #bondRest');
      assert.match(await page.innerText('#bondProfile'),/夜生同行者/);
      assert.match(await page.innerText('.bondSummary'),/背光山脊.*2 项技能/);
      console.log('山脊留守与重逢，重开后夜生同行者好感 80，两项技能都保留。');
      await page.click('#close');
      await shadeRoad(page);
      await page.waitForSelector('main[data-place=camp] #mail[data-status=installed]');
      console.log('镜灯保留，换灯罩后回到营火签收。');
      await tramRoad(page);
      await page.reload();
      await page.waitForSelector('main[data-place=camp] #tram[data-status=used]:enabled');
      console.log('站铃平息，车票翻面后乘车下山。重开保留票孔。');
    });
    cli('export','邮件.soul','data');
    const pack=JSON.parse(readFileSync(join(root,'邮件.soul'),'utf8'));
    assert.equal(pack.content,'east-bridge-2+snow-3');
    assert.equal(pack.data.snapshots.at(-1).state.region.punch.move,'ride');
    assert.equal(pack.data.snapshots.at(-1).state.encounters.cable.phase,'peace');
    assert.deepEqual(pack.data.guestFiles.map((file:{kind:string})=>file.kind).sort(),['png','png','sheet']);
    cli('import','邮件.soul','山下');
    cli('export','再启程.soul','山下');
    assert.deepEqual(readFileSync(join(root,'邮件.soul')),readFileSync(join(root,'再启程.soul')));
    console.log('雪路完结档导出、导回逐字节相同。');
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-place=camp] #mail[data-shade=done]');
      await page.waitForSelector('#tram[data-status=used]:enabled');
      await homeFromCamp(page);
      // 开局验证汤锅存过三份，在食堂原样舀回。
      await page.click('.inventory [data-item=pot]');
      for (let i=0;i<3;i++) await page.click('#extra');
      await page.waitForSelector('#jugValue:has-text("6 份")');
      await lightAtDusk(page);
      await page.reload();
      await page.waitForSelector('#mind:has-text("46 / 100")');
      assert.equal(await page.innerText('#jugValue'),'2 份');
      console.log('解压包食堂 17:00，熄灯预估 12，余油点灯后 46。次晨重开与预估一致。');
      await page.click('#records');
      await page.getByRole('button',{name:'从开局分支'}).click();
      await page.waitForSelector('#world[data-scene=kitchen]');
      await lampRoad(page);
    });
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('main[data-bowl=table] #chest[data-left="3"]');
      await page.click('#chest');
      assert.equal(await page.innerText('#chestStock'),'1 份');
    });
    cli('export','回程灯.soul','data');
    cli('import','回程灯.soul','重访');
    cli('export','灯还亮着.soul','重访');
    assert.deepEqual(readFileSync(join(root,'灯还亮着.soul')),readFileSync(join(root,'回程灯.soul')));
    console.log('开局另走一支，借白陶碗认灯纹。重开灯余三段、箱余一份，连同雪路原支导回逐字节一致。');
    let guide='';
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await page.waitForSelector('#chest[data-left="3"]');
      await page.click('#records');
      await page.getByRole('button',{name:'从开局分支'}).click();
      await page.waitForSelector('#world[data-scene=kitchen]');
      guide=await faceDeer(page);
      await inspectGuide(page,guide);
    });
    await withLauncher(root,'Play.cmd',async url=>{
      await page.goto(url);
      await inspectGuide(page,guide);
      await page.click('[data-move=guard]');
      await page.click('#execute');
      await page.waitForSelector('#prose:has-text("伊沃")');
      assert.equal((await page.innerText('#prose')).match(/伊沃/g)?.length,1);
    });
    cli('export','援护.soul','data');
    cli('import','援护.soul','旧街战场');
    cli('export','援护复验.soul','旧街战场');
    assert.ok(readFileSync(join(root,'援护.soul')).equals(readFileSync(join(root,'援护复验.soul'))));
    console.log('旧街对峙重启前后实点同一位伊沃，七号格预览保留，守势只援护一次。战场独立档导回逐字节一致。');
  } finally { await browser.close(); }
  const runtime = await import(pathToFileURL(join(root,'src/server.ts')).href);
  for (const text of [false,true]) {
    const result = await rehearse({text,launch:runtime.startGame});
    assert.deepEqual(result.steps,[31,26]);
    console.log(result.label,result.steps,'模型补全',result.completions,result.calls);
  }
}

if (import.meta.main) await withBundle(check,process.argv.includes('--rebuilt'));
