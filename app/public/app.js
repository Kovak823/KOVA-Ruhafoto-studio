// Ruhafotó stúdió – felület
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const thumbUrl = (p, size = 360) => `/api/thumb?path=${enc(p)}&size=${size}`;
const fileUrl = (p, v = '') => `/api/file?path=${enc(p)}${v ? '&v=' + v : ''}`;

const S = {
  opts: null, config: null, examples: new Set(),
  settings: null, folder: null, active: null, selected: new Set(),
  jobs: [], comfy: {}, models: { files: [], download: {} }, sys: [],
  mode: 'compare', result: null, // {jobId, view}
  split: 50, avg: { test: 100, final: 240 },
};

async function api(url, body, method) {
  const r = await fetch(url, body !== undefined ? { method: method || 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { method: method || 'GET' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Hiba: ' + r.status);
  return j;
}
let toastT;
function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), err ? 6000 : 3000);
}
const fmtDur = (s) => { s = Math.max(0, Math.round(s)); return s >= 3600 ? `${Math.floor(s / 3600)} ó ${Math.round((s % 3600) / 60)} p` : s >= 60 ? `${Math.floor(s / 60)} p ${s % 60} mp` : `${s} mp`; };
const fmtGB = (b) => (b / 1e9).toFixed(b > 1e10 ? 0 : 1) + ' GB';

// ================= indulás =================
async function init() {
  const st = await api('/api/state');
  S.opts = st.options; S.config = st.config; S.examples = new Set(st.examples); S.examplesLarge = new Set(st.examplesLarge || []);
  S.jobs = st.jobs; S.comfy = st.comfy; S.models = st.models; S.sys = st.sys; S.avg = st.avg;
  const saved = JSON.parse(localStorage.getItem('vinted.settings') || 'null');
  S.settings = { ...st.options.defaults, ...(saved || {}) };
  if (!saved?.platform) Object.assign(S.settings, { platform: 'vinted', ratio: '4:5', finalSize: 2000 }); // régi mentés → Vinted alap
  S.items = st.items || [];
  S.split = 50;
  renderItems();
  renderQuick(); renderSettings(); renderComfy(); renderModels(); renderSys(); renderQueue(); renderViewer();
  const last = localStorage.getItem('vinted.folder');
  openFolder(last || st.config.quickFolders[0]).catch(() => {});
  connectEvents();
}

function connectEvents() {
  const es = new EventSource('/api/events');
  es.addEventListener('sys', (e) => { const s = JSON.parse(e.data); S.sys.push(s); if (S.sys.length > 300) S.sys.shift(); renderSys(); window.KovaAlerts?.check(s); });
  es.addEventListener('jobs', (e) => {
    const prev = new Map(S.jobs.map((j) => [j.id, j.status]));
    S.jobs = JSON.parse(e.data);
    for (const j of S.jobs) {
      const was = prev.get(j.id);
      if (was && was !== j.status) {
        if (j.status === 'done') {
          if (j.kind === 'example') { S.examples.add(j.exampleKey); S.examplesLarge.add(j.exampleKey); S.exV = Date.now(); renderSettings(); window.refreshLightbox?.(j.exampleKey); }
          if (!j.itemId && j.source === S.active && j.results.length) { S.result = { jobId: j.id, view: j.results[0].view }; S.mode = 'compare'; }
          if (j.itemId && j.itemId === S.activeItem) S.itemJobId = j.id;
          if (j.itemId && j.kind === 'final') setTimeout(() => window.Listing?.offer(j), 400);
          toast(`${j.kind === 'final' ? 'Végleges' : j.kind === 'example' ? 'Példakép' : 'Teszt'} kész: ${j.sourceName}`);
        }
        if (j.status === 'error') toast(`Hiba (${j.sourceName}): ${j.error}`, true);
      }
    }
    renderQueue(); renderResults(); renderGridBadges(); updateEta(); renderItems();
    if (S.activeItem) renderItemJobs();
    renderViewer();
  });
  es.addEventListener('items', (e) => { S.items = JSON.parse(e.data); renderItems(); if (S.activeItem) renderItem(); window.Tray?.render(); });
  es.addEventListener('comfy', (e) => { S.comfy = JSON.parse(e.data); renderComfy(); });
  es.addEventListener('models', (e) => { S.models = JSON.parse(e.data); renderModels(); });
  es.onerror = () => { $('#comfyBtn').innerHTML = '<span class="dot bad"></span> Az alkalmazás szervere nem válaszol'; };
}

// ================= képek (bal) =================
function renderQuick() {
  $('#quick').innerHTML = S.config.quickFolders.map((f) => `<span class="chip" data-p="${esc(f)}">${esc(f.split(/[\\/]/).pop())}</span>`).join('') + `<span class="chip" data-p="__uploads">Feltöltöttek</span>`;
  $$('#quick .chip').forEach((c) => c.onclick = () => openFolder(c.dataset.p === '__uploads' ? S.config.uploadDir || 'C:\\Akos_uj\\VINTED\\app\\data\\uploads' : c.dataset.p).catch((e) => toast(e.message, true)));
}

async function openFolder(p) {
  p = String(p || '').trim().replace(/^"|"$/g, '');
  if (!p) return;
  const f = await api('/api/folder?path=' + enc(p));
  S.folder = f; S.selected.clear();
  localStorage.setItem('vinted.folder', f.path);
  $('#pathInput').value = f.path;
  $('#crumb').textContent = f.path;
  $('#folders').innerHTML = (f.parent ? `<button class="folder" data-p="${esc(f.parent)}">⬑ Fel</button>` : '') +
    f.folders.map((d) => `<button class="folder" data-p="${esc(d.path)}">📁 ${esc(d.name)}</button>`).join('');
  $$('#folders .folder').forEach((b) => b.onclick = () => openFolder(b.dataset.p).catch((e) => toast(e.message, true)));
  renderGrid();
  if (f.focus) setActive(f.focus);
  else if (!f.images.some((i) => i.path === S.active) && f.images[0]) setActive(f.images[0].path);
}

function renderGrid() {
  const imgs = S.folder?.images || [];
  $('#grid').innerHTML = imgs.length ? imgs.map((i) => `<div class="thumb" data-p="${esc(i.path)}"><img loading="lazy" src="${thumbUrl(i.path)}" alt=""><span class="ck">✓</span><span class="nm">${esc(i.name)}</span></div>`).join('')
    : '<div class="muted small" style="grid-column:1/3">Nincs kép ebben a mappában.</div>';
  $$('#grid .thumb').forEach((t) => {
    t.onclick = (e) => {
      const p = t.dataset.p;
      if (e.target.classList.contains('ck') || e.ctrlKey) { toggleSel(p); return; }
      if (e.shiftKey && S.active) { selectRange(S.active, p); return; }
      setActive(p);
    };
  });
  renderGridState(); renderGridBadges();
}
function toggleSel(p) { S.selected.has(p) ? S.selected.delete(p) : S.selected.add(p); renderGridState(); updateEta(); }
function selectRange(a, b) {
  const list = S.folder.images.map((i) => i.path);
  const [i, j] = [list.indexOf(a), list.indexOf(b)].sort((x, y) => x - y);
  list.slice(i, j + 1).forEach((p) => S.selected.add(p));
  renderGridState(); updateEta();
}
function renderGridState() {
  const order = [...S.selected];
  $$('#grid .thumb').forEach((t) => {
    t.classList.toggle('active', t.dataset.p === S.active && !S.activeItem); t.classList.toggle('sel', S.selected.has(t.dataset.p));
    const k = order.indexOf(t.dataset.p), ck = $('.ck', t);
    ck.textContent = k >= 0 ? k + 1 : '✓'; ck.classList.toggle('num', k >= 0);
  });
  $('#selCount').textContent = `${S.selected.size} kijelölve`;
  $('#newItem').disabled = !S.selected.size;
  $('#newItem').textContent = S.selected.size ? `➕ Ruhadarab a ${S.selected.size} kijelölt fotóból` : '➕ Ruhadarab a kijelöltekből';
}
function renderGridBadges() {
  const done = new Map();
  for (const j of S.jobs) if (j.status === 'done' && j.kind !== 'example') done.set(j.source, (done.get(j.source) || 0) + j.results.length);
  $$('#grid .thumb').forEach((t) => {
    let b = $('.badge', t); const n = done.get(t.dataset.p);
    if (n && !b) { b = document.createElement('span'); b.className = 'badge'; t.appendChild(b); }
    if (b) { if (n) b.textContent = n; else b.remove(); }
  });
}
function setActive(p) {
  S.active = p;
  if (S.activeItem) closeItem(false);
  const mine = S.jobs.filter((j) => j.source === p && j.results.length).at(-1);
  S.result = mine ? { jobId: mine.id, view: mine.results[0].view } : null;
  renderGridState(); renderViewer(); renderResults(); updateEta();
}
$('#selAll').onclick = () => { (S.folder?.images || []).forEach((i) => S.selected.add(i.path)); renderGridState(); updateEta(); };
$('#selNone').onclick = () => { S.selected.clear(); renderGridState(); updateEta(); };
$('#pathForm').onsubmit = (e) => { e.preventDefault(); openFolder($('#pathInput').value).catch((er) => toast(er.message, true)); };

