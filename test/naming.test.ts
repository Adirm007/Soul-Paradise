import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { interpretHousing } from '../src/settlement.ts';
import { generateGuestExample } from './fixtures/guest-example.ts';

test('现行自制内容、人名、地名、职业与控件保持现代用词。玩家资料和历史档原样保留',()=>{
  const root=join(import.meta.dirname,'..');
  const forbidden=/驿|账房|掌柜|店小二|客栈|老[姜刘张李赵王周陈孙吴林许周黄郑钱头伯爹哥丈]|师傅|劳驾|公厨|收讫|候寄|邮铃|议事|夜宿处|借宿簿|铺盖|绛衣/gu;
  const files=['src','web','content','tavern'].flatMap(dir=>
    readdirSync(join(root,dir)).filter(name=>/\.(?:ts|js|css|html|json|txt)$/.test(name)).map(name=>join(root,dir,name)));
  files.push(join(root,'examples','伊沃.v2.json'),join(root,'release-assets','开始游玩.txt'));
  const found=files.flatMap(file=>{
    let text=readFileSync(file,'utf8');
    if (file===join(root,'content','campaign.json')) {
      const campaign=JSON.parse(text);
      const original=JSON.parse(readFileSync(join(root,'tavern','world','Soul-Paradise-世界书.json'),'utf8'));
      for(const row of campaign.history) assert.equal(row.content,original.entries[row.uid].content);
      delete campaign.history;
      text=JSON.stringify(campaign);
    }
    return Array.from(new Set(text.match(forbidden)??[]),word=>[file,word]);
  });
  assert.deepEqual(found,[]);
  assert.equal(generateGuestExample().pack.profile.name,'伊沃');
});

test('登记厅识别睡袋的数量，也能拒绝数量矛盾的提议',()=>{
  assert.deepEqual(interpretHousing('在登记厅放四个睡袋给四名桥工过夜。'),{type:'lodge',place:'hall',people:4});
  assert.equal(interpretHousing('在登记厅放三个睡袋给四名桥工过夜。'),undefined);
});
