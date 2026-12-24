// 候选位置和对应的正面落点来自本地布局校验。只在确认后提交原坐标和角度。
export function arrange(part,space,{api,run,act,modal,node,line,group,button,notice,watch},light,door) {
  const side=door?{north:'北',south:'南',east:'东',west:'西'}[door.side]+'侧门位':'';
  const canvas=node('canvas');canvas.id='floorPlan';canvas.width=720;canvas.height=560;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','房内平面图，上北下南。点选浅色小点，或按左右方向键切换落位。');
  canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight Home End');
  const label=node('label','转向角度（0° 朝南，90° 朝西）');
  const angle=node('input');
  Object.assign(angle,{type:'number',min:'0',max:'359',step:'1',value:String(part.angle),id:'angle',inputMode:'numeric'});
  label.htmlFor='angle';
  const pen=canvas.getContext('2d'),size=80;
  const previous=button('上一处',()=>draw(-1)),next=button('下一处',()=>draw(1));next.id='nextPosition';
  const status=line('正在找位置…','meta');status.setAttribute('role','status');
  status.id='placementStatus';canvas.setAttribute('aria-describedby',status.id);
  const places=button('查找位置',update);places.id='places';
  const put=button('确认摆放',()=>{
    const t=choices[index];
    if (t && t.angle===angle.valueAsNumber) act({type:'arrange',id:part.id,x:t.x,y:t.y,angle:t.angle});
  },{},'primary');put.id='place';
  function invalidate() {
    put.disabled=previous.disabled=next.disabled=true;
    canvas.removeAttribute('data-angle');
    status.textContent='查找位置后查看可用的落点。';
  }
  angle.oninput=invalidate;
  angle.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing && e.keyCode!==229){e.preventDefault();update();}};
  let choices=[],index=0;
  canvas.onkeydown=e=>{
    if(put.disabled || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const step={ArrowLeft:-1,ArrowRight:1,Home:-index,End:choices.length-1-index};
    if(!Object.hasOwn(step,e.key)) return;
    e.preventDefault();draw(step[e.key]);
  };
  const center=p=>[(p.x+p.width/2)*size,(p.y+p.depth/2)*size];
  function paint(p,chosen) {
    const [x,z]=center(p);
    pen.save();
    pen.translate(x,z);pen.rotate(p.angle*Math.PI/180);
    const w=p.bodyWidth*size,d=p.bodyDepth*size;
    pen.fillStyle=chosen?'#8a6634':'#3a332b';pen.strokeStyle=chosen?'#f3d5a2':'#857b6b';pen.lineWidth=3;
    pen.fillRect(-w/2+2,-d/2+2,w-4,d-4);pen.strokeRect(-w/2+2,-d/2+2,w-4,d-4);
    pen.fillStyle='#e2b877';pen.fillRect(-16,d/2-10,32,8);pen.restore();
    pen.font='24px "PingFang SC","Microsoft YaHei",sans-serif';pen.fillStyle='#ece5da';pen.textAlign='center';pen.textBaseline='middle';
    pen.fillText(p.name.slice(0,2),x,z);
  }
  function draw(delta=0) {
    pen.fillStyle='#0c0a08';pen.fillRect(0,0,720,560);
    for(let x=0;x<9;x++) for(let z=0;z<7;z++) {
      pen.strokeStyle='#26211b';pen.strokeRect(x*size,z*size,size,size);
    }
    for (const p of space.parts) if(p.id!==part.id) paint(p,false);
    const {deck,foot}=space;
    function circle(x,z,r,color) {
      pen.fillStyle=color;pen.beginPath();pen.arc(x,z,r,0,Math.PI*2);pen.fill();
    }
    for(const p of choices) circle(...center(p),5,'#b9af9f');
    if (!choices.length) {status.textContent='没有合适的位置，换个角度试试。';return;}
    index=(index+delta+choices.length)%choices.length;
    const p=choices[index],x=foot.x-deck.x+4.5,z=foot.z-deck.z+3.5;
    circle(x*size,z*size,18,'#ece5da');
    circle((p.front[0]+.5)*size,(p.front[1]+.5)*size,13,'#e2b877');
    paint({...p,name:part.name},true);
    if (light) {
      const spot=p.light??light.at;
      const px=(spot.x-deck.x+4.5)*size,pz=(spot.z-deck.z+3.5)*size;
      pen.save();pen.strokeStyle='#bfe3f5';pen.lineWidth=4;
      pen.beginPath();pen.arc(px,pz,15,0,Math.PI*2);pen.stroke();
      pen.fillStyle='#e6f6ff';pen.beginPath();pen.arc(px,pz,6,0,Math.PI*2);pen.fill();pen.restore();
    }
    if (door) {
      const [x,z]=door.cell;
      pen.save();
      pen.strokeStyle=p.clearsDoor?'#ece5da':'#ea977f';pen.lineWidth=5;
      pen.setLineDash([10,6]);pen.strokeRect(x*size+5,z*size+5,size-10,size-10);
      pen.restore();
    }
    status.textContent='第 '+(index+1)+' / '+choices.length+' 处 · 正面在第 '+(p.front[1]+1)+' 行、第 '+(p.front[0]+1)+' 列。'+
      (door?(p.clearsDoor?'能让出':'仍挡住')+side+'。':'');
  }
  function update() {
    const value=angle.valueAsNumber;
    if (!Number.isInteger(value)||value<0||value>359) return notice('角度请填 0 到 359 的整数。');
    run(async()=>{
      invalidate();
      const stillHere=watch();
      const {tiles}=await api('placements',{item:part.id,angle:value});
      if (!stillHere() || !canvas.isConnected || value!==angle.valueAsNumber) return;
      choices=tiles.filter(p=>p.x!==part.x || p.y!==part.y || p.angle!==part.angle);
      const [a,b]=center(part);
      const dist=p=>Math.hypot(center(p)[0]-a,center(p)[1]-b);
      choices.sort((p,q)=>door && p.clearsDoor!==q.clearsDoor?(p.clearsDoor?-1:1):dist(p)-dist(q));
      index=0;draw();
      put.disabled=!choices.length;
      previous.disabled=next.disabled=choices.length<2;
      canvas.dataset.angle=value;
    });
  }
  canvas.onclick=e=>{
    if (put.disabled) return;
    const x=e.offsetX*canvas.width/canvas.clientWidth,z=e.offsetY*canvas.height/canvas.clientHeight;
    let min=size*.78;
    for(const [i,p] of choices.entries()) {
      const [a,b]=center(p),dist=Math.hypot(a-x,b-z);
      if (dist<min) {index=i;min=dist;}
    }
    draw();
  };
  const controls=group(previous,next,put);
  const edit=group(angle,places);edit.className='angle';
  const hint=(light?'蓝色光圈是'+light.name+'的位置。':'')+(door?'虚线框是'+side+'。':'');
  modal('搬动'+part.name,label,edit,canvas,line('上北下南。小点可以摆放，金点是正面，白点是你。'+hint+
    '点选位置，或在图上按左右键切换。','meta'),status,controls);
  update();
}
