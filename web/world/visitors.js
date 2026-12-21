import { sampleActor, drawing } from './atlas.js';
import { artOf, avatarOf, avatarPresets, characterImage, dialogueArt } from './characters/catalog.js';

// 同一格可用于名册、手册和现场。只读现有图集，没有另一个动画计时器。
export function mapPortrait(node,person,yaw=0) {
  if(person.guest || !artOf(person.art)) return;
  const {cel}=sampleActor(person.art,{id:person.id,yaw,reduced:true});
  const tile=drawing(cel);
  if(!tile) return;
  const canvas=node('canvas',null,'map-portrait');
  canvas.width=64;canvas.height=64;
  canvas.setAttribute('aria-label',person.name+'的地图精灵');
  canvas.setAttribute('role','img');
  canvas.dataset.art=cel.art;
  canvas.dataset.face=cel.face;
  canvas.style.imageRendering='pixelated';
  const pen=canvas.getContext('2d');
  pen.imageSmoothingEnabled=false;
  pen.drawImage(tile,32-Math.round(cel.foot*cel.w),60-Math.round(cel.base*cel.h));
  return canvas;
}

// 预览只在资料页里改变选中项。开局可复用同一组按钮，确认时才把键交给存档操作。
export function avatarPicker({node,button},initial,onPick) {
  const choices=node('div',null,'avatar-picker');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','旅人外观');
  Object.assign(choices.style,{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:'6px'});
  const select=key=>{
    for(const b of choices.children) {
      const selected=b.dataset.avatar===key;
      b.setAttribute('aria-pressed',String(selected));
      b.classList.toggle('primary',selected);
    }
  };
  for(const {key,label,portrait} of avatarPresets) {
    const pick=button(label,()=>{select(key);onPick(key);},{avatar:key});
    const img=node('img');
    img.alt='';
    img.decoding='async';
    img.width=56;img.height=56;
    Object.assign(img.style,{display:'block',margin:'0 auto',maxWidth:'100%',objectFit:'contain'});
    img.onerror=()=>img.remove();
    img.src=characterImage(portrait);
    pick.prepend(img);
    choices.append(pick);
  }
  select(avatarOf(initial));
  return choices;
}

export function travelerProfile(ui) {
  const {node,line,modal,button,get,changeAvatar}=ui;
  const current=avatarOf(get?.()?.statData?.pc?.avatar??artOf('player'));
  let selected=current;
  const original=(src,kind,label)=>{
    const image=node('img',null,'speaker-'+kind);
    image.alt=label;
    image.width=kind==='portrait'?96:320;
    image.style.objectFit='contain';
    image.decoding='async';
    image.onerror=()=>image.replaceWith(line(label+'暂时无法显示。','meta'));
    image.src=src;
    return image;
  };
  const profile=node('section',null,'traveler-profile');
  const confirm=changeAvatar && button('换用此外观',()=>changeAvatar(selected),{},'primary');
  function preview(key) {
    selected=key;
    const preset=avatarPresets.find(p=>p.key===key);
    const art=dialogueArt(key);
    const turns=node('div',null,'traveler-turns');
    for(let i=0;i<4;i++) {
      const view=mapPortrait(node,{art:key,id:'player',name:'旅人'},i*Math.PI/2);
      if(!view) continue;
      view.setAttribute('aria-label',['正面','右侧','背面','左侧'][i]+'的旅人');
      turns.append(view);
    }
    profile.dataset.avatar=key;
    profile.replaceChildren(original(art.portrait,'portrait','旅人头像'),
      line(preset.label+' · '+preset.description),
      turns.childElementCount?turns:line('旅人的地图精灵暂时无法显示。','meta'),
      original(art.illustration,'illustration','旅人对话立绘'));
    if(confirm) {
      confirm.disabled=key===current;
      confirm.textContent=key===current?'当前外观':'换用'+preset.label;
    }
  }
  preview(current);
  modal('旅人资料',avatarPicker(ui,current,preview),profile,...(confirm?[confirm]:[]));
}

