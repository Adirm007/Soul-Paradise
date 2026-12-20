import { companions, hasNamesake, marked as mark } from './party.js';
import { bondBook } from './bonds.js';
import { escortFor,guestPictures } from './escort.js';

const $=selector=>document.querySelector(selector);
const titles={portrait:'肖像',token:'地图棋子',illustration:'立绘'};
const messages={
  invalid_guest:'读不到人物资料。请用 V2 角色卡、来客包或手写文字。',
  invalid_png:'图片已损坏或不是 PNG，请换一张完整的 PNG。',
  guest_version:'暂时只支持 V2 角色卡和第 1 版来客包。',
  ambiguous_card:'这张图有多份 V2 卡文。请改用导出的 JSON 卡。',
  missing_card:'图片里没有 V2 卡文。普通肖像请从「肖像与文字」添加。',
  guest_too_large:'整包最多 16 MiB。单图最多 8 MiB，长边不超过 4096，总像素不超过 838 万。',
  guest_name:'请填一个 1 至 48 字的单行名字。',
  guest_text_long:'文字过长，请精简人物资料后再试。',
  request_too_large:'文件过大。请先缩小图片或压缩原卡。',
  missing_guest_file:'这份本地资料缺失。请检查游戏文件或从备份恢复。',
  guest_birth:'已经登记的人保留原来的出生类型。改为新建可使用另一种类型。',
  action_id_conflict:'这次操作已经处理过，请重新打开名单。',
};
const avatar=body=>'data:image/png;base64,'+body;

async function fileData(file,limit) {
  if (!file || file.size>limit*1024*1024) throw new Error('guest_too_large');
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(new Error('invalid_guest'));
    reader.readAsDataURL(file);
  });
}

