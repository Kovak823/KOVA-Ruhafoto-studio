// Vázlatrajzok (SVG) a beállítás-kártyákhoz és az összesített előnézethez.
// Ha van valódi példakép (public/examples/<csoport>_<opció>.jpg), a kártya azt mutatja.
(function () {
  const TEE = 'M34 16 L42 11 Q50 17 58 11 L66 16 L84 28 L77 41 L68 36 L68 88 L32 88 L32 36 L23 41 L16 28 Z';
  const G = '#3d7f9e', GD = '#2c6077';
  let uid = 0;

  function bg(id) {
    const u = 'p' + (++uid);
    switch (id) {
      case 'keep': return `<defs><pattern id="${u}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#d8ceb6"/><path d="M8 3 L12 8 L8 13 L4 8 Z" fill="#c9bc9e"/><rect x="1" y="1" width="2" height="2" fill="#7a2f2a" opacity=".6"/></pattern></defs><rect width="90" height="120" fill="url(#${u})"/>`;
      case 'white': return `<rect width="90" height="120" fill="#fafafa"/><ellipse cx="45" cy="106" rx="30" ry="4" fill="#000" opacity=".08"/>`;
      case 'grey': return `<defs><radialGradient id="${u}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#e3e5e8"/><stop offset="1" stop-color="#c3c7cc"/></radialGradient></defs><rect width="90" height="120" fill="url(#${u})"/>`;
      case 'wood': return `<rect width="90" height="120" fill="#d9bb8f"/>` + [0, 1, 2, 3, 4].map((i) => `<rect x="${i * 18}" width="18" height="120" fill="${i % 2 ? '#d1b182' : '#dcc094'}"/><path d="M${i * 18 + 6} 0 q3 30 0 60 t1 60" stroke="#b8956a" stroke-width=".6" fill="none" opacity=".7"/><line x1="${i * 18}" y1="0" x2="${i * 18}" y2="120" stroke="#a9875c" stroke-width=".5"/>`).join('');
      case 'linen': return `<defs><pattern id="${u}" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#e6d8c2"/><path d="M0 1.5h3M1.5 0v3" stroke="#d8c7ab" stroke-width=".5"/></pattern></defs><rect width="90" height="120" fill="url(#${u})"/>`;
      case 'marble': return `<rect width="90" height="120" fill="#f2f1ee"/><path d="M-5 20 Q20 35 30 60 T70 100 T95 125" stroke="#b9b9b9" stroke-width=".8" fill="none"/><path d="M60 -5 Q55 25 75 45 T92 70" stroke="#cfcfcf" stroke-width=".6" fill="none"/><path d="M0 85 Q15 80 25 95" stroke="#c4c4c4" stroke-width=".5" fill="none"/>`;
      case 'room': return `<rect width="90" height="120" fill="#efebe5"/><rect y="98" width="90" height="22" fill="#d7c4a4"/><rect x="62" y="8" width="24" height="34" fill="#fff" opacity=".8"/><path d="M8 98 l-3 -10 h12 l-3 10z" fill="#c9b8a0"/><circle cx="8" cy="80" r="6" fill="#6b9a5b"/><circle cx="4" cy="74" r="4" fill="#7fae6c"/><circle cx="12" cy="72" r="4.5" fill="#5f8c50"/>`;
      case 'window': return `<rect width="90" height="120" fill="#f1ede6"/><rect x="14" y="6" width="62" height="84" fill="#dff0fb"/><path d="M45 6v84M14 48h62" stroke="#fff" stroke-width="2.5"/><path d="M8 4 q8 40 2 92 h12 q-6 -50 0 -92z" fill="#fff" opacity=".85"/><path d="M82 4 q-8 40 -2 92 h-12 q6 -50 0 -92z" fill="#fff" opacity=".85"/><rect y="96" width="90" height="24" fill="#d9c7aa"/><path d="M20 96 L50 60 L76 96z" fill="#fff" opacity=".25"/>`;
      case 'bed': return `<rect width="90" height="120" fill="#ece7df"/><rect y="70" width="90" height="50" fill="#f7f5f1"/><path d="M0 74 q20 -6 45 0 t45 0 v6 h-90z" fill="#e6e1d8"/><path d="M5 92 q20 4 40 0 t40 2M8 108 q25 -4 45 1 t35 -2" stroke="#ddd6ca" stroke-width="1" fill="none"/><rect x="6" y="56" width="30" height="16" rx="6" fill="#fbfaf8" stroke="#e2dcd2" stroke-width=".6"/><rect x="54" y="56" width="30" height="16" rx="6" fill="#fbfaf8" stroke="#e2dcd2" stroke-width=".6"/>`;
      case 'brick': return `<rect width="90" height="120" fill="#f4f3f0"/>` + Array.from({ length: 15 }, (_, r) => `<path d="M0 ${r * 8 + 8}h90" stroke="#dcdad5" stroke-width=".8"/>` + Array.from({ length: 5 }, (_, c) => `<path d="M${c * 20 + (r % 2 ? 10 : 0)} ${r * 8}v8" stroke="#dcdad5" stroke-width=".8"/>`).join('')).join('');
      case 'concrete': return `<defs><radialGradient id="${u}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#cfd0cf"/><stop offset="1" stop-color="#a9abaa"/></radialGradient></defs><rect width="90" height="120" fill="url(#${u})"/><circle cx="20" cy="30" r=".8" fill="#8f9190"/><circle cx="64" cy="18" r=".6" fill="#8f9190"/><circle cx="72" cy="80" r=".9" fill="#8f9190"/><circle cx="30" cy="96" r=".6" fill="#8f9190"/><path d="M0 60h90" stroke="#9fa1a0" stroke-width=".4" opacity=".6"/>`;
      case 'pastel': return `<defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dfd3"/><stop offset=".7" stop-color="#efd6c8"/><stop offset="1" stop-color="#e7cbbb"/></linearGradient></defs><rect width="90" height="120" fill="url(#${u})"/><ellipse cx="45" cy="106" rx="30" ry="4" fill="#a0705a" opacity=".1"/>`;
      case 'wardrobe': return `<rect width="90" height="120" fill="#efece7"/>` + [8, 40, 72].map((y) => `<rect x="2" y="${y}" width="86" height="2.5" fill="#fff" stroke="#ddd8cf" stroke-width=".5"/>` + [6, 22, 52, 68].map((x, k) => `<rect x="${x}" y="${y - 7}" width="14" height="7" rx="1.5" fill="${['#c9b9a6', '#9fb0c2', '#d7c9bd', '#b7a99a'][(k + y) % 4]}" opacity=".75"/>`).join('')).join('') + `<rect width="90" height="120" fill="#fff" opacity=".25"/>`;
      case 'boutique': return `<rect width="90" height="120" fill="#f0e9e0"/><rect y="98" width="90" height="22" fill="#cdb79a"/><path d="M6 20h78" stroke="#8a7a68" stroke-width="1.6"/>` + [10, 18, 26, 60, 68, 76].map((x, k) => `<path d="M${x} 20v4" stroke="#8a7a68" stroke-width=".6"/><rect x="${x - 3.5}" y="24" width="7" height="${30 + (k % 3) * 6}" rx="2" fill="${['#d8b4a0', '#a7b8a0', '#c9c2b6', '#b4a0c4', '#e0cfa8', '#9fb3c9'][k]}" opacity=".7"/>`).join('') + `<circle cx="20" cy="6" r="4" fill="#ffe9b8" opacity=".9"/><circle cx="70" cy="6" r="4" fill="#ffe9b8" opacity=".9"/><rect width="90" height="120" fill="#fff" opacity=".18"/>`;
      case 'park': return `<defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe6f2"/><stop offset=".55" stop-color="#e6f0e2"/></linearGradient></defs><rect width="90" height="120" fill="url(#${u})"/><circle cx="12" cy="44" r="18" fill="#8fbf7f" opacity=".7"/><circle cx="34" cy="36" r="16" fill="#a5cc92" opacity=".6"/><circle cx="74" cy="40" r="20" fill="#86b877" opacity=".7"/><rect y="78" width="90" height="42" fill="#a9cf8e"/><rect y="78" width="90" height="42" fill="#fff" opacity=".15"/>`;
      case 'street': return `<rect width="90" height="120" fill="#e9e6e1"/><rect x="0" y="10" width="26" height="80" fill="#d9cdbd"/><rect x="64" y="4" width="26" height="86" fill="#cfd3d6"/>` + [18, 34, 50, 66].map((y) => `<rect x="5" y="${y}" width="6" height="8" fill="#b9c7d0"/><rect x="15" y="${y}" width="6" height="8" fill="#b9c7d0"/><rect x="69" y="${y - 4}" width="6" height="8" fill="#aebdc8"/><rect x="79" y="${y - 4}" width="6" height="8" fill="#aebdc8"/>`).join('') + `<rect y="90" width="90" height="30" fill="#c8c4bd"/><path d="M45 90 L30 120M45 90 L60 120" stroke="#dcd8d1" stroke-width="1"/><rect width="90" height="120" fill="#fff" opacity=".3"/>`;
      case 'custom': return `<rect width="90" height="120" fill="#2a2b2d"/><text x="45" y="30" font-size="22" text-anchor="middle" fill="#9a9ea4">?</text>`;
    }
    return '';
  }

  function tee(x, y, s, rot = 0, fill = G, extra = '') {
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-50 -50)"><path d="${TEE}" fill="${fill}"/><path d="M42 11 Q50 17 58 11" stroke="${GD}" stroke-width="2" fill="none"/>${extra}</g>`;
  }
  const WR = [ // gyűrődések
    'M38 45 q6 4 12 0', 'M52 60 q6 -4 12 1', 'M36 70 q7 3 13 -1', 'M45 80 q6 -3 14 1', 'M58 40 q3 6 8 7', 'M33 55 q5 -2 8 3',
  ];
  function wrinkles(n) { return WR.slice(0, n).map((d) => `<path d="${d}" stroke="${GD}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`).join(''); }

  function garment(pres, wr = 0) {
    const w = wrinkles(wr);
    switch (pres) {
      case 'keep': return tee(45, 60, .78, -9, G, w);
      case 'flatlay': return tee(45, 60, .8, 0, G, w);
      case 'hanger': return `<path d="M45 22 v-5 q0 -5 4 -5 q4 0 3 4" stroke="#7c6a55" stroke-width="1.4" fill="none"/><path d="M22 33 L45 22 L68 33" stroke="#b08850" stroke-width="3" fill="none" stroke-linecap="round"/>` + tee(45, 66, .72, 0, G, w);
      case 'ghost': return tee(45, 60, .8, 0, G, w + `<ellipse cx="50" cy="15" rx="8" ry="3.5" fill="#1d4558"/><path d="M32 36 L32 88" stroke="#2c6077" stroke-width="5" opacity=".4"/><path d="M68 36 L68 88" stroke="#2c6077" stroke-width="5" opacity=".4"/>`);
      case 'ghost_m': return `<g transform="translate(45 60) scale(1.12 1) translate(-45 -60)">` + garment('ghost', wr) + '</g>';
      case 'mannequin': return `<rect x="43.5" y="88" width="3" height="22" fill="#8b8b8b"/><ellipse cx="45" cy="111" rx="12" ry="3" fill="#8b8b8b"/><rect x="40" y="10" width="10" height="12" rx="3" fill="#eeeeec"/>` + tee(45, 58, .78, 0, G, w);
      case 'model_f':
      case 'model_m': {
        const skin = '#d9a882', pants = pres === 'model_f' ? '#e9e4da' : '#4a5260';
        return `<rect x="40" y="0" width="10" height="14" fill="${skin}"/><path d="M33 84 L31 120 L43 120 L45 92 L47 120 L59 120 L57 84 Z" fill="${pants}"/><path d="M17 36 L10 70 L15 72 L24 42Z M73 36 L80 70 L75 72 L66 42Z" fill="${skin}"/>` + tee(45, 50, .78, 0, G, w);
      }
    }
    return tee(45, 60, .8);
  }

  function light(id) {
    if (id === 'none') return '<rect width="90" height="120" fill="#3a3320" opacity=".28"/>';
    if (id === 'studio') { const u = 'l' + (++uid); return `<defs><radialGradient id="${u}" cx=".5" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="90" height="120" fill="url(#${u})"/>`; }
    return '';
  }

  const svg = (inner) => `<svg viewBox="0 0 90 120" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
  const wrFor = (ironing) => (ironing === 'full' ? 0 : ironing === 'light' ? 2 : 6);

  // Egy kártya vázlata: a többi beállítás a jelenlegi értéken marad.
  function option(group, id, s) {
    const p = { ...s, [group]: id };
    if (group === 'cleanup') {
      const extra = id === 'lint' ? [20, 35, 50, 62, 40, 55].map((x, i) => `<circle cx="${x}" cy="${40 + i * 9}" r="1.3" fill="#eee"/>`).join('')
        : id === 'clutter' ? '<rect x="64" y="96" width="18" height="10" rx="2" fill="#c33"/><path d="M5 110 q20 -10 30 5" stroke="#222" stroke-width="2" fill="none"/>'
        : '<path d="M60 30 l10 12" stroke="#ddd"/><rect x="66" y="40" width="10" height="14" rx="1" fill="#f5f5f5"/>';
      return svg(bg('white') + garment('flatlay', 0) + extra);
    }
    if (group === 'depth') return svg(bg('white') + garment(id === 'none' ? 'flatlay' : 'ghost', wrFor(p.ironing)) + (id === 'strong' ? '<ellipse cx="45" cy="108" rx="26" ry="3.5" fill="#000" opacity=".18"/>' : ''));
    const b = group === 'background' ? id : (group === 'ironing' || group === 'light') ? 'white' : p.background;
    return svg(bg(b) + garment(group === 'presentation' ? id : (group === 'ironing' || group === 'light') ? 'flatlay' : p.presentation, wrFor(p.ironing)) + light(group === 'light' ? id : 'natural'));
  }

  function scene(s) { return svg(bg(s.background === 'custom' ? 'custom' : s.background) + garment(s.presentation, wrFor(s.ironing)) + light(s.light)); }

  function view(id) {
    const base = (inner) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#26282b"/>${inner}</svg>`;
    const t = (tr, back = false) => `<g transform="${tr}"><path d="${TEE}" fill="${G}"/>${back ? '<path d="M42 11 Q50 13 58 11" stroke="#1d4558" stroke-width="2" fill="none"/>' : '<path d="M42 11 Q50 17 58 11" stroke="#1d4558" stroke-width="2" fill="none"/><circle cx="58" cy="32" r="3" fill="#cfe6f2"/>'}</g>`;
    switch (id) {
      case 'front': return base(t('translate(10 6) scale(.8)'));
      case 'left34': return base(t('translate(22 8) skewY(-8) scale(.62 .8)'));
      case 'right34': return base(t('translate(16 16) skewY(8) scale(.62 .8)'));
      case 'side': return base(`<path d="M45 14 L55 14 L57 88 L43 88 Z" fill="${G}"/><path d="M50 18 L60 42 L56 46 L48 30Z" fill="${GD}"/>`);
      case 'back': return base(t('translate(10 6) scale(.8)', true));
      case 'high': return base(t('translate(10 22) scale(.8 .58)') + '<path d="M50 2 v8 m-4 -4 l4 4 l4 -4" stroke="#9a9ea4" fill="none"/>');
      case 'detail': {
        const u = 'w' + (++uid);
        return base(`<defs><pattern id="${u}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${G}"/><path d="M0 3h6M3 0v6" stroke="${GD}" stroke-width="1"/></pattern></defs><circle cx="50" cy="50" r="38" fill="url(#${u})"/><circle cx="50" cy="50" r="38" stroke="#cfe6f2" stroke-width="2" fill="none"/>`);
      }
    }
    return base('');
  }

  window.Illus = { option, scene, view };
})();
