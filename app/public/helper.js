// KOVA segítő – beépített, offline chatbot. Nem kell hozzá internet vagy AI:
// az alkalmazás állapotát nézi (ruhadarab, feladatok, ComfyUI, modellek, gép),
// és rövid választ + egy kattintással végrehajtható megoldást ad.
(() => {
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9?/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const log = $('#chatLog');
  const H = []; // előzmény (munkamenet)

  // ---------- kis segédek ----------
  function flash(sel) {
    const el = typeof sel === 'string' ? $(sel) : sel; if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2500);
  }
  const optLabel = (g, id) => S.opts.groups.find((x) => x.id === g)?.options.find((o) => o.id === id)?.label || id;
  const groupLabel = (g) => ({ presentation: 'Bemutatás', background: 'Háttér', ironing: 'Vasalás', depth: 'Térhatás', light: 'Fény', platform: 'Kimenet' }[g] || g);
  const activeJobs = () => S.jobs.filter((j) => j.status === 'running' || j.status === 'queued');
  const curItem = () => (S.activeItem ? itemById(S.activeItem) : null);
  function setOpt(g, id) {
    if (g === 'platform') {
      const p = S.opts.platforms.find((x) => x.id === id);
      S.settings.platform = id; if (p?.ratio) S.settings.ratio = p.ratio; if (p?.size) S.settings.finalSize = p.size;
    } else S.settings[g] = id;
    saveSettings(); renderSettings();
  }
  const A = {
    pick: ['📷 Új ruhadarab (helyekkel)', () => window.NewItem.open()],
    showDrop: ['👉 Mutasd, hol', () => flash('#newDrop')],
    test: ['▶ Teszt képsor indítása', () => (S.activeItem ? queueItem('test') : $('#testBtn').click())],
    comfy: ['⚡ ComfyUI indítása', () => api('/api/comfy/start', {}).then(() => toast('ComfyUI indul…')).catch((e) => toast(e.message, true))],
    models: ['⬇ Modellek letöltése', () => { openDlg('#modelsDlg'); api('/api/models/download', {}).then(() => toast('Letöltés elindítva')); }],
    sys: ['📊 Gép terhelése', () => $('#sysbar').click()],
    queue: ['📋 Feladatsor', () => flash('#queue')],
    out: ['📁 Kész képek mappája', () => api('/api/open', { path: S.config.outputDir })],
    items: ['👕 Ruhadarabok', () => setTab('items')],
    roles: ['👉 Mutasd a szerepeket', () => flash('#itemPhotos')],
    settings: ['⚙ Beállítások', () => flash('#groups')],
    platform: ['👉 Kimenet', () => flash('#platform')],
    recommended: ['⭐ Vinted ajánlott beállítás', () => window.Profile.applyRecommended().then((r) => say(window.Profile.explainHtml(r)))],
  };

  // ---------- állapotfüggő „mi a következő lépés” ----------
  function nextStep() {
    const miss = (S.models.files || []).filter((f) => !f.ok);
    if (miss.length) return { t: `Először le kell tölteni a hiányzó modelleket (${miss.length} fájl). Ez egyszeri, utána nem kell többet.`, a: [A.models] };
    const it = curItem();
    if (!it) {
      if (!S.items.length) return { t: '<b>1. lépés:</b> húzd egy ruha <b>3–5 fotóját</b> a bal felső kék <b>„Új ruhadarab”</b> mezőre (vagy kattints rá és jelöld ki őket).\nSorrend: elöl → hátul → címke → hibák.', a: [A.pick, A.showDrop] };
      const last = S.items.at(-1);
      return { t: `Van ${S.items.length} ruhadarabod. Nyisd meg az egyiket, vagy kezdj újat.`, a: [[`👕 „${last.name}” megnyitása`, () => openItem(last.id)], A.pick] };
    }
    const js = itemJobs(it.id);
    const run = js.find((j) => j.status === 'running' || j.status === 'queued');
    if (run) return status();
    if (!it.photos.some((p) => p.role === 'front')) return { t: 'Ennél a ruhánál nincs „Elöl” fotó. Állítsd be a fotók alatti listában, melyik az elölnézet.', a: [A.roles] };
    const test = js.filter((j) => j.kind === 'test' && j.status === 'done').at(-1);
    const fin = js.filter((j) => j.kind === 'final' && j.status === 'done').at(-1);
    if (fin) return { t: `✔ „${it.name}” kész! A képek itt vannak:\n<b>${esc(fin.outDir || S.config.outputDir)}</b>\nInnen töltsd fel őket a Vintedre.`, a: [['📁 Mappa megnyitása', () => api('/api/open', { path: fin.outDir || S.config.outputDir })], A.pick] };
    if (test) return { t: 'A teszt kész. Kattints a csempékre és nézd át a képeket.\n• Ha <b>jó</b> → végleges (pár másodperc, csak felnagyítja).\n• Ha <b>nem jó</b> → új teszt más változattal, vagy módosíts a beállításon.', a: [['✔ Jó – végleges', () => queueItem('final', test.id)], ['🎲 Új változat', () => { S.settings.seed = null; saveSettings(); queueItem('test'); }], A.settings] };
    return { t: `Nézd át a fotók szerepét (elöl, hátul, címke, hiba), aztán indítsd a <b>tesztet</b>.\nKb. ${fmtDur(S.avg.test * Math.max(1, aiCount()))} lesz.`, a: [A.test, A.roles, A.recommended] };
  }

  function status() {
    const act = activeJobs();
    if (!act.length) return { t: 'Most nem fut semmi. ' + (S.jobs.some((j) => j.status === 'done') ? 'Az utolsó feladat kész.' : ''), a: [['Mit csináljak most?', () => ask('mit csinaljak most')]] };
    const r = act.find((j) => j.status === 'running') || act[0];
    const name = r.itemId ? '👕 ' + r.itemName : r.sourceName;
    const eta = act.reduce((a, j) => a + (j.eta || 0), 0);
    return { t: `<b>${esc(name)}</b>: ${esc(r.phase || 'sorban')} · ${Math.round((r.progress || 0) * 100)}%\n${act.length > 1 ? `Még ${act.length - 1} feladat vár. ` : ''}Összesen kb. <b>${fmtDur(eta)}</b> van hátra.\nNyugodtan csinálj mást, szólok, ha kész.`, a: [A.queue] };
  }

  function diagnose() {
    const out = [], acts = [];
    const miss = (S.models.files || []).filter((f) => !f.ok);
    if (miss.length) { out.push(`❌ Hiányzik ${miss.length} modellfájl.`); acts.push(A.models); }
    if (!S.comfy.online) { out.push(S.comfy.starting ? '⏳ A ComfyUI éppen indul (kb. fél perc).' : '⚪ A ComfyUI nem fut. Ez nem baj: generáláskor magától elindul.'); if (!S.comfy.starting) acts.push(A.comfy); }
    const err = [...S.jobs].reverse().find((j) => j.status === 'error');
    if (err) {
      const e = String(err.error || '');
      const why = /out of memory|oom|cuda|allocat/i.test(e) ? 'elfogyott a memória → zárd be a nehéz programokat (játék, sok böngészőfül), aztán próbáld újra.'
        : /comfy/i.test(e) ? 'a ComfyUI nem válaszolt → indítsd újra a ComfyUI-t, aztán a feladatot.'
        : /nincs|not found|enoent/i.test(e) ? 'egy fájl nem található → lehet, hogy a fotót áthelyezted vagy törölted.'
        : 'részletek: ' + esc(e.slice(0, 160));
      out.push(`⚠ Az utolsó hibás feladat (${esc(err.itemName || err.sourceName)}): ${why}`);
    }
    const s = S.sys.at(-1);
    if (s) {
      if (s.ramUsed / s.ramTotal > 0.93 && !activeJobs().length) out.push('⚠ A memória majdnem tele van, és most nem fut generálás → zárj be programokat.');
      if (s.diskFree && s.diskFree < 15e9) out.push(`⚠ Kevés a szabad hely a lemezen (${fmtGB(s.diskFree)}).`);
    }
    const it = curItem();
    if (it && !it.photos.some((p) => p.role === 'front')) { out.push('⚠ A megnyitott ruhának nincs „Elöl” fotója.'); acts.push(A.roles); }
    if (!out.length || out.every((x) => x.startsWith('⚪'))) out.unshift('✔ Nem látok hibát: a modellek megvannak, nincs hibás feladat.');
    acts.push(A.sys);
    return { t: out.join('\n'), a: acts };
  }

  // ---------- beállítás felismerése a szövegből ----------
  const SET = [
    ['presentation', 'ghost', /lathatatlan|ghost|szellem/],
    ['presentation', 'mannequin', /probabab|mannequin|\bbaban\b|\bbabara\b/],
    ['presentation', 'model_f', /\b(noi|non|nore|lanyon|holgyon)\b/],
    ['presentation', 'model_m', /\b(ferfi|ferfin|ferfira|fiun)\b/],
    ['presentation', 'hanger', /vallfa/],
    ['presentation', 'flatlay', /kiterit|flat ?lay|fektetve/],
    ['background', 'white', /feher (hatter|studio)|hatter.*feher/],
    ['background', 'grey', /szurke hatter|hatter.*szurke/],
    ['background', 'wood', /fa hatter|\bfas\b|deszka|parketta/],
    ['background', 'linen', /vaszon|bezs/],
    ['background', 'marble', /marvany/],
    ['background', 'room', /szoba|lakas/],
    ['background', 'keep', /eredeti hatter|hatter.*marad/],
    ['background', 'window', /ablak/],
    ['background', 'bed', /\bagy(on|ra)?\b|agynemu|lepedo/],
    ['background', 'brick', /tegla/],
    ['background', 'concrete', /beton/],
    ['background', 'pastel', /pasztell|puder/],
    ['background', 'wardrobe', /gardrob|polc/],
    ['background', 'boutique', /butik|ruhabolt|uzlet/],
    ['background', 'park', /\bpark|kulter|fak kozott|termeszetben/],
    ['background', 'street', /utca|varos/],
    ['ironing', 'none', /ne vasal|vasalas nelkul|ne simit/],
    ['ironing', 'light', /enyhe|kicsit (simit|vasal)/],
    ['ironing', 'full', /vasal|gyurod|gyurt/],
    ['depth', 'none', /\blapos\b/],
    ['depth', 'strong', /3d|terhat|fizik|terben|terbeli|plasztikus/],
    ['light', 'studio', /studiofeny|studio feny/],
    ['platform', 'vinted', /vinted/],
    ['platform', 'fb', /facebook|marketplace|\bfb\b/],
    ['platform', 'insta', /insta/],
  ];
  function findSettings(n) {
    const hits = [], seen = new Set();
    for (const [g, id, re] of SET) if (!seen.has(g) && re.test(n)) { hits.push([g, id]); seen.add(g); }
    return hits;
  }
  const isQuestion = (n) => /\?$/.test(n) || /^(mi|mit|miert|hogyan|hogy|mennyi|hol|melyik|mikor|lehet|tud|van)\b/.test(n);
  const isCommand = (n) => /\b(legyen|allitsd|allits|kerek|kerem|valts|valtsd|tedd|rakd|csinald|szeretnem|akarom|kene|legyenek)\b/.test(n);

  // ---------- témák ----------
  const T = [
    { k: ['mit csinaljak', 'kovetkezo', 'kezdjem', 'kezdes', 'hogyan kezd', 'segits', 'lepes', 'hogyan mukodik', 'hogyan hasznal', 'mi a teendo', 'elakadtam', 'most mi'], a: nextStep },
    { k: ['feltolt', '3 kep', '5 kep', '3 fot', '5 fot', 'tobb kep', 'tobb fot', 'egyszerre', 'hova tegyem', 'hova huz', 'beadni', 'beadok', 'behuz', 'betolt', 'kepeket hova', 'uj ruha'],
      a: () => ({ t: 'Kattints a bal felső kék <b>„Új ruhadarab”</b> mezőre (vagy húzd rá a fotókat). Megnyílik egy ablak <b>4 külön hellyel</b>:\n1. <b>Elölről</b> (kötelező)\n2. <b>Hátulról</b>\n3. <b>Anyag / címke</b>\n4. <b>Hiba</b> (0–3 fotó)\nMinden fotót a helyére teszel (húzással cserélhetők), így a program biztosan tudja, melyikből melyik nézet készül.', a: [A.pick, A.showDrop] }) },
    { k: ['szerep', 'sorrend', 'felcserel', 'csere', 'rossz helyen', 'melyik az elol', 'hatulja', 'rossz sorrend'],
      a: () => ({ t: 'A megnyitott ruha fotói alatt van egy lenyíló lista: <b>Elöl / Hátul / Címke / Hiba / Kihagy</b>. Ott bármelyiket átállíthatod. A ⇄ gomb felcseréli az elejét és a hátát.', a: curItem() ? [A.roles] : [A.items] }) },
    { k: ['folt', 'lyuk', 'serul', 'kopas', 'hibat fotoz', 'hibas ruha', 'hiba fot', 'szakad', 'bolyhos'],
      a: () => ({ t: 'A hibás részről készült fotó (4. vagy 5. kép) <b>valódi fotó marad</b>: az AI nem nyúl hozzá, csak élesít, javít a fényen és kivágja. Így a vevő a valós állapotot látja, és nem lesz belőle vita.', a: [A.roles] }) },
    { k: ['cimke', 'marka', 'anyagosszetetel', 'meret cimke'],
      a: () => ({ t: 'A címke- és anyagfotót <b>nem módosítja az AI</b>, csak a fényt és az élességet javítja. Így nem írhatja át a márkát vagy az anyagösszetételt.' }) },
    { k: ['nem mukodik', 'nem megy', 'hiba', 'error', 'elakadt', 'beragadt', 'nem indul', 'mi a baj', 'problema', 'leallt', 'osszeomlott', 'nem csinal semmit'], a: diagnose },
    { k: ['hol tart', 'kesz van', 'kesz mar', 'mennyi van hatra', 'allapot', 'halad', 'meddig tart meg', 'mikor lesz kesz'], a: status },
    { k: ['lassu', 'miert tart', 'sokaig', 'gyorsit', 'gyorsabb', 'mennyi ideig', 'mennyi ido'],
      a: () => ({ t: `Egy AI-kép kb. <b>${fmtDur(S.avg.test)}</b>. A modell óriási (20 milliárd paraméter), és a 8 GB-os videókártyára nem fér rá teljesen, ezért a gép a memóriából pakolgatja.\nA <b>végleges</b> viszont gyors (pár mp/kép), mert csak felnagyítja a tesztet.\nTipp: kevesebb nézet = gyorsabb (pl. csak elöl + hátul).`, a: [A.sys] }) },
    { k: ['hova ment', 'hol vannak', 'hol talalom', 'kesz kepek', 'mentes helye', 'melyik mappa', 'hova kerul'],
      a: () => ({ t: `A végleges képek ide kerülnek:\n<b>${esc(S.config.outputDir)}\\&lt;ruha neve&gt;\\</b>\nA fájlnevek: 01_elol.jpg, 02_hatul.jpg, 03_jobbrol34.jpg, 04_cimke.jpg… A sorszám a feltöltés sorrendje.`, a: [A.out] }) },
    { k: ['szabaly', 'tilt', 'szabad ai', 'ai kep', 'letilt', 'moderal', 'kitilt', 'banol'],
      a: () => ({ t: 'A Vinted szabályzata szerint <b>saját fotó</b> kell, az AI-képek miatt a hirdetést törölhetik.\nBiztonságos megoldás:\n• az első kép lehet a szép AI-kép,\n• de legyen benne az <b>eredeti</b> elöl- és hátulfotó, a címke és a hibák is (valódi fotók).\nEz alapból be van kapcsolva.' }) },
    { k: ['meret', 'arany', 'pixel', 'felbontas', 'milyen oldal', 'hova jo', 'negyzet'],
      a: () => ({ t: '• <b>Vinted</b> (alap): 4:5 álló, 1600×2000 px\n• <b>Facebook Marketplace</b>: 1:1 négyzet, 2048×2048 px\n• <b>Instagram</b>: 4:5, 1080×1350 px\nA ruha középen van, körben margóval, így a négyzetes kivágásnál sem vágódik le.', a: [A.platform] }) },
    { k: ['comfy', 'motor', 'generator'],
      a: () => ({ t: S.comfy.online ? '✔ A ComfyUI (a képgeneráló motor) fut.' : 'A ComfyUI (a képgeneráló motor) most nem fut. Nem kell külön indítani: az első generáláskor magától elindul, kb. fél perc alatt.', a: S.comfy.online ? [] : [A.comfy] }) },
    { k: ['modell', 'letolt', 'hianyz'],
      a: () => { const m = (S.models.files || []).filter((f) => !f.ok); return m.length ? { t: `${m.length} modellfájl hiányzik. Letöltöm?`, a: [A.models] } : { t: '✔ Minden modell megvan.' }; } },
    { k: ['vegleges', 'nagy felbontas', 'jo lett', 'tetszik', 'mentsd'],
      a: () => { const it = curItem(), t = it && itemJobs(it.id).filter((j) => j.kind === 'test' && j.status === 'done').at(-1);
        return t ? { t: 'Ha a teszt tetszik: a <b>„✔ Jó – végleges ebből”</b> pontosan ugyanazokat a képeket nagyítja fel a Vinted méretére. Pár másodperc.', a: [['✔ Végleges most', () => queueItem('final', t.id)]] }
          : { t: 'Előbb kell egy teszt. A végleges abból készül: ugyanaz a kép, csak nagyban.', a: curItem() ? [A.test] : [A.pick] }; } },
    { k: ['teszt', 'probakep', 'proba kep', 'kiprobal'],
      a: () => ({ t: 'A teszt kis felbontásban elkészíti a ruha összes képét, hogy lásd, jó-e. Ha jó, a végleges ezt nagyítja fel, nem generál újra.', a: curItem() ? [A.test] : [A.pick] }) },
    { k: ['csunya', 'rossz lett', 'nem tetszik', 'torz', 'eltorzult', 'logo', 'felirat', 'arc', 'furcsa', 'nem hasonlit', 'mas lett', 'megvaltozott', 'szin'],
      a: () => ({ t: 'Ha nem lett jó:\n1. <b>Új változat</b>: ugyanaz a beállítás, más véletlen szám. Sokszor ez elég.\n2. Egyszerűbb bemutatás: a <b>láthatatlan baba</b> vagy a <b>próbababa</b> megbízhatóbb, mint a modell.\n3. Ha a logó vagy a minta változik: kevesebb nézet (a ¾ és az oldalnézet „kitalál”).\n4. Végső esetben: <b>„Ahogy a fotón”</b> + vasalás + fehér háttér.', a: [['🎲 Új változat', () => { S.settings.seed = null; saveSettings(); curItem() ? queueItem('test') : $('#testBtn').click(); }], A.recommended] }) },
    { k: ['heic', 'iphone', 'formatum', 'jpg', 'png'],
      a: () => ({ t: 'Mehet bármi: <b>HEIC (iPhone)</b>, JPG, PNG, WEBP. Átalakítani nem kell.' }) },
    { k: ['terhel', 'ram', 'memoria', 'gpu', 'videokartya', 'homerseklet', 'proci', 'cpu', 'birja', 'melegszik'],
      a: () => { const s = S.sys.at(-1); return { t: s ? `Most: CPU ${Math.round(s.cpu)}% · RAM ${(s.ramUsed / 2 ** 30).toFixed(1)} / ${(s.ramTotal / 2 ** 30).toFixed(0)} GB${s.gpu ? ` · GPU ${Math.round(s.gpu.util ?? 0)}%, ${s.gpu.temp ?? '?'}°C` : ''}\nGenerálás közben normális, ha a RAM majdnem tele van és a GPU 100%-on megy.` : 'A gép adatai a fejlécben láthatók.', a: [A.sys] }; } },
    { k: ['leallit', 'megallit', 'megse', 'allitsd le', 'stop', 'szakitsd'],
      a: () => { const r = activeJobs(); return r.length ? { t: `${r.length} feladat fut vagy vár. Leállítsam mindet?`, a: [['⏹ Igen, mindet', () => { r.forEach((j) => api(`/api/jobs/${j.id}/cancel`, {})); say('Leállítva.'); }], A.queue] } : { t: 'Most nem fut semmi.' }; } },
    { k: ['parancsikon', 'inditom', 'elindit', 'bezar', 'kilep'],
      a: () => ({ t: 'Indítás: az asztali <b>„KOVA Ruhafotó stúdió”</b> ikonnal.\nBezárás: zárd be a böngészőfület és a tálcán lévő fekete ablakot.' }) },
    { k: ['seed', 'ugyanaz', 'mas valtozat', 'masik verzio', 'ujra general', 'ujat'],
      a: () => ({ t: 'Minden teszt más változatot ad. Ha egy tetszik, a végleges <b>pontosan azt</b> nagyítja fel. Új változathoz egyszerűen indíts új tesztet.', a: curItem() ? [['🎲 Új változat', () => { S.settings.seed = null; saveSettings(); queueItem('test'); }]] : [] }) },
    { k: ['mit allitsak', 'ajanl', 'legjobb beallitas', 'milyen beallitas', 'mi a legjobb'],
      a: async () => { const r = await window.Profile.recommend(); return { t: window.Profile.explainHtml(r) + '\n\nBeállítsam?', a: [['⭐ Igen, beállítom', () => window.Profile.applyRecommended().then(() => say('✔ Beállítva.'))]] }; } },
    { k: ['nezet', 'szog', 'oldalrol', 'haromnegyed', '3/4', 'tobb szog'],
      a: () => ({ t: 'A jobb oldali <b>Nézetek</b> résznél kapcsolhatsz be további szögeket (¾, oldal, felülről, közeli). Ezeket az AI az elölnézetből „forgatja el”. Jól mutatnak, de minden nézet +1 perc.', a: [['👉 Nézetek', () => flash('#views')]] }) },
    { k: ['modellen', 'modellre', 'emberen', 'igazi ember', 'valaki viseli', 'rajta van', 'felveve', 'hordva'],
      a: () => ({ t: 'Viselve is meg tudom mutatni. Az arc nem látszik (állnál vágva), csak a ruha. Melyik legyen?\nTipp: a <b>próbababa</b> a legmegbízhatóbb, a modell látványosabb.', a: [['👩 Női modell', () => { setOpt('presentation', 'model_f'); say('Beállítva: női modell.'); }], ['👨 Férfi modell', () => { setOpt('presentation', 'model_m'); say('Beállítva: férfi modell.'); }], ['🧍 Próbababa', () => { setOpt('presentation', 'mannequin'); say('Beállítva: próbababa.'); }]] }) },
    // ---- ajánlott beállítás: miért? ----
    { k: ['miert ez az ajanlott', 'miert ajanlott', 'miert ez a beallitas', 'miert ezt ajanlod', 'indokold', 'ajanlott beallitas', 'vinted ajanlott', 'ajanlott alapbeallitas', 'alapbeallitas'],
      a: async () => { const r = await window.Profile.recommend(); return { t: window.Profile.explainHtml(r), a: [['⭐ Beállítom', () => window.Profile.applyRecommended().then(() => say('✔ Beállítva.'))]] }; } },
    { k: ['altalanos mod', 'vinted mod', 'mod valt', 'altalanos', 'miert nem tudom allitani', 'zarolva', 'lakat', 'fix'],
      a: () => ({ t: `Bal fent választhatsz módot:\n• <b>🛍 Vinted</b>: a Vinted szabályai érvényesek – 4:5, 1600×2000 px, fotónként 1 kép, a nézet fix (elöl → elöl, hátul → hátul).\n• <b>🌐 Általános</b>: minden szabad – képarány, méret, ¾ / oldal / hátulnézet, bővített képsor.\nMost: <b>${window.Profile.isVinted() ? 'Vinted' : 'Általános'}</b>.`, a: [['🛍 Vinted mód', () => window.Profile.setProfile('vinted')], ['🌐 Általános mód', () => window.Profile.setProfile('general')]] }) },
    { k: ['vag', 'vagas', 'vagni', 'kivag', 'egyenesit', 'ferde', 'forgat', 'tukroz', 'kepvagas', 'crop'],
      a: () => ({ t: 'A <b>☰ Menü → ✂ Egyéni képvágás</b> egy külön képszerkesztő: feltöltheted a képet (vagy a kiválasztottat nyitja meg), és:\n• szabad vagy fix arányú vágás (1:1, 4:5, 3:4, 9:16, 16:9…), pontos pixelméret\n• forgatás 90°-onként, tükrözés, <b>egyenesítés</b> csúszkával\n• harmadolós rács, nagyítás\n• fényerő, kontraszt, telítettség\n• visszavonás / újra\nA kész kép új fájlként mentődik. Általános módban rögtön generálhatsz is belőle, választott nézetben.', a: [['✂ Megnyitás', () => window.CropEditor.open(S.active || null)]] }) },
    // ---- végleges mappa, hirdetés, ár ----
    { k: ['vegleges mappa', 'mappaba', 'huzni', 'huzas', 'huzom', 'kivalasztott kep', 'kivalogat', 'csak ezeket', 'csak ezek', 'melyik kepek legyenek', 'osszevalogat'],
      a: () => ({ t: 'A <b>📁 Végleges mappa</b> az „Eredmények” alatt van:\n1. Fent válaszd ki, melyik <b>ruhadarabhoz</b> tartozzanak a képek (ha nincs, magától létrejön).\n2. <b>Húzd bele</b> a kiválasztott képeket az eredmények közül – vagy jelöld ki őket (☐) és nyomd meg a <b>📁 Végleges mappába</b> gombot. Több kijelölt kép egyszerre húzható.\n3. A mappán belül húzással átrendezheted, a név átírható, a ✕ kiveszi.\n4. <b>Végleges generálás</b>: csak ezek a képek készülnek el nagyban (felskálázás, nincs újragenerálás).', a: [['👉 Mutasd', () => { $('#finalTray').scrollIntoView({ behavior: 'smooth', block: 'center' }); flash('#finalTray'); }]] }) },
    { k: ['3 kep kell', 'csak 3', 'fotonkent', 'egy kep fotonkent', 'tul sok kep', 'miert ennyi kep', 'kevesebb kep', 'elol hatul anyag'],
      a: () => ({ t: 'A ruhadarab beállításainál a <b>„Fotónként 1 kép”</b> mód (alapból ez van): minden fotóból pontosan 1 kép lesz.\n• elöl-fotó → elölnézet\n• hátul-fotó → hátulnézet\n• anyag/címke → anyagkép\n• hiba → hibakép\nÍgy 3 fotó = 3 kép. A <b>„Bővített”</b> mód a 3D nézeteket és az eredeti fotókat is hozzáteszi.', a: curItem() ? [['👉 Mutasd', () => flash('#itemMode')]] : [A.items] }) },
    { k: ['hirdetes', 'leiras', 'caption', 'szoveg', 'sablon', 'cimet', 'mit irjak', 'hashtag', 'mennyire hasznalt', 'hasznaltsag'],
      a: () => { const id = S.activeItem || S.trayItem;
        return { t: 'A <b>📝 Hirdetés</b> ablak megírja a <b>címet, a leírást és a captiont</b> (Instagram/Facebook), és ad egy <b>💡 ártippet</b>. Csak a márkát, a méretet és az állapotot kell kiválasztanod – a kategóriát és a színt a ruha nevéből kitalálja.\nA végleges generálás után magától megnyílik; a „💾 Mentés a kész mappába” egy hirdetes.txt-t tesz a képek mellé.', a: id ? [['📝 Hirdetés megnyitása', () => window.Listing.open(id)]] : [A.items] }; } },
    { k: ['ar', 'arat', 'arazas', 'arazzam', 'mennyiert', 'mennyit kerj', 'mennyit er', 'mennyit fizet', 'mennyiert adjam', 'olcso', 'draga', 'artipp', 'alku'],
      a: () => { const id = S.activeItem || S.trayItem;
        return { t: 'Az ártipp a <b>vinted.hu</b> valódi hirdetési áraiból és a Vinted ajánlásából számol:\n• kategória alapára („Jó” állapot, H&M/Zara szint), pl. póló 1000–2500 Ft, pulóver 2000–4500 Ft, kabát 5000–12 000 Ft\n• × márka: noname ×0,6 · márkás ×1,4 · prémium ×2,2 · luxus ×5\n• × állapot: új címkével ×1,8 · kiváló ×1,25 · jó ×1 · kielégítő ×0,6\n• ha megadod a bolti árat, azzal is pontosít.\nA <b>kezdőár</b> kb. 10%-kal magasabb, hogy legyen hova alkudni. Ez becslés – a 🔎 gombbal megnézheted a hasonló hirdetéseket.', a: id ? [['💡 Ártipp ehhez a ruhához', () => window.Listing.open(id)]] : [A.items] }; } },
    { k: ['realisztikus hatter', 'milyen hatter', 'hatterek', 'tobb hatter', 'uj hatter', 'szep hatter'],
      a: () => ({ t: 'Hátterek: fehér stúdió, világosszürke, világos fa, bézs vászon, márvány, világos szoba, <b>ablak mellett, ágyon, fehér téglafal, beton, pasztell papír, gardrób, butik, park, városi utca</b>.\nA kültéri és a szobás hátterek el vannak mosva (mint egy igazi fotón), így a ruha marad a fókuszban. A kártyára kattintva nagyban is megnézheted a példát.', a: [['👉 Háttér beállítás', () => { const g = [...document.querySelectorAll('.gtitle')].find((x) => /^Háttér/.test(x.textContent)); g?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }]] }) },
    // ---- mentés ----
    { k: ['ment', 'lement', 'elment', 'letolt', 'mentes', 'mentsem', 'kimentes', 'sajat mappaba', 'pendrive'],
      a: () => { const t = currentSaveTarget();
        return { t: 'Kész képet így mentesz el:\n• <b>💾 Kép mentése</b> (vagy <b>Ctrl+S</b>): megnyílik a „Mentés másként” ablak, te választod ki a helyét és a nevét.\n• <b>💾 Összes mentése</b>: a ruha minden kész képét egy általad választott mappába menti.\nA végleges képek ráadásul maguktól is bekerülnek a KÉSZ mappába.',
          a: [...(t?.path ? [['💾 Ezt a képet most', () => saveImage(t.path, t.name)]] : []), ...(t?.job && t.job.results.length > 1 ? [[`💾 Mind a ${t.job.results.length} képet`, () => saveAll(t.job.results.map((x) => ({ path: x.file, name: saveName(x.file, t.job.itemName) })), t.job.itemName)]] : []), A.out] }; } },
    // ---- terhelés ----
    { k: ['mi terheli', 'tulterhel', 'terheles', 'tul van hasznalva', 'lassu a gep', 'akad a gep', 'laggol', 'szaggat', 'forro', 'meleg a gep'],
      a: () => { const al = window.KovaAlerts?.active() || [], s = S.sys.at(-1);
        const now = s ? `Most: CPU ${s.cpu}% · RAM ${(s.ramUsed / 2 ** 30).toFixed(1)}/${(s.ramTotal / 2 ** 30).toFixed(0)} GB${s.gpu ? ` · GPU ${s.gpu.util}%, ${s.gpu.temp} °C · VRAM ${(s.gpu.memUsed / 1024).toFixed(1)}/${(s.gpu.memTotal / 1024).toFixed(1)} GB` : ''}` : '';
        return al.length ? { t: `⚠ Túlterhelés:\n${al.map((a) => `• ${a.rule.icon} <b>${esc(a.rule.name)}</b>: ${esc(a.value)}`).join('\n')}\n${now}`, a: [...al.map((a) => [`Megoldás: ${a.rule.name}`, () => KovaAlerts.show(a, true)]), A.sys] }
          : { t: `✔ Most semmi nincs túlterhelve.\n${now}\nHa valami túl lesz használva, a fejlécben megjelenik egy villogó ⚠ jelzés, és felugrik egy ablak a megoldással.`, a: [A.sys] }; } },
    { k: ['figyelmeztet', 'felugro', 'riaszt', 'jelzes', 'nemit', 'ertesites'],
      a: () => ({ t: 'Az app figyeli a gépet, és szól, ha:\n• a RAM 95% fölött van,\n• a videókártya 85 °C fölé melegszik,\n• a CPU fél percig 100%-on fut,\n• a VRAM-ot egy másik program foglalja,\n• kevesebb mint 25 GB a szabad hely.\nA felugró ablakban van megoldás gomb és „Némítás 1 órára”. Generálás közben a teli RAM várható, erről csak egyszer szól.' }) },
    { k: ['laptop', 'akku', 'tolto', 'aram', 'energia'],
      a: () => ({ t: 'Laptopon generálás előtt:\n• <b>Dugd be a töltőt</b>: akkuról a videókártya sokkal lassabb.\n• A Windows energiaellátási módja legyen „Legjobb teljesítmény”.\n• Kemény, sima felületen álljon, a szellőzők legyenek szabadon.' }) },
    { k: ['hely', 'lemez', 'tarhely', 'helyet felszabadit', 'cache', 'gyorsitotar', 'regi teszt'],
      a: () => { const s = S.sys.at(-1); return { t: `Szabad hely: <b>${s ? fmtGB(s.diskFree) : '?'}</b>.\nNyugodtan törölhetők: <b>app\\data\\tests</b> (régi tesztképek) és <b>app\\data\\cache</b> (előnézetek). A KÉSZ mappát és a fotóidat ne töröld!`, a: [['📁 data mappa', () => api('/api/open', { path: 'C:\\Akos_uj\\VINTED\\app\\data' })]] }; } },
    { k: ['comfy leallit', 'memoriat felszabadit', 'ram felszabadit', 'felszabadit'],
      a: () => ({ t: 'Ha most nem generálsz, a ComfyUI leállításával kb. 15–20 GB memória felszabadul. A következő generáláskor magától újraindul.', a: [['⏹ ComfyUI leállítása', () => api('/api/comfy/stop', {}).then(() => say('Leállítva ✔'))]] }) },
    // ---- hirdetés ----
    { k: ['leiras', 'hirdetes', 'szoveg', 'cimet', 'mit irjak', 'description'],
      a: () => { const it = curItem(); const defects = it ? it.photos.filter((p) => p.role === 'defect').length : 0;
        const txt = `${it?.name || '[Ruha neve]'} – [márka] – [méret]\n\n${it?.name || '[Ruha neve]'}, [márka], [méret] méret.\nÁllapot: ${defects ? `jó – ${defects === 1 ? 'apró hibája van, lásd a fotót' : `${defects} apró hibája van, lásd a fotókat`}.` : 'nagyon jó, hibátlan.'}\nAnyag: lásd a címkéről készült fotót.\nMéretei kiterítve: hónaljtól hónaljig … cm, hossza … cm.\n\nAz első kép digitálisan feljavított (háttér, vasalás), a valódi állapot a többi fotón látszik.\nFüstmentes háztartásból, gondos csomagolással küldöm.`;
        return { t: `Itt egy kész hirdetésszöveg-sablon. A [ ] részeket írd át:\n\n<i>${esc(txt)}</i>\n\nAz utolsó előtti mondat őszinte a Vinted felé: így kisebb az esély a moderálásra.`, a: [['📋 Másolás', () => navigator.clipboard.writeText(txt).then(() => toast('Hirdetésszöveg a vágólapon')).catch(() => toast('A másolás nem sikerült – jelöld ki a szöveget és Ctrl+C', true))]] }; } },
    { k: ['ar', 'arazas', 'mennyiert', 'mennyit kerjek', 'arat'],
      a: () => ({ t: 'Árazási ökölszabályok:\n• Keress rá a Vinteden ugyanarra a márkára és ruhatípusra, és nézd meg az <b>eladott</b> darabok árát.\n• Új állapot: az eredeti ár 40–60%-a. Használt: 20–35%.\n• Hagyj egy kis alkuteret: a Vinteden sokan ajánlatot tesznek.\n• A szép, egységes fotók miatt magasabb árat is kérhetsz.\nEzek csak általános tippek, nem pontos árak.' }) },
    { k: ['boritokep', 'elso kep', 'melyik kep legyen', 'feltoltesi sorrend', 'milyen sorrendben'],
      a: () => ({ t: 'A Vintedre a fájlok számozása szerint töltsd fel őket:\n1. borítókép (AI, elölről): ez látszik a keresőben,\n2. hátulról,\n3. 3D nézetek / modellen,\n4. címke,\n5. hibák,\n6. eredeti fotók.\nA fájlnevek elején a sorszám (01_, 02_…) pont ezt a sorrendet adja.' }) },
    { k: ['hany kep', 'hany fotot', 'maximum', 'max kep', 'limit'],
      a: () => ({ t: '• <b>Vinted</b>: legfeljebb 20 fotó egy hirdetéshez.\n• <b>Facebook Marketplace</b>: legfeljebb 10 fotó.\nEgy ruhához az app 5–9 képet készít, ez mindkettőn belefér.' }) },
    { k: ['hogyan fotozzak', 'fotozas', 'fotozasi tipp', 'jo foto', 'hogyan fenykepez', 'fenykepez'],
      a: () => ({ t: 'Így fotózz, hogy az AI-nak könnyű dolga legyen:\n• <b>Nappali fény</b>, ablak mellett, vaku nélkül.\n• Egyszínű alapon (padló, ágy, ajtó), a ruha teljesen kiterítve.\n• Felülről, egyenesen, hogy az egész ruha a képen legyen.\n• Sorrend: <b>elöl → hátul → címke közelről → hibák közelről</b>.\n• A címke legyen éles és olvasható.' }) },
    { k: ['tobb ruha', 'egymas utan', 'sorba allit', 'tobbet egyszerre', 'sok ruha', 'ejszaka'],
      a: () => ({ t: 'Több ruhát is sorba állíthatsz:\n1. Mindegyikhez készíts egy ruhadarabot (húzd a fotóit az „Új ruhadarab” mezőre).\n2. Nyisd meg őket egymás után, és nyomd meg a <b>Teszt képsor</b> gombot.\nA feladatsor egymás után megcsinálja mindet, közben nyugodtan dolgozhatsz mást. Kb. 1 perc AI-képenként.', a: [A.queue] }) },
    { k: ['atnevez', 'nevet', 'neve legyen', 'elnevez'],
      a: () => ({ t: 'A megnyitott ruha neve a középső panel tetején van: kattints bele, írd át, és nyomj Entert. A KÉSZ mappában ezen a néven lesz a mappája.', a: curItem() ? [['👉 Mutasd', () => { flash('#itemName'); $('#itemName').focus(); }]] : [A.items] }) },
    { k: ['torol', 'torles', 'kitorol', 'eltavolit'],
      a: () => ({ t: '• <b>Kész képek törlése</b>: az „Eredmények” részben jelöld ki őket (a kép sarkában a ☐, vagy Ctrl/Shift + kattintás), aztán <b>🗑 Törlés</b>. A fájlok a <b>Lomtárba</b> kerülnek, onnan visszaállíthatók.\n• Ruhadarab törlése: a középső panel jobb felső sarkában a 🗑 gomb. A fotók és a kész képek megmaradnak.\n• Egy fotó levétele a ruháról: a fotón az ✕.\n• Egy feladat törlése: a Feladatsorban az ✕.', a: [['👉 Eredmények', () => $('#toResults').click()]] }) },
    { k: ['osszehasonlit', 'csuszka', 'elotte utana', 'eredeti es'],
      a: () => ({ t: 'A nagy kép fölött van az <b>Eredeti / Összehasonlítás / Eredmény</b> választó. Összehasonlításnál fogd meg bárhol a képet, és húzd balra-jobbra: az egyik oldalon az eredeti, a másikon az AI-kép látszik.', a: [['👉 Mutasd', () => flash('#viewMode')]] }) },
    { k: ['eredmenyek', 'rendez', 'szur', 'kijelol', 'tobb kepet', 'osszes kep', 'hol vannak a kepek', 'nem latom'],
      a: () => ({ t: 'Az <b>Eredmények</b> doboz a nagy kép alatt van (a nagy kép fölötti <b>⬇ Eredmények</b> gombbal odaugrasz).\n• Szűrés: Mind / Végleges / Teszt / Ruhadarab\n• Rendezés: típus szerint, legújabb vagy legrégebbi elöl, nézet szerint\n• Több kép kijelölése: a kép sarkában a ☐, Ctrl + kattintás, Shift + kattintás (tartomány), vagy a feladat fejlécében a ☐ (az összes képe)\n• Utána <b>💾 Mentés</b> vagy <b>🗑 Törlés</b>.', a: [['⬇ Eredmények', () => $('#toResults').click()]] }) },
    { k: ['peldakep', 'pelda kep', 'kartya', 'elonezet'],
      a: () => ({ t: 'A jobb oldali kártyákon a képek mutatják, mit csinál az adott beállítás. Saját fotóból is készíthetsz ilyeneket: <b>„Példaképek készítése”</b> (kb. 20 teszt, fél óra).' }) },
    { k: ['milyen hatter', 'hatterek', 'hatteret valaszt', 'hatter lehetoseg'],
      a: () => ({ t: 'Hátterek: válassz egyet!', a: S.opts.groups.find((g) => g.id === 'background').options.filter((o) => o.id !== 'custom').map((o) => [o.label, () => { setOpt('background', o.id); say(`Háttér: <b>${esc(o.label)}</b> ✔`); }]) }) },
    { k: ['milyen bemutatas', 'bemutatas', 'hogyan mutassa', 'lehetosegek'],
      a: () => ({ t: 'Bemutatás: hogyan álljon a ruha?', a: S.opts.groups.find((g) => g.id === 'presentation').options.map((o) => [o.label, () => { setOpt('presentation', o.id); say(`Bemutatás: <b>${esc(o.label)}</b> ✔`); }]) }) },
    { k: ['sajat hatter', 'egyedi hatter', 'mas hatter', 'park', 'strand', 'kert'],
      a: () => ({ t: 'Saját hátteret is kérhetsz: válaszd a <b>„Saját”</b> hátteret, és írd le, mit szeretnél. Angolul a legjobb, pl. <i>a sunny park with green grass</i>.', a: [['Saját háttér', () => { setOpt('background', 'custom'); flash('#customBg'); $('#customBg')?.focus(); }]] }) },
    { k: ['szosz', 'szor', 'por', 'arcedula', 'tisztit', 'pihe', 'koszos', 'piszkos', 'poros'],
      a: () => ({ t: 'A <b>Tisztítás</b> résznél választhatod ki, mit tüntessen el: szösz, por és szőr, zavaró tárgyak, árcédula. Egyszerre több is választható.', a: [['👉 Mutasd', () => flash('[data-g="cleanup"]')]] }) },
    { k: ['feny', 'sotet', 'vilagosit', 'arnyek'],
      a: () => ({ t: 'Ha sötét a fotó, a <b>Fény → Stúdiófény</b> egyenletes, világos megvilágítást ad.', a: [['Stúdiófény', () => { setOpt('light', 'studio'); say('Fény: stúdiófény ✔'); }], ['Természetes', () => { setOpt('light', 'natural'); say('Fény: természetes ✔'); }]] }) },
    { k: ['mi van beallitva', 'jelenlegi beallitas', 'most mi a beallitas', 'beallitasaim', 'beallitas'],
      a: () => ({ t: `Most ez van beállítva:\n${esc(settingsSummary(S.settings))}\nTérhatás: ${esc(optLabel('depth', S.settings.depth))} · Kimenet: ${esc(S.opts.platforms.find((p) => p.id === S.settings.platform)?.label || '')}\nNézetek: ${esc(S.settings.views.map(viewName).join(', ') || 'csak elöl')}`, a: [A.recommended, A.settings] }) },
    { k: ['kulonbseg', 'teszt es vegleges', 'mi a vegleges'],
      a: () => ({ t: '• <b>Teszt</b>: elkészíti a képeket kisebb méretben (kb. 1 perc AI-képenként).\n• <b>Végleges</b>: <i>ugyanazt</i> a képet felnagyítja a Vinted méretére (pár másodperc).\nTehát ami a tesztben tetszik, az lesz a végleges is.' }) },
    { k: ['reszletgazdag', 'elesebb', 'jobb minoseg', 'nagyobb minoseg'],
      a: () => ({ t: 'Egyedi kép módban van <b>„Részletgazdagabb újragenerálás”</b> (8 lépés, nagyobb felbontás): kb. 2 perc/kép, de <b>eltérhet a teszttől</b> (pl. eltűnhet a logó). A legtöbbször a sima végleges (felnagyítás) a jobb választás.' }) },
    { k: ['billentyu', 'gyorsbillentyu', 'ctrl', 'shift'],
      a: () => ({ t: '• <b>Ctrl+S</b>: a látható kész kép mentése\n• <b>Ctrl+kattintás</b>: fotó kijelölése\n• <b>Shift+kattintás</b>: több fotó kijelölése egyben\n• <b>Esc</b>: felugró ablak bezárása' }) },
    { k: ['internet', 'adat', 'feltolti valahova', 'biztonsag', 'privat', 'felhobe'],
      a: () => ({ t: '🔒 Minden a te gépeden fut: a fotóid <b>nem kerülnek fel az internetre</b>, és nem kell hozzá fiók. Csak a modellek egyszeri letöltéséhez kellett net.' }) },
    { k: ['mit tudsz', 'sugo', 'menu', 'miben segitesz', 'mire vagy jo', 'help'],
      a: () => ({ t: 'Ezekben segítek. Kattints egy témára:', a: [
        ['🚀 Mi a következő lépés', () => ask('mit csinaljak most')], ['📷 Fotók beadása', () => ask('hova huzzam a kepeket')], ['🎨 Beállítások', () => ask('mi van beallitva')],
        ['💾 Mentés', () => ask('hogyan mentem')], ['📁 Végleges mappa', () => ask('vegleges mappa')], ['📝 Hirdetés + ár', () => ask('mennyiert adjam el')], ['📊 Gép terhelése', () => ask('mi terheli a gepet')], ['🛠 Hibakeresés', () => ask('mi a baj')],
        ['📝 Hirdetésszöveg', () => ask('irj hirdetes leirast')], ['💰 Árazás', () => ask('arazas')], ['📸 Fotózási tippek', () => ask('hogyan fotozzak')],
        ['📐 Vinted méretek', () => ask('milyen meret')], ['⚖ Vinted szabályok', () => ask('vinted szabalyok')], ['⌨ Gyorsbillentyűk', () => ask('gyorsbillentyu')]] }) },
    { k: ['ki vagy', 'mi ez az app', 'mire jo ez', 'mit csinal az app'],
      a: () => ({ t: 'A KOVA Ruhafotó stúdió a ruhád 3–5 fotójából webshopos képsort készít: kivasalja, hátteret cserél, láthatatlan babán, próbababán vagy modellen mutatja, és több szögből is, a Vinted méretére. Én a segítője vagyok. 🙂' }) },
    { k: ['nagyit', 'kozelebbrol', 'kozelrol', 'felnagyit', 'zoom', 'reszletesen megnez', 'peldakepet megnez'],
      a: () => ({ t: 'A jobb oldali beállítás-kártyák <b>képére kattints</b> (🔍): nagyban megnyílik, fent a kategóriával és a névvel (pl. <b>Háttér · Bézs vászon</b>).\n• Kattintás a képre: 3× nagyítás oda, ahová kattintottál. Görgő: közelítés. Nagyítva húzással mozgathatod.\n• ← → lapozás a többi lehetőség között, és innen ki is választhatod.\n• Ha a példa kicsi (homályos nagyítva): <b>„Nagy felbontású példa készítése”</b> (kb. 1 perc).' }) },
    { k: ['tobb bemutatas', 'tobb modell', 'egyszerre tobb', 'baban es modellen', 'hany kepet keszit', 'extra bemutatas'],
      a: () => ({ t: 'A <b>Bemutatás</b>-ból <b>több is választható</b>: amennyit kijelölsz, annyi külön kép készül.\n• Az 1. a <b>fő kép</b> (borító), a további nézetek is ebből készülnek.\n• A többi egy-egy extra elölnézet (pl. láthatatlan baba + próbababa + női modell = 3 kép).\n• Minden extra kb. +1 perc.', a: [['👉 Bemutatás', () => flash('[data-g="presentation"]')]] }) },
    { k: ['szia', 'hello', 'hali', 'udv', 'jo napot'], a: () => ({ t: 'Szia! 👋 Miben segítsek?', a: [['Mit csináljak most?', () => ask('mit csinaljak most')]] }) },
    { k: ['koszi', 'koszon', 'kosza'], a: () => ({ t: 'Szívesen! 🙂' }) },
  ];

  // ---------- válasz ----------
  // rövid kulcsszó csak szó elején; hosszú egyszavas kulcsszónál 1 elírás is belefér
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function match(n, words, k) {
    if (k.length <= 4 && !k.includes(' ')) return words.some((w) => w.startsWith(k)) ? k.length : 0;
    if (n.includes(k)) return k.length;
    if (k.length >= 8 && !k.includes(' ') && words.some((w) => w[0] === k[0] && w.length >= k.length - 1 && lev(w.slice(0, k.length), k) <= 1)) return k.length - 1;
    return 0;
  }
  let lastActs = [];
  function answer(raw) {
    const n = norm(raw);
    if (/^(igen|ok|oke|okes|mehet|persze|csinald|rendben|jo|aha|yes|naja|legyen)( kerem| szepen)?!*$/.test(n)) {
      if (lastActs.length) { lastActs[0][1](); return { t: `✔ Kész: ${esc(lastActs[0][0])}` }; }
      return { t: 'Rendben 🙂 Miben segíthetek még?', a: [['📋 Mit tudsz?', () => ask('mit tudsz')]] };
    }
    if (/^(nem|megse|megsem|megsincs|ne)!*$/.test(n)) { lastActs = []; return { t: 'Rendben, nem csinálok semmit.' }; }
    const sets = findSettings(n);
    const apply = () => {
      sets.forEach(([g, id]) => setOpt(g, id));
      return { t: '✔ Beállítottam:\n' + sets.map(([g, id]) => `• ${groupLabel(g)}: <b>${esc(g === 'platform' ? S.opts.platforms.find((p) => p.id === id)?.label : optLabel(g, id))}</b>`).join('\n') + (curItem() ? '\nIndíthatod a tesztet.' : ''), a: curItem() ? [A.test, A.settings] : [A.settings] };
    };
    if (sets.length && (isCommand(n) || (/modell/.test(n) && sets.some(([g]) => g === 'presentation') && !isQuestion(n)))) return apply();
    let best = null, score = 0;
    const words = n.replace(/\?/g, '').split(' ');
    for (const t of T) { const s = t.k.reduce((a, k) => a + match(n, words, k), 0); if (s > score) { score = s; best = t; } }
    if (best) return best.a();
    if (sets.length && !isQuestion(n) && n.split(' ').length <= 5) return apply();
    if (sets.length) { // kérdés egy beállításról → magyarázat + gomb
      const [g, id] = sets[0];
      const o = S.opts.groups.find((x) => x.id === g)?.options.find((x) => x.id === id);
      return { t: `<b>${esc(o?.label || id)}</b>${o?.hint ? ': ' + esc(o.hint) : ''}`, a: [[`✔ Legyen ez (${groupLabel(g)})`, () => { setOpt(g, id); say('Beállítva.'); }]] };
    }
    return { t: 'Ezt nem értettem pontosan 🙈 Kérdezz egyszerűen, vagy válassz:', a: [['📋 Mit tudsz?', () => ask('mit tudsz')], ['Mit csináljak most?', () => ask('mit csinaljak most')], ['Hova húzzam a képeket?', () => ask('hova huzzam a 3-5 kepet')], ['Mi a baj?', () => ask('mi a baj')], ['Ajánlott beállítás', () => ask('mit allitsak')]] };
  }

  // ---------- megjelenítés ----------
  function bubble(cls, html, acts = []) {
    const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html;
    if (acts.length) {
      const w = document.createElement('div'); w.className = 'acts';
      for (const [label, fn] of acts) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { try { fn(); } catch (e) { toast(e.message, true); } }; w.appendChild(b); }
      d.appendChild(w);
    }
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function say(t, a) { bubble('bot', t, a); }
  function ask(text, show = true) {
    if (show) bubble('me', esc(text));
    H.push(text);
    let r; try { r = answer(text); } catch (e) { r = { t: 'Hoppá, valami nem stimmel: ' + esc(e.message) }; }
    Promise.resolve(r).catch((e) => ({ t: 'Hoppá, valami nem stimmel: ' + esc(e.message) })).then((r) => { // a képelemzős válasz aszinkron
      lastActs = r.a || [];
      setTimeout(() => say(r.t, r.a || []), 150);
    });
  }
  function renderSugg() {
    const s = ['📋 Mit tudsz?', 'Mit csináljak most?', 'Hova húzzam a 3–5 képet?', 'Hogyan mentem?', 'Mi terheli a gépet?', 'Hol tart?', 'Mi a baj?', 'Hirdetésszöveg', 'Ajánlott beállítás'];
    $('#chatSugg').innerHTML = s.map((x) => `<button>${esc(x)}</button>`).join('');
    $$('#chatSugg button').forEach((b) => b.onclick = () => ask(b.textContent));
  }
  let opened = false;
  function open() {
    $('#chat').hidden = false; $('#chatInput').focus();
    if (!opened) { opened = true; renderSugg(); say('Szia! Én vagyok a KOVA segítő. Röviden válaszolok, és a gombokkal meg is csinálom helyetted. Ha felajánlok valamit, elég annyit írnod: <b>igen</b>. A „📋 Mit tudsz?” gombbal az összes témát látod. 🙂'); const r = nextStep(); say(r.t, r.a || []); }
  }
  $('#chatBtn').onclick = () => ($('#chat').hidden ? open() : ($('#chat').hidden = true));
  $('#chatClose').onclick = () => { $('#chat').hidden = true; };
  $('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatInput').value.trim(); if (!v) return; $('#chatInput').value = ''; ask(v); };
  window.KovaHelper = { ask, open };
})();
