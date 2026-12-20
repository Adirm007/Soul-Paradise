// 同一步可以重述，但追问只承接玩家选定的那一版。
export function align(before, now, pages) {
  const known = new Map(pages.map(page => [page.pageId, page]));
  const selected = [];
  const seen = new Set();
  let version = 0;
  const conflict = () => ({ ok: false, version, selected });
  for (let i = 0; i < Math.max(before.length, now.length); i++) {
    const prev = before[i];
    const row = now[i];
    if (!row || row.broken) return conflict();
    const page = known.get(row.pageId);
    if (row.pageId && !page) return conflict();
    if (prev && (prev.hash !== row.hash || prev.pageId !== row.pageId)) {
      const old = known.get(prev.pageId);
      if (!page || !old || page.pageId === old.pageId || page.version !== old.version ||
          (page.branchId !== old.branchId && !(page.baseRev!=null && page.baseRev===old.baseRev)) ||
          page.actionId !== old.actionId || page.replyTo!==old.replyTo) return conflict();
    }
    if (page) {
      if (page.version < version || seen.has(row.pageId)) return conflict();
      if (row.resume && (row.resume!==page.replyTo ||
          known.get(row.resume)?.version!==page.version &&
          !(page.baseRev!=null && known.get(row.resume)?.rev===page.baseRev))) return conflict();
      if (!row.resume && page.replyTo && page.version === version && selected.length &&
          selected.at(-1) !== page.replyTo) return conflict();
      selected.push(row.pageId);
      seen.add(row.pageId);
      version = page.version;
    }
  }
  return { ok: true, version, selected };
}
