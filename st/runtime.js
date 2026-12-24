import {startBridge} from './bridge.js';
import {mountMap} from './map/mount.js';

// 和独立规则端使用同一个分段器。在酒馆内只注入已经渲染的正文，不把模板代码交给模型。
function prompts(engine) {
  const context=()=>window.parent.SillyTavern.getContext();
  const initial=context(),events=initial.eventSource;
  const key='soul-paradise-'+crypto.getRandomValues(new Uint32Array(2)).join('-');
  const eventNames=initial.eventTypes??initial.event_types??{};
  let stat,mapTurn,quiet=false,closed=false;
  const ids=[0,2,4].map(depth=>key+'-'+depth);
  function update() {
    if (closed) return;
    const st=context();
    // 助手 generate 使用酒馆当前的 extensionPrompts。地图重述可能在较早的修订，
    // 生成期间只用该修订的完整提示，复用本卡的注入位置，避免留下第二份现场。
    if(mapTurn) {
      st.setExtensionPrompt(ids[0],mapTurn.text,1,1,false,0);
      for(const id of ids.slice(1)) st.setExtensionPrompt(id,'',1,0,false,0);
      return;
    }
    const messages=(st.chat??[]).filter(m=>!m.is_system);
    const user=window.parent.document.querySelector('#send_textarea')?.value?.trim() ||
      messages.findLast(m=>m.is_user)?.mes || '';
    const recent=user+'\n'+(messages.findLast(m=>!m.is_user)?.mes??'');
    const rows=stat&&!quiet ? engine.renderSegments(stat,{recent}) : [];
    const depths={scene:2,pc:2,tone:4,city:4,lore:4};
    for(const [i,depth] of [0,2,4].entries()){
      const value=rows.filter(r=>(depths[r.key]??0)===depth).map(r=>r.text).join('\n\n');
      // ST 的 IN_CHAT = 1，SYSTEM = 0。关闭二次扫描，避免再次触发同一条世界书。
      st.setExtensionPrompt(ids[i],value,1,depth,false,0);
    }
  }
  const listeners={
    GENERATION_STARTED(type){quiet=type==='quiet';update();},
    MESSAGE_SENT(){update();},
    GENERATION_ENDED(){quiet=false;update();},
    GENERATION_STOPPED(){quiet=false;update();},
  };
  for(const [name,fn] of Object.entries(listeners)) if (eventNames[name]) events?.on(eventNames[name],fn);
  return {
    setStat(value){stat=value;if(!stat) mapTurn=undefined;update();},
    async withMapPrompt(text,generate) {
      const turn=mapTurn={text};
      try {
        update();
        return await generate();
      } finally {
        if(mapTurn===turn){mapTurn=undefined;update();}
      }
    },
    dispose(){
      if(closed) return;
      closed=true;
      for(const [name,fn] of Object.entries(listeners)) if(eventNames[name]) events?.removeListener(eventNames[name],fn);
      const st=context();
      for(const id of ids) {
        st.setExtensionPrompt(id,'',1,0,false,0);
        if(st.extensionPrompts) delete st.extensionPrompts[id];
      }
    },
  };
}

export async function start({engine,files,checkUpdates,version,signal}) {
  const db=await engine.openEngine(files['engine.wasm']);
  if(signal.aborted){await db.close();return;}
  let injection;
  const dispose=()=>{try{injection?.dispose();}finally{void db.close();}};
  try {
    injection=prompts(engine);
    const release=startBridge({request:db.request,version,checkUpdates,dispose,setStat:injection.setStat,withMapPrompt:injection.withMapPrompt,
      parseReply:engine.parseReply,hashOps:engine.hashOps,opLabel:engine.opLabel,
      mountMap:(frame,ticket,origin)=>mountMap(frame,files,db.request,ticket,origin)});
    signal.addEventListener('abort',release,{once:true});
  } catch(error) {dispose();throw error;}
}