// 名册、角色详情、对话和预览使用相同的辨认方式。实际行动保留完整编号。
export function personCode(scene={},id,otherIds=[]) {
  const ids=[...scene.party??[],...scene.targets??[],...scene.bonds??[]].map(p=>p.id);
  if(scene.job?.id) ids.push(scene.job.id);
  for(const mail of scene.mailbox??[]) ids.push(mail.who);
  ids.push(...otherIds);
  let n=4;
  while(n<id.length && ids.some(other=>other && other!==id && other.endsWith(id.slice(-n)))) n++;
  return id.slice(-n);
}
export const signature=(scene,p)=>p.name+' · '+personCode(scene,p.id);
export function participant(scene,id) {
  const key=/^(?:people\/[^/]+|travel\/(?:on|back)\/(?:comfort|rescue)|travel\/letter\/[^/]+|story\/send\/[^/]+\/[^/]+)\/([^/]+)/.exec(id)?.[1];
  return key && [...scene.party,...scene.bonds,...scene.targets].find(p=>p.id===key);
}

// 独见的影子只绘在当事人的主观画幅内。没有公共落点、碰撞体或可选中的敌人。
export function pursuit(node,line,remaining,kind='herd',words='有一团黑影在模仿你的动作。') {
  const view=node('figure',null,'private-sight');
  view.dataset.pursuit=String(remaining);
  const picture=node('canvas');
  picture.width=336;picture.height=212;picture.setAttribute('aria-hidden','true');
  const pen=picture.getContext('2d');
  const {cel:frame}=sampleActor(kind==='ray'||kind==='wing'?'wing':'herd',{id:'sight',reduced:true});
  const sprite=drawing(frame);
  if(sprite && pen) {
    pen.imageSmoothingEnabled=false;
    const scale=Math.min(275/frame.w,185/frame.h)*(remaining===2?.73:remaining?1:1.22);
    const w=frame.w*scale,h=frame.h*scale;
    const x=(picture.width-w)*.5,y=(picture.height-h)*.5;
    pen.shadowColor='#ef9379';pen.shadowBlur=18;
    pen.drawImage(sprite,x,y,w,h);
    pen.shadowBlur=0;
    pen.globalCompositeOperation='source-atop';
    pen.fillStyle='#100f1ee6';pen.fillRect(0,0,336,212);
    pen.globalCompositeOperation='source-over';
    pen.globalAlpha=.24;pen.drawImage(sprite,x,y,w,h);
    view.append(picture);
  }
  const caption=node('figcaption');
  caption.append(line('只在本人视角可见','meta'),line(words),
    line(remaining?(words.includes('还剩 ')?'':'还有 '+remaining+' 段，')+'理智恢复到 16 即可摆脱。':'救援时间已尽。下一段开始时会倒下。','warn'));
  view.append(caption);
  return view;
}

// 来客只有玩家选择的原稿、资料副本和 PNG 图进入本档。预览不调用模型，也不创建新人物。
const readFile=file=>new Promise((resolve,reject)=>{
  if (file.size>16*1024*1024) return reject(Error('guest_too_large'));
  const read=new FileReader();
  read.onload=()=>resolve(read.result.split(',')[1]);
  read.onerror=()=>reject(Error('invalid_guest'));
  read.readAsDataURL(file);
});

