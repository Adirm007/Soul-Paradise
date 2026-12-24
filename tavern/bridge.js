// 酒馆助手角色卡脚本。只有点击“进入食堂”时才连接本地游戏。
(() => {
  const origin = 'http://127.0.0.1:47831';
  const doc = window.parent.document;
  const root = doc.createElement('div');
  root.id = 'soul-paradise';
  doc.getElementById(root.id)?.dispatchEvent(new Event('soul-release'));
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.textContent = '进入食堂';
  toggle.style.cssText = 'position:fixed;bottom:14px;left:12px;color:#edf1ff;background:#10121c;border:1px solid #a8bce2;padding:9px 15px;cursor:pointer;z-index:10002';
  root.append(toggle);
  doc.body.append(root);

  let frame, channel, active, timer, revision = 0, mounted = true;
  const ctx = () => window.parent.SillyTavern.getContext();
  function chat() {
    const context = ctx();
    const name = context.getCurrentChatId();
    const avatar = context.characters[context.characterId]?.avatar;
    return name && avatar && !context.groupId ? JSON.stringify([window.parent.location.origin, avatar, name]) : '';
  }
  async function digest(text) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
  }
  const save = key => digest(key).then(result => 'st_' + result);
  const history = () => getChatMessages('0-{{lastMessageId}}', { include_swipes: true });
  const mark = (item, index = item.swipe_id) => item.swipes_data[index]?.soulParadise;
  const fingerprint = (role, text) => digest(JSON.stringify([role, text]));

  async function sync() {
    if (!channel || !mounted) return;
    const key = chat();
    if (!key) return disconnect();
    const ticket = ++revision;
    const saveId = await save(key);
    const rows = await Promise.all(history().map(async item => {
      const anchor = mark(item);
      const hash = await fingerprint(item.role, item.swipes[item.swipe_id]);
      if (!anchor) return { hash };
      return { hash, pageId: anchor.pageId, broken: anchor.saveId !== saveId || anchor.hash !== hash };
    }));
    if (ticket === revision && chat() === key) channel?.postMessage({ op: 'rows', saveId, rows });
  }
  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => sync().catch(() => disconnect()), 80);
  }

  function stop(requestId) {
    if (active && active === requestId) {
      active = undefined;
      stopGenerationById(requestId);
    }
  }
  function disconnect() {
    ++revision;
    clearTimeout(timer);
    stop(active);
    channel?.postMessage({ op: 'disconnect' });
    channel?.close();
    channel = undefined;
    frame?.remove();
    frame = undefined;
    toggle.textContent = '进入食堂';
    toggle.style.bottom = '14px';
    toggle.style.top = '';
    toggle.style.left = '12px';
    toggle.style.right = '';
  }
  async function publish(page, key, saveId) {
    if (page.saveId !== saveId) throw new Error();
    const hash = await fingerprint('assistant', page.text);
    if (chat() !== key || !channel) throw new Error();
    const all = history();
    if (all.some(item => item.swipes_data.some(data => data?.soulParadise?.pageId === page.pageId))) return;
    const last = all.at(-1);
    const previous = last && mark(last);
    const data = { soulParadise: {
      saveId, hash, branchId: page.branchId, pageId: page.pageId, actionId: page.actionId, version: page.version,
      ...(page.replyTo?{replyTo:page.replyTo}:{}),
    } };
    if (previous?.saveId === saveId && previous.branchId === page.branchId &&
        previous.version === page.version && previous.actionId === page.actionId && previous.replyTo===page.replyTo) {
      await setChatMessages([{
        message_id: last.message_id, swipe_id: last.swipes.length,
        swipes: [...last.swipes, page.text], swipes_data: [...last.swipes_data, data],
        swipes_info: [...last.swipes_info, {}],
      }]);
    } else {
      // 在游戏里选回一版后接话，酒馆的上层也要停在玩家实际回应的那页。
      if (last && page.replyTo && previous?.pageId!==page.replyTo) {
        const selected=last.swipes_data.findIndex(data=>data?.soulParadise?.pageId===page.replyTo);
        if (selected>=0) {
          await setChatMessages([{message_id:last.message_id,swipe_id:selected}]);
          if (chat()!==key || !channel) throw new Error();
        }
      }
      await createChatMessages([{ role: 'assistant', message: page.text, data }]);
    }
    if (chat() === key) await sync();
  }

  async function receive({ data }) {
    if (data.op === 'ready') return refresh();
    if (data.op === 'stop') return stop(data.requestId);
    const key = chat();
    const target = channel;
    const tag = data.tag;
    try {
      const saveId = await save(key);
      if (!key || key !== chat() || data.saveId !== saveId || target !== channel) throw new Error();
      let value;
      if (data.op === 'generate') {
        if (active) throw new Error();
        active = data.requestId;
        try {
          // 选中页的上文已按分支和视角拼入本轮。保留当前预设与世界书，避免把其他回复再带进来。
          value = await generate({ generation_id: active, user_input: data.prompt, should_stream: false,
            overrides: { chat_history: { prompts: [] } } });
          if (active !== data.requestId || typeof value !== 'string') throw new Error();
        } finally {
          if (active === data.requestId) active = undefined;
        }
      } else if (data.op === 'publish') {
        await publish(data.page, key, saveId);
      } else return;
      if (key !== chat() || target !== channel) throw new Error();
      target.postMessage({ tag, value });
    } catch {
      target?.postMessage({ tag, error: data.op === 'generate' ? 'model_failed' : 'host_busy' });
    }
  }

  toggle.onclick = () => {
    if (frame) return disconnect();
    if (!chat()) return;
    frame = doc.createElement('iframe');
    frame.id = 'soul-kitchen';
    frame.title = 'Soul Paradise · 灰港食堂';
    frame.style.cssText = 'position:fixed;top:42px;left:0;width:100%;height:calc(100dvh - 42px);background:#10121c;border:none;z-index:10001';
    frame.onload = () => {
      if (!frame) return;
      channel?.close();
      const ports = new MessageChannel();
      channel = ports.port1;
      channel.onmessage = receive;
      frame.contentWindow.postMessage({ type: 'soul-port' }, origin, [ports.port2]);
    };
    frame.src = origin + '/#tavern';
    root.append(frame);
    toggle.textContent = '返回酒馆';
    toggle.style.cssText += ';top:1px;bottom:auto;left:auto;right:10px;';
  };
  for (const name of ['MESSAGE_SWIPED', 'MESSAGE_SWIPE_DELETED', 'MESSAGE_DELETED', 'MESSAGE_EDITED',
      'MESSAGE_UPDATED', 'MESSAGE_RECEIVED', 'MESSAGE_SENT', 'GENERATION_ENDED']) {
    if (tavern_events[name]) eventOn(tavern_events[name], refresh);
  }
  eventOn(tavern_events.CHAT_CHANGED, disconnect);
  function release() {
    mounted = false;
    disconnect();
    root.remove();
  }
  window.addEventListener('pagehide', release, { once: true });
  root.addEventListener('soul-release', release, { once: true });
})();
