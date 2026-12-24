import {mapPortrait} from './visitors.js';
import {artOf} from './characters/catalog.js';

export const depthChapters={
  character:'角色与修习',forge:'锻造与调剂',delve:'永夜秘境',
  commissions:'委托与斗坑',enterprise:'产业与声名',retinue:'同伴与战术',
};

const skills={
  sword:'剑术',sabre:'军刀',axe:'斧术',hammer:'战锤',spear:'长枪',melee:'近战',brawl:'搏斗',knife:'短刀',dagger:'匕首',fencing:'击剑',
  rifle:'步枪',pistol:'手枪',revolver:'转轮手枪',nailer:'钉枪',artillery:'火炮',firearm:'火器',shotgun:'霰弹枪',
  bow:'长弓',archery:'箭术',shooting:'射击',guard:'守护',shield:'盾术',dodge:'闪避',endurance:'耐力',
  metallurgy:'冶金',gunsmith:'枪匠',tailoring:'裁缝',perfume:'调香',chemist:'调剂',toxicology:'毒理',cooking:'料理',
  mechanical_precision:'精密机械',engineering:'工程',smith:'锻造',craft:'手艺',repair:'修理',carpentry:'木匠',woodcraft:'木工',
  farming:'耕种',breeding:'繁育',ranch:'畜牧',sleight:'巧手',riding:'骑术',stealth:'潜行',tracking:'追踪',survey:'测绘',
  cartography:'制图',navigation:'航海',survival:'求生',mining:'采矿',salvage:'打捞',fishing:'垂钓',herbalism:'草药',gathering:'采集',
  sorcery:'魔法',law:'律法',literacy:'识字',occult:'秘学',ritual:'仪式',research:'研究',religion:'神学',anatomy:'解剖',
  appraisal:'鉴定',antiques:'古物',investigation:'调查',archaeology:'考古',medicine:'医术',nursing:'护理',trade:'交易',
  performance:'演出',negotiation:'谈判',singing:'歌唱',persuasion:'说服',leadership:'统率',management:'经营',commerce:'商学',
};
const words={
  arena:'斗坑',temple:'教堂或神殿',notary:'公证所',workshop:'白炉工坊',inn:'旅舍',school:'学院',
  hospital:'医馆',sanatorium:'静养院',shop_arms:'武器店',jobboard:'招工板',tavern:'酒馆',post:'邮局',farm:'农场',
  station:'车站',library:'图书馆',theater:'剧院',salon:'沙龙',casino:'赌场',weapon:'武器',armor:'护甲',ammo:'弹药',
  mode:'修习方式',zhan:'封盏',days:'天数',kind:'岗位',soup:'汤品',roast:'烤肉',medicinal:'药膳',liquor:'酒',cured:'腌制品',pastry:'糕点',
  coldResist:'御寒',heatResist:'耐火',darkRelief:'永夜理智减损',hit:'命中',stamina:'体力上限',
  ...skills,might:'筋力',vigor:'体魄',finesse:'灵巧',acuity:'感知',resolve:'心志',presence:'风仪',
  combat:'搏杀',knowledge:'学识',social:'交际',travel:'行旅',pc:'旅人',none:'卸下',self:'自己',any:'任一同伴',
  skill:'技能',actor:'修习者',keeper:'店长',uid:'装备',holder:'装备给',material:'材料',fragment:'铭片',donor:'供体',
  role:'战术预设',learn:'学习',temper:'温养',pay:'支付',coins:'本地币',attr:'属性',replace:'覆盖序号',target:'目标',
  blessed:'祝圣',tainted:'污秽',plain:'无印',hold:'待命',raise_lamp:'举灯',reload:'装填',attack:'近战',shoot:'射击',
  retreat:'后撤',protect:'掩护',bandage:'包扎',call_name:'喊名字',feed_hot:'喂热食',throw_vial:'投瓶',
  nearest:'最近',weakest:'最弱',strongest:'最强',inspect:'盘查',detain:'扣押',pass:'放行',normal:'平常',
  hall:'大厅',room:'侧室',deadend:'尽头',boss:'首领室',cache:'遗藏',stair:'阶梯',solo:'个人',ward:'驯伴',
};
const values=object=>Object.values(object??{}).filter(x=>x!=null);
const list=value=>Array.isArray(value)?value:[];
const unique=items=>[...new Set(items)];
const pct=n=>Number.isFinite(n)?Number((n*100).toFixed(2))+'%':'—';
const num=n=>Number.isFinite(n)?Number(n.toFixed(2)):'—';
const due=t=>Number.isFinite(t)?'第 '+(Math.floor(t/48)+1)+' 日 · 第 '+t+' 段':'—';
const join=parts=>parts.filter(x=>x!=null&&x!=='').join(' · ');
export function skillOptions(catalog={},name=String) {
  const rows=values(catalog.skillGroups);
  return (rows.length?rows:Object.keys(skills).map(id=>({id}))).map(({id,name:label})=>({
    id,name:label??skills[id]??name(id),
  }));
}

const groups={
  character:'train absorb feat purge choose_mark shed_mark',
  forge:'forge salvage_gear bless cleanse cook brew throw_vial',
  delve:'delve deepen defuse set_trap gather',
  commissions:'commission arena',enterprise:'shop workshop exhibit farm ranch revive tax fine penance',retinue:'retinue',
};
const byOp=new Map(Object.entries(groups).flatMap(([key,ops])=>ops.split(' ').map(op=>[op,key])));
export function depthKey(o) {
  if(o.op==='use_item') {
    if(/^itm\.(remnant\.|molt$|temper_slip$|bell_of_pact$)/.test(o.item)) return 'character';
    if(['itm.delve_map','itm.return_flare'].includes(o.item)) return 'delve';
    if(['itm.remat_any','itm.remat_common','itm.calibrator','itm.engrave_pen'].includes(o.item)) return 'forge';
  }
  if(o.uid&&['appraise','equip'].includes(o.op)) return 'forge';
  return byOp.get(o.op);
}
const opKey=op=>JSON.stringify(Object.keys(op).sort().map(key=>[key,op[key]]));
export function depthMenu(game,menu) {
  const panels=game.depthView?.panels;
  if(!panels) return menu;
  // 地图全菜单保留原有操作编号，合并未进入聊天摘要的操作与预览。
  const seen=new Map(menu.map((entry,i)=>[opKey(entry.op),i])),out=menu.slice();
  for(const key of Object.keys(depthChapters)) for(const entry of list(panels[key])) {
    if(!entry?.op?.op) continue;
    const code=opKey(entry.op),index=seen.get(code)??out.length;
    out[index]={...out[index],...entry,depthChapter:key};
    seen.set(code,index);
  }
  return out;
}

