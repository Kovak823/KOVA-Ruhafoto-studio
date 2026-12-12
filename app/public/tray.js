// „Végleges mappa”: az eredmények közül kiválasztott/odahúzott képek egy ruhadarabhoz.
// Ezekből készül a végleges képsor (csak felskálázás / javítás – nincs új AI-generálás).
(() => {
  S.trayItem = localStorage.getItem('vinted.trayItem') || '';
  const trayId = () => S.activeItem || (itemById(S.trayItem) ? S.trayItem : '');
  const picksOf = (id) => itemById(id)?.finalPicks || [];
  const lastFinal = (id) => S.jobs.filter((j) => j.itemId === id && j.kind === 'final' && j.status === 'done' && j.outDir).at(-1);
  let drag = null; // {type:'res', list:[{jobId,view}]} | {type:'move', from}

  async function savePicks(id, list) {
    try {
      const it = await api(`/api/items/${id}/picks`, { picks: list.map((p) => ({ jobId: p.jobId, view: p.view, label: p.label })) });
      const cur = itemById(it.id); if (cur) Object.assign(cur, it); else S.items.push(it);
      render(); return it;
    } catch (e) { toast(e.message, true); }
  }

  // ruhadarab a tálcához: a kiválasztott, vagy – ha nincs – új az aktuális fotóból
  async function ensureItem() {
    const id = trayId(); if (id) return id;
    if (!S.active) { toast('Válaszd ki fent, melyik ruhadarabhoz kerüljenek a képek', true); return ''; }
    try {
      const it = await api('/api/items', { paths: [S.active], name: S.active.split(/[\\/]/).pop().replace(/\.[^.]+$/, '') });
      if (!itemById(it.id)) S.items.push(it);
      S.trayItem = it.id; localStorage.setItem('vinted.trayItem', it.id);
      renderItems(); toast(`Új ruhadarab: „${it.name}” – a nevét a Ruhadarabok fülön átírhatod`);
      return it.id;
    } catch (e) { toast(e.message, true); return ''; }
  }

  async function add(list) {
    const id = await ensureItem(); if (!id) return;
    const cur = picksOf(id);
    const fresh = list.filter((x) => !cur.some((p) => p.jobId === x.jobId && p.view === x.view));
    if (!fresh.length) return toast('Ezek a képek már a végleges mappában vannak');
    const it = await savePicks(id, [...cur, ...fresh]);
    if (it) { toast(`📁 ${fresh.length} kép a végleges mappában (${it.finalPicks.length} összesen)`); S.resSel.clear(); renderResults(); }
  }

  function render() {
    const box = $('#finalTray'); if (!box || !S.opts) return;
    const id = trayId(), picks = picksOf(id);
    const sel = $('#trayItem');
    sel.disabled = !!S.activeItem;
    sel.innerHTML = (id ? '' : '<option value="">— válassz ruhadarabot —</option>')
      + [...S.items].reverse().map((it) => `<option value="${it.id}" ${it.id === id ? 'selected' : ''}>👕 ${esc(it.name)}${it.finalPicks?.length ? ` (${it.finalPicks.length})` : ''}</option>`).join('')
      + (S.activeItem || !S.active ? '' : '<option value="__new">➕ Új ruhadarab ebből a fotóból</option>');
    sel.value = id;
    const ai = picks.filter((p) => p.ai).length;
    $('#trayInfo').textContent = !id ? 'Húzz ide képeket – a ruhadarab magától létrejön' : picks.length ? `${picks.length} kép · ${ai} AI · ${picks.length - ai} valódi fotó` : '';
    $('#trayList').innerHTML = picks.length ? picks.map((p, i) => `<div class="tp" draggable="true" data-i="${i}" title="${esc(p.label)} · ${p.w}×${p.h} px · húzással átrendezhető">
        <div class="im"><img src="${thumbUrl(p.file, 240)}" loading="lazy" draggable="false"><span class="no">${i + 1}</span><span class="bd ${p.ai ? 'ai' : 'real'}">${p.ai ? 'AI' : 'valódi'}</span><button class="rm" data-i="${i}" title="Kivétel a mappából (a kép megmarad)">✕</button></div>
        <input value="${esc(p.label)}" data-i="${i}" maxlength="60" title="A kép neve a kész mappában"></div>`).join('')
      : `<div class="tray-empty">⬇ Húzd ide a képeket az „Eredmények” közül${S.activeItem ? ' vagy a képsorból' : ''} – vagy jelöld ki őket és nyomd meg a <b>📁 Végleges mappába</b> gombot.<br><span class="muted small">Ruhánként pl.: elöl, hátul, anyag. Ezekből készül a végleges (felskálázott) képsor – nincs újragenerálás.</span></div>`;
    const fb = $('#trayFinal');
    fb.disabled = !picks.length || picks.some((p) => !p.file);
    fb.innerHTML = picks.length ? `Végleges generálás <small>${picks.length} kép · ${esc(S.opts.platforms.find((x) => x.id === S.settings.platform)?.label || '')}</small>` : 'Végleges generálás';
    const lf = id && lastFinal(id);
    $('#trayOpen').hidden = !lf;
    $('#trayListing').disabled = !id;
    $$('#trayList .rm').forEach((b) => b.onclick = (e) => { e.stopPropagation(); savePicks(id, picks.filter((_, k) => k !== +b.dataset.i)); });
    $$('#trayList input').forEach((inp) => inp.onchange = () => savePicks(id, picks.map((p, k) => (k === +inp.dataset.i ? { ...p, label: inp.value.trim() || p.label } : p))));
    $$('#trayList .tp img').forEach((im) => im.onclick = () => { // nagyítás a nézőben
      const p = picks[+im.closest('.tp').dataset.i];
      if (!S.activeItem && jobById(p.jobId)?.source === S.active) { S.result = { jobId: p.jobId, view: p.view }; if (S.mode === 'orig') S.mode = 'compare'; renderViewer(); renderResults(); }
      else window.open(fileUrl(p.file), '_blank');
    });
  }

  $('#trayItem').onchange = async () => {
    const v = $('#trayItem').value;
    if (v === '__new') { S.trayItem = ''; await ensureItem(); return render(); }
    S.trayItem = v; localStorage.setItem('vinted.trayItem', v); render();
  };
  $('#resToTray').onclick = () => add(selectedResults().map((e) => ({ jobId: e.j.id, view: e.r.view })));
  $('#trayFinal').onclick = async () => {
    const id = trayId(); if (!id) return;
    try {
      const r = await api(`/api/items/${id}/final-picks`, { settings: S.settings });
      if (S.activeItem === id) { S.itemJobId = r.ids[0]; S.tile = null; }
      toast(`Végleges generálás sorba állítva (${picksOf(id).length} kép) – a kész képek a KÉSZ/${itemById(id)?.name || ''} mappába kerülnek`);
      if (!S.comfy.online && picksOf(id).some((p) => p.ai)) toast('A ComfyUI magától elindul (kb. fél perc)…');
    } catch (e) { toast(e.message, true); }
  };
  $('#trayOpen').onclick = () => { const lf = lastFinal(trayId()); if (lf) api('/api/open', { path: lf.outDir }); };
  $('#trayListing').onclick = () => { const id = trayId(); if (id) window.Listing?.open(id, lastFinal(id)); };

  // ---- húzás ----
  addEventListener('dragstart', (e) => {
    const t = e.target.closest?.('.res[data-k], #planTiles .tile[data-job], #trayList .tp');
    if (!t) return;
    if (t.classList.contains('tp')) drag = { type: 'move', from: +t.dataset.i };
    else if (t.classList.contains('tile')) drag = { type: 'res', list: [{ jobId: t.dataset.job, view: t.dataset.id }] };
    else {
      const k = t.dataset.k, keys = S.resSel.has(k) ? [...S.resSel] : [k];
      drag = { type: 'res', list: keys.map((x) => { const [jobId, view] = x.split('|'); return { jobId, view }; }) };
    }
    e.dataTransfer.effectAllowed = drag.type === 'move' ? 'move' : 'copy';
    e.dataTransfer.setData('application/x-kova', '1');
    if (drag.type === 'res') { $('#finalTray').classList.add('target'); if (drag.list.length > 1) e.dataTransfer.setDragImage(badge(drag.list.length), 20, 20); }
  });
  addEventListener('dragend', () => { drag = null; $('#finalTray').classList.remove('target', 'over'); $$('#trayList .tp.ins').forEach((x) => x.classList.remove('ins')); });
  function badge(n) {
    let b = $('#dragBadge');
    if (!b) { b = document.createElement('div'); b.id = 'dragBadge'; document.body.appendChild(b); }
    b.textContent = `📁 ${n} kép`; return b;
  }
  const tray = $('#finalTray');
  tray.addEventListener('dragover', (e) => {
    if (!drag) return; e.preventDefault(); tray.classList.add('over');
    $$('#trayList .tp').forEach((x) => x.classList.toggle('ins', drag.type === 'move' && x === e.target.closest('.tp')));
  });
  tray.addEventListener('dragleave', (e) => { if (!tray.contains(e.relatedTarget)) tray.classList.remove('over'); });
  tray.addEventListener('drop', (e) => {
    if (!drag) return; e.preventDefault(); e.stopPropagation();
    const d = drag; drag = null; tray.classList.remove('over', 'target'); S.internalDrag = false;
    if (d.type === 'res') return add(d.list);
    const id = trayId(), picks = [...picksOf(id)], to = e.target.closest('.tp');
    let at = to ? +to.dataset.i : picks.length - 1;
    const [m] = picks.splice(d.from, 1); picks.splice(at, 0, m);
    if (at !== d.from) savePicks(id, picks);
  });

  window.Tray = { render, add };
  render();
})();
