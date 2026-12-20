// 酒馆页面和助手脚本框同源，地图在另一本机端口。只代替酒馆接口和用户操作。
export function installTavern({greeting,title,book}) {
  const rows=[],events=new Map(),scope={keep:'原有聊天变量'},writes=[];
  let disconnected=false;
  const helper=document.getElementById('assistant').contentWindow;
  const fire=(key,id)=>{for(const listener of events.get(key)||[])listener(id);};
  const visible=row=>row.swipes[row.swipe_id];
  const draw=()=>{
    const chat=document.querySelector('#chat');
    chat.replaceChildren();
    for(const row of rows) {
      const el=document.createElement('article'),msg=document.createElement('div');
      el.className='mes';el.setAttribute('is_user',String(row.role==='user'));
      msg.className='mes_block';msg.textContent=visible(row);
      el.append(msg);chat.append(el);
    }
  };
  const append=(role,text,data={},notify=true)=>{
    const message_id=rows.length;
    rows.push({message_id,role,swipe_id:0,swipes:[text],swipes_data:[structuredClone(data)],swipes_info:[{}]});
    draw();
    if(notify) {
      fire(role==='user'?'MESSAGE_SENT':'MESSAGE_RECEIVED',message_id);
      fire(role==='user'?'USER_MESSAGE_RENDERED':'CHARACTER_MESSAGE_RENDERED',message_id);
    }
    return message_id;
  };
  append('assistant',greeting,{memo:'保留开场页'},false);
  const checkScope=opt=>{if(opt?.type!=='chat')throw Error('不是聊天变量');};
  const assign=(data,opt,replace)=>{
    checkScope(opt);
    if(replace)for(const key of Object.keys(scope))delete scope[key];
    Object.assign(scope,structuredClone(data));
    if(data.stat_data)writes.push(data.stat_data._rev);
  };
  window.SillyTavern={getContext:()=>({
    characters:[{avatar:'isolated.png',data:{extensions:{world:book},character_book:{name:book}}}],
    getWorldInfoNames:()=>[book],loadWorldInfo:async()=>({entries:{0:{constant:true}}}),
    characterId:0,getCurrentChatId:()=>title
  })};
  helper.tavern_events=new Proxy({},{get:(_,key)=>key});
  helper.eventOn=(key,listener)=>events.set(key,[...events.get(key)??[],listener]);
  helper.getVariables=opt=>{checkScope(opt);return structuredClone(scope);};
  helper.replaceVariables=(v,opt)=>assign(v,opt,true);
  helper.updateVariablesWith=(fn,opt)=>assign(fn(structuredClone(scope)),opt,true);
  helper.insertOrAssignVariables=(v,opt)=>assign(v,opt,false);
  helper.getChatMessages=id=>structuredClone(typeof id==='number'?rows.slice(id,id+1):rows);
  helper.createChatMessages=async messages=>{
    for(const m of messages)append(m.role,m.message,m.data);
  };
  helper.setChatMessages=async(updates,options)=>{
    for(const data of updates) {
      const row=rows[data.message_id],old=row.swipe_id;
      Object.assign(row,structuredClone(data));
      if(options?.refresh==='none')continue;
      draw();
      fire(old===row.swipe_id?'MESSAGE_UPDATED':'MESSAGE_SWIPED',row.message_id);
    }
  };
  // 只对助手到本机账本的传输制造断连。模型、用户界面和浏览器网络策略不改。
  const request=helper.fetch.bind(helper);
  helper.fetch=(url,options)=>disconnected&&String(url).endsWith('/api')
    ?Promise.reject(new TypeError('测试期间本机服务离线')):request(url,options);
  helper.generate=async job=>window.localCompletion({job,stat:scope.stat_data,
    history:rows.filter(row=>!row.is_hidden&&visible(row)).map(row=>({role:row.role,content:visible(row)}))});
  helper.stopGenerationById=()=>{};
  const submit=async text=>{
    append('user',text);
    const answer=await helper.generate({});
    const id=append('assistant',answer);
    fire('GENERATION_ENDED',id);
    return id;
  };
  const form=document.getElementById('send_form');
  form.onsubmit=async event=>{
    event.preventDefault();
    const input=document.getElementById('send_textarea');
    const text=input.value;input.value='';
    form.dataset.sending='yes';
    try {form.dataset.last=String(await submit(text));}
    finally {delete form.dataset.sending;}
  };
  window.fixture={scope,rows,writes,fire,submit,
    offline:value=>{disconnected=value;},
    user:text=>append('user',text),
    swipe:(id,index)=>{
      const row=rows[id];
      if(index===row.swipes.length) {
        row.swipes.push('');row.swipes_data.push({});row.swipes_info.push({});
      }
      row.swipe_id=index;draw();fire('MESSAGE_SWIPED',id);
    },
    regenerate:async id=>{
      const row=rows[id];
      row.swipes[row.swipe_id]=await helper.generate({});
      draw();fire('MESSAGE_RECEIVED',id);fire('GENERATION_ENDED',id);
    },
    edit:(id,text)=>{
      const row=rows[id];
      row.swipes[row.swipe_id]=text;
      draw();fire('MESSAGE_EDITED',id);
    },
    remove:()=>{
      const last=rows.pop();
      draw();fire('MESSAGE_DELETED',last.message_id);
    }
  };
}
export function peek() {
  const {scope,rows,writes}=window.fixture;
  const row=rows.at(-1);
  return {stat:scope.stat_data,keep:scope.keep,writes:writes.length,count:rows.length,
    opening:rows[0].swipes_data[0].memo,tail:row.swipes[row.swipe_id],mark:row.swipes_data[row.swipe_id].soulWorld};
}
export function selection(id) { return window.fixture.rows[id]; }
export function mirrored({rev,writes=0,mode}) {
  const {scope,rows,writes:history}=window.fixture,stat=scope.stat_data;
  return stat?._rev===rev&&history.length>writes&&(!mode||mode===stat._mode);
}
export function settled(id) {
  const {scope,rows}=window.fixture,row=rows[id];
  const mark=row?.swipes_data[row.swipe_id]?.soulWorld;
  return !!mark&&Number.isSafeInteger(mark.rev)&&scope.stat_data?._rev===mark.rev;
}
