// Beállítás-példák nagyítása: kattintás a kártya képére → nagy nézet, a kategória és az opció nevével,
// nagyítás (kattintás / görgő), húzás, lapozás a csoport opciói között, és kiválasztás innen is.
(() => {
  const box = document.createElement('div');
  box.className = 'lbox'; box.hidden = true;
  box.innerHTML = `<div class="lb-card">
    <div class="lb-head"><div><div class="lb-cat"></div><div class="lb-name"></div><div class="lb-hint muted small"></div></div>
      <span class="spacer"></span><span class="lb-res muted small"></span><button class="x" data-close title="Bezárás (Esc)">✕</button></div>
    <div class="lb-stage"><button class="lb-nav prev" title="Előző (←)">‹</button><div class="lb-view"><div class="lb-pan"></div></div><button class="lb-nav next" title="Következő (→)">›</button>
      <div class="lb-zoomtag"></div></div>
    <div class="lb-foot"><span class="muted small lb-tip">Kattints a képre a nagyításhoz · görgővel közelíts · nagyítva húzd · ← → lapozás</span><span class="spacer"></span>
      <button class="btn ghost lb-big" hidden></button><button class="btn primary lb-pick"></button></div></div>`;
  document.body.appendChild(box);
  const view = $('.lb-view', box), pan = $('.lb-pan', box);
  let cur = null, z = 1, tx = 0, ty = 0;

  const group = (g) => S.opts.groups.find((x) => x.id === g);
  const isOn = (g, o) => g === 'presentation' ? presList().includes(o) : group(g).multi ? (S.settings[g] || []).includes(o) : S.settings[g] === o;
  function apply() {
    pan.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
    $('.lb-zoomtag', box).textContent = z > 1.01 ? `${z.toFixed(1)}×` : '';
    view.classList.toggle('zoomed', z > 1.01);
  }
  function clampPan() {
    const r = view.getBoundingClientRect(), mx = (r.width * (z - 1)) / 2, my = (r.height * (z - 1)) / 2;
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
  }
  function zoomAt(nz, cx, cy) { // cx,cy: a nézet középpontjához képest
    nz = Math.max(1, Math.min(6, nz));
    tx = cx - ((cx - tx) * nz) / z; ty = cy - ((cy - ty) * nz) / z; z = nz;
    if (z === 1) { tx = 0; ty = 0; }
    clampPan(); apply();
  }
  function show(g, o) {
    cur = { g, o }; z = 1; tx = 0; ty = 0;
    const grp = group(g), opt = grp.options.find((x) => x.id === o), key = `${g}_${o}`;
    const large = S.examplesLarge?.has(key), small = S.examples.has(key);
    $('.lb-cat', box).textContent = grp.label;
    $('.lb-name', box).textContent = opt.label;
    $('.lb-hint', box).textContent = opt.hint || '';
    const v = S.exV ? '?v=' + S.exV : '';
    pan.innerHTML = large ? `<img src="/examples/large/${key}.jpg${v}" draggable="false" alt="">`
      : small ? `<img src="/examples/${key}.jpg${v}" draggable="false" alt="">`
      : `<div class="lb-svg">${Illus.option(g, o, S.settings)}</div>`;
    const img = $('img', pan);
    $('.lb-res', box).textContent = '';
    if (img) img.onload = () => { $('.lb-res', box).textContent = `${img.naturalWidth}×${img.naturalHeight} px${large ? '' : ' · kis példakép'}`; };
    const big = $('.lb-big', box);
    big.hidden = large;
    big.textContent = small ? '🔍 Nagy felbontású példa készítése (~1 perc)' : '🖼 Példakép készítése (~1 perc)';
    big.disabled = false;
    const on = isOn(g, o), multi = g === 'presentation' || grp.multi;
    const pick = $('.lb-pick', box);
    pick.textContent = on ? (multi ? '✕ Kiveszem' : '✔ Ez van kiválasztva') : (multi ? '＋ Hozzáadom' : '✔ Ezt választom');
    pick.classList.toggle('ghost', on && !multi); pick.classList.toggle('primary', !(on && !multi));
    pick.disabled = on && !multi;
    apply();
  }
  window.openLightbox = (g, o) => { box.hidden = false; show(g, o); };
  window.refreshLightbox = (key) => { if (!box.hidden && cur && `${cur.g}_${cur.o}` === key) show(cur.g, cur.o); };
  const close = () => { box.hidden = true; cur = null; };
  const step = (d) => { const opts = group(cur.g).options; const i = opts.findIndex((x) => x.id === cur.o); show(cur.g, opts[(i + d + opts.length) % opts.length].id); };

  $('[data-close]', box).onclick = close;
  box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
  $('.prev', box).onclick = () => step(-1);
  $('.next', box).onclick = () => step(1);
  $('.lb-pick', box).onclick = () => { pickOption(cur.g, cur.o); show(cur.g, cur.o); };
  $('.lb-big', box).onclick = async (e) => {
    const src = S.active || S.items?.[0]?.photos?.[0]?.path;
    if (!src) return toast('Előbb válassz ki egy ruhafotót bal oldalt – abból készül a példa', true);
    e.target.disabled = true;
    try { await api('/api/examples', { image: src, only: [`${cur.g}_${cur.o}`] }); toast('Példakép sorba állítva – kb. 1 perc, utána itt magától frissül'); } catch (er) { toast(er.message, true); e.target.disabled = false; }
  };
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === '+' || e.key === '=') zoomAt(z * 1.5, 0, 0);
    else if (e.key === '-') zoomAt(z / 1.5, 0, 0);
    else if (e.key === '0') zoomAt(1, 0, 0);
  });
  const rel = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  view.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = rel(e); zoomAt(z * (e.deltaY < 0 ? 1.25 : 0.8), x, y); }, { passive: false });
  // kattintás: nagyít / vissza; húzás: mozgatás
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, ox = tx, oy = ty; let moved = false;
    view.setPointerCapture(e.pointerId);
    const mv = (ev) => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (z > 1 && moved) { tx = ox + dx; ty = oy + dy; clampPan(); apply(); view.classList.add('panning'); } };
    const up = (ev) => {
      view.removeEventListener('pointermove', mv); view.removeEventListener('pointerup', up); view.classList.remove('panning');
      if (!moved) { const [x, y] = rel(ev); z > 1.01 ? zoomAt(1, 0, 0) : zoomAt(3, x, y); }
    };
    view.addEventListener('pointermove', mv); view.addEventListener('pointerup', up);
  });
  addEventListener('resize', () => { if (!box.hidden) { clampPan(); apply(); } });
})();
