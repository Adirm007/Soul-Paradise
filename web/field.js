// 两种渲染器只负责投影。按钮、键盘焦点和危险字幕都锚到同一批世界坐标。
const field = document.getElementById('field');
let select, aimAt;
export function onCell(fn) { select = fn; }

// 蹄印是同一簇可点的线索，不给每只鹿虚构一个站位。绕开旅人当前的落脚格。
export function trailOrigin(scene) {
  if (!scene.tracks?.some(t=>!t.fixed) || scene.encounter?.phase==='active') return null;
  return scene.ground.tiles[scene.encounter?.position===7 ? 1 : 7];
}

export function hoofprints(ctx,width,height) {
  ctx.save();
  ctx.scale(width/240,height/120);
  ctx.fillStyle='#a5efd8';
  ctx.strokeStyle='#153444';
  ctx.lineWidth=3;
  for (let i=0;i<4;i++) {
    ctx.save();
    ctx.translate(34+57*i,84-i*16+(i%2?11:-11));
    ctx.rotate(.9+i*.1);
    for(const side of [-1,1]) {
      ctx.save();ctx.scale(side,1);
      ctx.beginPath();ctx.moveTo(3,-19);
      ctx.bezierCurveTo(10,-13,21,10,12,15);
      ctx.bezierCurveTo(1,19,2,7,3,-19);
      ctx.stroke();ctx.fill();ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function aim(fight, move, cell) {
  aimAt = { move, cell };
  field.dataset.aim = move ?? '';
  for (const tile of field.querySelectorAll('[data-tile]')) {
    const i = Number(tile.dataset.tile);
    const chosen = i === cell || (move === 'pulse' && i === fight.target) ||
      (move === 'chime' && i === fight.fixture.cell);
    tile.classList.toggle('aimed',chosen);
    tile.classList.toggle('inRange',move === 'pulse' && fight.range.includes(i));
  }
}

function svgElement(tag, parent) {
  const element = document.createElementNS('http://www.w3.org/2000/svg',tag);
  parent.append(element);
  return element;
}

export function projectField(scene, project) {
  const f = scene.encounter;
  field.hidden = f?.phase !== 'active';
  if (field.hidden) {
    field.replaceChildren();
    return;
  }
  field.dataset.position = f.position;
  const { tiles, pitch } = scene.ground;
  const focused = document.activeElement?.dataset.cell;
  field.replaceChildren();
  const svg = svgElement('svg',field);
  svg.setAttribute('viewBox','0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  const d = pitch * .476;
  for (const [i,[x,y,z]] of tiles.entries()) {
    const point = (u,v) => project(x+u,y+.045,z+v);
    const polygon = svgElement('polygon',svg);
    polygon.setAttribute('points',[[-d,-d],[d,-d],[d,d],[-d,d]].map(([u,v]) =>
      point(u,v).map(p=>p*10).join(',')).join(' '));
    const here = i === f.position;
    const foe = i === f.target;
    const fixture = i === f.fixture.cell;
    const reachable = f.reachable.includes(i);
    const hazard = f.danger.includes(i) && f.order.includes('foe');
    const wisp = scene.wisp?.origin.every((value,j)=>value===tiles[i][j]);
    const button = document.createElement('button');
    button.dataset.cell = i;
    button.textContent = String(i+1) + (hazard ? '危' : fixture ? '◇' : '');
    const [left,top] = point(i===2 ? -.23 : 0,i<3 ? -.24 : 0);
    button.style.left = left+'%';
    button.style.top = top+'%';
    const description = [
      '第 '+(i+1)+' 格', here ? '你在这里' : foe ? f.name : reachable ? '可达' : '不可达',
      fixture && f.fixture.name, hazard && f.intent+'危险', f.range.includes(i) && '震灯范围内',
      wisp && '光球余 '+scene.wisp.remaining+' 段',
    ].filter(Boolean).join('，');
    button.setAttribute('aria-label',description);
    button.title = description;
    button.onclick = polygon.onclick = () => select(i);
    for (const item of [button,polygon]) {
      item.dataset.tile = i;
      item.classList.toggle('danger',hazard);
      item.classList.toggle('reachable',reachable);
      item.classList.toggle('here',here);
      item.classList.toggle('enemy',foe);
      item.classList.toggle('fixture',fixture);
    }
    field.append(button);
    if (focused === String(i)) button.focus({preventScroll:true});
  }
  aim(f,aimAt?.move,aimAt?.cell);
}