function model(v) {
  if(v.depthModel) return v.depthModel;
  const view=v.game?.depthView??{},s=v.s??v.game?.statData??{},pc=s.pc??{},pack=s.pack??{},time=s.time??{};
  const summary={...s.depth,...view.summary},assets=view.assets??{},catalog=view.catalog??{};
  const names=new Map(Object.entries({...words,...view.names}));
  for(const bucket of values(catalog)) for(const def of values(bucket)) {
    if(def?.name) names.set(def.id,def.name);
    for(const rank of list(def?.ranks)) if(rank?.name) names.set(rank.id,rank.name);
  }
  const members=new Map();
  const retinue=summary.retinue??{};
  for(const row of [...list(s.party),...values(view.members),...values(retinue.members??retinue)]) {
    if(!row?.id) continue;
    members.set(row.id,{...members.get(row.id),...row});
    if(row.name) names.set(row.id,row.name);
  }
  const name=id=>id==null?'':names.get(id)??v.name?.(id)??String(id);
  // 鉴定以前只呈现投影揭示的材质与铭文，完整实例供比对槽位和磨损。
  const instances=new Map();
  for(const g of values(view.gear)) {
    const mat=g.known?.material?name(g.material):'？';
    const quality=g.known?.quality?g.quality:'？';
    instances.set(g.uid,{...g,quality,name:(g.known?.quality&&g.name||mat+name(g.base))+' +'+g.temper,
      seal:g.sealKnown||g.holder||g.insight===100?g.seal:'？',
      affixes:list(g.affixes).map(x=>x.known?name(x.id)+' '+(g.insight===100?x.power:'？'):'？')});
  }
  for(const g of values(pack.gear)) instances.set(g.uid,{...instances.get(g.uid),...g});
  // 还没操作过的武器没有实例，用菜单提供的 uid 对应行囊记录。
  const options=v.menu?.find(e=>e.op.op==='equip'&&e.fields?.uid)?.fields?.uid;
  for(const uid of list(options)) if(!instances.has(uid)) {
    const w=list(pack.weapons).find(x=>x.uid===uid||x.id===uid||uid.startsWith(x.id+'.'));
    if(w) instances.set(uid,{uid,slot:'weapon',base:w.id,name:name(w.id),quality:'待鉴定',seal:'？',
      holder:v.s1?.arms?.weapon===uid?'pc':null,wear:v.s1?.arms?.wear?.[w.id]??0,insight:0,untouched:true});
  }
  const gear=[...instances.values()];
  for(const [i,g] of gear.entries()) names.set(g.uid,join(['第 '+(i+1)+' 件',g.name??name(g.base)]));
  const actor=view.actors?.pc??pc;
  v.depthModel={view,s,pc,pack,time,summary,assets,catalog,name,gear,actor,members,retinue};
  return v.depthModel;
}

function describe(result,name) {
  const p=result?.preview??result;
  const detail=result?.detail?.trim?.();
  if(typeof p==='string') return detail||p;
  const c=p?.cost??{};
  // 只有结构化试算时，地点用名称，数量保留数值和差额。
  const requirement=n=>{
    if(typeof n.have==='number'&&typeof n.want==='number')
      return n.what+(/还差|现有/.test(n.what)?'':'（已有 '+n.have+' / 需要 '+n.want+'）');
    const have=String(name(n.have)),want=String(name(n.want));
    return n.what+'（当前'+have+(n.what.includes(want)?'':'，需要'+want)+'）';
  };
  const terms=[
    ...list(p?.needs).map(requirement),
    c.li&&c.li+' 厘',c.ticks&&c.ticks+' 段',c.stamina&&'体力 −'+c.stamina,c.sanity&&'理智 −'+c.sanity,
    ...Object.entries({...c.coins,...c.items}).map(([id,n])=>name(id)+' ×'+n),
    ...list(p?.gain),p?.next,
  ].filter(Boolean);
  const text=detail||join(terms);
  if(!text&&p?.ok==null) return '';
  return join([text||(p.ok?'可办理':'当前无法办理'),
    p.chance!=null&&!/成功率|概率/.test(text)?'成功率 '+pct(p.chance):'',
    p.tier===2&&!text.includes('确认')?'提交后需确认':'']);
}

let previewId=0;
// 预览与提交共用一次参数读取。拒绝原因照常显示，裁决交给 world_op。
function previewControl(v,form,entry,read) {
  const {line,node,send,api}=v,{name}=model(v);
  const detail=line('','meta depth-preview'),submit=node('button',entry.label);
  let revision=0,timer;
  detail.style.whiteSpace='pre-line';
  detail.style.overflowWrap='anywhere';
  detail.id='depth-detail-'+(++previewId);
  submit.setAttribute('aria-describedby',detail.id);
  detail.setAttribute('aria-live','polite');
  submit.type='submit';
  form.noValidate=true;
  form.dataset.op=entry.op.op;
  if(entry.id) form.dataset.act=entry.id;
  if(entry.op.action) form.dataset.action=entry.op.action;
  if(entry.module) form.dataset.module=entry.module;
  function show(result) {
    const text=describe(result,name);
    // 办不成时只点亮缘由那一行，其余条款照常阅读。
    const [first,...rest]=text.split('\n');
    detail.replaceChildren((result?.preview??result)?.ok===false?node('span',first,'warn'):first,rest.length?'\n'+rest.join('\n'):'');
    submit.title=text;
    return text;
  }
  const quote=(delay=0)=>{
    const id=++revision;
    clearTimeout(timer);
    const depthOp=read();
    if(opKey(depthOp)===opKey(entry.op)&&show(entry)) return;
    show({detail:'正在核对用料、时间与结果…'});
    timer=setTimeout(async()=>{
      if(!form.isConnected) return;
      // 未展开的折页等到操作可见时再取预览，避免给整本名册逐人发请求。
      const closed=form.closest('details:not([open])');
      if(closed) {
        closed.addEventListener('toggle',()=>{
          if(form.isConnected&&revision===id) quote();
        },{once:true});
        return;
      }
      let result;
      try {result=await api('depthPreview',{depthOp});} catch { /* 取不到预览仍可提交，由账本核对。 */ }
      if(form.isConnected&&id===revision&&!show(result)) show({detail:'未取得预览，提交时由账本核对。'});
    },delay);
  };
  form.append(submit,detail);
  form.oninput=()=>quote(150);
  form.onchange=()=>quote();
  form.onsubmit=e=>{
    e.preventDefault();
    if(form.isConnected) send(read(),entry.label,false,detail.textContent);
  };
  quote();
  return quote;
}

