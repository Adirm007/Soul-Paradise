import assert from 'node:assert/strict';
import type { FrameLocator, Locator, Page } from 'playwright-core';
import { library } from './generated.ts';
import { press as pressIn, read, toMap as unfold, turnTo as open } from './panel.ts';

// waitForFunction 的轮询条件需要同步返回布尔值。先取当前页模块，避免把 Promise 当成已释放。
export async function waitForSceneRelease(page:Page) {
  const usage=await page.evaluateHandle(async()=>{
    const path='/scene-assets/library.js';
    return (await import(path)).resourceUsage as ()=>unknown[];
  });
  try {
    await page.waitForFunction(read=>read().length===0,usage,{timeout:15000});
    assert.deepEqual(await usage.evaluate(read=>read()),[]);
  } finally {await usage.dispose();}
}

export const firstLine='我听见有人在数东西。你也听见了吗？';
export const answers=['是啊，数到七就停了。','我还以为只有我听得见。'];
export const requestPlace='能不能帮我找一间旧钟表铺？楼上要有个修表间，楼下有人托我核对箱子里的记号。';
export const idea={name:'旧钟表铺',template:library.places.find(r=>r.kind==='room')!.id,
  event:{motive:library.errands[0]!.id,speaker:'entry',zone:'work',on:'chest'},
  zones:[{id:'work',name:'修表间',from:'entry',style:'timber',way:'up',
    layout:{furniture:['chest','stool','basket'],rules:[],facing:{chest:'west'}},
    clues:[{on:'chest',sign:library.signs[0]!.id,leads:'entry'}]}]};