export function guestHouse({act,modal,node,option,errors,notice,records,query,save,tell}) {
  let view;
  let escort;
  const pins=$('#guestPins');
  const pictures=guestPictures(query);
  const errorText=error=>messages[error.message] || errors[error.message] || '无法读取这份资料，请换一个文件。';
  const block=(parent,cls,tag='div')=>{
    const el=node(tag,'',parent);
    el.className=cls;
    return el;
  };
  const button=(parent,id,label,click,primary=false)=>{
    const el=option(label,click,parent);
    if (id) el.id=id;
    if (primary) el.className='gold';
    return el;
  };
  function page(title) {
    modal(title);
    const sheet=node('section','');
    sheet.id='guestSheet';
    const body=block(sheet,'guestBody');
    const status=block(sheet,'guestStatus','p');
    status.setAttribute('role','status');
    const foot=block(sheet,'guestFooter','footer');
    const current=()=>sheet.isConnected && $('#modal').open;
    async function work(line,run) {
      if (!current() || sheet.inert) return;
      sheet.inert=true;
      status.textContent=line;
      try {
        await run();
        if (current()) status.textContent='';
      } catch(error) {
        if (current()) status.textContent=errorText(error);
      } finally { sheet.inert=false; }
    }
    return {sheet,body,status,foot,current,work};
  }
  function field(parent,id,title,value,limit,rows=0) {
    const wrap=block(parent,'guestField','label');
    node('span',title,wrap);
    const input=node(rows?'textarea':'input','',wrap);
    input.id=id;
    input.value=value;
    input.maxLength=limit;
    input.autocomplete='off';
    if (rows) input.rows=rows;
    return input;
  }
  function picture(parent,data,kind) {
    const img=node('img','',parent);
    img.alt=titles[kind];
    img.dataset.art=kind;
    img.src=avatar(data);
    img.onerror=()=>{ img.remove(); };
    return img;
  }
  async function showFace(icon,guest,open=()=>true) {
    const current=()=>icon.isConnected && open();
    const art=await pictures.choose(guest,current);
    if (!art?.body || !current()) return;
    const image=picture(icon,art.body,art.kind);
    image.onload=()=>{
      icon.dataset.art=art.kind;
      icon.querySelector('b').hidden=true;
    };
  }
  function filePick(parent,id,label,accept,onpick) {
    const group=block(parent,'guestPick','label');
    node('span',label,group);
    const input=node('input','',group);
    input.type='file';
    input.accept=accept;
    input.id=id;
    input.onchange=()=>{
      const file=input.files[0];
      input.value='';
      if (file) onpick(file);
    };
    return input;
  }
  function stamp(parent,name,images) {
    parent.replaceChildren();
    const face=block(parent,'guestFace');
    node('span',Array.from(name.trim())[0]??'?',face);
    const data=images.portrait??images.illustration;
    if (data) picture(face,data,images.portrait?'portrait':'illustration');
    if (images.token) picture(parent,images.token,'token');
    node('small',images.token?'专用棋子':images.portrait?'肖像棋子':'姓名棋子',parent);
  }
  function open() {
    const ui=page('来客名单');
    const roll=block(ui.body,'guestRoll');
    roll.id='guestRoll';
    const all=view.guests;
    if (!all.length) {
      const empty=block(roll,'guestEmpty');
      const intro=block(empty,'guestIntro');
      node('small','灰港  /  食堂',intro);
      node('h3','等一个新面孔',intro);
      node('p','从角色卡导入，或自己写。确认登记后，来客会在食堂等你。',intro);
      const preview=node('img','',empty);
      preview.alt='制灯师伊沃的地图棋子';
      preview.src='/ivo.png';
      preview.onerror=()=>preview.remove();
    }
    const options=block(roll,'guestOptions');
    button(options,'guestFilePick','导入角色卡',fromCard,true);
    button(options,'guestDraftPick','肖像与文字',manual);
    button(options,'guestExample','试读伊沃',()=>ui.work('正在读取制灯师的资料…',async()=>{
      const draft=await query({op:'guestPreview',sample:true});
      if (ui.current()) edit(draft);
    }));
    node('small','支持 V2 PNG、V2 JSON 和来客包。仅在本机读取，预览不写档。',roll);
    for (const removed of [false,true]) {
      const group=all.filter(person=>!!person.removed===removed);
      if (!group.length) continue;
      node('h3',(removed?'已离开':'已登记')+'  /  '+group.length,roll);
      for (const person of group) {
        const row=button(roll,'','',()=>detail(person.id));
        row.className='guestRow';
        row.dataset.id=person.id;
        node('small',mark(person.id),row);
        node('strong',person.name,row);
        node('span',removed?'查旧档':party.where(person.id),row);
      }
    }
    node('small','同名可以分别登记，按编号区分。',ui.foot);
    button(ui.foot,'guestParty','查看同行',()=>party.open());
  }
  function fromCard() {
    const ui=page('导入角色卡');
    node('h3','选择一份本地文件',ui.body);
    node('p','有卡文的 V2 PNG、V2 JSON，或从来客名单导出的 .guest.json。整包不超过 16 MiB。',ui.body);
    filePick(ui.body,'guestFile','选择角色卡或来客包','.png,.json',file=>ui.work('正在读取文件…',async()=>{
      const fileBytes=await fileData(file,16);
      if (!ui.current()) return;
      const draft=await query({op:'guestPreview',file:fileBytes});
      if (ui.current()) edit(draft);
    }));
    node('p','只提取人物文字和图片。脚本、系统提示和世界书会被略过。请在预览时检查要保留的文字。',ui.body);
    button(ui.foot,'','返回名单',open);
    button(ui.foot,'','肖像与文字',manual);
  }
  function manual() {
    const ui=page('肖像与文字');
    const text=field(ui.body,'draftName','原名','',48);
    const desc=field(ui.body,'draftBio','人物介绍','',4000,4);
    const greeting=field(ui.body,'draftGreeting','初次见面时说的话','',2000,2);
    let portrait;
    filePick(ui.body,'draftPortrait','选择肖像 · PNG，可留空','.png',file=>{
      portrait=file;
      $('#draftFile').textContent=file.name;
    });
    node('small','没有肖像时，地图上会显示名字的首字。',ui.body).id='draftFile';
    button(ui.foot,'','返回名单',open);
    button(ui.foot,'draftPreview','预览',()=>ui.work('正在准备预览…',async()=>{
      if (!text.value.trim()) throw new Error('guest_name');
      const draft={name:text.value,description:desc.value,first_mes:greeting.value};
      const images=portrait?{portrait:await fileData(portrait,8)}:{};
      if (!ui.current()) return;
      const value=await query({op:'guestPreview',draft,images});
      if (ui.current()) edit(value);
    }),true);
    text.focus();
  }

function original(parent,data) {
    const fields={name:'原名',creator:'作者',character_version:'版本',description:'人物介绍',personality:'性格',
      scenario:'原始场景',first_mes:'开场白',alternate_greetings:'其他开场白',mes_example:'示例对白',tags:'标签'};
    const details=node('details','',parent);
    details.id='guestSource';
    const summary=node('summary','原稿　/　'+data.name,details);
    summary.id='guestOriginal';
    const list=node('dl','',details);
    for (const [key,label] of Object.entries(fields)) {
      const entry=data[key];
      if (!entry?.length) continue;
      node('dt',label,list);
      node('dd',Array.isArray(entry)?entry.join(key==='tags'?' · ':'\n\n'):entry,list);
    }
  }
  function edit({source,profile,notes=[]},existing) {
    const ui=page(existing?'编辑来客':'登记预览');
    const preview=block(ui.body,'guestPreview');
    const side=block(preview,'guestArt');
    const face=block(side,'guestStamp');
    const data={...source,images:{...source.images}};
    const form=block(preview,'guestForm');
    original(form,source.original);
    const fields=block(form,'guestPair');
    const name=field(fields,'guestName','本地名字',profile.name,48);
    const origin=field(fields,'guestOrigin','来自',profile.origin,120);
    const format=block(form,'guestPair');
    const birth=block(format,'guestField','label');
    node('span','出生类型',birth);
    const night=node('select','',birth);
    night.id='guestBirth';
    night.add(new Option('普通 · 有理智','day'));
    night.add(new Option('夜生 · 无理智条','night'));
    night.value=profile.nightborn?'night':'day';
    const talent=block(format,'guestField','label');
    node('span','通用能力',talent);
    const ability=node('select','',talent);
    ability.id='guestTalent';
    ability.add(new Option('向导','guide'));
    ability.add(new Option('安抚','comfort'));
    ability.value=profile.talent;
    const desc=field(form,'guestBio','本地介绍',profile.description,4000,3);
    const traits=field(form,'guestPersonality','性格',profile.personality,2000,2);
    const line=field(form,'guestGreeting','开场白',profile.greeting,2000,2);
    const images=block(side,'guestUploads');
    const draw=()=>stamp(face,name.value,data.images);
    name.oninput=draw;
    draw();
    for (const [key,title] of Object.entries(titles)) {
      const row=block(images,'guestUpload');
      const id='guest'+key[0].toUpperCase()+key.slice(1);
      const input=filePick(row,id,title+' PNG','.png',file=>ui.work('正在检查图片…',async()=>{
        const raw=await fileData(file,8);
        if (!ui.current()) return;
        const art=await query({op:'guestPreview',draft:{name:'图像预览'},images:{[key]:raw}});
        data.images[key]=art.source.images[key];
        updateArt();
      }));
      const clear=button(row,'','×',()=>{delete data.images[key];updateArt();});
      clear.setAttribute('aria-label','移除'+title);
      const updateArt=()=>{
        clear.hidden=!data.images[key];
        input.previousElementSibling.textContent=(clear.hidden?'添加':'换')+title;
        draw();
      };
      updateArt();
    }
    const detail=block(side,'guestHint');
    node('small','每张 PNG 最多 8 MiB。留空会使用替代形象。',detail);
    for (const note of notes) {
      if (!note.includes('棋子')) node('small',note,detail);
    }
    node('small','改动只影响本地副本。原稿不会被修改。',form);
    const decision=block(ui.foot,'guestDecision');
    const target=node('select','',decision);
    target.id='guestTarget';
    target.setAttribute('aria-label','登记方式');
    target.add(new Option('新建来客',''));
    for (const guest of view.guests.filter(g=>!g.removed)) {
      target.add(new Option('更新 '+mark(guest.id)+' · '+guest.name,guest.id));
    }
    target.value=existing?.id??'';
    const note=node('small','',decision);
    const confirm=button(ui.foot,'guestConfirm','确认新建',()=>ui.work('正在保存…',async()=>{
      const id=target.value;
      const profile={name:name.value,origin:origin.value,description:desc.value,personality:traits.value,
        greeting:line.value,nightborn:night.value==='night',talent:ability.value};
      if (!profile.name.trim()) throw new Error('guest_name');
      const result=await save({mode:id?'update':'create',...(id?{id}:{}),source:data,profile});
      if (result?.result && !result.result.ok) throw new Error(result.result.reason);
      if (!result || !ui.current()) return;
      const person=result.guests.find(g=>g.id===(id||result.steps.at(-1).action.id));
      show(person,{...data,profile:{...profile,name:person.name,origin:profile.origin.trim()},format:'soul-paradise/guest',version:1});
    }),true);
    let chosenBirth=night.value;
    night.onchange=()=>{chosenBirth=night.value;};
    target.onchange=()=>{
      const guest=view.guests.find(g=>g.id===target.value);
      night.disabled=!!guest;
      night.value=guest?(guest.nightborn?'night':'day'):chosenBirth;
      confirm.textContent=guest?'确认更新':'确认新建';
      note.textContent=guest?'替换此人的资料和图片，保留编号、出生类型和经历。':'新编号 · 同名也会保留两人。';
    };
    target.onchange();
  }

  function detail(id,at) {
    const ui=page('来客资料');
    const guest=view.guests.find(g=>g.id===id);
    ui.work('正在翻阅…',async()=>{
      const {guestPack}=await query({op:'guestBook',id,expectedVersion:at??view.state.version});
      if (ui.current()) show(guest,guestPack,at);
    });
  }
  function show(guest,pack,at) {
    const {profile,original:source,images}=pack;
    const ui=page(at===undefined?'来客资料':'第 '+at+' 步 · 来客资料');
    const info=block(ui.body,'guestPreview');
    info.id='guestDetail';
    info.dataset.id=guest.id;
    const side=block(info,'guestArt');
    stamp(block(side,'guestStamp'),profile.name,images);
    const paper=block(info,'guestPaper');
    node('small',mark(guest.id)+'　/　'+(at!==undefined?'历史资料':party.where(guest.id)),paper);
    node('h3',profile.name,paper);
    node('small',[profile.origin,profile.nightborn?'夜生':'普通',profile.talent==='guide'?'向导':'安抚'].filter(Boolean).join('  ·  '),paper);
    if (profile.greeting) node('blockquote',profile.greeting,paper);
    if (profile.description) node('p',profile.description,paper);
    if (profile.personality) node('p',profile.personality,paper);
    if (at===undefined && !guest.removed) party.quick(ui,guest.id,paper);
    original(paper,source);
    if (images.illustration) {
      const art=node('details','',paper);
      node('summary','查看立绘',art);
      picture(art,images.illustration,'illustration');
    }
    button(ui.foot,'',at!==undefined?'返回记录':'返回名单',at!==undefined?records:open);
    button(ui.foot,'guestExport','导出来客包',()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='guest-'+guest.id.slice(-6)+'.guest.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      ui.status.textContent='来客包含原稿、本地副本和图片，分享前请检查内容。';
    });
    if (at===undefined && !guest.removed && view.scene.encounter?.phase!=='active') {
      button(ui.foot,'guestRemove','移除',()=>remove(guest,pack));
      button(ui.foot,'guestEdit','编辑与补图',()=>edit({source:{original:source,images},profile},guest),true);
    }
  }
  function remove(guest,pack) {
    const ui=page('移除来客');
    node('h3',guest.name+'  '+mark(guest.id),ui.body);
    node('p','这位来客将离开当前分支。原稿、图片和旧日志仍可查看，也会随独立档带走。回到移除前的记录可以另开分支。',ui.body);
    button(ui.foot,'','取消',()=>show(guest,pack));
    button(ui.foot,'guestRemoveConfirm','确认移除',()=>ui.work('正在保存…',async()=>{
      const result=await act({type:'guest',move:'remove',id:guest.id});
      if (result?.result && !result.result.ok) throw new Error(result.result.reason);
      if (result && ui.current()) open();
    }),true);
  }
  function paint(next) {
    if (view?.saveId!==next.saveId || view.branchId!==next.branchId) {
      pictures.keep([]);
      escort=undefined;
    }
    view=next;
    pins.replaceChildren();
    const {guests,encounter}=view.scene;
    const active=encounter?.phase==='active';
    const visible=new Set(guests.map(p=>p.id));
    const here=view.guests.filter(p=>visible.has(p.id));
    const helper=here.find(p=>p.id===view.scene.escortId);
    const present=active?[]:here.filter(p=>p!==helper);
    const shown=present.slice(0,2);
    pictures.keep(helper?[helper,...shown]:shown);
    escort=escortFor(escort,helper,pictures,actor=>actor===escort);
    pins.hidden=!present.length;
    for (const person of shown) {
      const button=option('',()=>detail(person.id),pins);
      button.dataset.guest=person.id;
      button.title=person.name+' '+mark(person.id);
      button.setAttribute('aria-label','查看来客 '+button.title);
      const token=block(button,'guestToken');
      node('b',Array.from(person.name)[0],token);
      node('span',person.name,button);
      if (hasNamesake(view,person)) node('small',mark(person.id),button);
      showFace(token,person);
    }
    if (present.length>2) {
      const more=option('+'+(present.length-2),open,pins);
      more.className='guestMore';
      more.setAttribute('aria-label','另有 '+(present.length-2)+' 位来客，查看名单');
    }
    return escort;
  }
  const ui={page,node,block,button,query,act,read:()=>view,showFace};
  const bonds=bondBook({...ui,field,tell,errors,face:(...args)=>party.face(...args)});
  const party=companions({...ui,detail,guests:open,bonds});
  $('#guests').onclick=open;
  $('#party').onclick=()=>party.open();
  return {paint,open,detail,team:()=>party.open(),bonds};
}