function selectField(v,title,key,options,initial,format=model(v).name) {
  const field=v.node('label',title),select=v.node('select');
  select.name=key;
  for(const id of options) select.add(new Option(format(id),String(id)));
  if(initial!=null) select.value=String(initial);
  field.append(select);
  return {field,select};
}
function editorFields(v,entry) {
  const {actor,catalog,pack,members}=model(v),{op}=entry;
  const fields={...entry.fields};
  if(op.op==='train'||op.op==='absorb'||fields.skill) {
    const ids=skillOptions(catalog).map(x=>x.id);
    if(!op.attr) fields.skill=unique([op.skill,...Object.keys(actor.skills??{}),...ids].filter(Boolean));
    fields.actor=['pc',...members.keys()];
  }
  if(op.op==='throw_vial') {
    const f=v.s1?.combat,targets=[...list(f?.foes).map(x=>x.id),...list(f?.board).map(x=>x.id)];
    if(targets.length) fields.target=['',...targets];
  }
  if(op.action==='inscribe') {
    const shards=list(pack.items).filter(x=>x.id.startsWith('frag.')).map(x=>x.id);
    fields.fragment=unique([...shards,op.fragment].filter(Boolean));
  }
  return fields;
}
export function depthAction(v,entry) {
  const form=v.node('form',null,'order-form depth-order'),{name}=model(v);
  const inputs=[],{op}=entry;
  for(const [key,hint] of Object.entries(editorFields(v,entry))) {
    if(['__proto__','constructor','prototype','op','confirmed'].includes(key)) continue;
    let control;
    if(Array.isArray(hint)&&hint.length) {
      const format=id=>key==='target'&&id===''?'请选择目标':key==='target'&&typeof id==='number'?'战斗格 '+id:key==='days'?id+' 天':name(id);
      const initial=op[key]??(key==='actor'?'pc':hint[0]);
      const {field,select}=selectField(v,name(key),key,hint,initial,format);
      form.append(field);
      control=select;
    } else {
      const field=v.node('label',typeof hint==='string'?hint:name(key));
      control=v.node('input');control.name=key;
      if(typeof op[key]==='number'||['n','pf','affix','replace'].includes(key)) {
        control.type='number';control.step='any';control.inputMode='decimal';
      }
      control.value=op[key]??'';
      field.append(control);form.append(field);
    }
    inputs.push({key,control,hint});
  }
  previewControl(v,form,entry,()=>{
    const result={...op};
    delete result.confirmed;
    for(const {key,control,hint} of inputs) {
      if(Array.isArray(hint)&&hint.length) {
        const value=hint[control.selectedIndex];
        if(value==null||op[key]==null&&(value===''||(key==='actor'&&value==='pc')||(key==='pay'&&value==='zhan'))) continue;
        result[key]=value;
      } else {
        const raw=control.value.trim();
        if(raw) result[key]=control.type==='number'?Number(raw):raw;
        else delete result[key];
      }
    }
    return result;
  });
  return form;
}

// 每条操作只排一次。扩展包新增的动作保留在本页末尾，仍走相同的预览和提交。
export function depthPanel(v,key) {
  const {node,line,details}=v,data=model(v);
  const root=node('div',null,'depth-ledger');
  root.dataset.depth=key;
  const rows=new Set(v.menu.filter(e=>(depthKey(e.op)??e.depthChapter)===key));
  if(!data.view.panels) for(const e of v.menu) {
    if(key==='delve'&&['plant','unplant'].includes(e.op.op)||
      key==='forge'&&e.op.op==='eat'&&/^(dish|vial)\./.test(e.op.item)) rows.add(e);
  }
  const page=(title,open=false,host=root)=>{
    const d=details(title,open);
    host.append(d);
    return d;
  };
  const note=(host,text,cls='meta')=>host.append(line(text,cls));
  const take=(host,match)=>{
    const box=node('div',null,'orders');
    for(const row of rows) if(match(row.op,row)) {
      box.append(depthAction(v,row));
      rows.delete(row);
    }
    if(box.childElementCount) host.append(box);
    return box.childElementCount;
  };
  function progress(host,label,value,max,caption) {
    const row=node('div',null,'ledger-meter'),bar=node('progress');
    bar.max=max;bar.value=value;
    bar.setAttribute('aria-label',label);
    row.append(node('span',label),node('small',caption??value+' / '+max),bar);
    host.append(row);
  }
  const book={...v,...data,root,page,note,take,progress,rows,v};
  const panels={character:characterPage,forge:forgePage,delve:delvePage,commissions:commissionsPage,
    enterprise:enterprisePage,retinue:retinuePage};
  panels[key](book);
  if(rows.size) take(page('其他行动 · '+rows.size),()=>true);
  return root;
}

