// Mód (Vinted / Általános), menü, és a Vinted ajánlott beállítás – képre szabott indoklással.
(() => {
  const isVinted = () => S.settings?.profile !== 'general';

  // ugyanaz, mint a szerver applyProfile-ja: Vinted módban ezek fixek
  function enforce(s) {
    if (s.profile !== 'general') Object.assign(s, { profile: 'vinted', platform: 'vinted', ratio: '4:5', finalSize: 2000, itemMode: 'simple', views: ['front'] });
    return s;
  }

  // a zárolt részek jelölése a beállítások panelen
  function decorate() {
    const v = isVinted();
    $('#profile').value = v ? 'vinted' : 'general';
    $('#profileNote').innerHTML = v
      ? '🔒 <b>Vinted mód:</b> 4:5, 1600×2000 px, fotónként 1 kép (elöl → elöl, hátul → hátul, anyag, hiba). A nézet fix, a leírás jelzi a digitális javítást.'
      : '🌐 <b>Általános mód:</b> szabad képarány és méret, választható nézetek (¾, oldal, hátul…), bővített képsor. A Vinted szabályai nem vonatkoznak rá.';
    const lock = (sel, txt) => {
      const g = $(sel)?.closest('.group'); if (!g) return;
      g.classList.toggle('locked', v);
      let n = $('.locknote', g);
      if (v && !n) { n = document.createElement('div'); n.className = 'locknote'; g.insertBefore(n, g.children[1] || null); }
      if (n) { n.hidden = !v; n.innerHTML = `🔒 ${txt} <button class="link" data-gen>Általános módra váltás</button>`; $('[data-gen]', n).onclick = () => setProfile('general'); }
    };
    lock('#platform', 'Vinted módban fix: 4:5 álló, 1600×2000 px.');
    lock('#views', 'Vinted módban fix: elölnézet (ruhadarabnál fotónként 1 kép).');
    lock('#itemMode', 'Vinted módban fix: fotónként 1 kép.');
  }
  function setProfile(p) {
    S.settings.profile = p;
    if (p === 'general' && S.settings.itemMode === 'simple') S.settings.itemMode = 'simple'; // marad, de már választható
    enforce(S.settings); saveSettings(); renderSettings(); updateEta?.();
    toast(p === 'vinted' ? '🛍 Vinted mód – a Vinted szabályai és alapbeállításai érvényesek' : '🌐 Általános mód – minden beállítás szabadon választható');
  }
  $('#profile').onchange = () => setProfile($('#profile').value);

  // ---- ajánlás a kiválasztott képhez ----
  const curPhoto = () => {
    if (S.activeItem) { const it = itemById(S.activeItem); return { path: it?.photos.find((p) => p.role === 'front')?.path || it?.photos[0]?.path, name: it?.name || '' }; }
    return { path: S.active, name: (S.active || '').split(/[\\/]/).pop() };
  };
  async function recommend() {
    const ph = curPhoto();
    const rec = { ...(S.opts.recommended || {}) }, why = [], facts = [];
    const g = window.Listing?.guess(ph.name) || {};
    // bemutatás
    if (['cipo', 'taska', 'kieg'].includes(g.cat)) {
      rec.presentation = 'keep';
      why.push(['Bemutatás: <b>Ahogy a fotón</b>', 'cipőnél, táskánál, kiegészítőnél a „láthatatlan baba” értelmetlen – a tárgy maradjon, ahogy van']);
    } else {
      rec.presentation = g.gender === 'ferfi' ? 'ghost_m' : 'ghost';
      why.push([`Bemutatás: <b>Láthatatlan baba – ${g.gender === 'ferfi' ? 'férfi' : 'női'}</b>`, 'webshopos 3D forma, a ruha a lényeg; ez a legmegbízhatóbb AI-eredmény (a modell látványosabb, de lassabb és néha torzít)' + (g.gender ? '' : '. Férfiruhánál válts „férfi”-ra – a ruha nevéből nem derült ki a nem')]);
    }
    why.push(['Háttér: <b>Fehér stúdió</b>', 'a Vinted listában a tiszta, világos háttér a legkelendőbb, és a ruha színe így torzítatlan']);
    why.push(['Vasalás: <b>Kivasalva</b>', 'a gyűrött ruha olcsóbbnak hat – a gyűrődés az első, amit a vevő észrevesz']);
    why.push(['Térhatás: <b>Természetes</b> · Fény: <b>Természetes</b>', 'valós, nem túlzó kinézet – a vevő azt kapja, amit lát']);
    why.push(['Tisztítás: <b>szösz, por, szőr</b>', 'apró szennyeződést eltüntet, de a valódi hibákat (folt, lyuk) megtartja']);
    why.push(['Kimenet: <b>Vinted 4:5, 1600×2000 px</b>', 'álló kép, ezt a formát mutatja a Vinted a hirdetésben; körben margó, így négyzetre vágva sem csonkul']);
    why.push(['Képsor: <b>fotónként 1 kép</b>', 'elöl, hátul, anyag (+ hiba) – a Vinted valódi fotókat vár; a címke- és a hibafotót nem írja át az AI']);
    if (ph.path) {
      try {
        const a = await api('/api/analyze?path=' + enc(ph.path));
        const light = a.garmentLum > 195 && a.garmentSat < 45, dark = a.garmentLum < 70;
        if (light) {
          rec.background = 'grey';
          why[1] = ['Háttér: <b>Világosszürke</b>', `ennél a képnél a ruha nagyon világos (fényesség ${a.garmentLum}/255) – fehér háttéren „eltűnne” a széle, a szürkén kirajzolódik`];
        }
        facts.push(`A ruha ${light ? 'nagyon világos' : dark ? 'sötét' : 'középtónusú'} (fényesség ${a.garmentLum}/255${a.garmentSat > 90 ? ', élénk színű' : ''}).`);
        if (a.bgStd > 28) facts.push(`A háttér mintás vagy zajos (szórás ${a.bgStd}) – a háttércsere itt <b>sokat javít</b>.`);
        else facts.push('A háttér viszonylag egyszínű – a csere így is egységesebb, „boltibb” képet ad.');
        if (a.contrast < 25) facts.push(`A ruha és a háttér alig különbözik (kontraszt ${a.contrast}) – az AI-nak az új háttér segít a körvonalban.`);
        if (a.brightness < 95) {
          rec.light = 'studio';
          why[3] = ['Térhatás: <b>Természetes</b> · Fény: <b>Stúdiófény</b>', `a fotó sötét (átlag ${a.brightness}/255) – a stúdiófény kivilágosítja, egyenletesebbé teszi`];
        }
        const mn = Math.min(a.size?.w || 0, a.size?.h || 0);
        if (mn && mn < 1000) facts.push(`⚠ A fotó kicsi (${a.size.w}×${a.size.h} px) – a végleges felnagyítja, de a finom részletek elmosódhatnak. Ha lehet, fotózz nagyobb felbontásban.`);
      } catch {}
    }
    return { rec, why, facts, photo: ph };
  }
  async function applyRecommended(silent) {
    const r = await recommend();
    const keepGeneral = !isVinted() && !silent;
    Object.assign(S.settings, r.rec, { seed: null });
    if (keepGeneral) S.settings.profile = 'vinted';
    enforce(S.settings); saveSettings(); renderSettings();
    if (!silent) toast('⭐ Vinted ajánlott beállítás betöltve – a 💬 Segítő elmondja, miért');
    return r;
  }
  function explainHtml(r) {
    return `<b>⭐ Vinted ajánlott beállítás${r.photo.path ? ' ehhez a képhez' : ''}</b>\n${r.why.map(([a, b]) => `• ${a} – ${b}`).join('\n')}${r.facts.length ? `\n\n<b>Amit a képen mértem:</b>\n${r.facts.map((f) => '• ' + f).join('\n')}` : ''}`;
  }

  // ---- menü ----
  const menu = $('#menu');
  $('#menuBtn').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('#menu')) menu.hidden = true; });
  menu.onclick = async (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    menu.hidden = true;
    const a = b.dataset.a;
    if (a === 'crop') window.CropEditor?.open(S.active || null);
    if (a === 'rec') applyRecommended();
    if (a === 'why') { window.KovaHelper?.open?.(); window.KovaHelper?.ask('miert ez az ajanlott beallitas'); }
    if (a === 'newitem') window.NewItem?.open();
    if (a === 'out') api('/api/open', { path: S.config.outputDir });
    if (a === 'models') $('#modelsBtn')?.click();
    if (a === 'help') window.KovaHelper?.open?.();
  };
  $('#recBtn').onclick = () => applyRecommended();

  window.Profile = { enforce, decorate, isVinted, setProfile, recommend, applyRecommended, explainHtml };
})();