// 测试里有两个同类果篮。认委托只按所在区域，场景脚本和三维点击测试用同一份提案。
export const studio={
  name:'染布坊',template:library.places.find(r=>r.kind==='room')!.id,
  layout:{furniture:['counter','basket','stool'],rules:[]},
  clues:[{on:'basket',sign:library.signs[0]!.id,leads:'loft'}],
  zones:[
    {id:'loft',name:'晾布间',from:'entry',style:'timber',way:'up',
      layout:{furniture:['counter','cupboard','screen','stool'],rules:[]}},
    {id:'dye',name:'染料库',from:'entry',style:'stone',way:'down',
      layout:{furniture:['barrel','basket','chest','stool'],rules:[]},
      clues:[{on:'basket',sign:library.signs[1]!.id,leads:'entry'}]},
  ],event:{motive:library.errands[0]!.id,speaker:'loft',zone:'dye',on:'basket'},
};
export const askStudio='去染布坊找一份差事，楼上有人看着布，染料放在地下。';
export const reply=(n:number)=>n<3?{beats:[1],say:answers[n-1]}:n===3?{place:idea}:{beats:[1,2]};
// 模拟补全只能从本轮提示给出的方向中选，新档的门位随种子变化。
export function roomFromPrompt(prompt:string,name:string,preferred:string) {
  const options=prompt.match(/本层可试方向 ([^。\n]+)/)?.[1]?.split('、').map(s=>s.split('=')[0])??[];
  const way=options.includes(preferred)?preferred:options[0];
  return {annex:{name,way,style:'timber',
    layout:{furniture:['stool','basket','crate'],rules:[{item:'basket',relation:'leftOf',target:'crate'}],facing:{crate:'south'}},
    clue:{on:'crate',sign:library.signs[2]!.id}}};
}
// 各栏里的控件。当前栏找不到时翻到这里。
const homes:[RegExp,string][]=[
  [/^\[data-(?:go|hatch|shortcut|blocked-door)|^#(?:search|findRoom|knownRooms)/,'route'],
  [/^\[data-(?:op=(?:accept|report|rest|shift)|errand-step|seek|give|illuminate|calls)/,'here'],
  [/^\[data-(?:part|op=(?:lid|study|arrange)|store|take|kindle)\b/,'objects'],
  [/^\[data-(?:use|stored)/,'bag'],
];
export function reader(view:Page|FrameLocator) {
  const el=(selector:string)=>view.locator(selector);
  // 正文、翻页与提案都在「正文」栏，其余各栏共用 #detail。
  const turnTo=(tab?:string)=>open(view,tab);
  const press=(target:string|Locator)=>pressIn(view,target);
  const toMap=()=>unfold(view);
  const click=async(selector:string,label?:string)=>{
    const tab=/^\[data-tab=(\w+)\]$/.exec(selector)?.[1];
    if(tab) await turnTo(tab);
    else {
      const target=label?el(selector).filter({hasText:label}):el(selector);
      const home=homes.find(([at])=>at.test(selector))?.[1];
      if(home && !await target.count()) await turnTo(home);
      await press(target);
    }
    await el('main:not([aria-busy=true])').waitFor();
  };
  const ask=async (text:string)=>{
    if(!await el('#words').isVisible()) await turnTo('story');
    await el('#words').fill(text);await click('#send');
  };
  const story=()=>read(view,'#story'),detail=()=>read(view,'#detail'),links=()=>read(view,'#links');
  const version=async (n:number)=>{await el('main[data-ready=yes][data-version="'+n+'"]').waitFor();};
  const choose=async (mode:string)=>{
    if(!await el('#mode').isVisible()) await turnTo('story');
    await el('#mode').selectOption(mode);
  };
  const proposal=async(base=0)=>{
    await ask(requestPlace);
    assert.match(await story(),/待确认.*修表间.*理货员.*修表间的木箱/);
    await click('#offer');
    assert.match(await el('#body').innerText(),/理货员.*修表间的木箱/);
    assert.ok(!(await el('#body').innerText()).includes(library.signs[0]!.text));
    await click('#close');await click('[data-tab=route]');
    assert.ok(!(await detail()).includes(idea.name));
    await version(base);
    await click('#offer');await click('#confirm');await version(base+1);
    await click('#lamp');await version(base+2);
    await turnTo('route');await press(el('[data-go]').filter({hasText:idea.name}));
    await click('#confirm');await version(base+3);
    assert.match(await detail(),/理货员.*修表间的木箱/s);
    assert.equal(await el('[data-op=accept]').count(),1);
    await click('[data-way=up]');await version(base+4);
    assert.equal(await el('[data-op=accept]').count(),0);
    assert.equal(await el('#site').innerText(),'修表间');
  };
  const study=async(base=0)=>{
    await version(base+4);
    assert.equal(await el('#site').innerText(),'修表间');
    await click('[data-tab=objects]');await click('[data-part=chest]');await click('[data-op=lid]');
    await click('[data-op=study]');await el('[data-examined=yes]').waitFor();
    assert.match(await detail(),/记号指向旧钟表铺/);
    await version(base+6);
  };
  const turnIn=async()=>{
    await version(6);
    const before=Number(await el('#jug').innerText());
    await click('[data-way=down]');await version(7);
    await click('[data-op=accept]');await click('#confirm');await version(8);
    assert.match(await detail(),/✓ 细看修表间的木箱/);
    await click('[data-op=report]:not([data-give])');await click('#confirm');await version(9);
    assert.equal(Number(await el('#jug').innerText()),before+library.errands[0]!.reward);
    assert.match(await detail(),/结清/);
    assert.equal(await el('[data-op=report]').count(),0);
  };
  return {el,turnTo,toMap,press,click,ask,story,detail,links,version,choose,proposal,study,turnIn};
}

// 先经本地提案和预览生成需要的街屋，门面和内部留空由正式算法分配。
// 此后的回执计数以工坊落地为零点，原档的第 0 步仍是未提案的街道。
export async function workshop(p:Page,name:string,room?:{way:string,name:string,clue?:boolean}) {
  const v=reader(p);
  await v.click('[data-tab=route]');await v.click('#search');
  await v.el('#placeName').fill(name);await v.el('#template').selectOption('workshop');
  if(room) {
    await v.el('#direction').selectOption(room.way);
    await v.el('#zone').fill(room.name);
    if(room.clue) await v.el('#withErrand').selectOption('clue');
  }
  await v.click('#propose');await v.click('#confirm');await v.version(1);
  assert.equal(await v.el('[data-go]').filter({hasText:name}).count(),1);
  return {...v,version:(n:number)=>v.version(n+1)};
}

export async function stepOutside(v:ReturnType<typeof reader>) {
  await v.click('#lamp');await v.version(1);
  await v.click('[data-tab=route]');
  await v.press(v.el('[data-go][data-boundary=wild]').first());
  await v.el('#confirm').waitFor();
  assert.match(await v.el('#body').innerText(),/耗时.*永夜/s);
  await v.click('#confirm');await v.version(2);
  assert.match(await v.el('#area').innerText(),/季第 \d+ 天 · 永夜/);
  assert.match(await v.el('#retention').innerText(),/未插灯/);
}

// 两种入口都走真实分支、正文、预览与结算。只模拟补全，按本轮提示中的动作序号作答。
export async function proposeOnFork(v:ReturnType<typeof reader>,mode:'tavern'|'model') {
  await stepOutside(v);await v.choose(mode);
  const prompt='我想在这里插一盏灯';
  await v.ask(prompt);
  const old=await v.el('#story [data-page]').getAttribute('data-page');
  const previous=await v.el('#story [data-page]').innerText();
  assert.match(previous,/待确认.*在此插灯/);
  await v.click('#offer');
  const sign=await v.el('#confirm').elementHandle();
  assert.ok(sign);
  await v.click('#close');await v.click('#save');
  await v.el('#version').selectOption('2');await v.click('#fork');
  await v.el('main:not([data-branch=main])[data-version="2"]').waitFor();
  assert.equal(await v.el('#story [data-page]').innerText(),previous);
  assert.equal(await v.el('#offer:enabled').count(),0);
  await sign.evaluate(el=>(el as HTMLElement).click());
  await sign.dispose();
  await v.version(2);
  await v.ask(prompt);
  const next=await v.el('#story [data-page]').getAttribute('data-page');
  assert.ok(next && next!==old);
  await v.click('#previous');
  assert.equal(await v.el('#offer:enabled').count(),0);
  await v.click('#next');await v.click('#offer');
  assert.match(await v.el('#body').innerText(),/落点.*重访保留.*消耗/s);
  await v.click('#confirm');await v.version(3);
  assert.match(await v.el('#retention').innerText(),/^已插灯/);
  await v.click('#save');await v.click('[data-branch=main]');await v.version(2);
  assert.match(await v.el('#retention').innerText(),/未插灯/);
  return next;
}

// 仅模拟同一点的清单及拾取回执。地图绘制、命中、迟到预览、重选和确认用真实组件。
// 规则侧的掉落、独立编号、离区找回和重复领取由 world-scene-facts 覆盖。
export async function twoAtOnePoint(page:Page,v:ReturnType<typeof reader>,enter:()=>Promise<unknown>) {
  const selected:string[]=[];
  const hold=Promise.withResolvers<void>();
  let snap:any;
  await page.route('**/api',async route=>{
    const {op,action,actionId,confirmation}=route.request().postDataJSON();
    if(op==='open') {
      const response=await route.fetch();
      snap=await response.json();
      const {foot}=snap.scene.space;
      const point={x:foot.x+1,y:foot.y,z:foot.z+1};
      snap.scene.remains=[{id:'one',label:'采石人的残魂 · 3 份',point},{id:'two',label:'织工的残魂 · 7 份',point}];
      const list=snap.scene.panels.find((p:any)=>p.id==='field').options;
      for(const d of snap.scene.remains)
        list.push({label:d.label,detail:'模拟拾取',action:{type:'choose',id:'field/recover/'+d.id}});
      return route.fulfill({response,json:snap});
    }
    if(!action?.id?.startsWith('field/recover/')) return route.continue();
    const drop=snap.scene.remains.find((d:any)=>action.id==='field/recover/'+d.id);
    assert.ok(drop && action.at.layout===snap.scene.frame.layout);
    const turn={text:'取回'+drop.label,ticks:0};
    const after={...snap.state,jug:snap.state.jug+(drop.id==='two'?7:3)};
    if(op==='preview') {
      if(!selected.length) await hold.promise;
      return route.fulfill({json:{after,turn,forecast:[],calendar:snap.scene.calendar,confirmation:drop.id,
        stock:Object.fromEntries(snap.items.map((item:any)=>[item.id,item.charges]))}});
    }
    assert.equal(op,'act');assert.equal(confirmation,drop.id);
    selected.push(drop.id);
    snap.state={...after,version:after.version+1};
    snap.steps.push({...turn,version:snap.state.version,actionId});
    snap.scene.remains=snap.scene.remains.filter((d:any)=>d.id!==drop.id);
    const panel=snap.scene.panels.find((p:any)=>p.id==='field');
    panel.options=panel.options.filter((o:any)=>o.action.id!==action.id);
    return route.fulfill({json:{...snap,result:{ok:true,version:snap.state.version}}});
  });
  await enter();await v.version(0);
  await v.click('#near');
  const map=v.el('#flat[data-detail=close][data-remains="1"]');
  const pick=async()=>{
    const position=await map.evaluate(c=>{
      const [x,y]=JSON.parse((c as HTMLElement).dataset.footPixel!);
      const size=Math.min(c.clientWidth/6.5,c.clientHeight/5.6);
      return {x:x+size,y:y+size*(.75-.16)};
    });
    await map.click({position});
  };
  await pick();
  assert.match(await v.el('#body').innerText(),/采石人.*3 份.*织工.*7 份/s);
  try {
    await Promise.all([page.waitForRequest(r=>r.url().endsWith('/api') && r.postDataJSON()?.op==='preview'),
      v.el('[data-drop=two]').click()]);
    await v.press('#close');
  } finally {hold.resolve();}
  await v.el('main[aria-busy=false]').waitFor();
  assert.equal(await v.el('#sheet').isVisible(),false);
  assert.deepEqual(selected,[]);
  await pick();await v.click('[data-drop=two]');
  assert.match(await v.el('#body').innerText(),/织工.*7 份/);
  await v.click('#confirm');await v.version(1);
  assert.deepEqual(selected,['two']);
  await pick();await v.el('#confirm').waitFor();
  assert.match(await v.el('#body').innerText(),/采石人.*3 份/);
  assert.doesNotMatch(await v.el('#body').innerText(),/织工/);
  await v.click('#confirm');await v.version(2);
  assert.deepEqual(selected,['two','one']);
  await v.el('#flat[data-remains="0"]').waitFor();
}

// 只读取本次已绘制的真实投影。点击仍走浏览器、命中射线和本地寻路。
export async function pointAt(page:Page,way:string,height?:number) {
  const canvas=page.locator('#world');
  const hit=await canvas.evaluate(async (canvas,{way,height})=>{
    const file='/view.js',view=(await import(file)).inspectView(canvas);
    if(way.startsWith('part/')) return view.parts.find((p:{id:string})=>p.id===way.slice(5));
    const path=view.links.find((p:{way:string})=>p.way===way)?.path??[];
    if(height!==undefined) return path.find((p:{height:number})=>p.height===height);
    // 长廊可能伸出画面。取露在外面、离中点最近的一处。
    const {clientWidth:w,clientHeight:h}=canvas,half=Math.floor(path.length/2),edge=12;
    return path.map((p:{x:number;y:number},i:number)=>({p,off:Math.abs(i-half)}))
      .filter(({p}:{p:{x:number;y:number}})=>p.x>edge&&p.y>edge&&p.x<w-edge&&p.y<h-edge)
      .sort((a:{off:number},b:{off:number})=>a.off-b.off)[0]?.p;
  },{way,height});
  assert.ok(hit,way+' 目标未进入已知现场');
  await canvas.click({position:{x:hit.x,y:hit.y}});
  return hit as {key:string;front:string};
}

export async function clickReturnFlight(page:Page) {
  return pointAt(page,'up',8);
}