function characterPage(b) {
  const {root,actor:a,pc,name,catalog,time,assets,note,take,page,progress,v,button,profile}=b;
  const day=time.almanac??{},affinity=list(a.affinity??b.view.affinity??pc.affinity);
  root.append(button('旅人与外观',profile,{profile:'traveler'},'depth-profile'));
  note(root,join([day.label??(day.today?'今日宜'+name(day.today):'今日日课待定'),
    day.tomorrow?'明日宜'+name(day.tomorrow):'明日日课待定']),'ledger-callout');
  if(day.week) note(root,'未来七日　'+list(day.week).map(name).join('、'));
  if(affinity.length) note(root,'亲和　'+affinity.map(name).join('、'));
  const stats=page('属性与火候',true);
  const group=(levels,heats,prog,attr=false)=>{
    const grid=b.node('div',null,'practice-ledger');
    const keys=unique([...Object.keys(levels??{}),...Object.keys(heats??{}),...Object.keys(prog??{})]);
    for(const k of keys) {
      const heat=heats?.[k],xp=prog?.[k];
      const label=join([name(k),attr?levels?.[k]??'—':(levels?.[k]??0)+' 级']);
      const row=b.node('div');
      progress(row,label,heat??0,200,heat==null?'—':heat+'%');
      note(row,'进度 '+(xp??0)+'/100'+(affinity.includes(k)?' · 亲和':''));
      grid.append(row);
    }
    if(keys.length) stats.append(grid);
  };
  note(stats,'金条为火候，影响每次修习所得。进度每满 100 升一级。');
  group(a.attrs,a.attrTemper,a.attrProg,true);
  stats.append(b.heading('技能'));
  group(a.skills,a.temper,a.prog);
  if(!Object.keys(a.skills??{}).length) note(stats,'向训练师学艺，或在行动中积累熟练。');
  const training=page('训练、吸魂与蜕壳');
  take(training,o=>o.op==='train'||o.op==='absorb'||o.op==='use_item');
  const attrs=Object.keys(a.attrs??{});
  if(attrs.length) training.append(depthAction(v,{label:'吸魂温养属性',op:{op:'absorb',attr:attrs[0]},fields:{attr:attrs}}));
  if(!list(b.pack.items).some(x=>x.id==='itm.molt')) note(training,'取得蜕壳后，可在此重修一项技能。');
  const ready=list(a.pendingFeats),queue=list(a.queue??a.featQueue),known=list(a.feats);
  const feats=page('心得 · 余 '+(a.featPoints??0)+' 点',true);
  note(feats,'可领悟　'+(ready.map(name).join('、')||'暂无'),'gold');
  note(feats,'队列　'+(queue.map(name).join(' → ')||'尚未排队'));
  note(feats,'已领悟　'+(known.map(name).join('、')||'暂无'));
  take(feats,o=>o.op==='feat'&&(ready.includes(o.id)||queue.includes(o.id)));
  const other=page('查阅其余心得与条件',false,feats);
  take(other,o=>o.op==='feat');
  const n=pc.nightmark??assets.nightmark??{};
  const marks=page('夜蚀与夜痕'+(n.heir?' · 夜嗣':''),true);
  progress(marks,'夜蚀',n.value??0,100);
  for(const id of list(n.marks)) {
    const def=values(catalog.nightmarks).find(d=>d.id===id);
    note(marks,join([name(id),def?.good,def?.bad,list(n.removable).includes(id)?'可剥离':'']),'gold');
  }
  for(const x of list(n.offers)) note(marks,'待选　'+(x.detail??x.choices?.map(name)??[]).join(' / '));
  take(marks,()=>true);
}

function comparison(b,host) {
  const {v,node,note,name,gear}=b;
  if(!gear.length) return note(host,'取得或鉴定装备后，可在此对照两件实物。');
  const grid=node('div',null,'ledger-pair'),ids=gear.map(g=>g.uid);
  for(let side=0;side<2;side++) {
    const column=node('div'),body=node('div');
    const {field,select}=selectField(v,side?'对照装备':'锻造对象',side?'compare':'focusGear',ids,ids[side]??ids[0]);
    const render=()=>{
      const g=gear[select.selectedIndex];
      body.replaceChildren();
      note(body,join([name(g.slot),name(g.quality),name(g.seal)]),'gold');
      note(body,join([g.holder?name(g.holder):'未装备','磨损 '+num(g.wear),'鉴定 '+num(g.insight)+'%']));
      for(const [i,x] of list(g.affixes).entries()) note(body,i+'　'+x);
      if(!g.affixes?.length) note(body,g.untouched?'尚未鉴定':'无铭文');
    };
    select.onchange=()=>{
      render();
      const key=side?'donor':'uid';
      for(const field of b.root.querySelectorAll('form select[name="'+key+'"]')) {
        if([...field.options].some(x=>x.value===select.value)) {
          field.value=select.value;
          field.dispatchEvent(new Event('change',{bubbles:true}));
        }
      }
    };
    render();column.append(field,body);grid.append(column);
  }
  host.append(grid);
}

function forgePage(b) {
  const {take,page,note,pc,name,pack}=b;
  const bench=page('装备对照',true);
  comparison(b,bench);
  take(bench,o=>o.op==='equip');
  const work=page('锻造五法 · 改材、刻铭、回火、校直、合铸');
  note(work,'对照装备也用作合铸供体。铭文序号从 0 起算，覆盖栏可留空。');
  if(!take(work,o=>o.op==='forge')) note(work,'取得装备后可查各法所需材料和工坊。');
  const altar=page('鉴定、拆解、祝圣与除秽');
  if(!take(altar,o=>['appraise','salvage_gear','bless','cleanse','use_item'].includes(o.op))) note(altar,'行囊里还没有可处理的装备。');
  const dinner=page('随身餐食与药剂',true);
  for(const effect of list(pc.meals??b.assets.cookery?.buffs)) {
    note(dinner,join([name(effect.item??effect.id??effect.category),Object.entries(effect.mods??{}).map(([id,n])=>name(id)+' '+n).join('、'),'持续至'+due(effect.until)]));
  }
  const stores=list(pack.items).filter(i=>/^(dish|vial)\./.test(i.id));
  if(stores.length) note(dinner,stores.map(i=>name(i.id)+' ×'+i.n+(i.q!=null?'（品质 '+i.q+'）':'')).join('、'));
  if(!take(dinner,o=>o.op==='eat'||o.op==='throw_vial')) note(dinner,'制成可食用的料理或药剂后在此使用。交战时可选敌人或战斗格投掷。');
  for(const [op,label] of [['cook','炉边料理'],['brew','调剂台']]) {
    const group=page(label);
    if(!take(group,o=>o.op===op)) note(group,'收起武器后再查看制作配方。');
  }
}