// ---- feltöltés: gombok és fogd-és-vidd ----
const isImg = (n) => /\.(jpe?g|png|webp|heic|heif|bmp|tiff?)$/i.test(n);
async function uploadFiles(items, label) {
  items = items.filter((x) => isImg(x.name));
  if (!items.length) return toast('Nem találtam képet a húzott elemek között', true);
  const batch = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + (label ? '_' + label : '');
  let folder = null;
  for (const [i, it] of items.entries()) {
    toast(`Feltöltés ${i + 1}/${items.length}: ${it.name}`);
    const r = await fetch(`/api/upload?batch=${enc(batch)}&name=${enc(it.rel || it.name)}`, { method: 'POST', body: it.file });
    const j = await r.json();
    if (!r.ok) { toast(j.error, true); continue; }
    folder = j.folder;
  }
  if (folder) { await openFolder(folder); toast(`${items.length} kép feltöltve`); }
}
$('#fileInput').onchange = (e) => uploadFiles([...e.target.files].map((f) => ({ file: f, name: f.name })));
$('#dirInput').onchange = (e) => {
  const fs = [...e.target.files];
  const root = fs[0]?.webkitRelativePath.split('/')[0];
  uploadFiles(fs.map((f) => ({ file: f, name: f.name, rel: f.webkitRelativePath.split('/').slice(1).join('/') })), root);
};
// ---- Új ruhadarab: 3–5 fotó egyszerre → feltöltés + ruhadarab + megnyitás ----
const natCmp = new Intl.Collator('hu', { numeric: true }).compare;
async function createItemFromFiles(files) {
  files = files.filter((f) => isImg(f.name)).sort((a, b) => natCmp(a.name, b.name));
  if (!files.length) return toast('Nem találtam képet – JPG, PNG, HEIC fotókat húzz ide', true);
  if (files.length > 8) return toast(`${files.length} képet adtál meg – egy ruhához 3–5 fotó kell. Több ruhához használd a „Fotók” fület.`, true);
  const batch = 'ruha_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const paths = [];
  for (const [i, f] of files.entries()) {
    toast(`Feltöltés ${i + 1}/${files.length}: ${f.name}`);
    const r = await fetch(`/api/upload?batch=${enc(batch)}&name=${enc(f.name)}`, { method: 'POST', body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(j.error || 'Feltöltési hiba', true); return; }
    paths.push(j.file);
  }
  try {
    const it = await api('/api/items', { paths });
    await openFolder(paths[0].replace(/[\\/][^\\/]+$/, '')).catch(() => {}); // előbb a mappa (ez egyedi kép módra váltana)
    if (!itemById(it.id)) S.items.push(it);
    renderItems(); openItem(it.id);
    toast(`Ruhadarab kész (${paths.length} fotó) – ellenőrizd a szerepeket, majd „Teszt képsor”`);
  } catch (e) { toast(e.message, true); }
}
$('#newDropInput').onchange = (e) => { createItemFromFiles([...e.target.files]); e.target.value = ''; };
const nd = $('#newDrop');
nd.addEventListener('dragover', (e) => { e.preventDefault(); nd.classList.add('on'); });
nd.addEventListener('dragleave', () => nd.classList.remove('on'));
nd.addEventListener('drop', (e) => {
  e.preventDefault(); e.stopPropagation(); nd.classList.remove('on');
  dragN = 0; $('#drop').classList.remove('on');
  window.NewItem.open([...e.dataTransfer.files]); // a helyek (elöl/hátul/anyag/hiba) ellenőrzéséhez
});

let dragN = 0;
const isExternal = (e) => [...(e.dataTransfer?.types || [])].some((t) => t === 'Files' || t === 'text/plain' || t === 'text/uri-list') && !S.internalDrag;
addEventListener('dragstart', () => (S.internalDrag = true)); addEventListener('dragend', () => (S.internalDrag = false));
addEventListener('dragenter', (e) => { if (!isExternal(e)) return; e.preventDefault(); dragN++; $('#drop').classList.add('on'); });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; $('#drop').classList.remove('on'); } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault(); dragN = 0; $('#drop').classList.remove('on');
  if (S.internalDrag) { S.internalDrag = false; return; } // az oldalon belüli húzás nem feltöltés
  const dt = e.dataTransfer;
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) { // szövegként húzott elérési út
    const t = dt.getData('text/plain');
    if (t) openFolder(t).catch((er) => toast(er.message, true));
    return;
  }
  const out = [];
  async function walk(entry, prefix) {
    if (entry.isFile) { const file = await new Promise((r, j) => entry.file(r, j)); out.push({ file, name: file.name, rel: prefix + file.name }); return; }
    const reader = entry.createReader();
    let batch;
    do { batch = await new Promise((r, j) => reader.readEntries(r, j)); for (const c of batch) await walk(c, prefix + entry.name + '/'); } while (batch.length);
  }
  for (const en of entries) await walk(en, '');
  const label = entries.length === 1 && entries[0].isDirectory ? entries[0].name : '';
  // egy mappa: a mappanév már a batch nevében van, az elérési útból levesszük
  if (label) out.forEach((o) => (o.rel = o.rel.split('/').slice(1).join('/')));
  uploadFiles(out, label);
});

// ================= megjelenítő (közép) =================
function jobById(id) { return S.jobs.find((j) => j.id === id); }
function currentResult() {
  if (!S.result) return null;
  const j = jobById(S.result.jobId);
  const r = j?.results.find((x) => x.view === S.result.view);
  return r ? { job: j, res: r } : null;
}

