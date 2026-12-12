// Terhelés-figyelő: ha a gép valamelyik erőforrása túl van használva, jelzi
// a fejlécben (villogó jelzés) és egy stilizált felugró ablakban (megoldási gombokkal).
// Ha a lap a háttérben van és engedélyezted, Windows-értesítést is küld.
(() => {
  const GB = (b) => (b / 2 ** 30).toFixed(1) + ' GB';
  const busy = () => S.jobs.some((j) => j.status === 'running');
  const MUTE_KEY = 'kova.alertMute';
  const mute = JSON.parse(localStorage.getItem(MUTE_KEY) || '{}'); // id → lejárat (ms)
  const since = {}, lastPop = {}, active = new Map(); // id → riasztás
  const sessionShown = new Set();

  // Szabályok: test → {sev, value, pct} vagy null; hold = ennyi mp-ig tartson; cool = ennyi percenként ugorjon fel újra
  const RULES = [
    { id: 'ram', icon: '🧠', name: 'Memória (RAM)', hold: 8, cool: 15,
      test: (s) => { const p = (s.ramUsed / s.ramTotal) * 100; return p >= 95 ? { sev: p >= 98 ? 'critical' : 'warning', value: `${GB(s.ramUsed)} / ${GB(s.ramTotal)}`, pct: p } : null; },
      text: () => busy()
        ? 'A generálás szinte az összes memóriát használja. Ez ennél a modellnél várható, de ha most más programot is futtatsz, a gép belassul, vagy a generálás leállhat.'
        : S.comfy.online ? 'A memória majdnem tele van, pedig most nem fut generálás. A ComfyUI a betöltött modellt a memóriában tartja: ha most nem generálsz, nyugodtan leállíthatod, a következő generáláskor magától újraindul.'
        : 'A memória majdnem tele van, pedig most nem fut generálás: egy másik program foglal túl sokat.',
      tips: ['Zárd be a felesleges böngészőfüleket és a játékokat.', 'Ne indíts videószerkesztőt és hasonló nehéz programot generálás közben.'],
      actions: () => busy() || !S.comfy.online ? [['🧮 Feladatkezelő tipp', () => toast('Ctrl+Shift+Esc → Folyamatok → rendezd a Memória oszlop szerint')]] : [['⏹ ComfyUI leállítása (RAM felszabadítás)', () => api('/api/comfy/stop', {}).then(() => toast('ComfyUI leállítva – a memória felszabadul'))]] },
    { id: 'gputemp', icon: '🌡️', name: 'Videókártya hőmérséklete', hold: 10, cool: 10,
      test: (s) => { const t = s.gpu?.temp; return t >= 85 ? { sev: t >= 90 ? 'critical' : 'warning', value: `${t} °C`, pct: Math.min(100, t) } : null; },
      text: () => 'A videókártya nagyon meleg. Laptopon ez a hűtés határa: a kártya magától lassít, hogy ne sérüljön.',
      tips: ['A laptop ne puha felületen (ágy, takaró) álljon: a szellőzők legyenek szabadon.', 'Használj laptophűtő alátétet, vagy emeld meg a laptop hátulját.', 'Legyen bedugva a töltő, és válaszd a „Teljesítmény” módot.'],
      actions: () => { const r = S.jobs.filter((j) => j.status === 'running' || j.status === 'queued'); return r.length ? [['⏸ Generálás leállítása', () => r.forEach((j) => api(`/api/jobs/${j.id}/cancel`, {}))]] : []; } },
    { id: 'cpu', icon: '⚙️', name: 'Processzor (CPU)', hold: 30, cool: 15,
      test: (s) => s.cpu >= 95 ? { sev: 'warning', value: `${s.cpu}%`, pct: s.cpu } : null,
      text: () => 'A processzor fél perce folyamatosan teljes terhelésen fut. A képgenerálás főleg a videókártyát használja, ezért valószínűleg egy másik program terheli.',
      tips: ['Nézd meg a Feladatkezelőben (Ctrl+Shift+Esc), melyik program használja a processzort.', 'Víruskereső, Windows Update vagy OneDrive-szinkron is okozhatja.'] },
    { id: 'vram', icon: '🎮', name: 'Videómemória (VRAM)', hold: 15, cool: 20,
      test: (s) => { const g = s.gpu; if (!g?.memTotal || S.comfy.online) return null; const p = (g.memUsed / g.memTotal) * 100; return p >= 85 ? { sev: 'warning', value: `${(g.memUsed / 1024).toFixed(1)} / ${(g.memTotal / 1024).toFixed(1)} GB`, pct: p } : null; },
      text: () => 'A ComfyUI nem fut, mégis tele van a videómemória: egy másik program foglalja. Így a generálás sokkal lassabb lesz.',
      tips: ['Zárd be a játékokat, a videóvágót és a másik AI-programot.', 'Böngészőben a hardveres gyorsítás is foglalhat VRAM-ot.'] },
    { id: 'disk', icon: '💽', name: 'Szabad hely a lemezen', hold: 1, cool: 60,
      test: (s) => s.diskFree && s.diskFree < 25e9 ? { sev: s.diskFree < 10e9 ? 'critical' : 'warning', value: `${GB(s.diskFree)} szabad`, pct: 100 - (s.diskFree / s.diskTotal) * 100 } : null,
      text: () => 'Kevés a szabad hely. A ComfyUI és a képek mentése is helyet kér, és ha elfogy, a generálás hibával leáll.',
      tips: ['Töröld a régi teszteket (app\\data\\tests) és a gyorsítótárat (app\\data\\cache): ezek nyugodtan törölhetők.', 'Ürítsd ki a Lomtárat.'],
      actions: () => [['📁 data mappa megnyitása', () => api('/api/open', { path: 'C:\\Akos_uj\\VINTED\\app\\data' })]] },
  ];

  // ---------- fejléc-jelzés ----------
  const pill = document.createElement('button');
  pill.id = 'alertPill'; pill.className = 'pill alertpill'; pill.hidden = true; pill.title = 'Túlterhelés – kattints a részletekért';
  $('.status').prepend(pill);
  pill.onclick = () => { const a = [...active.values()]; if (a.length) show(a.sort((x, y) => (y.sev === 'critical') - (x.sev === 'critical'))[0], true); };
  function renderPill() {
    const a = [...active.values()];
    pill.hidden = !a.length;
    if (!a.length) return;
    const crit = a.some((x) => x.sev === 'critical');
    pill.className = 'pill alertpill ' + (crit ? 'critical' : 'warning');
    pill.innerHTML = `⚠ ${a.map((x) => `${x.rule.icon} ${esc(x.short)}`).join(' · ')}`;
  }

  // ---------- felugró ablak ----------
  const pop = document.createElement('div');
  pop.id = 'alertPop'; pop.className = 'apop'; pop.hidden = true;
  document.body.appendChild(pop);
  let popId = null;
  function show(a, manual = false) {
    popId = a.rule.id;
    const acts = (a.rule.actions?.() || []);
    pop.className = 'apop ' + a.sev;
    pop.innerHTML = `<div class="apop-card" role="alertdialog" aria-live="assertive">
      <div class="apop-head"><span class="apop-ic">${a.rule.icon}</span><div><div class="apop-sev">${a.sev === 'critical' ? 'Kritikus terhelés' : 'Magas terhelés'}</div><b>${esc(a.rule.name)}</b></div><button class="x" data-c>✕</button></div>
      <div class="apop-val"><span>${esc(a.value)}</span><div class="apop-bar"><i style="width:${Math.max(3, Math.min(100, a.pct || 0))}%"></i></div></div>
      <p>${esc(a.rule.text())}</p>
      <ul>${a.rule.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="apop-acts">
        ${acts.map((x, i) => `<button class="btn primary" data-a="${i}">${esc(x[0])}</button>`).join('')}
        <button class="btn ghost" data-d>📊 Részletek</button>
        <button class="btn ghost" data-ask>💬 Segítő</button>
        <span class="spacer"></span>
        <button class="link" data-m="60">Némítás 1 órára</button>
        <button class="btn ghost" data-c>Rendben</button>
      </div>
      ${'Notification' in window && Notification.permission === 'default' ? '<button class="link small" data-n>🔔 Windows-értesítést is kérek, ha a lap a háttérben van</button>' : ''}
    </div>`;
    pop.hidden = false;
    $$('[data-c]', pop).forEach((b) => b.onclick = close);
    $$('[data-a]', pop).forEach((b) => b.onclick = () => { acts[+b.dataset.a][1](); close(); });
    $('[data-d]', pop).onclick = () => { close(); $('#sysbar').click(); };
    $('[data-ask]', pop).onclick = () => { close(); window.KovaHelper?.open(); window.KovaHelper?.ask('mi terheli a gepet'); };
    $('[data-m]', pop).onclick = () => { mute[a.rule.id] = Date.now() + 3600e3; localStorage.setItem(MUTE_KEY, JSON.stringify(mute)); close(); toast(`${a.rule.name}: némítva 1 órára (a fejlécben továbbra is látszik)`); };
    const n = $('[data-n]', pop); if (n) n.onclick = () => Notification.requestPermission().then((p) => { n.remove(); toast(p === 'granted' ? 'Windows-értesítés bekapcsolva' : 'Az értesítés nincs engedélyezve'); });
    if (!manual) { lastPop[a.rule.id] = Date.now(); notifyOS(a); }
  }
  function close() { pop.hidden = true; popId = null; }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) close(); });
  function notifyOS(a) {
    if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
    try { const n = new Notification(`KOVA – ${a.rule.name}: ${a.value}`, { body: a.rule.text(), icon: '/favicon.png', tag: 'kova-' + a.rule.id }); n.onclick = () => { focus(); n.close(); }; } catch { /* */ }
  }

  // ---------- ellenőrzés minden mintánál ----------
  function check(s) {
    const now = Date.now();
    for (const rule of RULES) {
      const r = rule.test(s);
      if (!r) { delete since[rule.id]; if (active.delete(rule.id) && popId === rule.id) close(); continue; }
      since[rule.id] ??= now;
      if (now - since[rule.id] < rule.hold * 1000) continue;
      const a = { rule, ...r, short: `${rule.id === 'ram' ? 'RAM' : rule.id === 'gputemp' ? 'GPU' : rule.id === 'cpu' ? 'CPU' : rule.id === 'vram' ? 'VRAM' : 'Lemez'} ${rule.id === 'ram' || rule.id === 'cpu' || rule.id === 'vram' ? Math.round(r.pct) + '%' : r.value}` };
      const was = active.get(rule.id);
      active.set(rule.id, a);
      if (popId === rule.id) { const v = $('.apop-val span', pop), b = $('.apop-bar i', pop); if (v) v.textContent = a.value; if (b) b.style.width = Math.min(100, a.pct) + '%'; }
      // felugrás: nincs némítva, lejárt a várakozás; generálás közbeni RAM-ot munkamenetenként csak egyszer (az várható)
      if ((mute[rule.id] || 0) > now || !pop.hidden) continue;
      if (rule.id === 'ram' && busy() && a.sev !== 'critical') { if (sessionShown.has('ram-busy')) continue; sessionShown.add('ram-busy'); }
      if (rule.id === 'ram' && busy() && a.sev === 'critical') { if (sessionShown.has('ram-busy-crit')) continue; sessionShown.add('ram-busy-crit'); }
      const escalated = was && was.sev !== 'critical' && a.sev === 'critical';
      if (escalated || now - (lastPop[rule.id] || 0) > rule.cool * 60e3) show(a);
    }
    renderPill();
  }
  window.KovaAlerts = { check, active: () => [...active.values()], show, rules: RULES };
})();