function delvePage(b) {
  const {view,summary,assets,time,root,name,note,page,take,progress,catalog,button,open}=b;
  const d=summary.delve??{},active=view.active,plan=active?.plan,book=assets.delveBook;
  const tide=active?.tide??d.tide??time.tide;
  note(root,join([tide==null?'':tide?'夜潮涌动':'夜潮已退','最深通关暗龄 '+(d.deepestClear??0),name(d.event)]),'ledger-callout');
  if(active||d.floor!=null) {
    const current=values(view.sites).find(x=>x.id===(active?.id??d.id));
    const floor=active?.floor??d.floor,total=d.of??current?.floors;
    const here=page(join([current?.name??d.biome??'秘境','第 '+floor+' 层'+(total?' / '+total:'')]),true);
    const room=plan?.rooms?.find(x=>x.id===active.room),law=plan?.law??d.law;
    note(here,join([name(plan?.biome??d.biome),'暗龄 '+(plan?.darkAge??d.darkAge??'—'),active?.deepened||d.deepened?'已深化':'未深化',
      plan?.anchored||list(d.anchored).includes(floor)?'本层已插灯':'本层未固定']),'gold');
    note(here,'插灯层　'+(list(d.anchored).join('、')||Object.keys(current?.anchored??{}).join('、')||'暂无'));
    if(law) note(here,join([name(law),values(catalog.laws).find(x=>x.id===law)?.detail]),'warn');
    if(room) note(here,join([name(room.kind),'第 '+(plan.rooms.indexOf(room)+1)+' 室','相邻 '+list(room.links).length+' 室',active.cleared?'已清理':'']));
    take(here,o=>o.op==='delve'||o.op==='plant'||o.op==='unplant'||o.item==='itm.return_flare');
  } else {
    const sites=values(view.sites);
    if(!sites.length) note(root,'前往城外勘查入口，随身的秘境图也可以在此查阅。');
    for(const [i,x] of sites.entries()) {
      const card=page(join([x.name,'暗龄 '+x.darkAge,x.floors+' 层']),i===0);
      const biome=values(catalog.biomes).find(y=>y.id===x.biome);
      note(card,join([name(x.biome),biome?.hazard,x.landmark?'地标':'游移入口',x.deepened?'已深化':'未深化']),'gold');
      note(card,'插灯层　'+(Object.keys(x.anchored??{}).join('、')||'暂无'));
      take(card,o=>o.id===x.id);
    }
  }
  if([...b.rows].some(e=>['delve','deepen','use_item','plant','unplant'].includes(e.op.op)))
    take(page('入口与界灯',true),o=>['delve','deepen','use_item','plant','unplant'].includes(o.op));
  const wild=page('采集与陷阱',!!active);
  if(!take(wild,o=>o.op==='gather')) note(wild,'到达采集点后可查收获、工具与剩余次数。');
  take(wild,o=>o.op==='defuse'||o.op==='set_trap');
  wild.append(button('查看化石与复育',()=>open('enterprise')));
  const seals=page('行迹簿 · '+(d.stamps??0)+' / 7 印',true);
  const icons=b.node('div',null,'stamp-track');
  for(let i=0;i<7;i++) icons.append(b.node('i',null,i<d.stamps?'stamped':''));
  icons.setAttribute('aria-hidden','true');seals.append(icons);
  note(seals,'五门日课各积 200 基础熟练，各得一印。通关秘境、累计睡眠三次各得一印。集齐后可寻遗藏室。');
  if(book) {
    for(const g of values(catalog.almanacGroups)) progress(seals,g.name,book.base?.[g.id]??0,200);
    progress(seals,'睡眠',book.sleeps??0,3);
    note(seals,book.cleared?'已获通关印':'尚缺通关印');
  }
}

function commissionsPage(b) {
  const {summary,root,view,note,name,progress,page,catalog,take,assets}=b;
  const ledger=summary.commissions??{},active=list(ledger.active??ledger);
  const orders=values(assets.commissions?.orders).filter(o=>o.settledAt==null);
  const arena=summary.arena??assets.arena??{};
  note(root,'在办 '+active.length+' 份 · 当地可接 '+values(view.board).length+' 份','ledger-callout');
  const pit=page('斗坑 · 个人 '+(arena.solo??0)+' 胜 / 驯伴 '+(arena.ward??0)+' 胜',true);
  if(arena.active) note(pit,'进行中　'+name(arena.active.line??arena.active)+'赛','gold');
  if(arena.next) note(pit,'下一里程碑　'+arena.next,'gold');
  else for(const line of ['solo','ward']) {
    const next=values(catalog.arenaMilestones).filter(x=>x.line===line&&x.wins>(arena[line]??0)).sort((a,b)=>a.wins-b.wins)[0];
    if(next) note(pit,name(line)+' '+next.wins+' 胜得'+next.name);
  }
  if(!take(pit,o=>o.op==='arena')) note(pit,'到斗坑报名。两条赛线分开累计，弱敌折算胜场。');
  function post(parent,c,current) {
    const record=page(c.title??name(c.id),!!current,parent);
    const raw=orders.find(x=>x.id===c.id)??c;
    note(record,join([name(c.family),name(raw.org),raw.d!=null?'难度 '+raw.d:'',raw.pay!=null?'报酬 '+raw.pay+' 厘':'']));
    if(current) {
      if(raw.goal) progress(record,'委托进度',raw.progress,raw.goal,c.progress);
      else note(record,'进度　'+c.progress,'gold');
    }
    note(record,'期限　'+due(c.due));
    if(raw.failed) note(record,raw.failed,'warn');
    take(record,o=>o.op==='commission'&&o.id===c.id);
  }
  const jobs=page('在办委托 · '+active.length,true);
  if(!active.length) note(jobs,'招工板、酒馆和组织席位可接委托，接单前可查看风险和报酬。');
  for(const row of active) post(jobs,row,true);
  const families=values(catalog.commissionFamilies);
  const offered=values(view.board);
  const board=page('委托板 · '+(families.length||12)+' 族',true);
  for(const f of families) {
    const local=offered.filter(c=>c.family===f.id);
    const group=page(join([f.name,local.length?'可接 '+local.length+' 份':'']),!!local.length,board);
    note(group,join([f.rule,f.reward]));
    if(f.issuers) note(group,'发布处　'+f.issuers.map(name).join('、'));
    for(const c of local) post(group,c,false);
  }
  for(const c of offered) if(!families.some(f=>f.id===c.family)) post(board,c,false);
  take(board,o=>o.op==='commission');
}

