// 仅供 EJS 兼容性回归。旧版 tavern/world 存档不随新卡覆盖，发行目录始终只有完整客户端。
import {readFileSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {card as template,cardFile,bookFile,pictureFile,pictureCard,worldBook} from '../src/world/card.ts';
import {depthSpecs} from '../src/world/narrative-sync.ts';
import {miniEngineBridge} from './bridge.js';

const directory=new URL('./test/compat/',import.meta.url);
export const legacyFile=name=>new URL(name,directory);
const verbs=depthSpecs().map(s=>s.op);
export const bridge=miniEngineBridge(readFileSync(new URL('../tavern/world/bridge.js',import.meta.url),'utf8'),verbs);
export const card=structuredClone(template);
const [helper]=card.data.extensions.tavern_helper.scripts;
helper.content=miniEngineBridge(helper.content,verbs);
export async function buildLegacyCard() {
  await mkdir(directory,{recursive:true});
  await Promise.all([
    writeFile(legacyFile('bridge.js'),bridge),
    writeFile(legacyFile(cardFile),JSON.stringify(card,null,2)+'\n'),
    writeFile(legacyFile(bookFile),JSON.stringify(worldBook,null,2)+'\n'),
    writeFile(legacyFile(pictureFile),pictureCard(card)),
  ]);
}
if(import.meta.main) await buildLegacyCard();