function renderViewer() {
  const v = $('#viewer');
  $$('#viewMode button').forEach((b) => b.classList.toggle('on', b.dataset.m === S.mode));
  let srcPath = S.active, cr = currentResult(), title, running;
  if (S.activeItem) { // ruhadarab mód: a kiválasztott képsor-elem
    const it = itemById(S.activeItem), step = curStep(), job = itemJob();
    const res = job && step ? job.results.find((r) => r.view === step.id) : null;
    srcPath = step?.src || it?.photos.find((p) => p.role === 'front')?.path;
    cr = res ? { job, res } : null;
    title = `${it?.name || ''} · ${step ? step.label : ''}`;
    running = S.jobs.find((j) => j.itemId === S.activeItem && (j.status === 'running' || j.status === 'queued'));
  } else running = S.jobs.find((j) => j.source === S.active && !j.itemId && (j.status === 'running' || j.status === 'queued'));
  if (!srcPath) { v.className = 'viewer'; v.dataset.key = ''; v.innerHTML = '<div class="empty">Húzz ide képeket, vagy nyiss meg egy mappát.<br><small>HEIC (iPhone), JPG, PNG, WEBP</small></div>'; $('#activeName').textContent = 'Válassz ki egy képet bal oldalt'; return; }
  $('#activeName').textContent = title || srcPath.split(/[\\/]/).pop();
  if (cr?.res.src) srcPath = cr.res.src; // pl. ruhadarab-képsor címkéje: a címkefotóval hasonlítsa
  const orig = `/api/image?path=${enc(srcPath)}&size=1800`;
  const run = running ? `<div class="running">${running.status === 'running' ? '<span class="spin"></span>' : '⏳'} ${esc(running.phase)} · ${Math.round(running.progress * 100)}%${running.eta ? ' · még kb. ' + fmtDur(running.eta) : ''}<div class="bar"><i style="width:${running.progress * 100}%"></i></div></div>` : '';
  const key = `${srcPath}|${cr?.res.file}|${S.mode}`;
  if (v.dataset.key === key) { // csak a futásjelzőt frissítjük, a képeket nem töltjük újra
    const old = $('.running', v); if (old) old.remove();
    if (run) v.insertAdjacentHTML('beforeend', run);
    return;
  }
  v.dataset.key = key;
  if (S.mode === 'orig' || !cr) {
    v.className = 'viewer';
    v.innerHTML = `<img class="layer" src="${orig}" draggable="false"><span class="tag l">Eredeti</span>${!cr && S.mode !== 'orig' ? `<span class="tag r">Még nincs eredmény – nyomd meg a „${S.activeItem ? 'Teszt képsor' : 'Teszt kép'}” gombot</span>` : ''}${run}`;
  } else if (S.mode === 'result') {
    v.className = 'viewer';
    v.innerHTML = `<img class="layer" src="${fileUrl(cr.res.file, cr.job.finished)}" draggable="false"><span class="tag l">${cr.job.kind === 'final' ? 'Végleges' : 'Teszt'} · ${esc(cr.res.label || viewName(cr.res.view))} · ${cr.res.w}×${cr.res.h}${cr.res.ai === false ? ' · valódi fotó (AI nélkül)' : ''}</span>${run}`;
  } else {
    v.className = 'viewer compare';
    v.innerHTML = `<img class="layer" src="${orig}" draggable="false"><img class="layer top" src="${fileUrl(cr.res.file, cr.job.finished)}" draggable="false"><div class="handle"></div><span class="tag l">Eredeti</span><span class="tag r">${cr.job.kind === 'final' ? 'Végleges' : 'Teszt'} · ${esc(cr.res.label || viewName(cr.res.view))}</span>${run}`;
    applySplit();
  }
  // nagyítás: a képrétegek egy közös, nagyítható keretbe kerülnek (összehasonlításnál együtt mozognak)
  const zw = document.createElement('div'); zw.className = 'zw';
  $$('img.layer', v).forEach((im) => zw.appendChild(im));
  v.prepend(zw);
  if (S.zoomKey !== srcPath) { S.zoomKey = srcPath; S.zoom = { z: 1, x: 0, y: 0 }; }
  v.insertAdjacentHTML('beforeend', `<div class="zoomctl" title="Nagyítás: görgő vagy dupla kattintás · húzással mozgatod"><button data-z="-">−</button><span class="zl"></span><button data-z="+">+</button><button data-z="0" title="Teljes kép">⤢</button></div>`);
  $$('.zoomctl button', v).forEach((b) => { b.onpointerdown = (e) => e.stopPropagation(); b.onclick = (e) => { e.stopPropagation(); const r = v.getBoundingClientRect(); b.dataset.z === '0' ? setZoom(1) : setZoom(S.zoom.z * (b.dataset.z === '+' ? 1.5 : 1 / 1.5), r.width / 2, r.height / 2); }; });
  applyZoom();
  if (cr && S.mode !== 'orig') {
    v.insertAdjacentHTML('beforeend', `<button class="vsave" title="Ez a kép – mentés a választott helyre (Ctrl+S)">💾 Mentés</button>`);
    const b = $('.vsave', v);
    b.onpointerdown = (e) => e.stopPropagation(); // ne mozdítsa az összehasonlító csúszkát
    b.onclick = (e) => { e.stopPropagation(); saveImage(cr.res.file, saveName(cr.res.file, cr.job.itemName)); };
  }
}
function applySplit() {
  const v = $('#viewer'), top = $('.top', v), h = $('.handle', v);
  if (!top) return;
  const z = S.zoom || { z: 1, x: 0, y: 0 }, W = v.clientWidth || 1;
  const local = ((S.split / 100) * W - z.x) / z.z / W * 100; // a csúszka a képernyőn marad, a vágás a nagyított képhez igazodik
  top.style.clipPath = `inset(0 0 0 ${Math.max(0, Math.min(100, local))}%)`;
  h.style.left = S.split + '%';
}
// ---- nagyítás a középső képen (görgő, dupla katt, +/− gombok, húzással mozgatás) ----
S.zoom = { z: 1, x: 0, y: 0 };
function applyZoom() {
  const v = $('#viewer'), zw = $('.zw', v); if (!zw) return;
  const W = v.clientWidth, H = v.clientHeight, z = S.zoom;
  z.x = Math.min(0, Math.max(W - W * z.z, z.x)); z.y = Math.min(0, Math.max(H - H * z.z, z.y));
  zw.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.z})`;
  v.classList.toggle('zoomed', z.z > 1.01);
  const zl = $('.zoomctl .zl', v); if (zl) zl.textContent = Math.round(z.z * 100) + '%';
  applySplit();
}
function setZoom(nz, cx, cy) {
  const v = $('#viewer'), z = S.zoom;
  nz = Math.max(1, Math.min(8, nz));
  if (cx === undefined) { cx = v.clientWidth / 2; cy = v.clientHeight / 2; }
  z.x = cx - (cx - z.x) * (nz / z.z); z.y = cy - (cy - z.y) * (nz / z.z); z.z = nz;
  if (nz === 1) { z.x = 0; z.y = 0; }
  applyZoom();
}
$('#viewer').addEventListener('wheel', (e) => {
  if (!$('.zw', $('#viewer'))) return;
  e.preventDefault();
  const r = $('#viewer').getBoundingClientRect();
  setZoom(S.zoom.z * (e.deltaY < 0 ? 1.25 : 1 / 1.25), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
$('#viewer').addEventListener('dblclick', (e) => {
  if (!$('.zw', $('#viewer')) || e.target.closest('button')) return;
  const r = $('#viewer').getBoundingClientRect();
  S.zoom.z > 1.01 ? setZoom(1) : setZoom(3, e.clientX - r.left, e.clientY - r.top);
});
addEventListener('resize', () => applyZoom());
$('#viewer').addEventListener('pointerdown', (e) => {
  const v = $('#viewer');
  if (e.target.closest('button')) return;
  const r0 = v.getBoundingClientRect(), nearHandle = Math.abs(e.clientX - r0.left - (S.split / 100) * r0.width) < 26;
  if (S.zoom.z > 1.01 && (e.button === 1 || (e.button === 0 && !(v.classList.contains('compare') && nearHandle)))) { // mozgatás
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, ox = S.zoom.x, oy = S.zoom.y;
    v.setPointerCapture(e.pointerId); v.classList.add('panning');
    const mv = (ev) => { S.zoom.x = ox + ev.clientX - sx; S.zoom.y = oy + ev.clientY - sy; applyZoom(); };
    const up = () => { v.removeEventListener('pointermove', mv); v.removeEventListener('pointerup', up); v.removeEventListener('pointercancel', up); v.classList.remove('panning'); };
    v.addEventListener('pointermove', mv); v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
    return;
  }
  if (!v.classList.contains('compare') || e.button !== 0) return;
  e.preventDefault(); // ne induljon a böngésző saját kép-húzása
  // a képen belüli rész: a csúszka a kép széléig mehet
  const top = $('.top', v);
  const move = (ev) => { const r = v.getBoundingClientRect(); S.split = Math.max(0, Math.min(100, ((ev.clientX - r.left) / r.width) * 100)); applySplit(); };
  move(e);
  v.setPointerCapture(e.pointerId); v.classList.add('dragging');
  const up = () => { v.removeEventListener('pointermove', move); v.removeEventListener('pointerup', up); v.removeEventListener('pointercancel', up); v.classList.remove('dragging'); };
  v.addEventListener('pointermove', move); v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
});
$('#viewer').addEventListener('dragstart', (e) => e.preventDefault());
$$('#viewMode button').forEach((b) => b.onclick = () => { S.mode = b.dataset.m; renderViewer(); });
const viewName = (id) => S.opts.views.find((v) => v.id === id)?.label || id;

// ---- Eredmények: szűrés, rendezés, csoportok, többes kijelölés ----
S.resSel = new Set(); S.resFilter = 'all'; S.resSort = localStorage.getItem('vinted.resSort') || 'type'; S.resOrder = [];
const resKey = (j, r) => `${j.id}|${r.view}`;
const resType = (j) => (j.itemId ? 'item' : j.kind === 'final' ? 'final' : 'test');
const TYPE_LABEL = { final: 'Végleges képek', test: 'Teszt képek', item: 'Ruhadarab képsorok' };
const KIND_SHORT = { final: 'Végleges', test: 'Teszt' };
const fmtTime = (t) => { const d = new Date(t); return `${d.toLocaleDateString('hu', { month: '2-digit', day: '2-digit' })} ${d.toLocaleTimeString('hu', { hour: '2-digit', minute: '2-digit' })}`; };
function resEntries() {
  const out = [];
  for (const j of S.jobs) if (j.source === S.active && j.kind !== 'example') for (const r of j.results) out.push({ j, r, key: resKey(j, r), type: resType(j) });
  return out;
}
function resName(j, r) {
  const base = j.itemId ? j.itemName : j.sourceName.replace(/\.[^.]+$/, '');
  const t = fmtTime(j.finished || j.created).replace(/[.:]/g, '').replace(/\s+/g, '_');
  return safeFile(`${base} - ${r.label || viewName(r.view)} (${j.kind === 'final' ? 'végleges' : 'teszt'} ${t}).jpg`);
}
function renderResults() {
  $('#resBox').hidden = !!S.activeItem;
  if (S.activeItem) { $('#toResults').hidden = true; return renderResActions(); }
  const all = resEntries();
  const keys = new Set(all.map((e) => e.key));
  for (const k of [...S.resSel]) if (!keys.has(k)) S.resSel.delete(k); // törölt / eltűnt elemek
  const running = S.jobs.filter((j) => j.source === S.active && !j.itemId && j.kind !== 'example' && (j.status === 'running' || j.status === 'queued'));
  const cnt = { all: all.length, final: 0, test: 0, item: 0 }; all.forEach((e) => cnt[e.type]++);
  $$('#resFilter button').forEach((b) => { b.classList.toggle('on', b.dataset.f === S.resFilter); b.textContent = `${{ all: 'Mind', final: 'Végleges', test: 'Teszt', item: 'Ruhadarab' }[b.dataset.f]} ${cnt[b.dataset.f] ? '(' + cnt[b.dataset.f] + ')' : ''}`; b.hidden = b.dataset.f !== 'all' && !cnt[b.dataset.f]; });
  $('#resSort').value = S.resSort;
  $('#resInfo').textContent = all.length ? `${all.length} kép` : '';
  $('#toResults').hidden = !all.length; $('#toResults').textContent = `⬇ Eredmények (${all.length})`;
  const list = all.filter((e) => S.resFilter === 'all' || e.type === S.resFilter);
  const time = (e) => e.j.finished || e.j.created;
  // csoportok: [{title, sub?, jobs: [{job, entries}]}]
  const byJob = (arr) => { const m = new Map(); for (const e of arr) { if (!m.has(e.j.id)) m.set(e.j.id, { job: e.j, entries: [] }); m.get(e.j.id).entries.push(e); } return [...m.values()]; };
  let groups;
  if (S.resSort === 'view') {
    const m = new Map();
    for (const e of [...list].sort((a, b) => time(b) - time(a))) { const l = e.r.label || viewName(e.r.view); if (!m.has(l)) m.set(l, []); m.get(l).push(e); }
    groups = [...m].map(([title, es]) => ({ title, flat: es }));
  } else if (S.resSort === 'type') {
    groups = ['final', 'test', 'item'].map((t) => ({ title: TYPE_LABEL[t], jobs: byJob(list.filter((e) => e.type === t).sort((a, b) => time(b) - time(a))) })).filter((g) => g.jobs.length);
  } else {
    const dir = S.resSort === 'new' ? -1 : 1;
    groups = [{ title: '', jobs: byJob([...list].sort((a, b) => dir * (time(a) - time(b)))) }];
  }
  S.resOrder = [];
  const tile = (e) => {
    S.resOrder.push(e.key);
    const on = S.result?.jobId === e.j.id && S.result?.view === e.r.view, sel = S.resSel.has(e.key);
    return `<div class="res ${on ? 'on' : ''} ${sel ? 'sel' : ''}" data-k="${esc(e.key)}" draggable="true" title="${esc((e.r.label || viewName(e.r.view)) + ' · ' + e.r.w + '×' + e.r.h + ' px · ' + fmtTime(time(e)))}">
      <img src="${fileUrl(e.r.file, e.j.finished)}" loading="lazy" draggable="false"><span class="ck">${sel ? '✓' : ''}</span>
      <span class="k ${e.j.kind}">${KIND_SHORT[e.j.kind] || ''}</span><div class="lb">${esc(e.r.label || viewName(e.r.view))}</div></div>`;
  };
  const jobHead = (job, es) => {
    const allSel = es.every((e) => S.resSel.has(e.key));
    return `<div class="jhead" title="${esc(settingsSummary(job.settings) + (job.fromJob ? ' · a tesztből felskálázva' : '') + ' · seed ' + job.seed)}"><label class="jck" title="A feladat összes képének kijelölése"><input type="checkbox" data-jsel="${job.id}" ${allSel ? 'checked' : ''}></label><span class="kind ${job.kind}">${job.itemId ? '👕 ' + esc(job.itemName) : KIND_SHORT[job.kind]}</span>
      <span class="muted small">${fmtTime(time({ j: job }))}${es.length > 1 ? ` · ${es.length} kép` : ''}</span></div>`;
  };
  let html = running.length ? `<div class="rgroup"><div class="gtitle2">Folyamatban</div><div class="rrow">${running.map((j) => `<div class="res"><div class="ph">${j.status === 'running' ? Math.round(j.progress * 100) + '%' : 'sorban'}</div><span class="k ${j.kind}">${KIND_SHORT[j.kind]}</span></div>`).join('')}</div></div>` : '';
  html += groups.map((g) => `<div class="rgroup ${g.flat ? '' : 'jobs'}">${g.title ? `<div class="gtitle2">${esc(g.title)} <span class="muted small">${g.flat ? g.flat.length : g.jobs.reduce((a, x) => a + x.entries.length, 0)}</span></div>` : ''}
    ${g.flat ? `<div class="rrow">${g.flat.map(tile).join('')}</div>` : g.jobs.map(({ job, entries }) => `<div class="rjob">${jobHead(job, entries)}<div class="rrow">${entries.map(tile).join('')}</div></div>`).join('')}</div>`).join('');
  $('#results').innerHTML = html || `<div class="muted small">${all.length ? 'Ebben a szűrésben nincs kép.' : 'Még nincs eredmény ehhez a képhez – nyomd meg a „Teszt kép” gombot.'}</div>`;
  const byKey = new Map(all.map((e) => [e.key, e]));
  $$('#results .res[data-k]').forEach((el) => el.onclick = (ev) => {
    const k = el.dataset.k;
    if (ev.target.classList.contains('ck') || ev.ctrlKey || ev.metaKey) { S.resSel.has(k) ? S.resSel.delete(k) : S.resSel.add(k); S.resLast = k; return renderResults(); }
    if (ev.shiftKey && S.resLast) { const a = S.resOrder.indexOf(S.resLast), b = S.resOrder.indexOf(k); S.resOrder.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => S.resSel.add(x)); return renderResults(); }
    const e = byKey.get(k); S.resLast = k;
    S.result = { jobId: e.j.id, view: e.r.view }; if (S.mode === 'orig') S.mode = 'compare';
    renderViewer(); renderResults();
  });
  $$('#results [data-jsel]').forEach((c) => c.onchange = () => { const es = all.filter((e) => e.j.id === c.dataset.jsel); es.forEach((e) => (c.checked ? S.resSel.add(e.key) : S.resSel.delete(e.key))); renderResults(); });
  const n = S.resSel.size;
  $('#resSelInfo').innerHTML = n ? `<b>${n} kép kijelölve</b>` : 'Jelölj ki képeket a sarokban lévő ☐-val (vagy Ctrl/Shift + kattintás)';
  $('#resSelNone').hidden = !n; $('#resSelAll').hidden = !list.length;
  $('#resSave').disabled = !n; $('#resDel').disabled = !n; $('#resToTray').disabled = !n;
  $('#resToTray').textContent = n ? `📁 Végleges mappába (${n})` : '📁 Végleges mappába'; $('#results').classList.toggle('selecting', n > 0);
  $('#resSave').textContent = n ? `💾 Mentés (${n})` : '💾 Kijelöltek mentése';
  $('#resDel').textContent = n ? `🗑 Törlés (${n})` : '🗑 Kijelöltek törlése';
  renderResActions();
  window.Tray?.render();
}
function selectedResults() { const m = new Map(resEntries().map((e) => [e.key, e])); return [...S.resSel].map((k) => m.get(k)).filter(Boolean); }
$$('#resFilter button').forEach((b) => b.onclick = () => { S.resFilter = b.dataset.f; renderResults(); });
$('#resSort').onchange = () => { S.resSort = $('#resSort').value; localStorage.setItem('vinted.resSort', S.resSort); renderResults(); };
$('#resSelAll').onclick = () => { resEntries().filter((e) => S.resFilter === 'all' || e.type === S.resFilter).forEach((e) => S.resSel.add(e.key)); renderResults(); };
$('#resSelNone').onclick = () => { S.resSel.clear(); renderResults(); };
$('#toResults').onclick = () => $('#resBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
$('#resSave').onclick = () => {
  const sel = selectedResults(); if (!sel.length) return;
  if (sel.length === 1) return saveImage(sel[0].r.file, resName(sel[0].j, sel[0].r));
  saveAll(sel.map((e) => ({ path: e.r.file, name: resName(e.j, e.r) })), (S.active || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, ''));
};
$('#resDel').onclick = async () => {
  const sel = selectedResults(); if (!sel.length) return;
  const fin = sel.filter((e) => e.j.kind === 'final').length;
  const ok = await kConfirm({ icon: '🗑', title: `${sel.length} kép törlése`, sev: 'critical',
    text: `A kijelölt ${sel.length} kép a <b>Lomtárba</b> kerül, onnan vissza tudod állítani.${fin ? `<br>Köztük <b>${fin} végleges</b> kép is van a KÉSZ mappából.` : ''}`,
    thumbs: sel.slice(0, 8).map((e) => fileUrl(e.r.file, e.j.finished)), ok: '🗑 Törlés' });
  if (!ok) return;
  try {
    const r = await api('/api/results/delete', { items: sel.map((e) => ({ jobId: e.j.id, view: e.r.view })) });
    if (S.result && sel.some((e) => e.j.id === S.result.jobId && e.r.view === S.result.view)) S.result = null;
    S.resSel.clear(); toast(`🗑 ${r.removed} kép törölve (${r.files} fájl a Lomtárban)`);
  } catch (e) { toast(e.message, true); }
};
// Stilizált megerősítő ablak (a terhelés-figyelő stílusában)
function kConfirm({ icon = '❓', title, text, ok = 'Rendben', cancel = 'Mégse', sev = 'warning', thumbs = [] }) {
  return new Promise((resolve) => {
    const d = document.createElement('div'); d.className = 'apop ' + sev;
    d.innerHTML = `<div class="apop-card"><div class="apop-head"><span class="apop-ic">${icon}</span><div><b>${esc(title)}</b></div></div>
      ${thumbs.length ? `<div class="cthumbs">${thumbs.map((u) => `<img src="${u}">`).join('')}</div>` : ''}
      <p>${text}</p><div class="apop-acts"><span class="spacer"></span><button class="btn ghost" data-n>${esc(cancel)}</button><button class="btn danger" data-y>${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    const done = (v) => { d.remove(); removeEventListener('keydown', key); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
    addEventListener('keydown', key);
    $('[data-y]', d).onclick = () => done(true); $('[data-n]', d).onclick = () => done(false);
    d.onclick = (e) => { if (e.target === d) done(false); };
    $('[data-y]', d).focus();
  });
}

