// Hirdetés-sablon (cím, caption, leírás) + kutatáson alapuló ártipp a Vinted HU piachoz.
// Az ármodell forrásai a „Mire épül?” részben vannak felsorolva (2026. decemberi gyűjtés).
(() => {
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ft = (n) => Math.round(n).toLocaleString('hu') + ' Ft';
  const r100 = (x) => (x >= 10000 ? Math.round(x / 500) * 500 : Math.round(x / 100) * 100);
  const nice = (x) => (x < 1000 ? Math.max(300, Math.round(x / 50) * 50) : Math.round(x / 500) * 500 - 10); // 2990, 3490…

  // ---- kategóriák: „Jó” állapotú, középkategóriás (H&M/Zara szint) darab tipikus Vinted HU ára ----
  const CATS = [
    { id: 'polo', label: 'Póló / top', noun: 'póló', range: [1000, 2500], kw: ['polo', 'tshirt', 't-shirt', 'tee', 'top', 'trikó', 'atleta', 'body'], sizes: 'cl' },
    { id: 'ing', label: 'Ing / blúz', noun: 'ing', range: [1500, 3500], kw: ['ing', 'bluz', 'shirt', 'tunika'], sizes: 'cl' },
    { id: 'pulover', label: 'Pulóver / kardigán', noun: 'pulóver', range: [2000, 4500], kw: ['pulover', 'pulcsi', 'kardigan', 'sweater', 'jumper', 'garbo', 'kotott'], sizes: 'cl' },
    { id: 'hoodie', label: 'Kapucnis pulóver', noun: 'kapucnis pulóver', range: [2500, 5000], kw: ['hoodie', 'kapucnis', 'zipzaras', 'melegito felso'], sizes: 'cl' },
    { id: 'farmer', label: 'Farmer', noun: 'farmer', range: [2000, 4500], kw: ['farmer', 'jeans', 'jean', '501', 'denim'], sizes: 'jeans' },
    { id: 'nadrag', label: 'Nadrág', noun: 'nadrág', range: [1500, 3500], kw: ['nadrag', 'chino', 'leggings', 'melegito', 'cargo', 'jogger', 'pants'], sizes: 'cl' },
    { id: 'rovid', label: 'Rövidnadrág', noun: 'rövidnadrág', range: [1000, 2500], kw: ['rovidnadrag', 'short', 'bermuda'], sizes: 'cl' },
    { id: 'szoknya', label: 'Szoknya', noun: 'szoknya', range: [1500, 3500], kw: ['szoknya', 'skirt'], sizes: 'cl' },
    { id: 'ruha', label: 'Ruha', noun: 'ruha', range: [2000, 5000], kw: ['dress', 'ruha', 'overall', 'jumpsuit'], sizes: 'cl' },
    { id: 'dzseki', label: 'Dzseki / blézer', noun: 'dzseki', range: [3000, 7000], kw: ['dzseki', 'jacket', 'bomber', 'blezer', 'zako', 'mellény', 'mellen', 'széldzseki', 'szeldzseki'], sizes: 'cl' },
    { id: 'kabat', label: 'Kabát', noun: 'kabát', range: [5000, 12000], kw: ['kabat', 'parka', 'coat', 'telikabat', 'puffer', 'ballon'], sizes: 'cl' },
    { id: 'sport', label: 'Sportruha', noun: 'sportruha', range: [1500, 4000], kw: ['sport', 'edzo', 'mez', 'futo', 'fitness', 'jersey'], sizes: 'cl' },
    { id: 'cipo', label: 'Cipő', noun: 'cipő', range: [2500, 7000], kw: ['cipo', 'sneaker', 'bakancs', 'csizma', 'szandal', 'papucs', 'tornacipo', 'shoes'], sizes: 'shoe' },
    { id: 'taska', label: 'Táska', noun: 'táska', range: [2000, 6000], kw: ['taska', 'hatizsak', 'bag', 'retikul'], sizes: 'none' },
    { id: 'kieg', label: 'Kiegészítő', noun: 'kiegészítő', range: [500, 2500], kw: ['sapka', 'sal', 'ov', 'kesztyu', 'kiegeszito', 'nyaklanc', 'napszemuveg'], sizes: 'none' },
  ];
  const SIZES = {
    cl: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '34', '36', '38', '40', '42', '44'],
    jeans: ['W28 L32', 'W30 L32', 'W32 L32', 'W34 L32', 'W36 L32', '36', '38', '40', '42'],
    shoe: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'],
    kids: ['92', '104', '116', '128', '140', '152', '164'],
    none: ['Egy méret'],
  };

  // ---- márkaszintek (szorzó a középkategóriához képest) ----
  const TIERS = {
    noname: { label: 'Noname / ismeretlen', mult: 0.6 },
    fast: { label: 'Fast fashion (H&M, Zara…)', mult: 1.0 },
    brand: { label: 'Márkás (Levi’s, Nike, Tommy…)', mult: 1.4 },
    premium: { label: 'Prémium (Ralph Lauren, Lacoste…)', mult: 2.2 },
    designer: { label: 'Luxus / designer', mult: 5.0 },
  };
  const BRANDS = {
    fast: ['H&M', 'Zara', 'Reserved', 'Bershka', 'Pull&Bear', 'Stradivarius', 'Mango', 'C&A', 'Primark', 'House', 'Cropp', 'Sinsay', 'Shein', 'New Yorker', 'Only', 'Vero Moda', 'Jack & Jones', 'Tally Weijl', 'Lindex', 'Kiabi', 'Decathlon', 'Mohito', 'Orsay', 'Terranova', 'ASOS', 'Esprit', 'Tom Tailor', 'LC Waikiki', 'Uniqlo', 'Pepco', 'KiK', 'Takko', 'Defacto', 'Medicine', 'Bonprix'],
    brand: ['Levi’s', 'Nike', 'Adidas', 'Puma', 'Tommy Hilfiger', 'Tommy Jeans', 'Calvin Klein', 'Guess', 'Abercrombie & Fitch', 'Hollister', 'GAP', 'Diesel', 'Pepe Jeans', 'Lee', 'Wrangler', 'Columbia', 'Under Armour', 'New Balance', 'Vans', 'Converse', 'Fila', 'Champion', 'Superdry', 'COS', 'Massimo Dutti', 's.Oliver', 'Napapijri', 'Jack Wolfskin', 'Timberland', 'Desigual', 'Carhartt', 'Dickies', 'Reebok', 'Asics', 'Armani Exchange', 'G-Star', 'Mustang', 'Marc O’Polo', 'Replay', 'Skechers'],
    premium: ['Ralph Lauren', 'Polo Ralph Lauren', 'Lacoste', 'Hugo Boss', 'BOSS', 'The North Face', 'Patagonia', 'Arc’teryx', 'Barbour', 'Michael Kors', 'Ted Baker', 'Karl Lagerfeld', 'Liu Jo', 'Twinset', 'Hackett', 'GANT', 'Fred Perry', 'Scotch & Soda', 'UGG', 'Dr. Martens', 'Birkenstock', 'Salomon', 'On Running', 'Hoka', 'Max&Co', 'Weekend Max Mara', 'Emporio Armani', 'Moschino', 'Tommy Hilfiger Collection'],
    designer: ['Gucci', 'Prada', 'Louis Vuitton', 'Dior', 'Chanel', 'Balenciaga', 'Burberry', 'Versace', 'Moncler', 'Stone Island', 'Canada Goose', 'Max Mara', 'Saint Laurent', 'Valentino', 'Givenchy', 'Fendi', 'Off-White', 'Acne Studios', 'AMI Paris', 'Bottega Veneta', 'Celine', 'Loewe', 'Miu Miu'],
  };
  const brandKey = (b) => norm(b).replace(/[^a-z0-9]/g, '');
  const BRAND_TIER = new Map(Object.entries(BRANDS).flatMap(([t, list]) => list.map((b) => [brandKey(b), t])));
  const tierOf = (brand) => (brand.trim() ? BRAND_TIER.get(brandKey(brand)) || 'unknown' : 'noname');

  // ---- állapotok: a Vinted HU címkéi; szorzó a „Jó”-hoz, és a bolti ár hány %-a ----
  const CONDS = [
    { id: 'new_tags', label: 'Új, címkékkel', hint: 'Soha nem viselt, rajta vannak az eredeti címkék.', mult: 1.8, pct: [0.5, 0.7], text: 'új, soha nem viselt, az eredeti címkékkel' },
    { id: 'new', label: 'Új, címkék nélkül', hint: 'Soha nem viselt, de a címkéje már nincs rajta.', mult: 1.5, pct: [0.4, 0.6], text: 'új, soha nem viselt (címke nélkül)' },
    { id: 'very_good', label: 'Kiváló', hint: 'Keveset hordott, nincs látható kopás vagy hiba.', mult: 1.25, pct: [0.3, 0.45], text: 'keveset hordott, kopás- és hibamentes' },
    { id: 'good', label: 'Jó', hint: 'Hordott, kisebb kopásnyomok (pl. enyhe bolyhosodás) lehetnek – írd le és fotózd.', mult: 1.0, pct: [0.2, 0.35], text: 'hordott, de szép állapotú, csak kisebb használati nyomokkal' },
    { id: 'satisfactory', label: 'Kielégítő', hint: 'Sokat hordott, látható kopás/hiba – mindet írd le és fotózd.', mult: 0.6, pct: [0.1, 0.2], text: 'sokat hordott, látható használati nyomokkal' },
  ];
  const GENDERS = [{ id: 'noi', label: 'Női', w: 'női' }, { id: 'ferfi', label: 'Férfi', w: 'férfi' }, { id: 'uni', label: 'Uniszex', w: 'uniszex' }, { id: 'gyerek', label: 'Gyerek', w: 'gyerek' }];
  const COLORS = ['fekete', 'fehér', 'törtfehér', 'szürke', 'antracit', 'sötétkék', 'világoskék', 'kék', 'türkiz', 'zöld', 'khaki', 'olíva', 'sárga', 'mustár', 'narancs', 'piros', 'bordó', 'rózsaszín', 'lila', 'barna', 'teve', 'bézs', 'krém', 'arany', 'ezüst', 'tarka', 'mintás', 'csíkos', 'kockás', 'virágos', 'terepmintás'];
  const MATS = ['100% pamut', 'pamut', 'gyapjú', 'merinó', 'kasmír', 'len', 'farmer', 'poliészter', 'viszkóz', 'selyem', 'bőr', 'műbőr', 'velúr', 'polár', 'kötött', 'nejlon / pehely'];

  const SOURCES = [
    ['Vinted – az állapot kiválasztása', 'https://www.vinted.co.uk/help/50-choosing-item-condition'],
    ['Vinted – árazási tippek', 'https://www.vinted.com/help/376'],
    ['Post Office – How to sell on Vinted', 'https://www.postoffice.co.uk/mail/guides/how-to-sell-on-vinted'],
    ['Eurotex – Vinted eladási tippek', 'https://www.eurotex.hu/blog-hasznalt-gyerekruha/vinted-eladasi-tippek-2027/'],
    ['Extra Használtruha – árazási útmutató', 'https://extrahasznaltruha.hu/blog/hasznaltruha-arazas-utmutato-2026'],
    ['BeSmart – Vinted útmutató', 'https://besmartklub.hu/utmutato-a-vinted-hasznalatahoz-ruhak-eladasa-es-vasarlasa-lepesrol-lepesre/'],
    ['vinted.hu – kabátok, dzsekik', 'https://www.vinted.hu/catalog/1206-outerwear'],
    ['vinted.hu – Tommy Hilfiger pulóverek', 'https://www.vinted.hu/catalog/529-knitted-sweaters/brand/94-tommy-hilfiger'],
    ['Relisted – mennyit lehet keresni a Vinteden', 'https://relisted.io/en/blog/earn-money-vinted'],
    ['Plott Data – mi fogy a Vinteden', 'https://plottdata.com/blogs/what-sells-most-on-vinted'],
  ];

  // ---- automatikus felismerés a ruhadarab nevéből ----
  function guess(name) {
    const n = ' ' + norm(name).replace(/[_\-.]+/g, ' ') + ' ';
    const has = (w) => new RegExp(`(^|[^a-z])${norm(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(n);
    const cat = CATS.find((c) => c.kw.some(has))?.id || '';
    const color = COLORS.find(has) || '';
    let brand = '';
    for (const list of Object.values(BRANDS)) for (const b of list) if (!brand && n.replace(/[^a-z0-9 ]/g, '').includes(' ' + norm(b).replace(/[^a-z0-9 ]/g, '') + ' ')) brand = b;
    const gender = has('noi') || has('women') ? 'noi' : has('ferfi') || has('men') ? 'ferfi' : has('gyerek') || has('kids') ? 'gyerek' : '';
    return { cat, color, brand, gender };
  }

  // ---- ármodell ----
  function price(L, hasDefects) {
    const cat = CATS.find((c) => c.id === L.cat) || CATS[0];
    const t = L.tier && L.tier !== 'auto' ? L.tier : tierOf(L.brand || '');
    const tier = TIERS[t] || TIERS.fast; // ismeretlen márka → középkategória
    const cond = CONDS.find((c) => c.id === L.cond) || CONDS[3];
    let m = tier.mult * cond.mult;
    const notes = [];
    if (L.gender === 'gyerek') { m *= 0.6; notes.push('gyerekruha ×0,6'); }
    const defects = (L.defects || '').trim() || hasDefects;
    if (defects && !['satisfactory'].includes(cond.id)) { m *= 0.85; notes.push('leírt hiba ×0,85'); }
    let lo = cat.range[0] * m, hi = cat.range[1] * m;
    const model = [lo, hi];
    let retailR = null;
    const retail = Number(String(L.retail || '').replace(/[^\d]/g, ''));
    if (retail > 0) {
      retailR = [retail * cond.pct[0] * (defects ? 0.85 : 1), retail * cond.pct[1] * (defects ? 0.85 : 1)];
      lo = (2 * lo + retailR[0]) / 3; hi = (2 * hi + retailR[1]) / 3; // súlyozott átlag: a valódi hirdetési árak számítanak jobban
    }
    lo = Math.max(300, r100(lo)); hi = Math.max(lo + 200, r100(hi));
    const mid = (lo + hi) / 2;
    let conf = 'közepes';
    if (t === 'designer' || t === 'unknown') conf = 'alacsony';
    else if (retail > 0 && t !== 'noname') conf = 'jó';
    return {
      lo, hi, start: nice(mid * 1.1), quick: nice(lo) < lo ? nice(lo) : r100(lo), mid: r100(mid),
      model: model.map(r100), retailR: retailR && retailR.map(r100), tier: t, tierLabel: (TIERS[t] || { label: 'Ismeretlen márka (középkategóriaként számolva)' }).label,
      cond, cat, conf, notes, mult: m,
    };
  }

  // ---- szövegek ----
  function texts(L, P, it) {
    const g = GENDERS.find((x) => x.id === L.gender);
    const noun = P.cat.noun;
    const brand = (L.brand || '').trim();
    const title = [brand, L.color, g && g.id !== 'uni' ? g.w : '', noun].filter(Boolean).join(' ').replace(/^./, (c) => c.toUpperCase()) + (L.size ? ` – ${L.size}` : '');
    const tag = (s) => '#' + norm(s).replace(/[^a-z0-9]/g, '');
    const tags = [...new Set(['vinted', 'hasznaltruha', 'secondhand', norm(noun).replace(/\s+/g, ''), brand && tag(brand).slice(1), L.color && tag(L.color).slice(1), g && g.id !== 'uni' ? tag(g.w).slice(1) + 'ruha' : '', 'fenntarthatodivat'].filter(Boolean))].map((x) => '#' + x).join(' ');
    const priceTxt = Number(L.price) > 0 ? ft(Number(L.price)) : ft(P.start);
    const lines = [];
    lines.push(`${[brand, L.color, g && g.id !== 'uni' ? g.w : '', noun].filter(Boolean).join(' ').replace(/^./, (c) => c.toUpperCase())}${L.size ? `, ${L.size} méret` : ''}.`);
    lines.push(`Állapot: ${P.cond.label} – ${P.cond.text}.`);
    if (L.material) lines.push(`Anyag: ${L.material}.`);
    if (L.measures) lines.push(`Méretek (fektetve mérve): ${L.measures}.`);
    if ((L.defects || '').trim()) lines.push(`Hiba: ${L.defects.trim()} (a fotókon is látszik).`);
    else if (['new_tags', 'new', 'very_good'].includes(P.cond.id)) lines.push('Nincs rajta folt, szakadás vagy bolyhosodás.');
    if (L.extra) lines.push(L.extra.trim());
    lines.push('');
    if (L.honest !== false) lines.push('A fotók hátterét és gyűrődéseit digitálisan javítottam; a ruha színe, mintája és állapota a valóságnak megfelelő. Kérésre szívesen küldök további fotót.');
    lines.push('Több termékem is van – csomagban olcsóbban adom, nézz körül a profilomon!');
    lines.push('');
    lines.push(tags);
    const desc = lines.join('\n').replace(/\n{3,}/g, '\n\n');
    const caption = `${title} ✨\nÁllapot: ${P.cond.label}${L.size ? ' · Méret: ' + L.size : ''}${brand ? ' · ' + brand : ''}\nÁr: ${priceTxt} – érdeklődj üzenetben! 📩\n\n${tags}`;
    return { title, desc, caption, tags, priceTxt };
  }

  // ---- ablak ----
  let cur = null; // {id, job}
  function open(itemId, job) {
    const it = itemById(itemId); if (!it) return toast('Válassz ki egy ruhadarabot', true);
    $('.lst')?.remove();
    const g = guess(it.name);
    const hasDefPhotos = it.photos.some((p) => p.role === 'defect');
    const L = { cat: g.cat || 'polo', brand: g.brand, tier: 'auto', size: '', cond: hasDefPhotos ? 'good' : 'very_good', color: g.color, material: '', gender: g.gender || 'noi', defects: '', retail: '', measures: '', price: '', honest: true, extra: '', ...(it.listing || {}) };
    job = job || S.jobs.filter((j) => j.itemId === it.id && j.kind === 'final' && j.status === 'done').at(-1);
    cur = { id: it.id, job, L, hasDefPhotos };
    const d = document.createElement('div'); d.className = 'lst';
    const opt = (arr, v) => arr.map((x) => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(x.label)}</option>`).join('');
    d.innerHTML = `<div class="lst-card" role="dialog" aria-label="Hirdetés">
      <div class="lst-head"><b>📝 Hirdetés – ${esc(it.name)}</b><span class="muted small">${job ? `${job.results.length} kész kép · ${esc(job.outDir || '')}` : 'még nincs végleges képsor'}</span><button class="btn ghost x" data-close>✕</button></div>
      <div class="lst-body">
        <div class="lst-form">
          ${job?.results.length ? `<div class="lst-thumbs">${job.results.map((r) => `<img src="${thumbUrl(r.file, 160)}" title="${esc(r.label || r.view)}">`).join('')}</div>` : ''}
          <label>Kategória<select data-f="cat">${opt(CATS, L.cat)}</select></label>
          <label>Nem<select data-f="gender">${opt(GENDERS, L.gender)}</select></label>
          <label>Márka<input data-f="brand" list="lstBrands" value="${esc(L.brand)}" placeholder="pl. Zara, Levi’s… (üres = noname)"><span class="hint" data-o="tierHint"></span></label>
          <label>Márkaszint<select data-f="tier"><option value="auto">Automatikus</option>${Object.entries(TIERS).map(([k, v]) => `<option value="${k}" ${L.tier === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
          <label class="full">Méret<input data-f="size" value="${esc(L.size)}" placeholder="pl. M, 38, W32 L32"><div class="chips" data-o="sizeChips"></div></label>
          <label class="full">Állapot (mennyire használt)<select data-f="cond">${opt(CONDS, L.cond)}</select><span class="hint" data-o="condHint"></span></label>
          <label>Szín<input data-f="color" list="lstColors" value="${esc(L.color)}" placeholder="pl. sötétkék"></label>
          <label>Anyag<input data-f="material" list="lstMats" value="${esc(L.material)}" placeholder="a címke szerint"></label>
          <label class="full">Méretek, cm (fektetve)<input data-f="measures" value="${esc(L.measures)}" placeholder="pl. hónaljtól hónaljig 52, hossz 70"></label>
          <label class="full">Hibák (ha van)<input data-f="defects" value="${esc(L.defects)}" placeholder="pl. kis folt a bal ujjon"><span class="hint">${hasDefPhotos ? '⚠ A ruhadarabnak van „Hiba” fotója – írd le röviden, és legfeljebb „Jó” állapotot válassz.' : 'A becsületes leírás kevesebb vitát és jobb értékeléseket hoz.'}</span></label>
          <label>Bolti ár (ha tudod)<input data-f="retail" value="${esc(L.retail)}" inputmode="numeric" placeholder="pl. 12990"></label>
          <label>Ár a hirdetésben<input data-f="price" value="${esc(L.price)}" inputmode="numeric" placeholder="üres = javasolt kezdőár"></label>
          <label class="full">Egyéb megjegyzés<input data-f="extra" value="${esc(L.extra)}" placeholder="pl. füstmentes háztartásból, egyszer mosva"></label>
          <label class="full" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-f="honest" ${L.honest !== false ? 'checked' : ''} style="width:auto"> Jelezze a leírás, hogy a fotók digitálisan javítottak (ajánlott)</label>
        </div>
        <div class="lst-out">
          <div class="tip" data-o="tip"></div>
          <div class="outbox"><div class="lbl">Cím<button class="link" data-copy="title">📋 Másolás</button></div><input data-o="title"></div>
          <div class="outbox"><div class="lbl">Leírás<button class="link" data-copy="desc">📋 Másolás</button></div><textarea data-o="desc" rows="11"></textarea></div>
          <div class="outbox"><div class="lbl">Caption (Instagram / Facebook)<button class="link" data-copy="caption">📋 Másolás</button></div><textarea data-o="caption" rows="5"></textarea></div>
        </div>
      </div>
      <div class="lst-foot"><span class="muted small" data-o="saved"></span><span class="spacer"></span>
        <button class="btn ghost" data-search>🔎 Hasonlók a vinted.hu-n</button>
        <button class="btn ghost" data-copy="all">📋 Minden másolása</button>
        <button class="btn save" data-save ${job?.outDir ? '' : 'disabled title="Előbb készüljön el a végleges képsor"'}>💾 Mentés a kész mappába (hirdetes.txt)</button></div>
      <datalist id="lstBrands">${Object.values(BRANDS).flat().map((b) => `<option value="${esc(b)}">`).join('')}</datalist>
      <datalist id="lstColors">${COLORS.map((c) => `<option value="${c}">`).join('')}</datalist>
      <datalist id="lstMats">${MATS.map((c) => `<option value="${c}">`).join('')}</datalist>
    </div>`;
    document.body.appendChild(d);
    const o = (k) => d.querySelector(`[data-o="${k}"]`);
    let manual = {}; // a kézzel átírt kimenetek nem íródnak felül
    const close = () => { persist(); d.remove(); removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    d.addEventListener('mousedown', (e) => { if (e.target === d) close(); });
    d.querySelector('[data-close]').onclick = close;

    let T = null;
    function persist(text, outDir) {
      clearTimeout(T);
      return api(`/api/items/${cur.id}/listing`, { listing: cur.L, text, outDir }).catch((e) => toast(e.message, true));
    }
    function update() {
      const P = price(L, hasDefPhotos), X = texts(L, P, it);
      const cat = P.cat, sz = L.gender === 'gyerek' && cat.sizes !== 'shoe' && cat.sizes !== 'none' ? 'kids' : cat.sizes;
      o('sizeChips').innerHTML = SIZES[sz].map((s) => `<button type="button" class="${s === L.size ? 'on' : ''}">${s}</button>`).join('');
      o('sizeChips').querySelectorAll('button').forEach((b) => b.onclick = () => { L.size = b.textContent; d.querySelector('[data-f="size"]').value = L.size; update(); });
      o('condHint').textContent = P.cond.hint;
      const tAuto = tierOf(L.brand || '');
      o('tierHint').textContent = L.tier !== 'auto' ? 'kézzel beállított szint' : tAuto === 'unknown' ? 'ismeretlen márka – középkategóriaként számolom' : `felismert szint: ${TIERS[tAuto].label}`;
      const tip = o('tip');
      tip.classList.toggle('warn', P.conf === 'alacsony');
      tip.innerHTML = `<div class="t">💡 TIPP – ennyit szoktak fizetni érte (Vinted HU)</div>
        <div class="big">${ft(P.lo)} – ${ft(P.hi)}</div>
        <div class="row"><span>Javasolt kezdőár: <b>${ft(P.start)}</b></span><span>Gyors eladáshoz: <b>${ft(P.quick)}</b></span><span>Ennél lejjebb ne menj: <b>${ft(Math.max(300, r100(P.lo * 0.85)))}</b></span></div>
        <div class="why"><b>Mire épül?</b> ${esc(cat.label)} „Jó” állapotban, középkategóriás márkával: ${ft(cat.range[0])}–${ft(cat.range[1])} (vinted.hu hirdetések, 2026. dec.)
          × márkaszint (${esc(P.tierLabel)}, ×${(TIERS[P.tier] || TIERS.fast).mult.toLocaleString('hu')}) × állapot (${esc(P.cond.label)}, ×${P.cond.mult.toLocaleString('hu')})${P.notes.length ? ' × ' + esc(P.notes.join(' × ')) : ''}
          = ${ft(P.model[0])}–${ft(P.model[1])}.
          ${P.retailR ? `<br>Bolti árból: „${esc(P.cond.label)}” állapotnál a bolti ár ${Math.round(P.cond.pct[0] * 100)}–${Math.round(P.cond.pct[1] * 100)}%-a → ${ft(P.retailR[0])}–${ft(P.retailR[1])}. A tipp a két becslés súlyozott átlaga (2/3 hirdetési ár, 1/3 bolti ár).` : '<br>Ha megadod a bolti árat, pontosabb lesz. (A Vinted ajánlása: új 60–80%, kiváló 40–60%, jó/kielégítő 20–40% – a magyar hirdetések ennél lejjebb vannak, ezért itt kb. 10 százalékponttal alacsonyabb sávokkal számolok.)'}
          <br>A kezdőár kb. 10%-kal a sáv közepe fölött van, hogy legyen mozgástér az alkunak. Megbízhatóság: <b>${P.conf}</b>${P.tier === 'designer' ? ' – luxusmárkánál nagy a szórás, és a vevők hitelesség-igazolást kérhetnek.' : ''}.
          Ez becslés, nem garancia: nézd meg a hasonló hirdetéseket is (🔎 gomb lent).
          <details><summary>Források</summary>${SOURCES.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</details></div>`;
      for (const k of ['title', 'desc', 'caption']) if (!manual[k]) o(k).value = X[k];
      clearTimeout(T); T = setTimeout(() => persist().then(() => (o('saved').textContent = 'Az adatokat a ruhadarabhoz mentettem.')), 800);
      return X;
    }
    d.querySelectorAll('[data-f]').forEach((el) => {
      const f = el.dataset.f;
      el.oninput = el.onchange = () => { L[f] = el.type === 'checkbox' ? el.checked : el.value; manual = {}; update(); };
    });
    for (const k of ['title', 'desc', 'caption']) o(k).oninput = () => (manual[k] = true);
    const full = () => `${o('title').value}\n\n${o('desc').value}\n\nÁr: ${Number(L.price) > 0 ? ft(Number(L.price)) : ft(price(L, hasDefPhotos).start)}\n\n--- Caption ---\n${o('caption').value}`;
    d.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
      const v = b.dataset.copy === 'all' ? full() : o(b.dataset.copy).value;
      try { await navigator.clipboard.writeText(v); toast('📋 Vágólapra másolva'); } catch { toast('Nem sikerült másolni', true); }
    });
    d.querySelector('[data-search]').onclick = () => {
      const P = price(L, hasDefPhotos);
      window.open(`https://www.vinted.hu/catalog?search_text=${encodeURIComponent([L.brand, P.cat.noun].filter(Boolean).join(' '))}&order=relevance`, '_blank', 'noopener');
    };
    d.querySelector('[data-save]').onclick = async () => {
      if (!job?.outDir) return;
      const r = await persist(full(), job.outDir);
      if (r?.file) { toast('💾 Elmentve: ' + r.file); o('saved').textContent = 'Mentve: ' + r.file; }
    };
    update();
  }
  function offer(j) {
    if ($('.lst') || !itemById(j.itemId)) return;
    open(j.itemId, j);
    toast('✔ Kész a végleges képsor – itt a hirdetés sablon és az ártipp');
  }
  window.Listing = { open, offer, price, guess };
})();
