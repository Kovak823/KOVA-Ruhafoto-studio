// Egyéni képvágás – egyszerű képszerkesztő (amit egy amatőr képvágó program is tud):
// szabad / fix arányú vágás, platform-sablonok, pontos pixelméret, 90°-os forgatás, tükrözés,
// egyenesítés (automatikus kitöltéssel), harmadolós / aranymetszés / sűrű rács, nagyítás,
// fényerő–kontraszt–telítettség, visszavonás/újra, mentés új képként, és (Általános módban) generálás választott nézetben.
(() => {
  const RATIOS = [
    ['free', 'Szabad', null], ['orig', 'Eredeti', 'orig'], ['1:1', '1:1', 1], ['4:5', '4:5', 4 / 5], ['3:4', '3:4', 3 / 4], ['2:3', '2:3', 2 / 3], ['9:16', '9:16', 9 / 16],
    ['5:4', '5:4', 5 / 4], ['4:3', '4:3', 4 / 3], ['3:2', '3:2', 3 / 2], ['16:9', '16:9', 16 / 9],
  ];
  const PRESETS = [ // platform-sablon: arány + pontos kimeneti méret
    ['vinted', '🛍 Vinted', 1600, 2000], ['insta', '📸 Instagram', 1080, 1350], ['fb', '📘 Facebook', 2048, 2048], ['story', '📱 Story', 1080, 1920], ['web', '🖥 Fekvő 16:9', 1920, 1080],
  ];
  const PREVIEW_MAX = 1400;
  let E = null; // szerkesztő állapot

  // ---------- kép betöltése ----------
  function loadImg(url) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('A kép nem tölthető be')); im.src = url; });
  }
  async function loadPath(path) {
    setInfo('Betöltés…');
    try {
      const img = await loadImg(`/api/image?path=${enc(path)}&size=8000`);
      E.path = path; E.img = img; E.name = path.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
      E.p = defaults(); E.hist = []; E.fut = [];
      rebuild(true); render();
    } catch (e) { toast(e.message, true); setInfo(''); }
  }
  async function loadFile(f) {
    if (!/\.(jpe?g|png|webp|heic|heif|bmp|tiff?)$/i.test(f.name)) return toast('Ez nem kép – JPG, PNG, HEIC, WEBP fájlt adj meg', true);
    setInfo('Feltöltés…');
    const r = await fetch(`/api/upload?batch=vagas&name=${enc(f.name)}`, { method: 'POST', body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast(j.error || 'Feltöltési hiba', true);
    loadPath(j.file);
  }
  const defaults = () => ({ rot: 0, st: 0, fh: false, fv: false, b: 100, c: 100, s: 100, ratio: 'free', out: 'orig', ow: 0, oh: 0, grid: 'thirds', crop: null });

  // ---------- alapkép (forgatás, tükrözés, fény) ----------
  function geom(scale) {
    const p = E.p, iw = E.img.naturalWidth * scale, ih = E.img.naturalHeight * scale;
    const a = ((p.rot + p.st) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return { iw, ih, a, W: Math.round(iw * c + ih * s), H: Math.round(iw * s + ih * c) };
  }
  function draw(scale) {
    const p = E.p, g = geom(scale), cv = document.createElement('canvas');
    cv.width = g.W; cv.height = g.H;
    const x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, g.W, g.H);
    x.filter = `brightness(${p.b}%) contrast(${p.c}%) saturate(${p.s}%)`;
    x.translate(g.W / 2, g.H / 2);
    x.scale(p.fh ? -1 : 1, p.fv ? -1 : 1); // a képernyőhöz képest tükröz
    x.rotate(g.a * (p.fh !== p.fv ? -1 : 1));
    x.imageSmoothingQuality = 'high';
    x.drawImage(E.img, -g.iw / 2, -g.ih / 2, g.iw, g.ih);
    return cv;
  }
  // a legnagyobb, üres sarok nélküli téglalap (egyenesítésnél)
  function inscribed() {
    const p = E.p, b = E.base, sc = E.scale;
    let w0 = E.img.naturalWidth * sc, h0 = E.img.naturalHeight * sc;
    if (p.rot % 180) [w0, h0] = [h0, w0];
    const t = Math.abs((p.st * Math.PI) / 180), c = Math.cos(t), s = Math.sin(t);
    const k = Math.min(w0 / (w0 * c + h0 * s), h0 / (w0 * s + h0 * c));
    const w = w0 * k, h = h0 * k;
    return { x: (b.width - w) / 2, y: (b.height - h) / 2, w, h };
  }
  function ratioVal() {
    const p = E.p;
    if (p.out === 'exact' && p.ow > 0 && p.oh > 0) return p.ow / p.oh;
    const r = RATIOS.find((x) => x[0] === p.ratio)?.[2];
    if (r === 'orig') { const w = E.img.naturalWidth, h = E.img.naturalHeight; return p.rot % 180 ? h / w : w / h; }
    if (typeof p.ratio === 'number') return p.ratio;
    return r || null;
  }
  function fitRatio(box, R) { // a dobozba illő legnagyobb R arányú, középre
    if (!R) return box;
    let w = box.w, h = w / R;
    if (h > box.h) { h = box.h; w = h * R; }
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  }
  function rebuild(resetCrop) {
    const n = Math.max(E.img.naturalWidth, E.img.naturalHeight);
    E.scale = Math.min(1, PREVIEW_MAX / n);
    E.base = draw(E.scale);
    if (resetCrop || !E.p.crop) E.p.crop = fitRatio(inscribed(), ratioVal());
    clampCrop();
  }
  function clampCrop() {
    const c = E.p.crop, W = E.base.width, H = E.base.height;
    c.w = Math.min(c.w, W); c.h = Math.min(c.h, H);
    c.x = Math.max(0, Math.min(W - c.w, c.x)); c.y = Math.max(0, Math.min(H - c.h, c.y));
  }

  // ---------- visszavonás ----------
  const snap = () => JSON.stringify(E.p);
  function commit(before) { if (before !== snap()) { E.hist.push(before); if (E.hist.length > 80) E.hist.shift(); E.fut = []; } updUndo(); }
  function undo() { if (!E.hist.length) return; E.fut.push(snap()); E.p = JSON.parse(E.hist.pop()); rebuild(false); render(); }
  function redo() { if (!E.fut.length) return; E.hist.push(snap()); E.p = JSON.parse(E.fut.pop()); rebuild(false); render(); }
  function change(fn, { reset = false, rebuildBase = true } = {}) {
    const before = snap(); fn(E.p);
    if (rebuildBase) rebuild(reset); else clampCrop();
    commit(before); render();
  }

  // ---------- megjelenítés ----------
  function open(path) {
    $('.crop-dlg')?.remove();
    E = { img: null, p: defaults(), hist: [], fut: [], zoom: 1 };
    const d = document.createElement('div'); d.className = 'crop-dlg';
    d.innerHTML = `
      <div class="ce-top">
        <b>✂ Egyéni képvágás</b><span class="muted small" data-o="name"></span>
        <span class="spacer"></span>
        <button class="btn ghost" data-a="undo" title="Visszavonás (Ctrl+Z)">↶</button><button class="btn ghost" data-a="redo" title="Újra (Ctrl+Y)">↷</button>
        <button class="btn ghost" data-a="reset" title="Minden változtatás elvetése">Alaphelyzet</button>
        <label class="btn ghost">📷 Másik kép…<input type="file" accept="image/*,.heic,.heif" hidden data-file></label>
        <button class="btn ghost" data-a="close">✕ Bezárás</button>
      </div>
      <div class="ce-main">
        <div class="ce-stage" data-o="stage"><div class="ce-empty" data-o="empty">
          <div style="font-size:42px">🖼</div><b>Húzz ide egy képet</b><div class="muted small">vagy</div>
          <label class="btn primary">📷 Kép feltöltése<input type="file" accept="image/*,.heic,.heif" hidden data-file></label>
          ${S.active ? '<button class="btn ghost" data-a="useActive">A kiválasztott kép megnyitása</button>' : ''}
          <div class="muted small">HEIC (iPhone), JPG, PNG, WEBP</div></div></div>
        <aside class="ce-side">
          <div class="ce-sec"><div class="ce-t">Képarány</div><div class="ce-chips" data-o="ratios"></div>
            <div class="ce-row"><button class="btn ghost sm" data-a="swap" title="Álló ↔ fekvő">⇄ Álló / fekvő</button><button class="btn ghost sm" data-a="all" title="A teljes kép kijelölése">Teljes kép</button><button class="btn ghost sm" data-a="center" title="A kivágás középre">Középre</button></div></div>
          <div class="ce-sec"><div class="ce-t">Sablon (arány + méret)</div><div class="ce-chips" data-o="presets"></div></div>
          <div class="ce-sec"><div class="ce-t">Kimeneti méret</div>
            <select data-k="out"><option value="orig">A kivágás eredeti felbontása</option><option value="2000">Hosszabb oldal 2000 px</option><option value="1600">Hosszabb oldal 1600 px</option><option value="1080">Hosszabb oldal 1080 px</option><option value="exact">Pontos méret (szél. × mag.)</option></select>
            <div class="ce-row" data-o="exactRow"><input type="number" min="16" max="8000" data-k="ow" placeholder="szél."><span>×</span><input type="number" min="16" max="8000" data-k="oh" placeholder="mag."><span class="muted small">px</span></div></div>
          <div class="ce-sec"><div class="ce-t">Forgatás és tükrözés</div>
            <div class="ce-row"><button class="btn ghost sm" data-a="rotL" title="90° balra">⟲ 90°</button><button class="btn ghost sm" data-a="rotR" title="90° jobbra">⟳ 90°</button><button class="btn ghost sm" data-a="flipH" title="Vízszintes tükrözés">⇋ Tükör</button><button class="btn ghost sm" data-a="flipV" title="Függőleges tükrözés">⇵ Fejjel le</button></div>
            <div class="ce-sl"><span>Egyenesítés</span><input type="range" min="-45" max="45" step="0.1" data-k="st"><b data-v="st"></b><button class="link" data-z="st" title="Nullázás">0</button></div>
            <div class="muted small">Ferde a vízszint? Húzd a csúszkát, amíg a rács vonalai egy vonalba esnek a ruha szélével – a kép magától úgy nagyít, hogy ne maradjon üres sarok.</div></div>
          <div class="ce-sec"><div class="ce-t">Fény</div>
            <div class="ce-sl"><span>Fényerő</span><input type="range" min="50" max="150" data-k="b"><b data-v="b"></b><button class="link" data-z="b">0</button></div>
            <div class="ce-sl"><span>Kontraszt</span><input type="range" min="50" max="150" data-k="c"><b data-v="c"></b><button class="link" data-z="c">0</button></div>
            <div class="ce-sl"><span>Telítettség</span><input type="range" min="0" max="200" data-k="s"><b data-v="s"></b><button class="link" data-z="s">0</button></div></div>
          <div class="ce-sec"><div class="ce-t">Segédrács és nagyítás</div>
            <div class="ce-chips" data-o="grids"></div>
            <div class="ce-sl"><span>Nagyítás</span><input type="range" min="1" max="4" step="0.05" data-o="zoom"><b data-o="zoomV"></b><button class="link" data-a="fit">illeszt</button></div></div>
          <div class="ce-sec ce-gen" data-o="gen"></div>
        </aside>
      </div>
      <div class="ce-foot"><span class="muted small" data-o="info"></span><span class="spacer"></span>
        <button class="btn save" data-a="saveAs" disabled title="Mentés választott helyre és névvel">💾 Mentés másként…</button>
        <button class="btn primary" data-a="save" disabled title="Új képként a „Feltöltöttek\\vagas” mappába, és megnyitja">✔ Mentés új képként</button></div>`;
    document.body.appendChild(d);
    E.d = d;
    const q = (s) => d.querySelector(s);
    E.q = q;
    q('[data-o="ratios"]').innerHTML = RATIOS.map(([id, l]) => `<button data-r="${id}">${l}</button>`).join('');
    q('[data-o="presets"]').innerHTML = PRESETS.map(([id, l, w, h]) => `<button data-pr="${id}" title="${w}×${h} px">${l}<small>${w}×${h}</small></button>`).join('');
    q('[data-o="grids"]').innerHTML = [['thirds', 'Harmadolás'], ['golden', 'Aranymetszés'], ['fine', 'Sűrű rács'], ['none', 'Nincs']].map(([id, l]) => `<button data-g="${id}">${l}</button>`).join('');
    wire();
    if (path) loadPath(path);
    else render();
  }

  function render() {
    const q = E.q, p = E.p, has = !!E.img;
    q('[data-o="empty"]').hidden = has;
    q('[data-a="save"]').disabled = q('[data-a="saveAs"]').disabled = !has;
    q('[data-o="name"]').textContent = has ? E.path : '';
    d$('[data-r]').forEach((b) => b.classList.toggle('on', p.out !== 'exact' && b.dataset.r === p.ratio));
    d$('[data-pr]').forEach((b) => b.classList.toggle('on', E.preset === b.dataset.pr && p.out === 'exact'));
    d$('[data-g]').forEach((b) => b.classList.toggle('on', b.dataset.g === p.grid));
    for (const k of ['st', 'b', 'c', 's']) { q(`[data-k="${k}"]`).value = p[k]; q(`[data-v="${k}"]`).textContent = k === 'st' ? p.st.toFixed(1) + '°' : (p[k] - 100 > 0 ? '+' : '') + (p[k] - 100); }
    q('[data-k="out"]').value = p.out;
    q('[data-o="exactRow"]').hidden = p.out !== 'exact';
    if (document.activeElement !== q('[data-k="ow"]')) q('[data-k="ow"]').value = p.ow || '';
    if (document.activeElement !== q('[data-k="oh"]')) q('[data-k="oh"]').value = p.oh || '';
    q('[data-o="zoom"]').value = E.zoom; q('[data-o="zoomV"]').textContent = Math.round(E.zoom * 100) + '%';
    renderGen();
    updUndo();
    if (!has) return setInfo('Tölts fel egy képet, vagy húzd ide.');
    // vászon + kivágó keret
    const st = q('[data-o="stage"]');
    let wrap = q('.ce-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'ce-wrap'; st.appendChild(wrap); }
    if (wrap.firstChild !== E.base) { wrap.innerHTML = ''; wrap.appendChild(E.base); wrap.insertAdjacentHTML('beforeend', '<div class="ce-box"><div class="ce-grid"></div>' + ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => `<i class="h ${h}" data-h="${h}"></i>`).join('') + '<span class="ce-dim"></span></div>'); }
    layout();
  }
  function layout() {
    const st = E.q('[data-o="stage"]'), wrap = E.q('.ce-wrap'); if (!wrap) return;
    const W = E.base.width, H = E.base.height;
    const fit = Math.min((st.clientWidth - 40) / W, (st.clientHeight - 40) / H);
    const sc = fit * E.zoom;
    wrap.style.width = W * sc + 'px'; wrap.style.height = H * sc + 'px';
    const c = E.p.crop, box = E.q('.ce-box');
    Object.assign(box.style, { left: (c.x / W) * 100 + '%', top: (c.y / H) * 100 + '%', width: (c.w / W) * 100 + '%', height: (c.h / H) * 100 + '%' });
    box.querySelector('.ce-grid').className = 'ce-grid g-' + E.p.grid;
    const o = outSize();
    box.querySelector('.ce-dim').textContent = `${o.w} × ${o.h}`;
    const r = c.w / c.h;
    setInfo(`Kivágás: <b>${Math.round(c.w / E.scale)} × ${Math.round(c.h / E.scale)} px</b> az eredetiből · arány ${ratioName(r)} · mentve: <b>${o.w} × ${o.h} px</b>${E.p.st ? ` · egyenesítve ${E.p.st.toFixed(1)}°` : ''}`);
  }
  const ratioName = (r) => { const m = RATIOS.find((x) => typeof x[2] === 'number' && Math.abs(x[2] - r) < 0.01); return m ? m[1] : r.toFixed(2) + ':1'; };
  function outSize() {
    const p = E.p, c = p.crop, w = c.w / E.scale, h = c.h / E.scale;
    if (p.out === 'exact' && p.ow > 0 && p.oh > 0) return { w: Math.round(p.ow), h: Math.round(p.oh) };
    if (p.out !== 'orig') { const L = +p.out, k = L / Math.max(w, h); return { w: Math.round(w * k), h: Math.round(h * k) }; }
    return { w: Math.round(w), h: Math.round(h) };
  }
  const d$ = (s) => [...E.d.querySelectorAll(s)];
  const setInfo = (t) => { const i = E?.q?.('[data-o="info"]'); if (i) i.innerHTML = t; };
  const updUndo = () => { E.q('[data-a="undo"]').disabled = !E.hist.length; E.q('[data-a="redo"]').disabled = !E.fut.length; };

  // generálás a vágott képből (Általános: választható nézet, Vinted: fix elölnézet)
  function renderGen() {
    const g = E.q('[data-o="gen"]'), vinted = window.Profile?.isVinted();
    const views = S.opts.views;
    if (g.dataset.mode === (vinted ? 'v' : 'g')) return;
    g.dataset.mode = vinted ? 'v' : 'g';
    g.innerHTML = `<div class="ce-t">Generálás a vágott képből</div>` + (vinted
      ? `<div class="muted small">🛍 Vinted módban a nézet <b>fix: elölnézet</b> (a mostani beállításokkal). Más nézethez válts <b>Általános</b> módra bal fent.</div>
         <button class="btn accent" data-a="gen">▶ Mentés + teszt kép (elölnézet)</button>`
      : `<div class="muted small">🌐 Általános mód: válaszd ki, milyen nézetben készüljön az új kép.</div>
         <div class="ce-chips" data-o="views">${views.map((v) => `<button data-view="${v.id}" class="${v.id === (E.view || 'front') ? 'on' : ''}" title="${esc(v.hint)}">${esc(v.label)}</button>`).join('')}</div>
         <button class="btn accent" data-a="gen">▶ Mentés + teszt kép</button>`);
    g.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => { E.view = b.dataset.view; g.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('on', x === b)); });
    g.querySelector('[data-a="gen"]').onclick = () => saveNew(true);
  }

  // ---------- mentés ----------
  async function exportBlob() {
    const p = E.p, full = draw(1), k = 1 / E.scale, c = p.crop, o = outSize();
    const cv = document.createElement('canvas'); cv.width = o.w; cv.height = o.h;
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high';
    x.fillStyle = '#fff'; x.fillRect(0, 0, o.w, o.h);
    x.drawImage(full, c.x * k, c.y * k, c.w * k, c.h * k, 0, 0, o.w, o.h);
    return new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.95));
  }
  async function saveNew(generate) {
    if (!E.img) return;
    setInfo('Mentés…');
    const blob = await exportBlob();
    const name = `${E.name}_vagott_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.jpg`;
    const r = await fetch(`/api/upload?batch=vagas&name=${enc(name)}`, { method: 'POST', body: blob });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(j.error || 'Mentési hiba', true); return null; }
    toast('✔ Elmentve: ' + j.file);
    if (generate === 'as') return j.file;
    const dir = j.file.replace(/[\\/][^\\/]+$/, '');
    close();
    await openFolder(dir).catch(() => {});
    setActive(j.file);
    if (generate) {
      const vinted = window.Profile?.isVinted();
      const settings = { ...S.settings, views: vinted ? ['front'] : [...new Set(['front', E.view || 'front'])] };
      try { await api('/api/jobs', { images: [j.file], kind: 'test', settings, seed: S.settings.seed ?? null }); toast(`▶ Teszt kép sorba állítva${!vinted && E.view && E.view !== 'front' ? ' (+ ' + viewName(E.view) + ')' : ''}`); }
      catch (e) { toast(e.message, true); }
    }
    return j.file;
  }
  async function saveAs() {
    const f = await saveNew('as'); if (!f) return;
    saveImage(f, f.split(/[\\/]/).pop());
  }
  function close() { E?.d.remove(); removeEventListener('keydown', onKey); removeEventListener('resize', onResize); E = null; }

  // ---------- események ----------
  const onResize = () => E?.img && layout();
  function onKey(e) {
    if (!E) return;
    if (e.key === 'Escape') return close();
    if (/input|select|textarea/i.test(document.activeElement?.tagName) && !e.ctrlKey) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
    if (e.ctrlKey && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); return redo(); }
    if (!E.img || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const s = e.shiftKey ? 10 : 1, c = E.p.crop;
    change(() => { if (e.key === 'ArrowLeft') c.x -= s; if (e.key === 'ArrowRight') c.x += s; if (e.key === 'ArrowUp') c.y -= s; if (e.key === 'ArrowDown') c.y += s; }, { rebuildBase: false });
  }
  function wire() {
    const d = E.d, q = E.q;
    addEventListener('keydown', onKey); addEventListener('resize', onResize);
    d.querySelectorAll('[data-file]').forEach((i) => i.onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; });
    d.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
    d.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); S.internalDrag = false; dragN = 0; $('#drop').classList.remove('on'); loadFile(e.dataTransfer.files[0]); });
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'close') return close();
      if (a === 'useActive') return loadPath(S.active);
      if (a === 'undo') return undo();
      if (a === 'redo') return redo();
      if (a === 'save') return saveNew(false);
      if (a === 'saveAs') return saveAs();
      if (b.dataset.g) return change((p) => (p.grid = b.dataset.g), { rebuildBase: false });
      if (!E.img) return;
      if (a === 'reset') return change((p) => Object.assign(p, defaults()), { reset: true });
      if (a === 'rotL' || a === 'rotR') return change((p) => (p.rot = (p.rot + (a === 'rotR' ? 90 : 270)) % 360), { reset: true });
      if (a === 'flipH') return change((p) => (p.fh = !p.fh));
      if (a === 'flipV') return change((p) => (p.fv = !p.fv));
      if (a === 'all') return change((p) => (p.crop = fitRatio({ x: 0, y: 0, w: E.base.width, h: E.base.height }, ratioVal())), { rebuildBase: false });
      if (a === 'center') return change((p) => { p.crop.x = (E.base.width - p.crop.w) / 2; p.crop.y = (E.base.height - p.crop.h) / 2; }, { rebuildBase: false });
      if (a === 'swap') return change((p) => {
        const R = ratioVal(); if (!R || Math.abs(R - 1) < 0.001) return;
        if (p.out === 'exact') [p.ow, p.oh] = [p.oh, p.ow]; else p.ratio = 1 / R;
        p.crop = fitRatio(inscribed(), 1 / R);
      }, { rebuildBase: false });
      if (a === 'fit') { E.zoom = 1; render(); return; }
      if (b.dataset.r) return change((p) => { p.ratio = b.dataset.r; if (p.out === 'exact') p.out = 'orig'; E.preset = null; p.crop = fitRatio(p.crop, ratioVal()); }, { rebuildBase: false });
      if (b.dataset.pr) { const [, , w, h] = PRESETS.find((x) => x[0] === b.dataset.pr); E.preset = b.dataset.pr; return change((p) => { p.out = 'exact'; p.ow = w; p.oh = h; p.crop = fitRatio(inscribed(), w / h); }, { rebuildBase: false }); }
      if (b.dataset.z) return change((p) => (p[b.dataset.z] = b.dataset.z === 'st' ? 0 : 100), { reset: b.dataset.z === 'st' });
    });
    // csúszkák: húzás közben élő előnézet, elengedéskor egy visszavonási lépés
    for (const k of ['st', 'b', 'c', 's']) {
      const inp = q(`[data-k="${k}"]`); let before = null;
      inp.onpointerdown = () => (before = snap());
      inp.oninput = () => { if (!E.img) return; E.p[k] = +inp.value; rebuild(k === 'st'); render(); };
      inp.onchange = () => { if (before) { commit(before); before = null; } };
    }
    q('[data-k="out"]').onchange = (e) => change((p) => {
      p.out = e.target.value;
      if (p.out === 'exact' && !(p.ow && p.oh)) { const o = outSize(); p.ow = o.w; p.oh = o.h; }
      p.crop = fitRatio(p.crop, ratioVal());
    }, { rebuildBase: false });
    for (const k of ['ow', 'oh']) q(`[data-k="${k}"]`).onchange = (e) => change((p) => { p[k] = Math.max(16, Math.min(8000, +e.target.value || 0)); p.out = 'exact'; E.preset = null; p.crop = fitRatio(p.crop, ratioVal()); }, { rebuildBase: false });
    q('[data-o="zoom"]').oninput = (e) => { E.zoom = +e.target.value; render(); };
    const stage = q('[data-o="stage"]');
    stage.addEventListener('wheel', (e) => { if (!E.img) return; e.preventDefault(); E.zoom = Math.max(1, Math.min(4, E.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); render(); }, { passive: false });
    // kivágó keret: mozgatás, átméretezés a 8 fogóval, vagy új keret rajzolása a keret mellett
    stage.addEventListener('pointerdown', (e) => {
      const wrap = q('.ce-wrap'); if (!E.img || !wrap || e.button !== 0) return;
      e.preventDefault();
      const r = wrap.getBoundingClientRect(), W = E.base.width, H = E.base.height;
      const pt = (ev) => ({ x: Math.max(0, Math.min(W, ((ev.clientX - r.left) / r.width) * W)), y: Math.max(0, Math.min(H, ((ev.clientY - r.top) / r.height) * H)) });
      const h = e.target.dataset?.h, inBox = e.target.closest('.ce-box');
      const s0 = pt(e), c0 = { ...E.p.crop }, R = ratioVal(), before = snap();
      const mode = h || (inBox ? 'move' : 'new');
      const mv = (ev) => {
        const p1 = pt(ev), dx = p1.x - s0.x, dy = p1.y - s0.y, c = E.p.crop;
        if (mode === 'move') { c.x = c0.x + dx; c.y = c0.y + dy; clampCrop(); return layout(); }
        let x1 = c0.x, y1 = c0.y, x2 = c0.x + c0.w, y2 = c0.y + c0.h;
        if (mode === 'new') { x1 = s0.x; y1 = s0.y; x2 = p1.x; y2 = p1.y; if (x2 < x1) [x1, x2] = [x2, x1]; if (y2 < y1) [y1, y2] = [y2, y1]; }
        else { if (mode.includes('w')) x1 = Math.min(x2 - 16, c0.x + dx); if (mode.includes('e')) x2 = Math.max(x1 + 16, c0.x + c0.w + dx); if (mode.includes('n')) y1 = Math.min(y2 - 16, c0.y + dy); if (mode.includes('s')) y2 = Math.max(y1 + 16, c0.y + c0.h + dy); }
        let w = x2 - x1, hh = y2 - y1;
        if (R) { // arány megtartása: a mozgatott oldal(ak)hoz igazít
          if (mode === 'n' || mode === 's') { w = hh * R; const cx = c0.x + c0.w / 2; x1 = cx - w / 2; }
          else if (mode === 'e' || mode === 'w') { hh = w / R; const cy = c0.y + c0.h / 2; y1 = cy - hh / 2; }
          else { if (w / hh > R) w = hh * R; else hh = w / R; if (mode.includes('w') || (mode === 'new' && p1.x < s0.x)) x1 = x2 - w; if (mode.includes('n') || (mode === 'new' && p1.y < s0.y)) y1 = y2 - hh; }
          // a képen belül tartás az arány megőrzésével
          const k = Math.min(1, x1 < 0 ? (w + x1) / w : 1, y1 < 0 ? (hh + y1) / hh : 1, (x1 + w) > W ? (W - Math.max(0, x1)) / w : 1, (y1 + hh) > H ? (H - Math.max(0, y1)) / hh : 1);
          if (k < 1) { const nw = w * k, nh = hh * k; if (mode.includes('w') || x1 < 0) x1 = Math.max(0, x1 + (w - nw)); if (mode.includes('n') || y1 < 0) y1 = Math.max(0, y1 + (hh - nh)); w = nw; hh = nh; }
        }
        c.x = x1; c.y = y1; c.w = Math.max(16, w); c.h = Math.max(16, hh); clampCrop(); layout();
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (E.p.crop.w < 20 || E.p.crop.h < 20) E.p.crop = c0; commit(before); render(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  }

  window.CropEditor = { open, close };
})();
