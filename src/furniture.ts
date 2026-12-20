// 世界坐标 +x 向东、+y 向南。锚点始终取转向后占地的西北角。v1 没有朝向的实例都朝南。
export const directions = ['south', 'west', 'north', 'east'] as const;
export type Facing = typeof directions[number];
export const isFacing = (value: unknown): value is Facing => directions.some(face => face === value);
const base = { version: 2, source: 'Soul Paradise', anchor: 'northwest', facing: 'south', interact: 'front' } as const;
type Mount = { id: string; localX: number; localY: number; height: number };
function asset(name: string, width: number, depth: number, opaque: boolean, slots: Mount[] = []) {
  return { ...base, name, width, depth, opaque, transmits: !opaque, slots };
}

export const catalog = {
  counter: asset('旧木桌', 2, 1, false, [{ id:'bowl', localX:.14, localY:.144, height:.82 }]),
  cot: asset('折床', 2, 2, false),
  cupboard: asset('高柜', 2, 1, true),
  chest: asset('木箱', 1, 1, false, [{ id:'front', localX:0, localY:.442, height:.39 }]),
  screen: asset('布屏风', 2, 1, true),
  stool: asset('小凳', 1, 1, false),
  barrel: asset('箍铁木桶', 1, 1, false),
  basket: asset('编藤果篮', 1, 1, false),
  crate: asset('行李箱', 1, 1, false),
  bowl: asset('白陶碗', 1, 1, false),
};
export type Kind = keyof typeof catalog;
export type Furniture = Exclude<Kind, 'bowl'>;
type Rotation = { facing?: Facing; angle?: number };
export type Item = Rotation & { id: Furniture; x: number; y: number; open?: boolean };
export function yaw({ angle, facing = 'south' }: Rotation) {
  return angle ?? directions.indexOf(facing) * 90;
}
export const validAngle = (angle: unknown): angle is number =>
  typeof angle === 'number' && Number.isInteger(angle) && angle >= 0 && angle < 360;
export type Bedroll={x:number;y:number;facing:Facing};
const roll=asset('睡袋',2,1,false);
export type Layout = { items: Item[]; fallback: boolean; version: number; bedding?:Bedroll[] };

const cols = 9, rows = 7, aisle = 4;
export const roomSize = { cols, rows };
const key = (x: number, y: number) => y * cols + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;
const door = key(aisle, rows - 1);
const exit = key(aisle, 0);
// 正面交互点随局部坐标旋转。旧物件的交互格也保留在原来的位置。
export function footprint(item: Item|Bedroll) {
  const {x,y}=item;
  const { width: w, depth: d } = 'id' in item ? catalog[item.id] : roll;
  const angle = yaw(item);
  switch (directions[angle/90]) {
    case 'south': return { width:w, depth:d, front:[x,y+d] as const };
    case 'north': return { width:w, depth:d, front:[x+w-1,y-1] as const };
    case 'east': return { width:d, depth:w, front:[x+d,y+w-1] as const };
    case 'west': return { width:d, depth:w, front:[x-1,y] as const };
  }
  const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180);
  const width = Math.abs(c)*w + Math.abs(s)*d;
  const depth = Math.abs(s)*w + Math.abs(c)*d;
  const front = [Math.floor(x + width/2 - s*(d/2+.7)), Math.floor(y + depth/2 + c*(d/2+.7))] as const;
  return { width, depth, front };
}

// 观察和预览时从同一份局部挂点求出世界位置。
export function pose(item: Item, slots: Mount[] = catalog[item.id].slots) {
  const { width, depth, front } = footprint(item);
  const { width: bodyWidth, depth: bodyDepth } = catalog[item.id];
  const angle = yaw(item), a = angle * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return { width, depth, bodyWidth, bodyDepth, angle, front, slots: slots.map(slot => ({
    ...slot,
    x:item.x + width/2 + slot.localX*c - slot.localY*s,
    y:item.y + depth/2 + slot.localX*s + slot.localY*c,
  })) };
}

// 在两件家具各自的长、短轴上做投影，任一轴分离即可排除碰撞。
function rect(x: number, y: number, width: number, depth: number, angle = 0) {
  const rad = angle * Math.PI/180;
  return { x, y, w:width/2, h:depth/2, c:Math.cos(rad), s:Math.sin(rad) };
}
type Box = ReturnType<typeof rect>;
function overlaps(a: Box, b: Box) {
  const x = b.x - a.x, y = b.y - a.y;
  const c = Math.abs(a.c*b.c + a.s*b.s), s = Math.abs(a.c*b.s - a.s*b.c);
  const eps = 1e-8;
  return Math.abs(x*a.c + y*a.s) + eps < a.w + b.w*c + b.h*s &&
    Math.abs(y*a.c - x*a.s) + eps < a.h + b.h*c + b.w*s &&
    Math.abs(x*b.c + y*b.s) + eps < b.w + a.w*c + a.h*s &&
    Math.abs(y*b.c - x*b.s) + eps < b.h + a.h*c + a.w*s;
}

