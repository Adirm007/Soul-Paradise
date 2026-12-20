import type { Action } from '../../src/rules.ts';

// 从灰港食堂出发，8 段、2 份供灯。走真实出口，用绕行分别查清两处固定遭遇。
export async function surveyEast(act:(action:Action)=>Promise<unknown>) {
  const go=(to:string)=>act({type:'travel',to});
  const skirt=()=>act({type:'encounter',move:'skirt'});
  await go('bridge');
  await go('street');
  await act({type:'power',deviceId:'lamp',from:'jug',amount:2});
  await skirt();
  await go('arch');
  await skirt();
  await go('street');
  for (const stop of ['camp','room']) {
    await go(stop);
    await go('street');
  }
  await go('bridge');
  await go('kitchen');
}
