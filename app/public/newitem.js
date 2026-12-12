// Új ruhadarab: külön hely az elöl-, hátul-, anyag- és hibafotónak – így a program biztosan tudja, melyik melyik nézet.
(() => {
  const SLOTS = [
    { id: 'front', label: 'Elölről', ic: '👕', max: 1, req: true, hint: 'ebből lesz a borítókép' },
    { id: 'back', label: 'Hátulról', ic: '🔄', max: 1, hint: 'a ruha valódi hátoldala' },
    { id: 'label', label: 'Anyag / címke', ic: '🏷', max: 1, hint: 'közeli az anyagról, márkáról – AI nélkül' },
    { id: 'defect', label: 'Hiba', ic: '⚠', max: 3, hint: 'folt, lyuk, kopás – AI nélkül (nem kötelező)' },
  ];
  let st = null; // { name, slots: {front:[path],…}, extra:[path], batch }

  async function upload(files) {
    const out = [];
    for (const [i, f] of files.entries()) {
      setBusy(`Feltöltés ${i + 1}/${files.length}: ${f.name}`);
      const r = await fetch(`/api/upload?batch=${enc(st.batch)}&name=${enc(f.name)}`, { method: 'POST', body: f });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { toast(j.error || 'Feltöltési hiba', true); break; }
      out.push(j.file);
    }
    setBusy('');
    return out;
  }
  const isImgFile = (f) => /\.(jpe?g|png|webp|heic|heif|bmp|tiff?)$/i.test(f.name);
  // sorrendben a szabad helyekre: elöl → hátul → anyag → hiba → „még nincs helye”
  function place(paths, slotId) {
    for (const p of paths) {
      if (Object.values(st.slots).flat().includes(p) || st.extra.includes(p)) continue;
      if (slotId) {
        const sl = SLOTS.find((x) => x.id === slotId);
        if (st.slots[slotId].length >= sl.max) { if (sl.max === 1) st.extra.push(...st.slots[slotId].splice(0)); else { st.extra.push(p); continue; } }
        st.slots[slotId].push(p); slotId = null; continue; // a többi a következő szabad helyre
      }
      const free = SLOTS.find((x) => st.slots[x.id].length < x.max);
      free ? st.slots[free.id].push(p) : st.extra.push(p);
    }
  }
  async function addFiles(files, slotId) {
    files = files.filter(isImgFile).sort((a, b) => natCmp(a.name, b.name));
    if (!files.length) return toast('Nem találtam képet – JPG, PNG, HEIC fotókat adj meg', true);
    const paths = await upload(files);
    place(paths, slotId); render();
  }

  function open(files, paths) {
    st = { name: '', slots: Object.fromEntries(SLOTS.map((s) => [s.id, []])), extra: [], batch: 'ruha_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') };
    $('.nidlg')?.remove();
    const d = document.createElement('div'); d.className = 'nidlg lst';
    d.innerHTML = `<div class="lst-card ni-card" role="dialog" aria-label="Új ruhadarab">
      <div class="lst-head"><b>👕 Új ruhadarab</b><span class="muted small">Tedd minden fotót a helyére – így a program pontosan tudja, melyikből melyik kép készül.</span><button class="btn ghost x" data-close>✕</button></div>
      <div class="ni-body">
        <label class="ni-name">A ruha neve <input data-name placeholder="pl. Szürke Tommy Hilfiger pulóver (a hirdetéshez is jól jön)"></label>
        <div class="ni-slots"></div>
        <div class="ni-extra"></div>
        <div class="ni-tools"><span class="muted small" data-busy></span><span class="spacer"></span>
          <button class="btn ghost" data-sel title="A „Fotók” fülön kipipált képek sorrendben a helyükre">⬇ A kijelölt fotók (Fotók fül)</button>
          <label class="btn ghost">📷 Fotók hozzáadása…<input type="file" accept="image/*,.heic,.heif" multiple hidden data-any></label></div>
        <div class="ni-why muted small">${Profile?.isVinted() ? '🛍 Vinted mód: minden fotóból pontosan 1 kép lesz – elöl → elölnézet, hátul → hátulnézet, anyag → anyagkép, hiba → hibakép.' : '🌐 Általános mód: az elölfotóból további nézetek (¾, oldal) is kérhetők a beállításoknál.'}</div>
      </div>
      <div class="lst-foot"><span class="muted small" data-state></span><span class="spacer"></span><button class="btn ghost" data-close>Mégse</button><button class="btn primary" data-ok>✔ Ruhadarab létrehozása</button></div>
    </div>`;
    document.body.appendChild(d);
    const close = () => { d.remove(); removeEventListener('keydown', key); st = null; };
    const key = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    d.querySelectorAll('[data-close]').forEach((b) => b.onclick = close);
    d.querySelector('[data-name]').oninput = (e) => (st.name = e.target.value);
    d.querySelector('[data-any]').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
    d.querySelector('[data-sel]').onclick = () => { const p = [...S.selected]; if (!p.length) return toast('A „Fotók” fülön előbb pipáld ki a ruha fotóit', true); place(p); S.selected.clear(); renderGridState(); render(); };
    d.querySelector('[data-ok]').onclick = create;
    // külső fájlok bárhová a párbeszédablakon belül
    d.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
    d.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); S.internalDrag = false; dragN = 0; $('#drop').classList.remove('on'); addFiles([...e.dataTransfer.files], e.target.closest('[data-slot]')?.dataset.slot); });
    render();
    if (files?.length) addFiles(files);
    if (paths?.length) { place(paths); render(); }
  }
  function setBusy(t) { const b = $('.nidlg [data-busy]'); if (b) b.textContent = t; }

  let dragP = null;
  function render() {
    const d = $('.nidlg'); if (!d || !st) return;
    const thumb = (p, slot) => `<div class="ni-ph" draggable="true" data-p="${esc(p)}" data-from="${slot}"><img src="${thumbUrl(p, 240)}" draggable="false"><button data-rm title="Kivétel">✕</button><span>${esc(p.split(/[\\/]/).pop())}</span></div>`;
    d.querySelector('.ni-slots').innerHTML = SLOTS.map((s, i) => `<div class="ni-slot ${st.slots[s.id].length ? 'full' : ''} ${s.req && !st.slots[s.id].length ? 'need' : ''}" data-slot="${s.id}">
      <div class="ni-h"><span class="ni-n">${i + 1}</span> ${s.ic} <b>${s.label}</b> ${s.req ? '<span class="req">kötelező</span>' : s.id === 'defect' ? `<span class="muted small">0–${s.max}</span>` : ''}</div>
      <div class="ni-drop">${st.slots[s.id].map((p) => thumb(p, s.id)).join('') || `<div class="ni-empty">Húzd ide<br>vagy <label class="link">válassz fájlt<input type="file" accept="image/*,.heic,.heif" ${s.max > 1 ? 'multiple' : ''} hidden data-file="${s.id}"></label></div>`}</div>
      <div class="ni-hint">${s.hint}</div></div>`).join('');
    d.querySelector('.ni-extra').innerHTML = st.extra.length ? `<div class="ni-h">📥 Még nincs helye (${st.extra.length}) <span class="muted small">– húzd őket a fenti helyekre, különben kimaradnak</span></div><div class="ni-drop row" data-slot="extra">${st.extra.map((p) => thumb(p, 'extra')).join('')}</div>` : '';
    d.querySelectorAll('[data-file]').forEach((inp) => inp.onchange = (e) => { addFiles([...e.target.files], inp.dataset.file); e.target.value = ''; });
    d.querySelectorAll('.ni-ph [data-rm]').forEach((b) => b.onclick = () => { const ph = b.closest('.ni-ph'); remove(ph.dataset.p, ph.dataset.from); render(); });
    d.querySelectorAll('.ni-ph').forEach((ph) => ph.ondragstart = (e) => { dragP = { p: ph.dataset.p, from: ph.dataset.from }; e.dataTransfer.setData('application/x-kova-ni', '1'); });
    d.querySelectorAll('[data-slot]').forEach((sl) => {
      sl.ondragover = (e) => { e.preventDefault(); sl.classList.add('over'); };
      sl.ondragleave = () => sl.classList.remove('over');
      sl.addEventListener('drop', (e) => {
        sl.classList.remove('over');
        if (!dragP) return; e.preventDefault(); e.stopPropagation(); S.internalDrag = false;
        const to = sl.dataset.slot, { p, from } = dragP; dragP = null;
        if (to === from) return;
        remove(p, from);
        if (to === 'extra') st.extra.push(p);
        else {
          const max = SLOTS.find((x) => x.id === to).max;
          if (st.slots[to].length >= max) { const old = st.slots[to].shift(); from === 'extra' ? st.extra.push(old) : st.slots[from].push(old); } // csere
          st.slots[to].push(p);
        }
        render();
      });
    });
    const n = Object.values(st.slots).flat().length;
    d.querySelector('[data-state]').innerHTML = st.slots.front.length ? `${n} fotó → <b>${n} kép</b> lesz (${SLOTS.filter((s) => st.slots[s.id].length).map((s) => s.label + (st.slots[s.id].length > 1 ? ' ×' + st.slots[s.id].length : '')).join(', ')})` : '⚠ Az <b>Elölről</b> fotó kötelező';
    d.querySelector('[data-ok]').disabled = !st.slots.front.length;
  }
  function remove(p, from) { if (from === 'extra') st.extra = st.extra.filter((x) => x !== p); else st.slots[from] = st.slots[from].filter((x) => x !== p); }

  async function create() {
    const photos = SLOTS.flatMap((s) => st.slots[s.id].map((path) => ({ path, role: s.id })));
    if (!st.slots.front.length) return;
    try {
      let it = await api('/api/items', { paths: photos.map((x) => x.path), name: st.name.trim() || undefined });
      it = await api('/api/items/' + it.id, { photos, ...(st.name.trim() ? { name: st.name.trim() } : {}) }, 'PUT');
      const first = photos[0].path;
      $('.nidlg')?.remove(); st = null;
      await openFolder(first.replace(/[\\/][^\\/]+$/, '')).catch(() => {});
      if (!itemById(it.id)) S.items.push(it); else Object.assign(itemById(it.id), it);
      renderItems(); openItem(it.id);
      toast(`Ruhadarab kész (${photos.length} fotó) – indíthatod a „Teszt képsort”`);
    } catch (e) { toast(e.message, true); }
  }

  // az „Új ruhadarab” mező: kattintásra / ráhúzásra ez az ablak nyílik
  const nd = $('#newDrop');
  nd.addEventListener('click', (e) => { e.preventDefault(); open(); });
  window.NewItem = { open };
})();