export type FloorMark={x:number;y:number;angle:number};

// 通行、重摆和楼梯口共用实体的旋转矩形。斜放时不把外包矩形的四个空角算成实体。
export function occupied(item:Item|Bedroll) {
  const {x,y}=item;
  const {width,depth}=footprint(item);
  const spec='id' in item?catalog[item.id]:roll;
  const body=rect(x+width/2,y+depth/2,spec.width,spec.depth,yaw(item));
  const cells:[number,number][]=[];
  for (let a=Math.floor(x);a<x+width;a++) for (let b=Math.floor(y);b<y+depth;b++) {
    if (overlaps(body,rect(a+.5,b+.5,1,1))) cells.push([a,b]);
  }
  return cells;
}

export function inspectLayout(items: Item[],bedding:Bedroll[]=[],mark?:FloorMark,doors:[number,number][] = []) {
  const errors = new Set<string>();
  const solids = new Set<number>();
  const boxes: Box[] = [];
  const access: number[] = [exit,...doors.map(([x,y])=>key(x,y))];
  if (new Set(items.map(item => item.id)).size !== items.length) errors.add('duplicate');
  for (const item of bedding.length ? [...items,...bedding] : items) {
    const { x, y } = item;
    if (('id' in item && !Object.hasOwn(catalog,item.id)) || !validAngle(yaw(item)) ||
        (item.facing !== undefined && (!isFacing(item.facing) || ('angle' in item && item.angle !== undefined)))) {
      errors.add('invalid_item');
      continue;
    }
    const { width, depth, front } = footprint(item);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !inside(x, y) ||
        x + width > cols + 1e-8 || y + depth > rows + 1e-8 || !inside(...front) ||
        (yaw(item) % 90 === 0 && (!Number.isInteger(x) || !Number.isInteger(y)))) {
      errors.add('outside');
      continue;
    }
    const spec = 'id' in item ? catalog[item.id] : roll;
    const body = rect(x+width/2, y+depth/2, spec.width, spec.depth, yaw(item));
    if (boxes.some(other => overlaps(body, other))) errors.add('overlap');
    boxes.push(body);
    // 格子只用于检查通行和视线。实体间碰撞按上面的两个旋转矩形计算。
    for (const [a,b] of occupied(item)) {
      const tile = key(a,b);
      if (tile === door || tile === exit) errors.add('door');
      if (a === aisle && spec.opaque) errors.add('sight');
      solids.add(tile);
    }
    access.push(key(...front));
  }
  const reachable = new Set([door]);
  for (const tile of reachable) {
    const x = tile % cols, y = Math.floor(tile / cols);
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (inside(a, b) && !solids.has(key(a, b))) reachable.add(key(a, b));
    }
  }
  if (access.some(tile => !reachable.has(tile))) errors.add('path');
  if (mark) {
    // 灯纹贴在地面上，不占格。读纹时才看它是否被斜摆的家具或睡袋挡住，以及门口能否走到这里。
    const ink=rect(mark.x,mark.y,.72,.72,mark.angle);
    if (boxes.some(box=>overlaps(box,ink)) ||
        ![...reachable].some(tile=>overlaps(ink,rect(tile%cols+.5,Math.floor(tile/cols)+.5,1,1))))
      errors.add('covered_mark');
  }
  return [...errors];
}

// 先靠墙，中央留出夜间过道。同一房间只接待本次自愿迁入的队伍，不移动旧家具。
const sleepingPlaces:Bedroll[]=[];
for (let depth=0;depth<3;depth++) {
  for (let x=0;x<cols-1;x++) {
    if (x===aisle || x+1===aisle) continue;
    sleepingPlaces.push({x,y:depth,facing:'south'},{x,y:rows-depth-1,facing:'north'});
  }
  for (let y=0;y<rows-1;y++) {
    sleepingPlaces.push({x:depth,y,facing:'east'},{x:cols-depth-1,y,facing:'west'});
  }
}