function portrait(b,host,p) {
  const art=artOf(p.species)??artOf(p.art);
  if(!art) return;
  const tile=mapPortrait(b.node,{art,name:p.name??b.name(art),id:p.id??art});
  if(tile) host.append(tile);
}

function businesses(b) {
  const {page,note,name,summary,assets,time,take,progress}=b;
  const totals=summary.enterprise??{},ledger=assets.enterprise??{};
  const day=Math.floor((ledger.tick??time.tick??0)/48),shops=values(ledger.businesses);
  const store=page('铺面与专营 · '+(totals.shops??shops.filter(x=>x.shop).length)+' 家',true);
  note(store,join(['今日来客 '+(totals.customers??0),'售出 '+(totals.todaySales??0),'本季净利 '+(totals.seasonNet??0)+' 厘']),'gold');
  for(const x of shops) {
    const s=x.shop;
    if(!s) continue;
    const keeper=ledger.keepers?.[s.keeper];
    const panel=page(join([name(x.property),s.specialty?name(s.specialty):'综合经营']),true,store);
    if(s.specialty) {
      const elapsed=day-(s.since??day-10);
      progress(panel,'专营爬坡',elapsed,10,elapsed>=10?'已满 10 日':elapsed+' / 10 日');
      note(panel,'专营品类的成交系数逐日升至 1.2，其他品类为 0.8。');
    }
    note(panel,'店长 '+name(s.keeper)+' · 成交 '+s.sold+' 件 · 今日收入 '+x.income+' 厘');
    if(keeper) note(panel,join(['开单 '+keeper.days+' 日','交易 '+keeper.trade,'风仪 '+keeper.presence,...list(keeper.feats).map(name)]));
    for(const i of list(s.stock)) note(panel,name(i.item)+' ×'+i.n+'　价系 '+i.pf);
  }
  if(!shops.length) for(const [property,keeper,days,sold,income,debt,queue] of list(totals.staff)) {
    note(store,join([name(property),name(keeper),(days??0)+' 日','累计售出 '+(sold??0),
      '收入 '+income+' 厘','维护欠费 '+debt+' 厘','排单 '+(queue??0)]));
  }
  if(!take(store,o=>o.op==='shop')&&!totals.shops) note(store,'在自有房产设置铺面，指定店长，从仓储上架货物。');
  const workshop=page('白炉作坊 · 排单与维护');
  for(const x of shops) if(x.workshop) {
    const w=x.workshop;
    note(workshop,join([name(x.property),'补算截止 '+due(w.deadline),'欠费 '+x.debt+' 厘']),'gold');
    for(const [i,q] of list(w.queue).entries()) {
      note(workshop,join(['第 '+(i+1)+' 批',name(q.recipe)+' · 余 '+q.quantity+' 批',(name(q.output)||'封盏')+' ×'+q.amount+' / 批']));
      if(!i) progress(workshop,'当前工时',w.progress,q.ticks);
      else note(workshop,'需 '+q.ticks+' 段');
    }
    if(!w.queue?.length) note(workshop,'尚未排单。');
  }
  if(!take(workshop,o=>o.op==='workshop')) note(workshop,'在房产安装白炉作坊后排单。回访可续补算期限。');
  const museum=page('陈列馆 · 独特等级 '+(totals.unique??0));
  note(museum,'日收入 '+num(totals.gallery??0)+' 厘。同馆同种展品从第二件起，每件收益再减半。');
  for(const x of shops) {
    const seen=new Map();
    for(const [slot,item] of Object.entries(x.exhibits??{})) {
      const n=seen.get(item.item)??0;
      seen.set(item.item,n+1);
      note(museum,join([name(x.property),slot.replace(/^slot\.(\d+)$/,'第 $1 格'),name(item.item),n?'重复 '+n+' 次':'首件','收益 '+pct(.5**n)]));
    }
  }
  if(!take(museum,o=>o.op==='exhibit')) note(museum,'设置陈列馆后可陈列标本、拓片、已鉴定遗物和名作。');
}
function homestead(b) {
  const {page,note,name,summary,assets,take,catalog}=b;
  const farm=assets.husbandry??{},counts=summary.husbandry??{},specimens=summary.gathering??{};
  const plots=page('菜圃与温室');
  const seen=new Set();
  for(const [id,crop,stage,left] of list(counts.plots)) {
    const field=farm.plots?.[id];
    seen.add(id);
    note(plots,join([name(id),name(crop)||'空地',stage,left!=null?'本期余 '+left+' 日':'',
      field?.until?'租至'+due(field.until):'']));
  }
  for(const f of values(farm.plots)) if(!seen.has(f.id)) {
    const p=f.plant;
    note(plots,join([name(f.id),name(p?.crop)||'空地',p?.wilted?'枯萎':['播种','生根','抽芽','结实','可收'][p?.stage],
      p?.left!=null?'本期余 '+p.left+' 日':'']));
  }
  if(!take(plots,o=>o.op==='farm')) note(plots,'奥尔登可租季田，也可为房产增设菜圃。');
  const pens=page('畜栏与堆肥');
  for(const [id,p] of Object.entries(farm.pens??{})) {
    const pen=page(join([name(id),list(p.animals).length+' / '+p.cap+' 头']),true,pens);
    note(pen,'待收产物 '+list(p.products).length+' 份 · 粪料 '+p.manure);
    for(const [i,a] of list(p.animals).entries()) {
      const row=b.node('div',null,'ledger-animal');
      portrait(b,row,a);
      note(row,join([name(a.species),'第 '+(i+1)+' 头',a.age+' 日龄','健康 '+num(a.health),a.breed?'繁殖':'',a.produce?'产出':'',a.isolated?'隔离':'']));
      pen.append(row);
    }
  }
  if(!values(farm.pens).length) for(const [n,cap,items,waste] of list(counts.pens))
    note(pens,n+' / '+cap+' 头 · 产物 '+items+' · 粪料 '+waste);
  for(const x of list(farm.compost)) note(pens,name(x.property)+' · 堆肥 ×'+x.n+' · '+due(x.due)+' 熟成');
  for(const [i,id] of Object.keys(farm.waiting??{}).entries()) note(pens,'待入栏　'+name(farm.waiting[id])+' · 第 '+(i+1)+' 头');
  if(!take(pens,o=>o.op==='ranch')) note(pens,'畜栏可接收复育动物。堆肥设施可处理粪料、秸秆和腐坏品。');
  const revive=page('旧纪化石 · 已复育 '+(specimens.species??0)+' 种',!!specimens.fossils?.length);
  const fossils=assets.gathering?.fossils??list(specimens.fossils).map(([id,grade])=>({id,grade}));
  note(revive,'采集时有机会发现化石。带到布莱克韦尔黑水解剖学院，选择同行或入栏。');
  for(const [i,f] of fossils.entries()) {
    const entry=page('化石 '+(i+1)+' · '+f.grade+' 级',true,revive);
    take(entry,o=>o.op==='revive'&&o.fossil===f.id);
  }
  take(revive,o=>o.op==='revive');
  const album=page('物种图录',false,revive);
  for(const x of values(catalog.reviveTable)) {
    const row=b.node('div',null,'ledger-animal');
    portrait(b,row,x);
    note(row,join([x.name,x.min===x.max?x.min+' 级':x.min+'–'+x.max+' 级',x.ability?'同行':'',x.product?'入栏':'',
      '复育 '+(assets.gathering?.album?.[x.id]??0)+' 次']));
    album.append(row);
  }
}

