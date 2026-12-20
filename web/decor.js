import { setupView, draft } from './map.js';

const $=selector=>document.querySelector(selector);
const cardinal=['south','west','north','east'];
const walls={ north:0, east:90, south:180, west:270 };
const compass=['南','西南','西','西北','北','东北','东','东南'];
const same=(a,b)=>a && b && a.x===b.x && a.y===b.y && a.angle===b.angle;
const center=p=>[p.x+p.width/2,p.y+p.depth/2];
const heading=a=>compass[Math.round(a/45)%8];
const buttons=()=>document.querySelectorAll('[data-wall]');
const touchWall=(spot,wall)=>({
  north:spot.y===0, south:spot.y+spot.depth===7,
  west:spot.x===0, east:spot.x+spot.width===9,
})[wall] && spot.angle===walls[wall];
function closest(list,x,y) {
  const distance=p=>Math.hypot(p.x+p.width/2-x,p.y+p.depth/2-y);
  return list.reduce((best,p)=>!best || distance(p)<distance(best)?p:best,null);
}

export function createDecor({ api, act, names, fail, notice, select }) {
  let game,item,angles,current,spots,pending=0,busy=false,active=false,delay;
  const panel=$('#workshop');
  const hints=$('#positionHelp').textContent;
  const update=()=>{
    const saved=same(current,item);
    const place=$('#placement');
    place.dataset.saved=String(!!saved);
    place.dataset.reveal=String(!!current.reveals);
    $('#positionHelp').textContent=current.reveals===undefined?hints:
      (current.reveals?'放在这里能看清压痕。':'这里仍看不清压痕。')+'点浅蓝标记移位，或在位置栏按方向键。';
    place.dataset.facing=cardinal[current.angle/90] || 'diagonal';
    const coordinates=document.createElement('span');
    coordinates.textContent=current.reveals===undefined?(current.x+1)+' 列 '+(current.y+1)+' 行':
      current.reveals?'压痕露出':'压痕被挡';
    place.replaceChildren((saved?'已摆好':'预览')+' · 朝'+heading(current.angle)+' ',coordinates);
    $('#degrees').value=current.angle;
    $('#angle').value=current.angle;
    $('#placeItem').disabled=busy || saved;
    $('#lid').hidden=item.id!=='chest';
    $('#lid').disabled=busy || !saved;
    $('#lid').dataset.open=String(!!item.open);
    $('#lid').textContent=item.open?'合箱':'开箱';
    $('#lid').title=saved?'查看箱盖开合':'先放好箱子';
    draft({ draft:current, spots }).catch(fail);
  };
  const setPosition=spot=>{
    if (!spot) return;
    current={ ...item,...spot };
    spots=angles.get(spot.angle);
    update();
  };
  function move(x,y) {
    if (!active || busy || !spots) return;
    const target=closest(spots,x,y);
    if(!target || Math.hypot(center(target)[0]-x,center(target)[1]-y)>1.25)
      return notice('这里会穿墙或挡路。请点浅蓝标记。');
    setPosition(target);
  }
  const fetchSpots=async angle=>api({ op:'placements', id:item.id, angle,
    saveId:game.saveId, branchId:game.branchId, expectedVersion:game.state.version });
  function loading(value) {
    busy=value;
    for(const button of panel.querySelectorAll('button:not(#finishDecor)')) button.disabled=value;
    if (!value) for(const button of buttons()) button.disabled=!angles.get(walls[button.dataset.wall])?.some(p=>touchWall(p,button.dataset.wall));
  }
  async function rotate(angle,token=++pending) {
    if (!active || token!==pending) return;
    loading(true);
    try {
      const list=angles.get(angle) ?? await fetchSpots(angle);
      if(token!==pending) return;
      angles.set(angle,list);
      const target=closest(list,...center(current));
      loading(false);
      if (target) setPosition(target);
      else { notice('没有能放下这个角度的空位。'); update(); }
    } catch(error) { if(token===pending) { loading(false); fail(error); } }
  }
  async function choose(id,suggest=false) {
    const token=++pending;
    item=game.scene.layout.items.find(i=>i.id===id) || game.scene.layout.items[0];
    current=item;
    $('#furniture').value=item.id;
    angles=new Map();
    spots=[];
    loading(true);
    $('#placement').dataset.saved='false';
    $('#placement').dataset.reveal='false';
    $('#placement').textContent='核对通路…';
    try {
      const list=await fetchSpots();
      if(token!==pending) return;
      for (let a=0;a<360;a+=90) angles.set(a,list.filter(p=>p.angle===a));
      if(!angles.has(item.angle)) {
        const diagonal=await fetchSpots(item.angle);
        if(token!==pending) return;
        angles.set(item.angle,diagonal);
      }
      spots=angles.get(item.angle);
      loading(false);
      if (suggest && game.scene.chest?.phase==='returned' && !game.scene.chest.mark?.exposed) {
        const suitable=closest(spots.filter(p=>p.reveals),...center(item)) ??
          closest(list.filter(p=>p.reveals),...center(item));
        if (suitable) return setPosition(suitable);
        notice('还有东西挡着压痕。可以先移开其他家具，或开箱查夹层。');
      }
      setPosition(spots.find(p=>same(p,item))??item);
    } catch(error) { if(token===pending) { close(); fail(error); } }
  }
  function open(id='chest',suggest=false) {
    if(!game?.scene.layout) return;
    if(['hunted','panic','fallen'].includes(game.scene.status)) return notice('手抖得太厉害，恢复到 31 再布置。');
    active=true;
    panel.hidden=false;
    $('main').classList.add('editing');
    $('#furniture').replaceChildren(...game.scene.layout.items.map(o=>new Option(names[o.id],o.id)));
    choose(id,suggest);
    $('#furniture').focus({preventScroll:true});
  }
  function close() {
    pending++;active=false;clearTimeout(delay);
    $('main').classList.remove('editing');
    panel.hidden=true;
    draft(null)?.catch(fail);
    if (!$('#arrange').hidden) $('#arrange').focus({preventScroll:true});
  }
  async function save(action) {
    if (busy) return;
    const token=pending;
    loading(true);
    await act(action);
    if (active && token===pending) { loading(false); update(); }
  }
  $('#furniture').onchange=e=>choose(e.target.value);
  $('#arrange').onclick=()=>open();
  $('#finishDecor').onclick=close;
  function preview(angle,wait) {
    if (!active) return;
    clearTimeout(delay);
    const token=++pending;
    loading(true);
    delay=setTimeout(()=>rotate(angle,token),wait);
  }
  $('#angle').oninput=e=>{
    const angle=Number(e.target.value);
    $('#degrees').value=angle;
    preview(angle,55);
  };
  const degrees=$('#degrees');
  degrees.onfocus=()=>degrees.select();
  degrees.onkeydown=e=>{ if(e.key==='Enter') degrees.blur(); };
  degrees.oninput=()=>{
    if (degrees.value!=='' && degrees.validity.valid) {
      $('#angle').value=degrees.value;
      preview(degrees.valueAsNumber,210);
    } else {
      clearTimeout(delay);
      pending++;
      loading(true);
    }
  };
  degrees.onchange=()=>{
    if (degrees.value!=='' && degrees.validity.valid) preview(degrees.valueAsNumber,0);
  };
  degrees.onblur=()=>{
    if(!active) return;
    if (degrees.value==='' || !degrees.validity.valid) {
      notice('请输入 0 至 359 之间的整数。');
      loading(false);update();
    }
  };
  $('#rotateBack').onclick=()=>rotate((current.angle+345)%360);
  $('#rotate').onclick=()=>rotate((current.angle+15)%360);
  $('#lid').onclick=()=>save({ type:'lid',open:!item.open });
  $('#placeItem').onclick=()=>save({ type:'arrange',id:item.id,x:current.x,y:current.y,angle:current.angle });
  for(const button of buttons()) button.onclick=()=>{
    const wall=button.dataset.wall;
    const list=angles.get(walls[wall]).filter(p=>touchWall(p,wall));
    setPosition(closest(list,4.5,3.5));
  };
  const offsets={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  $('#placement').onkeydown=e=>{
    const delta=offsets[e.key];
    if (!delta || !active || busy) return;
    e.preventDefault();
    const step=current.angle%90===0 ? 1 : .5;
    const target=spots.find(p=>p.x===current.x+delta[0]*step && p.y===current.y+delta[1]*step);
    if (target) setPosition(target);
    else notice('这个方向会挡住通路或碰到其他物件。');
  };
  panel.onkeydown=e=>{ if(e.key==='Escape') close(); };
  function command(line) {
    const layout=game.scene.layout;
    if (!layout) return false;
    if (line==='开箱'||line==='合箱') {
      if (active && (busy || !same(current,item))) notice('先放好家具或退出布置，再操作木箱。');
      else act({type:'lid',open:line==='开箱'});
      return true;
    }
    if (line==='布置房间') { open(); return true; }
    const aliases={barrel:'木桶',basket:'果篮',crate:'行李箱',counter:'木桌',screen:'屏风'};
    const target=layout.items.find(p=>line==='布置'+p.name || (aliases[p.id] && line==='布置'+aliases[p.id]));
    if (!target) return false;
    open(target.id);
    return true;
  }
  setupView({ select:id=>names[id] && game.scene.layout && id!=='bowl' && id!=='chest' ? open(id) : select(id),move });
  return {
    sync(next) {
      const was=game;
      game=next;
      $('#arrange').hidden=!game.scene.layout || game.scene.status==='fallen';
      if(!active) return;
      if(!game.scene.layout || was?.branchId!==game.branchId || was?.saveId!==game.saveId ||
          game.scene.here.id!==was?.scene.here.id || ['hunted','panic','fallen'].includes(game.scene.status)) close();
      else choose(item.id);
    },
    open,close,command,
  };
}
