// 单独检查选件规则。此处的组合包括实际开窗可能被阻挡的情况，不能作实景取证。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {gate} from '../../src/world/space.ts';
import {openingsFor} from '../../src/world/scene-surfaces.ts';
import {worldVersion} from '../../src/world/edition.ts';

const [target,mode]=process.argv.slice(2);
assert.ok(target && (!mode || mode==='--check'));
// 同层通道的两头是墙中点，真实回程门和梯井走 cutWall。常规开口只剩中央、
// 让开通道的入口、两扇小窗。半宽为 1 时外门让一格将越过洞口净距，不能选常规墙。
const widths=[];
for(let h=1;h<=15;h++) {
  const deck={id:'entry',style:'stone',x:0,y:0,z:0,halfWidth:h,halfDepth:h};
  const space={decks:[deck],links:[]};
  for(const side of ['north','east','south','west']) {
    assert.equal(gate(space,side).offset,0);
    assert.deepEqual(openingsFor(space,deck).filter(q=>q.side===side).map(q=>q.offset),h>=3?[-2,2]:[]);
    const shifted=gate({...space,links:[{from:'entry',side,to:'hall'}]},side).offset;
    assert.equal(shifted,-Math.min(h,2));
    if(h===1) assert.ok(Math.abs(shifted)+1>h+.5);
  }
  widths.push(h*2+1);
}

const host=await startWorld({file:':memory:',seed:'墙段选型',port:0});
try {
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const page=await browser.newPage();
    await page.goto(new URL('/world.css',host.url).href);
    const plans=await page.evaluate(async widths=>{
      const {fittedWall}=await import('/scene-assets/building.js');
      const loose=await import('/scene-assets/kits/B529/assets.mjs');
      const street=await import('/scene-assets/kits/B6173/assets.mjs');
      const rows={};
      // 取实装函数交给两套工厂的最终计划。整墙 cap 生成的中间段不算实墙。
      const stop=Symbol();
      for(const span of widths) for(let mask=1;mask<8;mask++) {
        const offsets=[-2,0,2].filter((_,i)=>mask&(1<<i));
        if(offsets.some(x=>Math.abs(x)+1>span/2)) continue;
        const deck={id:'entry',style:'stone',halfWidth:(span-1)/2,x:0,y:0,z:0,
          exits:offsets.includes(0)?[{side:'north',kind:'way',gate:{x:0,z:-3}}]:[]};
        const env={doors:[],links:[],components:{roomHeight:3.06},
          windows:offsets.filter(Boolean).map(offset=>({deck:deck.id,side:'north',offset,width:1.32,height:1.25}))};
        // 门洞、窗洞的中心各占左右一格。零位用门、两侧用窗即可穷举两套工厂的实墙间距。
        for(const ground of ['clay','forest','stone']) for(let seed=0;seed<3;seed++) {
          const frame={detail:{far:false},make(order,site,make) {
            const family=order.slice(4,6);
            const nodes=make(Number(family)<8?
              {...loose,assemble:(T,kit,plan)=>plan.map(p=>p.node)}:
              {...street,wallSet:(code,plan)=>plan.map(p=>'WAL_'+code+p.part[0]+'_'+p.part[1])});
            const row=rows[family]??={count:0,used:new Set()};
            row.count++;
            for(const key of nodes) if(key.includes('A_')) row.used.add(key);
            throw stop;
          }};
          try {
            fittedWall(null,deck,'north',{space:{links:[]},ground},frame,env,seed);
            throw Error('没有选用工厂');
          } catch(error) {if(error!==stop) throw error;}
        }
      }
      return Object.keys(rows).sort().map(family=>({family,plans:rows[family].count,
        used:[...rows[family].used].sort(),reserved:'WAL_'+family+'A_1'}));
    },widths);
    assert.deepEqual(plans.map(p=>p.family),['02','05','06','08','09','10','12','13']);
    for(const p of plans) {
      assert.equal(p.plans,p.family==='09'?186:93);
      assert.deepEqual(p.used,(Number(p.family)<8?[2,3]:[2,3,4]).map(i=>'WAL_'+p.family+'A_'+i));
    }
    const report={worldVersion,widths,offsets:[-2,0,2],cases:plans.reduce((n,p)=>n+p.plans,0),
      scope:'规则枚举，非实拍。常规石墙边段为整数加半格，两洞之间为偶数格。B529 整段装配，B6173 按两格分段，仅取全墙的压顶。',plans};
    if(mode) assert.deepEqual(JSON.parse(readFileSync(target,'utf8')),report);
    else writeFileSync(target,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    console.log(report.cases,'种选型',plans.map(p=>p.reserved).join(' '));
  } finally {await browser.close();}
} finally {await host.close();}