function enterprisePage(b) {
  const {root,page,note,summary,assets,pc,take,name,button,open}=b;
  const st=summary.standing??{},rep=assets.standing??{},balance=summary.enterprise??{};
  note(root,join(['名望 '+(pc.fame??rep.fame??0),'信誉 '+(pc.credit??rep.credit??0),st.priceMul!=null?'市价 ×'+st.priceMul:'']),'ledger-callout');
  const wanted=Object.entries(pc.wanted??rep.wanted??{});
  const law=page('分城通缉、罚金与劳役',wanted.some(([,level])=>level>0));
  for(const [city,level] of wanted) note(law,name(city)+' · 通缉 '+level+' 级 · 劳役 '+(rep.shifts?.[city]??0)+' / 2 班',level?'warn':'meta');
  if(!wanted.length) note(law,'各城未见通缉。');
  if(st.guard) note(law,'守卫　'+name(st.guard)+' · 概率 '+pct(st.chance));
  take(law,o=>o.op==='fine'||o.op==='penance');
  const tax=page('产业税单 · 应缴 '+(balance.taxDue??0)+' 厘',!!balance.taxDue);
  for(const [i,x] of list(st.bills).entries()) note(tax,join(['第 '+(i+1)+' 笔',x.li+' 厘',due(x.due)+' 到期','距通缉 '+x.untilWanted+' 季']));
  if(!take(tax,o=>o.op==='tax')&&!st.bills?.length) note(tax,'尚无应付税单。');
  businesses(b);
  homestead(b);
  root.append(button('房产与布置',()=>open('estate')));
}

const conditions={
  always:'总是',hp:'自身生命低于 %',stamina:'自身体力低于',ally:'队友生命低于 %',pcBand:'旅人理智处于',
  le:'敌距不超过',ge:'敌距不少于',ammo:'弹药耗尽',lampOilLt:'灯油少于几段',foeTag:'敌人带标签',foeCount:'敌人至少几名',
};
const moves=['attack','shoot','reload','raise_lamp','retreat','hold','guard','protect','bandage','call_name','feed_hot','throw_vial'];
const conditionType=x=>x.self??x.foeDist??Object.keys(x)[0]??'always';
function newCondition(key) {
  if(key==='hp'||key==='stamina') return {self:key,lt:key==='hp'?30:2};
  if(key==='le'||key==='ge') return {foeDist:key,n:1};
  if(key==='ally') return {ally:'any',hpLt:40};
  if(key==='pcBand') return {pcBand:['breaking','nightmare']};
  return {[key]:({ammo:0,foeTag:'',lampOilLt:4,foeCount:2})[key]??true};
}
function newMove(act) {
  if(['attack','shoot'].includes(act)) return {act,pick:'nearest'};
  if(['reload','raise_lamp','retreat','hold'].includes(act)) return {act};
  return {act,target:'pc'};
}

