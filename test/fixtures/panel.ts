import type { FrameLocator, Locator, Page } from 'playwright-core';

type View=Page|FrameLocator;

// 窄屏的面板收成抽屉，点栏名拉开，再点当前栏收起。正在看的栏不重复点。
export async function turnTo(view:View,tab?:string) {
  const now=await view.locator('main').getAttribute('data-view'),to=tab??now;
  if(to===now && await view.locator(to==='story'?'#story':'#detail').isVisible()) return;
  await view.locator('nav [data-tab='+to+']').click();
}

// 窄屏上地图按钮只在面板收起时露出，面板里的控件要先拉开抽屉。照旅人的顺序，先露出再点。
export async function reveal(view:View,el:Locator) {
  const part=await el.first().evaluate(e=>['.deck','#compose','#story','.pane'].find(s=>e.closest(s)));
  if(part==='.deck') await toMap(view);
  if(part==='#compose' && !await view.locator('#compose').isVisible()) await turnTo(view,'story');
  if(part==='#story') await turnTo(view,'story');
  if(part==='.pane') await turnTo(view);
}
export async function press(view:View,target:string|Locator) {
  const el=typeof target==='string'?view.locator(target):target;
  await reveal(view,el);
  await (await el.first().evaluate(()=>navigator.maxTouchPoints>0)?el.tap():el.click());
}

// 手机上把面板收起，露出整张地图。
export async function toMap(view:View) {
  if(!await view.locator('.deck').isVisible()) await view.locator('nav [aria-pressed=true]').click();
}

export async function read(view:View,part:'#detail'|'#story'|'#links') {
  if(part==='#links') await toMap(view);
  else await turnTo(view,part==='#story'?'story':undefined);
  return view.locator(part).innerText();
}
