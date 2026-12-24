import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const original = 'design/v0.3/Soul-Paradise-世界与游戏框架.md';
const html = 'design/v0.3/Soul-Paradise-设计书.html';
const read = (file:string)=>readFileSync(file,'utf8');
const markdown = (folder:string)=>readdirSync(folder).filter(name=>name.endsWith('.md')).map(name=>resolve(folder,name));
let links = 0;
for (const file of [...markdown('.'),...markdown('docs'),original]) {
  for (const [,target] of read(file).matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    if (!target || /^(?:[a-z]+:|#)/i.test(target)) continue;
    const path = decodeURIComponent(target.split('#')[0]!);
    assert.ok(existsSync(resolve(dirname(file),path)),file+' 缺少 '+path);
    links++;
  }
}
const [checkpoint] = read('PROGRESS.md').match(/^\*\*当前断点 M[\d.]+[a-z]?/gm) ?? [];
assert.ok(checkpoint && read('PROGRESS.md').split('**当前断点 ').length===2,'应有一个当前断点');
assert.ok(read('PLAN.md').includes(checkpoint.split(' ').at(-1)!),'计划里没有这个断点');

// 对照项目原稿所用的标题、段落、表格、列表、引用和一段 JSON。正文顺序也须相同。
const clean = (s:string)=>s.replace(/\s/g,'');
const expected:string[] = [];
const pictures:{alt:string;path:string}[]=[];
let code:string[] | undefined;
const source = read(original);
const chapters = Array.from({length:12},(_,i)=>String(i).padStart(2,'0'));
assert.deepEqual([...source.matchAll(/^## (\d+)\s/gm)].map(m=>m[1]),chapters);
// 第 00 章的 HTML 将成对的英文双引号排为中文引号，后续章节与代码仍按原文比对。
const revision = source.slice(source.indexOf('## 00'),source.indexOf('## 01')).replace(/"([^"\r\n]+)"/g,'“$1”');
for (const line of (revision+source.slice(source.indexOf('## 01'))).split(/\r?\n/)) {
  const illustration=/^!\[([^\]]+)\]\(([^)]+)\)$/.exec(line);
  if (illustration && !code) {
    pictures.push({alt:illustration[1]!,path:resolve(dirname(original),illustration[2]!)});
    continue;
  }
  if (line.startsWith('```')) {
    if (code) { expected.push(clean(code.join('\n'))); code=undefined; }
    else code=[];
    continue;
  }
  if (code) { code.push(line); continue; }
  if (!line.trim() || /^\|[\s|:-]+$/.test(line)) continue;
  const content = line.replace(/^(?:#{2,3}|-|>|\d+\.)\s+/,'')
    .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*|`/g,'');
  if (content.startsWith('|')) expected.push(...content.slice(1,-1).split('|').map(clean));
  else expected.push(clean(content));
}
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
try {
  const page=await browser.newPage();
  await page.goto(pathToFileURL(resolve(html)).href);
  assert.deepEqual(await page.locator('article section').evaluateAll(nodes=>nodes.map(n=>n.id)),chapters.map(n=>'s'+n));
  const actual=(await page.locator('article section :is(h2,h3,p,li,th,td,pre)').allTextContents()).map(clean);
  for (const [index,item] of expected.entries()) assert.equal(actual[index],item,'正文第 '+(index+1)+' 项');
  assert.equal(actual.length,expected.length);
  const image = await page.locator('figure.hero img').evaluate(el=>(el as HTMLImageElement).src.split(',')[1]);
  assert.ok(image && Buffer.from(image,'base64').equals(readFileSync('design/v0.3/永夜-城门外的垂听者.png')));
  assert.ok(pictures.length>=2,'第 09 章缺少同一位来客的肖像和棋子');
  const figures=page.locator('article section figure img');
  assert.equal(await figures.count(),pictures.length);
  for (const [index,{alt,path}] of pictures.entries()) {
    const img=figures.nth(index);
    await img.scrollIntoViewIfNeeded();
    assert.equal(await img.getAttribute('alt'),alt);
    const data=await img.evaluate(async el=>{
      const image=el as HTMLImageElement;
      await image.decode();
      return image.src.split(',')[1];
    });
    assert.ok(data && Buffer.from(data,'base64').equals(readFileSync(path)),alt);
  }
  await page.setViewportSize({width:320,height:640});
  for (const image of await figures.all()) {
    const rect=await image.boundingBox();
    assert.ok(rect && rect.x>=0 && rect.x+rect.width<=320,'样图超出小屏');
  }
  console.log(links+' 个相对链接、唯一断点、'+chapters.length+' 章 '+actual.length+' 项正文和插图均通过。');
} finally { await browser.close(); }