export function planBedding(layout:Layout,count:number):Bedroll[]|undefined {
  if (layout.bedding?.length || !Number.isInteger(count) || count<1 || count>4) return;
  const beds:Bedroll[]=[];
  function fit(start:number):boolean {
    if (beds.length===count) return true;
    for (let i=start;i<sleepingPlaces.length;i++) {
      beds.push(sleepingPlaces[i]!);
      if (!inspectLayout(layout.items,beds).length && fit(i+1)) return true;
      beds.pop();
    }
    return false;
  }
  if (fit(0)) return beds.map(bed=>({...bed}));
}

export type Arrangement = (Rotation & { type: 'arrange'; id: string; x: number; y: number })
  | { type: 'lid'; open: boolean };

export function placements(layout: Layout, id: string, angle?: number, mark?:FloorMark) {
  const selected = layout.items.find(item => item.id === id);
  if (!selected) return [];
  const others = layout.items.filter(item => item !== selected);
  const result = [];
  const angles = angle === undefined ? [0,90,180,270] : [angle];
  for (const degrees of angles) {
    if (!validAngle(degrees)) continue;
    const facing = directions[degrees/90];
    const step = facing ? 1 : .5;
    for (let y = 0; y < rows; y+=step) {
      for (let x = 0; x < cols; x+=step) {
        const item = { id:selected.id, x, y, angle:degrees };
        const errors=inspectLayout([...others,item],layout.bedding,mark);
        if (errors.some(error=>error!=='covered_mark')) continue;
        result.push({x,y,facing,...pose(item),...(mark?{reveals:!errors.length}:{})});
      }
    }
  }
  return result;
}

export function arrange(layout: Layout, action: Arrangement) {
  const id = action.type === 'lid' ? 'chest' : action.id;
  const target = layout.items.find(item => item.id === id);
  if (!target) return 'invalid_target';
  if (action.type === 'lid') {
    if (typeof action.open !== 'boolean' || !!target.open === action.open) return 'unchanged';
    target.open = action.open;
  } else {
    const { x, y } = action;
    if (action.angle === undefined ? !isFacing(action.facing) : !validAngle(action.angle) || action.facing !== undefined) return 'invalid_action';
    const angle = yaw(action);
    if (target.x === x && target.y === y && yaw(target) === angle) return 'unchanged';
    const next: Item = { ...target, x, y, angle };
    delete next.facing;
    const cardinal = directions[angle/90];
    if (cardinal) { next.facing = cardinal; delete next.angle; }
    const errors = inspectLayout(layout.items.map(item => item === target ? next : item),layout.bedding);
    if (errors.length) return 'blocked_layout';
    layout.items[layout.items.indexOf(target)] = next;
  }
  layout.version = 2;
}

export function randomFrom(seed: string) {
  let value = 2166136261;
  for (let i = 0; i < seed.length; i++) value = Math.imul(value ^ seed.charCodeAt(i), 16777619);
  return (bound: number) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor(value / 4294967296 * bound);
  };
}

type Rule = { item: Furniture; relation: 'leftOf' | 'rightOf' | 'near'; target: Furniture };
export type Proposal = { furniture: Furniture[]; rules: Rule[]; facing?: Partial<Record<Furniture, Facing>> };

export function validProposal(input: unknown): input is Proposal {
  if (!input || typeof input !== 'object' || Object.keys(input).some(key => !['rules', 'furniture', 'facing'].includes(key))) return false;
  const { furniture, rules, facing } = input as Proposal;
  if (!Array.isArray(furniture) || furniture.length < 3 || furniture.length > 6 ||
      new Set(furniture).size !== furniture.length || furniture.some((key: unknown) => typeof key !== 'string' || !Object.hasOwn(catalog, key) || key === 'bowl')) return false;
  if (facing !== undefined && (!facing || typeof facing !== 'object' || Array.isArray(facing) ||
    !Object.entries(facing).every(([id, face]) => furniture.includes(id as Furniture) && isFacing(face)))) return false;
  return Array.isArray(rules) && rules.length <= 8 && rules.every(rule =>
    rule && Object.keys(rule).every(key => ['item', 'relation', 'target'].includes(key)) &&
    furniture.includes(rule.item) && furniture.includes(rule.target) && rule.item !== rule.target &&
    ['leftOf', 'rightOf', 'near'].includes(rule.relation));
}

export function fits(items: Item[], rule: Rule) {
  const a = items.find(item => item.id === rule.item)!;
  const b = items.find(item => item.id === rule.target)!;
  if (rule.relation === 'leftOf') return a.x + footprint(a).width <= b.x;
  if (rule.relation === 'rightOf') return b.x + footprint(b).width <= a.x;
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 2;
}