export function visitors(ui) {
  const {node,line,button,group,modal,run,api,notice,show,heading}=ui;
  const input=(type,accept)=>{
    const control=node('input');
    control.type=type;
    if (accept) control.accept=accept;
    return control;
  };
  const field=(title,control)=>{
    const label=node('label',title,'field-label');label.append(control);return label;
  };
  const image=(data,label)=>{
    const img=node('img',null,'portrait');img.src='data:image/png;base64,'+data;img.alt=label;return img;
  };
  const exportBook=pack=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}));
    const link=node('a');
    link.href=url;link.download='来客-'+pack.profile.name.replace(/[^\p{L}\p{N}-]/gu,'_')+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function edit(person,previous) {
    const card=input('file','.png,.json,image/png,application/json'),name=input('text');
    const story=node('textarea'),picture=input('file','.png,image/png'),piece=input('file','.png,image/png');
    const illustration=input('file','.png,image/png');
    name.title='来客的名字';
    story.rows=3;story.title='从哪里来，想往哪里去？';
    const read=button('预览资料',()=>run(async()=>{
      const file=card.files[0],images={};
      if (piece.files[0]) images.token=await readFile(piece.files[0]);
      if (picture.files[0]) images.portrait=await readFile(picture.files[0]);
      if (illustration.files[0]) images.illustration=await readFile(illustration.files[0]);
      if (!file && !person && !name.value.trim()) return notice('先选择文件，或为来客取一个名字。');
      const data=file?{file:await readFile(file)}:{draft:previous?.original??{name:name.value.trim(),description:story.value.trim()}};
      if (previous && !file) data.images={...previous.images,...images};
      else data.images=images;
      const draft=await api('guestPreview',data);
      if(previous && !file) {
        draft.profile={...previous.profile};
        if(previous.appearance) draft.source.appearance={...previous.appearance};
      }
      if(illustration.files[0]) draft.source.appearance={dialogue:'illustration'};
      preview(draft,person,open);
    }),{},'primary');
    read.id='guestPreview';
    const first=[line('选择 V2 PNG、JSON 或完整来客包。只读取人物文字和图片。','meta'),field('人物文件',card)];
    if(!person) first.push(heading('也可以直接写'),field('姓名',name),field('人物小传 · 从哪里来，想往哪里去？',story));
    else first.push(line('不选新文件会保留原稿。只补图也能继续使用同一人物编号。'));
    const open=()=>modal(person?'更新'+person.name:'带来一位来客',...first,field('补充肖像 · PNG',picture),
      field('地图棋子 · PNG',piece),field('对话立绘 · PNG',illustration),group(read));
    card.id='guestFile';name.id='guestName';picture.id='guestPicture';piece.id='guestToken';
    illustration.id='guestIllustration';
    open();
  }

  function preview({source,profile,notes},person,back) {
    const contents=[];
    const art=source.images.portrait??source.images.token;
    if (art) contents.push(image(art,profile.name));
    const useForDialogue=input('checkbox');
    if(source.images.illustration) {
      useForDialogue.id='guestUseIllustration';
      useForDialogue.checked=source.appearance?.dialogue==='illustration';
      const choice=node('label',null,'guest-dialogue-choice');
      choice.append(useForDialogue,document.createTextNode('把这张插画用作对话立绘'));
      contents.push(image(source.images.illustration,profile.name+'的插画'),choice);
    }
    for(const note of notes) contents.push(line(note,'meta'));
    contents.push(line('保留原稿。下方资料用于这个世界。调用模型时，会提供在场来客的部分背景。','meta'));
    const fields={};
    for (const [key,label,multi] of [['name','姓名',false],['origin','出身',false],['description','人物小传',true],
      ['personality','性格',true],['greeting','初次问候',true]]) {
      const control=multi?node('textarea'):input('text');
      control.value=profile[key];control.rows=3;control.id='visitor-'+key;
      fields[key]=control;
      contents.push(field(label,control));
    }
    const born=node('select'),talent=node('select');
    born.add(new Option('受理智诅咒','no'));born.add(new Option('生于永夜','yes'));born.value=profile.nightborn?'yes':'no';
    talent.add(new Option('向导 · 援护时格挡','guide'));talent.add(new Option('陪伴 · 援护时恢复体力','comfort'));talent.value=profile.talent;
    const confirm=button(person?'确认更新':'确认新建',()=>run(async()=>{
      const values=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value.trim()]));
      if (!values.name) return notice('需要一位有名字的来客。');
      if(useForDialogue.checked) source.appearance={dialogue:'illustration'};
      else delete source.appearance;
      const result=await api('guestSave',{mode:person?'update':'create',...(person?{id:person.id}:{}),actionId:crypto.randomUUID(),
        source,profile:{...values,nightborn:born.value==='yes',talent:talent.value}});
      if(!result.result.ok) return notice(ui.titleFor(result.result.reason));
      document.getElementById('sheet').close();
      await show(result);
      ui.open('people');
    }),{},'primary');
    confirm.id='guestSave';
    modal('来客预览',...contents,field('生命来源',born),field('通用能力',talent),
      line(person?'将更新这位来客的本地副本，保留同行和好感记录。':'即使同名，也会新建独立人物。','gold'),group(button('返回',back),confirm));
  }

  function inspect(person) {
    return run(async()=>{
      const snapshot=ui.get(),{scene}=snapshot;
      const name=signature(scene,person);
      const rows=[line(person.role+' · '+(person.nightborn?'夜生':'非夜生')+' · '+(person.duty||person.place),'gold')];
      const sprite=mapPortrait(node,person);
      if(sprite) rows.unshift(sprite);
      const controls=group();
      for(const o of scene.panels.flatMap(panel=>panel.options)) {
        if(participant(scene,o.action.id)?.id!==person.id) continue;
        const action=button(o.label,()=>ui.chooseAction(o),{decision:o.action.id});
        if(/\/(comfort|rescue)\//.test(o.action.id)) action.className='primary';
        controls.append(action);
      }
      const target=scene.targets.find(p=>p.id===person.id);
      if(target) controls.append(button('记下互动 · 好感 '+target.score,()=>ui.interact(target),{bond:person.id}));
      if(person.guide?.step) {
        const {step}=person.guide;
        controls.append(button(step.label,()=>ui.preview(step.action,step.label,'stay:'+person.id)));
      }
      if(ui.canWrite()) controls.append(button('在输入框写下姓名和编号',()=>ui.address(name),{addressPerson:person.id}));
      if(controls.childElementCount) rows.push(controls);
      if(person.sight && person.alive) {
        rows.push(button('翻看本人见闻',()=>witness(person),{witness:person.id},'primary'));
      } else rows.push(line('当面见到本人才能翻看个人见闻。','meta'));
      if(person.guest) {
        const {guestPack:pack}=await api('guestBook',{id:person.id});
        const art=pack.images.portrait??pack.images.token;
        if (art) rows.push(image(art,person.name));
        const {profile:p}=pack;
        for(const text of [p.origin,p.description,p.personality,p.greeting]) if(text) rows.push(line(text));
        const source=node('details',null,'archive-text');
        source.append(node('summary','查看原稿'),node('pre',JSON.stringify(pack.original,null,2)));
        const exportGuest=button('导出来客包',()=>exportBook(pack));
        rows.push(source,ui.get().scene.road || ui.get().scene.trouble?.foe?.phase==='active'?group(exportGuest):
          group(button('更新资料或补图',()=>edit(person,pack)),exportGuest,
            button('送别',()=>ui.preview({type:'guest',move:'remove',id:person.id},'送别'+name))));
      }
      if(snapshot===ui.get()) modal(name,...rows);
    });
  }
  function witness(person) {
    return run(async()=>{
      const snapshot=ui.get(),{scene}=snapshot;
      const {sight}=await api('witness',{id:person.id});
      if(snapshot!==ui.get() || sight.id!==person.id || !document.getElementById('sheet').open) return;
      const rows=[line('本人见闻 · 这里的经历只供本人回顾。','gold')];
      if(sight.mind) rows.push(line('理智 '+sight.mind.current+' / '+sight.mind.limit+' · 基础上限 '+sight.mind.base,'meta'));
      if(sight.private) rows.push(pursuit(node,line,sight.rescue,sight.shadow,sight.private));
      const help=scene.panels.flatMap(panel=>panel.options).filter(o=>
        o.action.id.endsWith('/comfort/'+person.id) || o.action.id.endsWith('/rescue/'+person.id));
      if(help.length) rows.push(group(...help.map(o=>button(o.label,()=>ui.chooseAction(o),{decision:o.action.id}))));
      const record=node('ol',null,'travel-log');
      record.dataset.observations=person.id;
      for(const {at,line:text} of sight.observations.toReversed()) {
        const entry=node('li');
        entry.append(node('small','第 '+at+' 段'),line(text));record.append(entry);
      }
      if(record.childElementCount) rows.push(heading('沿途亲历'),record);
      if(sight.history.length) rows.push(heading('行踪'),...sight.history.toReversed().map(text=>line(text,'meta')));
      if(!sight.history.length && !record.childElementCount)
        rows.push(line('还没有一起度过的旅程。','meta'));
      rows.push(group(button('回到人物详情',()=>inspect(person))));
      modal(signature(scene,person),...rows);
    });
  }
  return {edit,inspect};
}