// ---- kész kép mentése: „Mentés másként” ablak (Chrome/Edge), különben letöltés ----
const safeFile = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim();
function saveName(file, itemName) {
  let b = file.split(/[\\/]/).pop().replace(/^[a-z0-9]{6,}_(?=\d\d_)/i, ''); // teszt: <jobid>_01_elol.jpg → 01_elol.jpg
  return itemName ? `${safeFile(itemName)} - ${b}` : b;
}
const fileBlob = async (p) => { const r = await fetch(fileUrl(p)); if (!r.ok) throw new Error('A kép nem található: ' + p); return r.blob(); };
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function saveImage(path, name) {
  try {
    const blob = await fileBlob(path);
    if (window.showSaveFilePicker) {
      try {
        const h = await showSaveFilePicker({ suggestedName: name, startIn: 'pictures', types: [{ description: 'JPEG kép', accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        return toast('💾 Mentve: ' + h.name);
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    downloadBlob(blob, name); toast('💾 Letöltve a Letöltések mappába: ' + name);
  } catch (e) { toast(e.message, true); }
}
async function saveAll(list, label) {
  if (!list.length) return toast('Nincs még kész kép', true);
  try {
    if (window.showDirectoryPicker) {
      let dir;
      try { dir = await showDirectoryPicker({ id: 'kova-save', mode: 'readwrite', startIn: 'pictures' }); } catch (e) { if (e.name === 'AbortError') return; }
      if (dir) {
        if (label) dir = await dir.getDirectoryHandle(safeFile(label), { create: true });
        const used = new Set();
        for (const [i, x] of list.entries()) {
          toast(`Mentés ${i + 1}/${list.length}…`);
          let nm = label && x.name.startsWith(safeFile(label) + ' - ') ? x.name.slice(safeFile(label).length + 3) : x.name;
          for (let k = 2; used.has(nm.toLowerCase()); k++) nm = nm.replace(/( \(\d+\))?(\.\w+)$/, ` (${k})$2`);
          used.add(nm.toLowerCase());
          const fh = await dir.getFileHandle(nm, { create: true });
          const w = await fh.createWritable(); await w.write(await fileBlob(x.path)); await w.close();
        }
        return toast(`💾 ${list.length} kép mentve ide: ${dir.name}`);
      }
    }
    for (const x of list) { downloadBlob(await fileBlob(x.path), x.name); await new Promise((r) => setTimeout(r, 300)); }
    toast(`💾 ${list.length} kép letöltve a Letöltések mappába`);
  } catch (e) { toast(e.message, true); }
}
function currentSaveTarget() { // ami most a képernyőn van
  if (S.activeItem) {
    const job = itemJob(), st = curStep(), r = job && st && job.results.find((x) => x.view === st.id);
    return r ? { path: r.file, name: saveName(r.file, job.itemName), job } : job?.results.length ? { job } : null;
  }
  const cr = currentResult(); return cr ? { path: cr.res.file, name: saveName(cr.res.file), job: cr.job } : null;
}
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    const t = currentSaveTarget();
    if (t?.path) saveImage(t.path, t.name); else toast('Nincs kész kép kiválasztva a mentéshez', true);
  }
});

function settingsSummary(s) {
  const lab = (g, id) => S.opts.groups.find((x) => x.id === g)?.options.find((o) => o.id === id)?.label || id;
  return [lab('presentation', s.presentation), 'háttér: ' + (s.background === 'custom' ? s.customBackground || 'saját' : lab('background', s.background)), 'vasalás: ' + lab('ironing', s.ironing), lab('light', s.light)].join(' · ');
}
function renderResActions() {
  if (S.activeItem) return renderItemActions();
  const cr = currentResult();
  const el = $('#resActions');
  if (!cr) { el.innerHTML = ''; return; }
  const { job, res } = cr;
  const took = job.finished && job.started ? fmtDur((job.finished - job.started) / 1000) : '';
  el.innerHTML = `<div class="meta">${job.kind === 'final' ? 'Végleges' : 'Teszt'} · ${viewName(res.view)} · ${res.w}×${res.h} px · seed ${job.seed} · ${took} · ${esc(settingsSummary(job.settings))}</div>
    ${job.kind === 'test' ? `<button class="btn primary" id="raUp" title="Pontosan ezek a képek, ${S.settings.finalSize} px-re felskálázva">✔ Jó – végleges ebből (${job.results.length} kép, ${S.settings.finalSize} px)</button><button class="btn ghost" id="raFinal" title="8 lépés, 1,4 MP – eltérhet a teszttől">Részletgazdagabb újragenerálás</button>` : ''}
    <button class="btn save" id="raSave" title="Mentés a választott helyre (Ctrl+S)">💾 Kép mentése</button>
    <button class="btn ghost" id="raLoad">Beállítások visszatöltése</button>
    <button class="btn ghost" id="raOpen">Megnyitás mappában</button>`;
  $('#raSave').onclick = () => saveImage(res.file, saveName(res.file));
  $('#raOpen').onclick = () => api('/api/open', { path: res.file });
  $('#raLoad').onclick = () => { S.settings = { ...S.settings, ...job.settings, seed: job.seed }; saveSettings(); renderSettings(); toast('Beállítások visszatöltve (a seed is)'); };
  if (job.kind === 'test') {
    $('#raFinal').onclick = () => queueJobs('final', [job.source], { ...job.settings, views: job.views, finalSize: S.settings.finalSize, finalMode: 'detail' }, job.seed);
    $('#raUp').onclick = async () => {
      try { await api('/api/jobs', { fromJob: job.id, settings: { ...job.settings, finalSize: S.settings.finalSize, finalMode: 'upscale' } }); toast('Felskálázás sorba állítva'); } catch (e) { toast(e.message, true); }
    };
  }
}

// ================= feladatsor =================
function renderQueue() {
  const list = [...S.jobs].reverse();
  const act = S.jobs.filter((j) => j.status === 'running' || j.status === 'queued');
  const eta = act.reduce((a, j) => a + (j.eta || 0), 0);
  $('#queueInfo').textContent = act.length ? `${act.length} feladat van hátra · kb. ${fmtDur(eta)}` : list.length ? 'minden kész' : '';
  $('#queue').innerHTML = list.slice(0, 60).map((j) => {
    const kind = j.kind === 'final' ? 'Végleges' : j.kind === 'example' ? 'Példa' : 'Teszt';
    const el = j.started ? ((j.finished || Date.now()) - j.started) / 1000 : 0;
    const views = j.itemId ? '' : j.views.map(viewName).join(', ');
    return `<div class="job ${j.status}" data-id="${j.id}" data-src="${esc(j.source)}">
      <img src="${thumbUrl(j.source, 120)}" loading="lazy">
      <div><div class="t"><span class="kind ${j.kind}">${kind}</span><b>${esc(j.itemId ? '👕 ' + j.itemName : j.sourceName)}</b><span class="muted small">${esc(j.kind === 'example' ? j.exampleKey : j.itemId ? `${j.views.length} kép${j.fromJob ? ' · a tesztből' : ''}` : views)}</span></div>
        <div class="ph">${j.status === 'running' ? '<span class="spin"></span> ' : ''}${esc(j.phase)}${el ? ' · ' + fmtDur(el) : ''}${j.eta ? ' · még kb. ' + fmtDur(j.eta) : ''}</div>
        ${j.error ? `<div class="err">${esc(j.error)}</div>` : ''}
        ${j.status === 'running' || j.status === 'queued' ? `<div class="bar"><i style="width:${j.progress * 100}%"></i></div>` : ''}</div>
      <div>${j.status === 'running' || j.status === 'queued' ? `<button class="btn ghost" data-cancel="${j.id}">Mégse</button>` : `<button class="x" data-del="${j.id}" title="Eltávolítás a listából">✕</button>`}</div>
    </div>`;
  }).join('') || '<div class="muted small">Nincs feladat.</div>';
  $$('#queue [data-cancel]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); api(`/api/jobs/${b.dataset.cancel}/cancel`, {}); });
  $$('#queue [data-del]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); api(`/api/jobs/${b.dataset.del}`, {}, 'DELETE'); });
  $$('#queue .job').forEach((r) => r.onclick = () => {
    const j = jobById(r.dataset.id);
    if (j.kind === 'example') return;
    if (j.itemId) { openItem(j.itemId, j.id); return; }
    if (S.folder && !S.folder.images.some((i) => i.path === j.source)) openFolder(j.source).catch(() => {});
    S.active = j.source; S.result = j.results[0] ? { jobId: j.id, view: j.results[0].view } : null;
    renderGridState(); renderViewer(); renderResults();
  });
}
$('#clearDone').onclick = () => api('/api/jobs/clear', {});

// ================= beállítások (jobb) =================
function saveSettings() { localStorage.setItem('vinted.settings', JSON.stringify(S.settings)); }
function cardImg(group, id) {
  const key = `${group}_${id}`;
  return S.examples.has(key) ? `<img src="/examples/${key}.jpg${S.exV ? "?v=" + S.exV : ""}" loading="lazy" alt="" draggable="false">` : Illus.option(group, id, S.settings);
}
function presList() { const s = S.settings; return [s.presentation, ...(s.extraPresentations || []).filter((x) => x !== s.presentation)]; }
function presDesc(P) {
  const lab = (id) => S.opts.groups.find((g) => g.id === 'presentation').options.find((o) => o.id === id)?.label || id;
  const n = P.length;
  return `<div class="gdesc">
    <b>Amennyit kijelölsz, annyi képet készít</b> – mindegyik bemutatásból egy külön, önálló képet.
    <ul><li>Az <b>1. (fő kép)</b> lesz a borító; a további nézetek (¾, oldal, hátul…) is ebből készülnek.</li>
    <li>A többi kijelölt egy-egy <b>extra elölnézet</b> ugyanarról a ruháról (pl. láthatatlan baba + próbababa + női modell = 3 kép).</li>
    <li>Minden extra bemutatás kb. <b>+${fmtDur(S.avg.test)}</b> generálás.</li></ul>
    <div class="gnow">Most: ${n === 1 ? `<b>1 kép</b> – ${esc(lab(P[0]))}` : `<b>${n} kép</b> – ${P.map((x, i) => `${i + 1}. ${esc(lab(x))}`).join(', ')}`}</div></div>`;
}
function renderSettings() {
  const s = S.settings;
  window.Profile?.enforce(s);
  const P = presList();
  $('#groups').innerHTML = S.opts.groups.map((g) => `<div class="group"><div class="gtitle">${esc(g.label)}${g.help ? ` <span class="muted small">– ${esc(g.help)}</span>` : ''}${g.multi || g.id === 'presentation' ? ' <span class="muted small">(több is választható)</span>' : ''}</div>
    ${g.id === 'presentation' ? presDesc(P) : ''}
    <div class="cards">${g.options.map((o) => {
      const on = g.id === 'presentation' ? P.includes(o.id) : g.multi ? (s[g.id] || []).includes(o.id) : s[g.id] === o.id;
      const k = P.indexOf(o.id);
      const nr = g.id === 'presentation' && on && P.length > 1 ? `<span class="pnum" title="${k ? 'Külön extra kép' : 'Fő kép – ebből készülnek a további nézetek is'}">${k + 1}${k ? '' : ' · fő kép'}</span>` : '';
      return `<div class="card ${on ? 'on' : ''}" data-g="${g.id}" data-o="${o.id}" title="${esc(o.prompt || 'nem változtat')}"><div class="im" data-zoom="1" title="Kattints a nagyításhoz">${cardImg(g.id, o.id)}<span class="zoomic">🔍</span>${nr}</div>${esc(o.label)}${o.hint ? `<div class="h">${esc(o.hint)}</div>` : ''}</div>`;
    }).join('')}</div>
    ${g.id === 'background' && s.background === 'custom' ? `<input id="customBg" placeholder="pl. a sunny park with green grass (angolul a legjobb)" value="${esc(s.customBackground)}" style="margin-top:6px">` : ''}</div>`).join('');
  $$('#groups .card').forEach((c) => c.onclick = (e) => {
    if (e.target.closest('[data-zoom]')) return openLightbox(c.dataset.g, c.dataset.o);
    pickOption(c.dataset.g, c.dataset.o);
  });
  const cb = $('#customBg'); if (cb) cb.oninput = () => { s.customBackground = cb.value; saveSettings(); refreshPrompt(); };
  renderSettingsRest();
  window.Profile?.decorate();
}
function pickOption(gid, oid) {
    const s = S.settings;
    const g = S.opts.groups.find((x) => x.id === gid);
    const c = { dataset: { g: gid, o: oid } };
    if (g.id === 'presentation') {
      const L = presList();
      if (L.includes(c.dataset.o)) { if (L.length === 1) return toast('Legalább egy bemutatás kell – válassz egy másikat, mielőtt ezt kiveszed.'); L.splice(L.indexOf(c.dataset.o), 1); }
      else L.push(c.dataset.o);
      s.presentation = L[0]; s.extraPresentations = L.slice(1);
    } else if (g.multi) { const a = new Set(s[g.id] || []); a.has(c.dataset.o) ? a.delete(c.dataset.o) : a.add(c.dataset.o); s[g.id] = [...a]; }
    else s[g.id] = c.dataset.o;
    saveSettings(); renderSettings();
}
function renderSettingsRest() {
  const s = S.settings;

  $('#views').innerHTML = S.opts.views.map((v) => `<div class="card ${s.views.includes(v.id) || v.id === 'front' ? 'on' : ''}" data-v="${v.id}" title="${esc(v.lora || 'a fő szerkesztett kép')}"><div class="im">${Illus.view(v.id)}</div>${esc(v.label)}<div class="h">${esc(v.hint)}</div></div>`).join('');
  $$('#views .card').forEach((c) => c.onclick = () => {
    if (c.dataset.v === 'front') return toast('Az elölnézet mindig elkészül – a többi nézet ebből készül.');
    const a = new Set(s.views); a.has(c.dataset.v) ? a.delete(c.dataset.v) : a.add(c.dataset.v); s.views = [...a];
    saveSettings(); renderSettings();
  });
  const hasBack = S.activeItem && itemById(S.activeItem)?.photos.some((p) => p.role === 'back');
  const warns = S.opts.views.filter((v) => v.warn && s.views.includes(v.id) && !(v.id === 'back' && hasBack)).map((v) => v.warn);
  if (hasBack && s.views.includes('back')) warns.push('Van valódi hátfotó, ezért a hátoldal abból készül (nem kitalált).');
  if (['keep', 'flatlay'].includes(s.presentation) && s.views.some((v) => ['left34', 'right34', 'side'].includes(v))) warns.push('Kiterített (lapos) ruhánál az oldalnézetek kevésbé értelmesek – vállfán, láthatatlan babán, próbababán vagy modellen működnek a legjobban.');
  $('#viewWarn').hidden = !warns.length; $('#viewWarn').innerHTML = warns.map(esc).join('<br>');

  const plats = S.opts.platforms;
  $('#platform').innerHTML = plats.map((p) => `<button data-p="${p.id}" class="${s.platform === p.id ? 'on' : ''}">${esc(p.label)}${p.id === 'vinted' ? ' ★' : ''}</button>`).join('');
  $$('#platform button').forEach((b) => b.onclick = () => {
    const p = plats.find((x) => x.id === b.dataset.p); s.platform = p.id;
    if (p.ratio) { s.ratio = p.ratio; s.finalSize = p.size; }
    saveSettings(); renderSettings();
  });
  const pl = plats.find((x) => x.id === s.platform) || plats[0];
  const fit = (r) => (r === '1:1' ? ['Vinted ✓ (négyzet)', 'Facebook ✓'] : r === '4:5' || r === '3:4' ? ['Vinted ✓', 'Facebook ~ (négyzetre vágja, a margó miatt jó)'] : ['Vinted ~', 'Facebook ~']);
  const outPx = s.ratio === 'orig' ? `${s.finalSize} px (hosszabb oldal)` : (() => { const r = S.opts.ratios.find((x) => x.id === s.ratio); return r.w >= r.h ? `${s.finalSize}×${Math.round(s.finalSize * r.h / r.w)} px` : `${Math.round(s.finalSize * r.w / r.h)}×${s.finalSize} px`; })();
  $('#platformNote').innerHTML = `<b>${esc(s.ratio)} · ${outPx}</b> · ${fit(s.ratio).join(' · ')}<br>${esc(pl.note)}`;
  $('#customOut').hidden = s.platform !== 'custom';
  $('#itemOpts').hidden = !S.activeItem;
  const im = s.itemMode === 'full' ? 'full' : 'simple';
  $$('#itemMode button').forEach((b) => { b.classList.toggle('on', b.dataset.m === im); b.onclick = () => { s.itemMode = b.dataset.m; saveSettings(); renderSettings(); }; });
  $('#itemModeNote').innerHTML = im === 'simple'
    ? 'Minden fotóból <b>pontosan 1 kép</b>: elöl → elöl, hátul → hátul, anyag/címke → anyag, hiba → hiba. 3 fotó = 3 kép.'
    : 'Az elölnézetből a kiválasztott 3D nézetek is elkészülnek, és az eredeti fotók is bekerülhetnek.';
  $('#includeOriginals').closest('label').hidden = im === 'simple';
  const simpleItem = !!S.activeItem && im === 'simple';
  $('#views').closest('.group').classList.toggle('dim', simpleItem);
  $('#viewsTitle').innerHTML = simpleItem ? '3D nézetek <span class="muted small">– „Fotónként 1 kép” módban kimaradnak</span>' : S.activeItem ? '3D nézetek <span class="muted small">– az elkészült elölnézetből</span>' : 'Nézetek <span class="muted small">– mint egy webshopban</span>';
  // (az extra bemutatások már a „Bemutatás” kártyáin választhatók)
  $('#fabricRef').checked = !!s.fabricRef; $('#fabricRef').onchange = () => { s.fabricRef = $('#fabricRef').checked; saveSettings(); renderSettings(); };
  $('#includeOriginals').checked = !!s.includeOriginals; $('#includeOriginals').onchange = () => { s.includeOriginals = $('#includeOriginals').checked; saveSettings(); renderSettings(); };
  if (S.activeItem) loadPlan();

  $('#ratio').innerHTML = S.opts.ratios.map((r) => `<button data-r="${r.id}" class="${s.ratio === r.id ? 'on' : ''}">${esc(r.label)}</button>`).join('');
  $$('#ratio button').forEach((b) => b.onclick = () => { s.ratio = b.dataset.r; saveSettings(); renderSettings(); });
  $('#finalSize').innerHTML = S.opts.finalSizes.map((n) => `<button data-n="${n}" class="${s.finalSize === n ? 'on' : ''}">${n} px</button>`).join('');
  $$('#finalSize button').forEach((b) => b.onclick = () => { s.finalSize = Number(b.dataset.n); saveSettings(); renderSettings(); });
  $$('input[name=fm]').forEach((r) => { r.checked = r.value === s.finalMode; r.onchange = () => { s.finalMode = r.value; saveSettings(); updateEta(); }; });
  $('#outDir').textContent = S.config.outputDir; $('#outDir').title = S.config.outputDir;
  $('#extra').value = s.extra || '';
  $('#seed').value = s.seed ?? '';

  $('#preview').innerHTML = Illus.scene(s);
  $('#previewText').innerHTML = esc(settingsSummary(s)) + `<br><span class="muted small">${s.views.length ? 'Nézetek: ' + ['front', ...s.views.filter((v) => v !== 'front')].map(viewName).join(', ') : ''}</span>`;
  refreshPrompt(); updateEta();
}
let promptT;
function refreshPrompt() {
  clearTimeout(promptT);
  promptT = setTimeout(async () => {
    if (S.settings.promptOverride) { $('#promptBox').value = S.settings.promptOverride; return; }
    const r = await api('/api/prompt', S.settings).catch(() => null);
    if (r && document.activeElement !== $('#promptBox')) $('#promptBox').value = r.prompt;
  }, 150);
}
$('#extra').oninput = () => { S.settings.extra = $('#extra').value; saveSettings(); refreshPrompt(); };
$('#promptBox').oninput = () => { S.settings.promptOverride = $('#promptBox').value; saveSettings(); };
$('#promptReset').onclick = () => { S.settings.promptOverride = ''; saveSettings(); refreshPrompt(); toast('Az utasítás újra a beállításokból készül'); };
$('#seed').oninput = () => { const v = $('#seed').value.trim(); S.settings.seed = v === '' ? null : Number(v); saveSettings(); };
$('#outDir').onclick = () => api('/api/open', { path: S.config.outputDir });
$('#outDirChange').onclick = async () => {
  const p = prompt('Hova mentse a végleges képeket? (a forrásmappa nevével almappa készül)', S.config.outputDir);
  if (!p) return;
  S.config = (await api('/api/config', { outputDir: p })).config; renderSettings();
};

const finalAvg = () => (S.settings.finalMode === 'detail' ? S.avg.final_detail : S.avg.final);
function targets() { return S.selected.size ? [...S.selected] : S.active ? [S.active] : []; }
function updateEta() {
  if (S.activeItem) return updateItemEta();
  if (!$('#testEta')) { $('#testBtn').innerHTML = 'Teszt kép <small id="testEta"></small>'; $('#finalBtn').innerHTML = 'Végleges <small id="finalEta"></small>'; }
  const nv = 1 + S.settings.views.filter((v) => v !== 'front').length + presList().length - 1;
  $('#testEta').textContent = S.active ? `aktív kép · ${nv} kép · kb. ${fmtDur(S.avg.test * nv)}` : 'válassz képet';
  const t = targets().length;
  $('#finalEta').textContent = t ? `${t} fotó × ${nv} kép · kb. ${fmtDur(finalAvg() * nv * t)}` : 'válassz képet';
  $('#testBtn').disabled = !S.active; $('#finalBtn').disabled = !t;
}
async function queueJobs(kind, images, settings, seed) {
  if (!S.comfy.online) toast('A ComfyUI még nem fut – a feladat sorba áll, de indítsd el a ComfyUI-t (jobb felső gomb).', true);
  try {
    const r = await api('/api/jobs', { kind, images, settings, seed: seed ?? settings.seed ?? null });
    toast(`${r.ids.length} feladat sorba állítva`);
  } catch (e) { toast(e.message, true); }
}
$('#testBtn').onclick = () => {
  if (S.activeItem) return queueItem('test');
  if (S.active) queueJobs('test', [S.active], S.settings);
};
$('#finalBtn').onclick = () => {
  if (S.activeItem) return queueItem('final');
  const t = targets(); if (!t.length) return;
  const nv = 1 + S.settings.views.filter((v) => v !== 'front').length + presList().length - 1;
  if (t.length * nv > 3 && !confirm(`${t.length} fotó × ${nv} kép = ${t.length * nv} végleges kép.\nBecsült idő: ${fmtDur(finalAvg() * nv * t.length)}.\n\nIndulhat?`)) return;
  queueJobs('final', t, S.settings);
};
$('#buildExamples').onclick = async () => {
  if (!S.active) return toast('Előbb válassz ki egy képet', true);
  if (!confirm('Kb. 20 teszt generálása példaképnek (egy ruháról, minden beállítással). Ez eltart egy ideig. Indulhat?')) return;
  try { const r = await api('/api/examples', { image: S.active }); toast(`${r.count} példakép sorba állítva`); } catch (e) { toast(e.message, true); }
};

// ================= ComfyUI és modellek =================
function renderComfy() {
  const c = S.comfy, b = $('#comfyBtn');
  b.innerHTML = c.online ? '<span class="dot ok"></span> ComfyUI fut' : c.starting ? '<span class="spin"></span> ComfyUI indul…' : '<span class="dot bad"></span> ComfyUI indítása';
  const dev = c.stats?.devices?.[0];
  $('#comfyInfo').innerHTML = c.online
    ? `<div class="row"><span class="dot ok"></span> Fut: ${esc(c.url)} · ComfyUI ${esc(c.stats?.system?.comfyui_version || '')} · PyTorch ${esc(c.stats?.system?.pytorch_version || '')}</div>${dev ? `<div class="muted small">${esc(dev.name)} · szabad VRAM: ${fmtGB(dev.vram_free)} / ${fmtGB(dev.vram_total)}</div>` : ''}`
    : `<div class="row"><span class="dot ${c.starting ? 'warn' : 'bad'}"></span> ${c.starting ? 'Indul… (első indításkor kb. 1 perc)' : 'Nem fut'}</div>`;
  $('#comfyOpen').href = c.url || '#';
  $('#comfyStart').disabled = c.online || c.starting; $('#comfyStop').disabled = !c.online && !c.starting;
}
$('#comfyBtn').onclick = async () => {
  if (!S.comfy.online && !S.comfy.starting) { try { await api('/api/comfy/start', {}); S.comfy.starting = true; renderComfy(); toast('ComfyUI indul…'); } catch (e) { toast(e.message, true); } return; }
  openDlg('#comfyDlg'); pollLog();
};
$('#comfyStart').onclick = () => api('/api/comfy/start', {}).then(() => { S.comfy.starting = true; renderComfy(); }).catch((e) => toast(e.message, true));
$('#comfyStop').onclick = () => { if (confirm('Leállítod a ComfyUI-t? A futó generálás megszakad.')) api('/api/comfy/stop', {}); };
let logT;
async function pollLog() {
  clearTimeout(logT);
  if (!$('#comfyDlg').open) return;
  const r = await api('/api/comfy/log').catch(() => ({ log: '' }));
  const el = $('#comfyLog'); const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 20;
  el.textContent = r.log || '(nincs napló – a ComfyUI-t nem ez az alkalmazás indította)';
  if (atEnd) el.scrollTop = el.scrollHeight;
  logT = setTimeout(pollLog, 2000);
}

function renderModels() {
  const fs = S.models.files || [], d = S.models.download || {};
  const ok = fs.filter((f) => f.ok).length, missing = fs.length - ok;
  const anyPart = fs.some((f) => !f.ok && f.partial);
  $('#modelsBtn').innerHTML = missing ? `<span class="dot ${anyPart || d.running ? 'warn' : 'bad'}"></span> Modellek: ${ok}/${fs.length}${anyPart ? ' (letöltés…)' : ''}` : '<span class="dot ok"></span> Modellek rendben';
  const setupBad = S.models.comfyOk === false || S.models.gguf === false;
  if (setupBad) $('#modelsBtn').innerHTML = '<span class="dot bad"></span> Telepítés hiányos';
  $('#modelsList').innerHTML = `<div class="mrow"><span class="dot ${S.models.comfyOk === false ? 'bad' : 'ok'}"></span><div>ComfyUI mappa<div class="f">${esc(S.models.comfyDir || '')}</div>${S.models.comfyOk === false ? '<div class="small" style="color:var(--critical)">Nem található itt a ComfyUI portable (python_embeded\\python.exe) – add meg a helyét.</div>' : ''}</div><div class="small"><button class="link" id="comfyDirSet">módosít</button></div></div>
    <div class="mrow"><span class="dot ${S.models.gguf === false ? 'bad' : 'ok'}"></span><div>ComfyUI-GGUF egyedi node<div class="f">ComfyUI\\custom_nodes\\ComfyUI-GGUF</div>${S.models.gguf === false ? '<div class="small" style="color:var(--critical)">Hiányzik – telepítése: README, „ComfyUI-GGUF” lépés (github.com/city96/ComfyUI-GGUF).</div>' : ''}</div><div class="small">${S.models.gguf === false ? 'hiányzik' : 'megvan'}</div></div>` +
    fs.map((f) => {
    const pct = f.ok ? 100 : f.partial ? Math.min(99, (f.partial / f.expected) * 100) : 0;
    return `<div class="mrow"><span class="dot ${f.ok ? 'ok' : f.partial ? 'warn' : 'bad'}"></span><div>${esc(f.label)}<div class="f">${esc(f.file)}</div>${!f.ok && f.partial ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div>
      <div class="small">${f.ok ? fmtGB(f.size) : f.partial ? `${fmtGB(f.partial)} / ${fmtGB(f.expected)}` : `hiányzik (${fmtGB(f.expected)})`}</div></div>`;
  }).join('');
  $('#comfyDirSet').onclick = async () => {
    const v = prompt('A ComfyUI_windows_portable mappa helye (amelyikben a python_embeded és a ComfyUI mappa van):', S.models.comfyDir || '');
    if (!v) return;
    await api('/api/config', { comfyDir: v.trim().replace(/^"|"$/g, '') }).catch((e) => toast(e.message, true));
    location.reload();
  };
  $('#dlInfo').textContent = d.running ? `Letöltés: ${d.current} · ${(d.speed / 1e6).toFixed(1)} MB/s ${d.error ? '· ' + d.error : ''}` : d.error ? d.error : missing ? 'A hiányzó fájlok a ComfyUI models mappájába töltődnek (folytatható).' : 'Minden modell megvan.';
  $('#dlBtn').disabled = !missing || d.running;
}
$('#modelsBtn').onclick = () => openDlg('#modelsDlg');
$('#dlBtn').onclick = () => api('/api/models/download', {}).then(() => toast('Letöltés elindítva'));

// ================= rendszerinfó =================
const C_LINE = '#338ced';
const METRICS = [
  { k: 'gpu', l: 'GPU', get: (s) => s.gpu?.util, max: () => 100, f: (v) => v + '%' },
  { k: 'vram', l: 'VRAM', get: (s) => s.gpu && s.gpu.memUsed / 1024, max: (s) => (s.gpu?.memTotal || 8192) / 1024, f: (v, s) => `${v.toFixed(1)}/${((s.gpu?.memTotal || 0) / 1024).toFixed(0)} GB` },
  { k: 'temp', l: 'GPU hő', get: (s) => s.gpu?.temp, max: () => 100, f: (v) => v + ' °C', status: (v) => (v >= 87 ? ['critical', 'forró'] : v >= 80 ? ['warning', 'meleg'] : null) },
  { k: 'power', l: 'GPU W', get: (s) => s.gpu?.power, max: (s) => s.gpu?.powerLimit || 100, f: (v) => v.toFixed(0) + ' W' },
  { k: 'cpu', l: 'CPU', get: (s) => s.cpu, max: () => 100, f: (v) => v + '%' },
  { k: 'ram', l: 'RAM', get: (s) => s.ramUsed / 2 ** 30, max: (s) => s.ramTotal / 2 ** 30, f: (v, s) => `${v.toFixed(1)}/${(s.ramTotal / 2 ** 30).toFixed(0)} GB`, status: (v, s) => (v / (s.ramTotal / 2 ** 30) > .92 ? ['warning', 'tele'] : null) },
  { k: 'disk', l: 'Szabad hely', get: (s) => s.diskFree / 1e9, max: (s) => s.diskTotal / 1e9, f: (v) => v.toFixed(0) + ' GB', status: (v) => (v < 30 ? ['warning', 'kevés'] : null) },
];

function drawSpark(cv, vals, max, opts = {}) {
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
  const n = opts.n || vals.length;
  if (opts.grid) { g.strokeStyle = '#333538'; g.lineWidth = 1; [0.5, 1].forEach((f) => { g.beginPath(); g.moveTo(0, h - f * (h - 2) + .5); g.lineTo(w, h - f * (h - 2) + .5); g.stroke(); }); }
  const pts = vals.map((v, i) => [w - (vals.length - 1 - i) * (w / Math.max(1, n - 1)), v == null || isNaN(v) ? null : h - 1 - Math.min(1, v / (max || 1)) * (h - 2)]);
  g.beginPath(); let started = false;
  for (const [x, y] of pts) { if (y == null) { started = false; continue; } started ? g.lineTo(x, y) : g.moveTo(x, y); started = true; }
  g.strokeStyle = C_LINE; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  const last = pts.filter((p) => p[1] != null);
  if (last.length) { g.lineTo(last.at(-1)[0], h); g.lineTo(last[0][0], h); g.closePath(); g.fillStyle = 'rgba(51,140,237,.15)'; g.fill(); }
  if (opts.hover != null && pts[opts.hover] && pts[opts.hover][1] != null) {
    const [x, y] = pts[opts.hover];
    g.strokeStyle = '#9a9ea4'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, h); g.stroke();
    g.fillStyle = C_LINE; g.strokeStyle = '#212223'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.stroke();
  }
}

function renderSys() {
  const last = S.sys.at(-1);
  const bar = $('#sysbar');
  if (!bar.children.length) bar.innerHTML = METRICS.map((m) => `<div class="meter" data-k="${m.k}"><span class="ml">${m.l}</span><span class="mv">–</span><canvas></canvas></div>`).join('');
  if (!last) return;
  const recent = S.sys.slice(-60);
  for (const m of METRICS) {
    const el = $(`.meter[data-k="${m.k}"]`, bar), v = m.get(last);
    const st = v != null && m.status?.(v, last);
    $('.mv', el).innerHTML = v == null || isNaN(v) ? 'n/a' : esc(m.f(v, last)) + (st ? ` <span class="st" style="color:var(--${st[0]})">▲ ${st[1]}</span>` : '');
    drawSpark($('canvas', el), recent.map(m.get), m.max(last), { n: 60 });
  }
  if ($('#sysDlg').open) renderSysDlg();
}
const hover = {};
function renderSysDlg() {
  const last = S.sys.at(-1); if (!last) return;
  const comfyDev = S.comfy.stats?.devices?.[0];
  $('#sysInfo').innerHTML = `<div><span class="muted">Videókártya</span><b>${esc(last.gpu?.name || 'nincs adat')}</b>illesztő: ${esc(last.gpu?.driver || '–')}</div>
    <div><span class="muted">Processzor</span><b>${esc(last.cpuModel)}</b>${last.cores} szál</div>
    <div><span class="muted">ComfyUI</span><b>${S.comfy.online ? 'fut' : 'nem fut'}</b>${comfyDev ? `PyTorch szabad VRAM: ${fmtGB(comfyDev.vram_free)}` : ''}</div>`;
  const box = $('#sysCharts');
  if (!box.children.length) {
    box.innerHTML = METRICS.filter((m) => m.k !== 'disk').map((m) => `<div class="chart" data-k="${m.k}"><div class="ct"><span>${m.l}</span><b></b></div><canvas></canvas><div class="tip"></div></div>`).join('');
    $$('.chart', box).forEach((c) => {
      const cv = $('canvas', c);
      cv.onmousemove = (e) => { const r = cv.getBoundingClientRect(); const n = S.sys.length; hover[c.dataset.k] = Math.max(0, Math.min(n - 1, n - 1 - Math.round((r.right - e.clientX) / (r.width / 299)))); renderSysDlg(); };
      cv.onmouseleave = () => { delete hover[c.dataset.k]; $('.tip', c).style.display = 'none'; renderSysDlg(); };
    });
  }
  for (const m of METRICS.filter((x) => x.k !== 'disk')) {
    const c = $(`.chart[data-k="${m.k}"]`, box), v = m.get(last);
    const vals = S.sys.map(m.get);
    $('.ct b', c).textContent = v == null || isNaN(v) ? 'n/a' : m.f(v, last) + ` (csúcs: ${m.f(Math.max(...vals.filter((x) => x != null && !isNaN(x))), last)})`;
    const hi = hover[m.k];
    drawSpark($('canvas', c), vals, m.max(last), { n: 300, grid: true, hover: hi });
    const tip = $('.tip', c);
    if (hi != null && S.sys[hi]) {
      const s = S.sys[hi], hv = m.get(s);
      tip.textContent = `${new Date(s.t).toLocaleTimeString('hu')} · ${hv == null || isNaN(hv) ? 'n/a' : m.f(hv, s)}`;
      tip.style.display = 'block'; tip.style.top = '4px'; tip.style.right = '10px';
    }
  }
}
$('#sysbar').onclick = () => { openDlg('#sysDlg'); renderSysDlg(); };

// ================= párbeszédablakok =================
function openDlg(sel) { const d = $(sel); d.showModal(); }
$$('[data-close]').forEach((b) => b.onclick = () => b.closest('dialog').close());
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

init().catch((e) => toast('Nem sikerült betölteni: ' + e.message, true));


// ================= ruhadarabok =================
const itemById = (id) => S.items.find((x) => x.id === id);
const ROLE_LABEL = () => Object.fromEntries(S.opts.roles.map((r) => [r.id, r.label]));
$$('#leftTabs button').forEach((b) => b.onclick = () => setTab(b.dataset.t));
function setTab(t) {
  $$('#leftTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $('#tabPhotos').hidden = t !== 'photos'; $('#tabItems').hidden = t !== 'items';
}
function itemJobs(id) { return S.jobs.filter((j) => j.itemId === id); }
function renderItems() {
  $('#itemCount').textContent = S.items.length ? `(${S.items.length})` : '';
  const RL = ROLE_LABEL();
  $('#itemList').innerHTML = S.items.length ? [...S.items].reverse().map((it) => {
    const js = itemJobs(it.id), fin = js.filter((j) => j.kind === 'final' && j.status === 'done').length, run = js.some((j) => j.status === 'running' || j.status === 'queued');
    return `<div class="icard ${S.activeItem === it.id ? 'on' : ''}" data-id="${it.id}"><div class="nm"><span>👕 ${esc(it.name)}</span><span class="muted small">${run ? '<span class="spin"></span>' : fin ? '✔ kész' : js.length ? 'tesztelve' : ''}</span></div>
      <div class="strip">${it.photos.map((p) => `<div><img src="${thumbUrl(p.path, 120)}" loading="lazy"><span>${esc(RL[p.role])}</span></div>`).join('')}</div></div>`;
  }).join('') : '<div class="muted small">Még nincs ruhadarab. A „Fotók” fülön jelöld ki egy ruha fotóit, és nyomd meg a „➕ Ruhadarab” gombot.</div>';
  $$('#itemList .icard').forEach((c) => c.onclick = () => openItem(c.dataset.id));
}
$('#newItem').onclick = async () => {
  if (window.NewItem) { const p = [...S.selected]; S.selected.clear(); renderGridState(); return window.NewItem.open(null, p); }
  try {
    const it = await api('/api/items', { paths: [...S.selected] });
    if (!itemById(it.id)) S.items.push(it);
    S.selected.clear(); renderGridState(); renderItems();
    setTab('items'); openItem(it.id);
    toast('Ruhadarab létrehozva – nézd át a fotók szerepét');
  } catch (e) { toast(e.message, true); }
};
function openItem(id, jobId) {
  S.activeItem = id;
  const js = itemJobs(id);
  S.itemJobId = jobId || js.at(-1)?.id || '';
  S.tile = null; S.mode = 'compare';
  $('#itemPanel').hidden = false;
  setTab('items');
  renderItems(); renderItem(); renderSettings(); renderResults(); renderViewer(); renderGridState();
  window.Tray?.render();
}
function closeItem(render = true) {
  S.activeItem = null; S.plan = null; $('#itemPanel').hidden = true;
  if (render) { renderItems(); renderSettings(); renderResults(); renderViewer(); updateEta(); }
  window.Tray?.render();
}
$('#itemClose').onclick = () => { closeItem(); setTab('photos'); };
$('#itemDelete').onclick = async () => {
  const it = itemById(S.activeItem);
  if (!it || !confirm(`Törlöd a(z) „${it.name}” ruhadarabot? (A fotók és a kész képek megmaradnak.)`)) return;
  await api('/api/items/' + it.id, undefined, 'DELETE');
  S.items = S.items.filter((x) => x.id !== it.id); closeItem();
};
$('#itemName').onchange = async () => {
  const it = await api('/api/items/' + S.activeItem, { name: $('#itemName').value }, 'PUT').catch((e) => toast(e.message, true));
  if (it) { Object.assign(itemById(it.id), it); renderItems(); }
};
async function saveItemPhotos(photos) {
  const it = await api('/api/items/' + S.activeItem, { photos }, 'PUT').catch((e) => toast(e.message, true));
  if (it) { Object.assign(itemById(it.id), it); renderItems(); renderItem(); renderSettings(); }
}
$('#itemAddSel').onclick = () => {
  const it = itemById(S.activeItem); if (!it) return;
  const add = [...S.selected].filter((p) => !it.photos.some((x) => x.path === p));
  if (!add.length) return toast('Előbb jelölj ki fotókat a „Fotók” fülön', true);
  const has = (r) => it.photos.some((x) => x.role === r);
  const photos = [...it.photos];
  for (const p of add) photos.push({ path: p, role: !has('front') && !photos.some((x) => x.role === 'front') ? 'front' : !photos.some((x) => x.role === 'back') ? 'back' : !photos.some((x) => x.role === 'label') ? 'label' : 'defect' });
  S.selected.clear(); renderGridState();
  saveItemPhotos(photos);
};
function renderItem() {
  const it = itemById(S.activeItem); if (!it) return closeItem();
  if (document.activeElement !== $('#itemName')) $('#itemName').value = it.name;
  const roles = S.opts.roles;
  // szerepek szerint külön oszlopokban: Elölről · Hátulról · Anyag · Hiba (· Kihagy) – húzással is áthelyezhető
  const COLS = [['front', 'Elölről'], ['back', 'Hátulról'], ['label', 'Anyag / címke'], ['defect', 'Hiba'], ['skip', 'Kihagy']];
  const ph = (p, i) => `<div class="ip r-${p.role}" title="${esc(p.path)}" draggable="true" data-i="${i}">
      <img src="${thumbUrl(p.path, 240)}" loading="lazy" draggable="false"><button class="rm" data-i="${i}" title="Eltávolítás a ruhadarabból">✕</button>
      <select data-i="${i}">${roles.map((r) => `<option value="${r.id}" ${r.id === p.role ? 'selected' : ''} title="${esc(r.hint)}">${esc(r.label)}</option>`).join('')}</select></div>`;
  $('#itemPhotos').innerHTML = COLS.filter(([r]) => r !== 'skip' || it.photos.some((p) => p.role === 'skip')).map(([r, lab]) => {
    const list = it.photos.map((p, i) => [p, i]).filter(([p]) => p.role === r);
    return `<div class="rolecol" data-role="${r}"><div class="rch">${esc(lab)}${r === 'front' && !list.length ? ' <span class="req">kell!</span>' : ''}</div>${list.map(([p, i]) => ph(p, i)).join('') || '<div class="rcempty">húzd ide</div>'}</div>`;
  }).join('');
  let dragI = null;
  $$('#itemPhotos .ip').forEach((el) => el.ondragstart = (e) => { dragI = +el.dataset.i; e.dataTransfer.setData('application/x-kova-role', '1'); });
  $$('#itemPhotos .rolecol').forEach((col) => {
    col.ondragover = (e) => { if (dragI === null) return; e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = (e) => {
      col.classList.remove('over'); if (dragI === null) return; e.preventDefault(); e.stopPropagation(); S.internalDrag = false;
      const i = dragI, role = col.dataset.role; dragI = null;
      const photos = it.photos.map((x) => ({ ...x })), old = photos[i].role;
      if (old === role) return;
      if (role === 'front' || role === 'back') photos.forEach((x, k) => { if (k !== i && x.role === role) x.role = old === 'front' || old === 'back' ? old : 'skip'; }); // csere
      photos[i].role = role; saveItemPhotos(photos);
    };
  });
  $$('#itemPhotos select').forEach((sel) => sel.onchange = () => {
    const photos = it.photos.map((x) => ({ ...x }));
    const role = sel.value, i = +sel.dataset.i;
    if (role === 'front' || role === 'back') photos.forEach((x, k) => { if (k !== i && x.role === role) x.role = role === 'front' ? 'back' : 'front'; }); // csere
    photos[i].role = role; saveItemPhotos(photos);
  });
  $$('#itemPhotos .rm').forEach((b) => b.onclick = () => saveItemPhotos(it.photos.filter((_, k) => k !== +b.dataset.i)));
  renderItemJobs();
  loadPlan();
}
function renderItemJobs() {
  const js = itemJobs(S.activeItem);
  const t = (ms) => new Date(ms).toLocaleTimeString('hu', { hour: '2-digit', minute: '2-digit' });
  const st = { queued: 'sorban', running: 'fut', done: '', error: 'HIBA', canceled: 'megszakítva' };
  $('#itemJobSel').innerHTML = `<option value="">Terv – a mostani beállításokkal</option>` + [...js].reverse().map((j) => `<option value="${j.id}" ${j.id === S.itemJobId ? 'selected' : ''}>${j.kind === 'final' ? 'Végleges' : 'Teszt'} ${t(j.created)} ${st[j.status]}</option>`).join('');
  $('#itemJobSel').value = S.itemJobId || '';
  $('#itemJobSel').onchange = () => { S.itemJobId = $('#itemJobSel').value; renderTiles(); renderViewer(); renderResActions(); updateItemEta(); };
  renderTiles(); renderResActions(); updateItemEta();
}
let planT;
function loadPlan() {
  clearTimeout(planT);
  planT = setTimeout(async () => {
    if (!S.activeItem) return;
    try { S.plan = await api(`/api/items/${S.activeItem}/plan`, S.settings); S.planErr = ''; }
    catch (e) { S.plan = []; S.planErr = e.message; }
    renderTiles(); updateItemEta();
  }, 120);
}
const itemJob = () => (S.itemJobId ? jobById(S.itemJobId) : null);
const curSteps = () => itemJob()?.steps || S.plan || [];
function curStep() { const st = curSteps(); return st.find((x) => x.id === S.tile) || st[0]; }
function renderTiles() {
  const job = itemJob(), steps = curSteps(), cur = curStep();
  const ai = steps.filter((x) => x.type !== 'plain').length;
  $('#planInfo').textContent = S.planErr && !job ? '⚠ ' + S.planErr : `${steps.length} kép · ${ai} AI-val szerkesztett · ${steps.length - ai} valódi fotó${job ? '' : ' (terv)'}`;
  $('#planTiles').innerHTML = steps.map((st, i) => {
    const r = job?.results.find((x) => x.view === st.id);
    const img = r ? `<img src="${fileUrl(r.file, job.finished || job.started)}" loading="lazy">` : st.src ? `<img src="${thumbUrl(st.src, 240)}" style="opacity:.35">` : '<span>3D</span>';
    const pending = job && !r && (job.status === 'running' || job.status === 'queued');
    return `<div class="tile ${cur?.id === st.id ? 'on' : ''}" data-id="${st.id}" ${r ? `draggable="true" data-job="${job.id}" title="Húzd a „Végleges mappába”"` : ''}><div class="im">${img}<span class="no">${i + 1}</span><span class="bd ${st.type === 'plain' ? 'real' : 'ai'}">${st.type === 'plain' ? 'valódi' : 'AI'}</span>${pending ? '<span class="spin" style="position:absolute"></span>' : ''}</div><div class="lb">${esc(st.label)}</div></div>`;
  }).join('') || '<div class="muted small">Adj hozzá legalább egy „Elöl” fotót.</div>';
  $$('#planTiles .tile').forEach((t) => t.onclick = () => { S.tile = t.dataset.id; renderTiles(); renderViewer(); renderResActions(); });
}
function renderItemActions() {
  const el = $('#resActions'), job = itemJob(), st = curStep();
  if (!job) { el.innerHTML = `<div class="meta">Ez a terv: a „Teszt képsor” gomb (jobb alul) elkészíti az összes képet kis felbontásban. Ha jó, a végleges ugyanezeket skálázza fel.</div>`; return; }
  const r = st && job.results.find((x) => x.view === st.id);
  const took = job.finished && job.started ? fmtDur((job.finished - job.started) / 1000) : '';
  const tm = job.timing ? Object.entries(job.timing).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${fmtDur(v)}`).join(' · ') : '';
  el.innerHTML = `<div class="meta">${job.kind === 'final' ? 'Végleges' : 'Teszt'} képsor · ${job.results.length}/${job.steps?.length || 0} kép · ${took}${r ? ` · ${r.w}×${r.h} px` : ''} · seed ${job.seed} · ${esc(settingsSummary(job.settings))}</div>
    ${tm ? `<div class="timing">Hol ment el az idő: ${esc(tm)}</div>` : ''}
    ${job.kind === 'test' && job.status === 'done' ? `<button class="btn primary" id="iaFinal">✔ Jó – végleges ebből (${job.results.length} kép, ${esc(S.opts.platforms.find((p) => p.id === S.settings.platform)?.label || '')})</button>` : ''}
    ${r ? `<button class="btn save" id="iaSave" title="Ez az egy kép – mentés a választott helyre (Ctrl+S)">💾 Kép mentése</button>` : ''}
    ${job.results.length > 1 ? `<button class="btn save" id="iaSaveAll" title="A képsor összes kész képe egy választott mappába">💾 Összes mentése (${job.results.length})</button>` : ''}
    ${job.kind === 'final' && job.outDir ? `<button class="btn ghost" id="iaOpen">Kész képek mappája</button>` : r ? `<button class="btn ghost" id="iaOpen">Megnyitás mappában</button>` : ''}
    ${job.kind === 'final' && job.status === 'done' ? `<button class="btn ghost" id="iaListing">📝 Hirdetés + ártipp</button>` : ''}
    <button class="btn ghost" id="iaLoad">Beállítások visszatöltése</button>`;
  const il = $('#iaListing'); if (il) il.onclick = () => window.Listing?.open(job.itemId, job);
  const sv = $('#iaSave'); if (sv) sv.onclick = () => saveImage(r.file, saveName(r.file, job.itemName));
  const sa = $('#iaSaveAll'); if (sa) sa.onclick = () => saveAll(job.results.map((x) => ({ path: x.file, name: saveName(x.file, job.itemName) })), job.itemName);
  const f = $('#iaFinal'); if (f) f.onclick = () => queueItem('final', job.id);
  const o = $('#iaOpen'); if (o) o.onclick = () => api('/api/open', { path: job.kind === 'final' && job.outDir ? job.outDir : r.file });
  $('#iaLoad').onclick = () => { S.settings = { ...S.settings, ...job.settings, seed: job.seed }; saveSettings(); renderSettings(); toast('Beállítások visszatöltve (a seed is)'); };
}
function aiCount() { return (S.plan || []).filter((x) => x.type !== 'plain').length; }
function updateItemEta() {
  const n = aiCount(), job = itemJob();
  $('#testBtn').disabled = !n; $('#finalBtn').disabled = !n;
  $('#testBtn').innerHTML = `Teszt képsor <small>${(S.plan || []).length} kép · ${n} AI · kb. ${fmtDur(S.avg.test * n + 5)}</small>`;
  const fromTest = job && job.kind === 'test' && job.status === 'done';
  $('#finalBtn').innerHTML = `Végleges képsor <small>${fromTest ? `a kiválasztott tesztből · kb. ${fmtDur(job.results.length * 8)}` : `kb. ${fmtDur(finalAvg() * n + 10)}`}</small>`;
}
async function queueItem(kind, fromJob) {
  const job = itemJob();
  if (kind === 'final' && !fromJob && job && job.kind === 'test' && job.status === 'done') fromJob = job.id;
  if (kind === 'final' && !fromJob && !confirm(`Nincs kiválasztott kész teszt – a végleges képsor most készül el (${aiCount()} AI-kép, kb. ${fmtDur(finalAvg() * aiCount())}). Indulhat?`)) return;
  try {
    const r = await api('/api/jobs', { itemId: S.activeItem, kind, settings: S.settings, seed: S.settings.seed ?? null, fromJob });
    S.itemJobId = r.ids[0]; S.tile = null;
    toast(kind === 'final' ? 'Végleges képsor sorba állítva' : 'Teszt képsor sorba állítva');
    if (!S.comfy.online) toast('A ComfyUI magától elindul (kb. fél perc)…');
  } catch (e) { toast(e.message, true); }
}
