import { catalog, directions, fits, footprint, inspectLayout, placements as positions, pose as transform,
  randomFrom, roomSize, validProposal, type Furniture, type Item, type Layout, type Proposal } from './furniture.ts';
export * from './furniture.ts';

// 固定试玩只在它自己的入口给箱扣挂上归灯。普通房间保留通用的正面挂点。
function attach<T extends ReturnType<typeof transform>>(shape:T):T {
  for (const point of shape.slots) if (point.id==='front') point.id='returnLamp';
  return shape;
}
export const pose=(item:Item)=>attach(transform(item));
export const placements=(...args:Parameters<typeof positions>)=>positions(...args).map(p=>attach(p));

const {cols,rows}=roomSize;
const fallback: Item[] = [
  { id: 'counter', x: 1, y: 2 }, { id: 'cot', x: 6, y: 2 },
  { id: 'cupboard', x: 0, y: 0 }, { id: 'chest', x: 8, y: 0 },
  { id: 'barrel', x: 7, y: 5 }, { id: 'basket', x: 1, y: 5 },
];

export function validFurniture(input: unknown): input is Proposal {
  return validProposal(input) && input.furniture.includes('counter');
}

function safeRoom(): Layout {
  return { version: 2, items: fallback.map(item => ({ ...item, facing:'south' })), fallback: true };
}

// 只约束首次生成。玩家自己布置以后，被别的物件占满的墙仍按实际情况禁用。
function hasWallAccess(items: Item[]) {
  const others = items.filter(o => o.id !== 'chest');
  if (others.length === items.length) return true;
  return directions.every(facing => {
    const horizontal = facing === 'north' || facing === 'south';
    for (let i = 0; i < (horizontal ? cols : rows); i++) {
      const x = horizontal ? i : facing === 'west' ? cols - 1 : 0;
      const y = horizontal ? (facing === 'north' ? rows - 1 : 0) : i;
      if (!inspectLayout([...others, { id:'chest', x, y, facing }]).length) return true;
    }
    return false;
  });
}

export function buildRoom(seed: string, proposal?: unknown): Layout {
  const random = randomFrom(seed);
  const types: Furniture[] = ['counter', 'cot', 'cupboard', 'chest', 'screen', 'stool'];
  if (proposal !== undefined && !validFurniture(proposal)) return safeRoom();
  const selected = proposal?.furniture ?? [
    ...types.slice(0, 4 + random(3)), 'crate' as const, random(2) ? 'barrel' as const : 'basket' as const,
  ];
  for (let attempt = 0; attempt < 20; attempt++) {
    const items: Item[] = [];
    for (const id of selected) {
      for (let retry = 0; retry < 24; retry++) {
        const facing = proposal?.facing?.[id] ?? directions[random(4)]!;
        const { width, depth } = footprint({ id, facing, x:0, y:0 });
        const item = { id, facing, x:random(cols - width + 1), y:random(rows - depth + 1) };
        // 高柜和屏风优先沿墙，尽量不切断视野。
        if (catalog[id].opaque && retry < 8) {
          if (facing === 'south') item.y = 0;
          if (facing === 'north') item.y = rows - depth;
          if (facing === 'east') item.x = 0;
          if (facing === 'west') item.x = cols - width;
        }
        if (inspectLayout([...items, item]).length) continue;
        items.push(item);
        break;
      }
    }
    if (items.length === selected.length && inspectLayout(items).length === 0 &&
        (!proposal || proposal.rules.every(rule => fits(items, rule))) && hasWallAccess(items)) {
      return { version: 2, items, fallback: false };
    }
  }
  return safeRoom();
}