// 只编辑副本，整份战术一次提交。场上成员的当前行动仍由后端推演。
function tactics(b,m,host) {
  const {v,node,button,group,note,name,members,catalog}=b;
  const form=node('form',null,'order-form depth-order tactics-editor');
  const rules=node('div',null,'rule-list');
  let draft=structuredClone(list(m.tactics));
  const allies=unique(['any','pc',...members.keys()]);
  function choice(parent,label,key,options,value,update,format=name) {
    const {field,select}=selectField(v,label,key,options,value,format);
    select.oninput=()=>update(select.value);
    parent.append(field);
  }
  function input(parent,label,key,target,prop,initial,numeric=true) {
    const field=node('label',label),control=node('input');
    control.name=key;
    if(numeric) {control.type='number';control.step='any';}
    control.value=target[prop]??initial;
    control.oninput=()=>{
      if(!control.value&&numeric) delete target[prop];
      else target[prop]=numeric?Number(control.value):control.value;
    };
    field.append(control);parent.append(field);
  }
  function condition(row,rule,x,index) {
    const type=conditionType(x),part=node('div',null,'rule-condition');
    choice(part,index?'并且':'当','when',Object.keys(conditions),type,key=>{
      rule.when[index]=newCondition(key);
      refresh();
    },k=>conditions[k]);
    if(type==='pcBand') {
      const bands=node('div',null,'rule-bands');
      for(const id of ['steady','shaken','danger','breaking','nightmare']) {
        const box=node('input'),label=node('label',name(id));
        box.type='checkbox';box.checked=x.pcBand.includes(id);
        box.oninput=()=>{x.pcBand=box.checked?[...x.pcBand,id]:x.pcBand.filter(k=>k!==id);};
        label.prepend(box);bands.append(label);
      }
      part.append(bands);
    } else if(type==='ally') {
      choice(part,'队友','ally',allies,x.ally,value=>{x.ally=value;});
      input(part,'生命低于 %','hpLt',x,'hpLt',40);
    } else if(!['ammo','always'].includes(type)) {
      const prop=x.self?'lt':x.foeDist?'n':type;
      input(part,type==='foeTag'?'标签':'阈值',prop,x,prop,'',type!=='foeTag');
    }
    part.append(button('移除条件',()=>{rule.when.splice(index,1);refresh();}));
    row.append(part);
  }
  function render() {
    rules.replaceChildren();
    for(const [i,rule] of draft.entries()) {
      const row=node('fieldset',null,'tactic-rule');
      row.append(node('legend','第 '+(i+1)+' 条'));
      const order=node('div',null,'ledger-pair');
      input(order,'优先级','priority',rule,'priority',i);
      input(order,'同级权重','weight',rule,'weight',1);
      row.append(order);
      rule.when.forEach((x,j)=>condition(row,rule,x,j));
      row.append(button('添加条件',()=>{rule.when.push(newCondition('always'));refresh();}));
      const motion=node('div',null,'rule-condition');
      choice(motion,'则执行','act',moves,rule.do.act,act=>{rule.do=newMove(act);refresh();});
      const pick=rule.do.pick;
      if(pick!=null) {
        const tagged=pick.startsWith('tag:');
        choice(motion,'选敌','pick',['nearest','weakest','strongest','tag:'],tagged?'tag:':pick,
          value=>{rule.do.pick=value;refresh();},key=>key==='tag:'?'指定标签':name(key));
        if(tagged) {
          const field=node('label','敌人标签'),tag=node('input');
          tag.value=pick.slice(4);tag.name='tag';
          tag.oninput=()=>{rule.do.pick='tag:'+tag.value;};
          field.append(tag);motion.append(field);
        }
      } else if(rule.do.target!=null) {
        choice(motion,'目标','target',['self',...allies],rule.do.target,id=>{rule.do.target=id;});
      }
      row.append(motion);
      const edits=group(button('删除规则',()=>{draft.splice(i,1);refresh();}));
      if(i>0) edits.append(button('上移',()=>{draft.splice(i-1,0,...draft.splice(i,1));refresh();}));
      if(i+1<draft.length) edits.append(button('下移',()=>{draft.splice(i+1,0,...draft.splice(i,1));refresh();}));
      row.append(edits);rules.append(row);
    }
  }
  const original=()=>structuredClone(list(m.tactics));
  const presets=group();
  for(const p of values(catalog.tacticPresets)) presets.append(button('载入'+p.name,()=>{
    draft=structuredClone(list(p.rules));refresh();
  },{preset:p.id}));
  note(form,'优先级小的先执行。同条条件须全部满足，同级按权重选择。载入预设只替换草稿。');
  form.append(presets,rules,group(button('添加规则',()=>{
    draft.push({when:[{always:true}],do:{act:'hold'}});refresh();
  }),button('还原草稿',()=>{draft=original();refresh();})));
  render();
  const op={op:'retinue',member:m.id,action:'tactic'};
  const quote=previewControl(v,form,{label:'保存'+m.name+'的战术',op},()=>({...op,rules:structuredClone(draft)}));
  function refresh() {render();quote();}
  host.append(form);
}

function retinuePage(b) {
  const {v,page,root,note,button,open,members,retinue,s,gear,name,take}=b;
  const party=list(retinue.party??s.party).map(p=>p.id??p);
  note(root,'随行 '+party.length+' / '+(retinue.cap??'—')+' 人 · 在册 '+members.size+' 人','ledger-callout');
  if(!members.size) note(root,'在街上邀请同行，到酒馆或招工板签约，亦可从化石复育旧纪同伴。');
  for(const m of members.values()) {
    const entry=page(join([m.name??m.id,party.includes(m.id)?'随行':m.post?name(m.post.kind):'待命',name(m.role)]),members.size===1);
    const strip=b.node('div',null,'ledger-animal');
    portrait(b,strip,m);
    note(strip,join([m.level!=null?m.level+' 级':'',m.loyalty!=null?'忠诚 '+m.loyalty:'',m.bonded?'羁绊':'',
      m.temp?'委托护送':'',m.post?'驻守 '+name(m.post.property):'']));
    entry.append(strip);
    if(m.next) note(entry,'下一步　'+m.next,'ledger-callout');
    if(m.contract) note(entry,join([m.expired?'已到期':'合约至 '+due(m.contract.until),'日薪 '+m.contract.dailyFee+' 厘']));
    const match=o=>o.op==='retinue'&&o.member===m.id;
    take(entry,o=>match(o)&&['role','tactic'].includes(o.action));
    tactics(b,{...m,name:m.name??m.id},page('自定义战术',false,entry));
    const outfit=page('装备分配',false,entry);
    for(const item of gear.filter(x=>x.holder===m.id)) note(outfit,name(item.slot)+'　'+name(item.uid));
    for(const [slot,id] of Object.entries(m.gear??{})) if(!gear.some(g=>g.uid===id&&g.holder===m.id)) note(outfit,name(slot)+'　'+name(id));
    if(!take(outfit,o=>match(o)&&o.action==='gear')&&gear.length) {
      const ids=gear.map(g=>g.uid);
      outfit.append(depthAction(v,{label:'交给'+(m.name??m.id)+'装备',op:{op:'retinue',member:m.id,action:'gear',uid:ids[0]},fields:{uid:ids}}));
    }
    outfit.append(button('对照或卸下装备',()=>open('forge')));
    const jobs=page('岗位与合约',false,entry);
    if(!take(jobs,match)) note(jobs,m.temp?'委托护送期间随队。':'在房产安排岗位。');
  }
  const hire=page('签约雇工',!members.size);
  if(!take(hire,o=>o.action==='hire')) note(hire,'在酒馆或招工板寻找雇工。');
}
