// A beállítások (magyar felirat + angol utasítás a modellnek) és a prompt összeállítása.
// A felület is innen kapja a választékot (/api/options), így egy helyen kell módosítani.

export interface Option { id: string; label: string; hint?: string; prompt: string; warn?: string }
export interface Group { id: string; label: string; help?: string; multi?: boolean; options: Option[] }

export const GROUPS: Group[] = [
  {
    id: 'presentation',
    label: 'Bemutatás',
    help: 'Hogyan legyen a ruha a képen.',
    options: [
      { id: 'keep', label: 'Ahogy a fotón', hint: 'megtartja az elrendezést', prompt: 'Keep the garment in the same position and arrangement as in the photo.' },
      { id: 'flatlay', label: 'Kiterítve felülről', hint: 'rendezett flat lay', prompt: 'Show the garment as a neat, symmetrical flat lay photographed from directly above, laid out perfectly straight with sleeves and legs arranged neatly.' },
      { id: 'hanger', label: 'Vállfán', hint: 'fa vállfán lógva', prompt: 'Show the garment hanging naturally on a simple light wooden clothes hanger, photographed straight from the front.' },
      { id: 'ghost', label: 'Láthatatlan baba – női', hint: '3D forma, női alkat', prompt: 'Transform the garment into a ghost mannequin (invisible mannequin) product photo, photographed straight from the front: it no longer lies flat, but stands upright with the rounded three-dimensional shape it has when worn, as if worn by an invisible body. No mannequin, body or any other clothing is visible – only this single garment. For tops the inside of the neckline is visible; for trousers and skirts the inside of the waistband is visible. The invisible body has a female silhouette: narrower shoulders, a defined waist and a feminine fit.' },
      { id: 'ghost_m', label: 'Láthatatlan baba – férfi', hint: '3D forma, férfi alkat', prompt: 'Transform the garment into a ghost mannequin (invisible mannequin) product photo, photographed straight from the front: it no longer lies flat, but stands upright with the rounded three-dimensional shape it has when worn, as if worn by an invisible body. No mannequin, body or any other clothing is visible – only this single garment. For tops the inside of the neckline is visible; for trousers and skirts the inside of the waistband is visible. The invisible body has a male silhouette: broader, squarer shoulders, a straight torso without a defined waist and a masculine fit.' },
      { id: 'mannequin', label: 'Próbababán', hint: 'fehér próbababa', prompt: 'Show the garment worn by a plain matte white mannequin, photographed straight from the front and framed so that the garment fills most of the photo: for tops and dresses a torso dress form on a stand, for trousers and skirts a lower-body mannequin with legs. Only this garment is featured.' },
      { id: 'model_f', label: 'Női modellen', hint: 'valósághű, nyaktól', prompt: 'Show the garment worn by a real woman with a natural, healthy figure, standing in a relaxed natural pose with her arms loosely at her sides, cropped at the chin so the head and face are completely outside the frame (only the body from the neck down is visible), with neutral plain clothing for the other parts of the outfit. Authentic e-commerce fashion photo, as if shot by a professional photographer on a full-frame camera with a 50mm lens in soft natural daylight: real human skin with natural texture, visible pores and subtle skin tone variation, natural hands with realistic fingers and nails, true-to-life colors and natural fabric drape with real folds where the body bends. It must not look like a 3D render, a doll or a CGI avatar, and the skin must not look airbrushed, waxy or glossy. The head and face stay completely outside the frame.' },
      { id: 'model_m', label: 'Férfi modellen', hint: 'valósághű, nyaktól', prompt: 'Show the garment worn by a real man with a natural, fit build, standing in a relaxed natural pose with his arms loosely at his sides, cropped at the chin so the head and face are completely outside the frame (only the body from the neck down is visible), with neutral plain clothing for the other parts of the outfit. Authentic e-commerce fashion photo, as if shot by a professional photographer on a full-frame camera with a 50mm lens in soft natural daylight: real human skin with natural texture, visible pores and subtle skin tone variation, natural hands with realistic fingers and nails, true-to-life colors and natural fabric drape with real folds where the body bends. It must not look like a 3D render, a doll or a CGI avatar, and the skin must not look airbrushed, waxy or glossy. The head and face stay completely outside the frame.' },
    ],
  },
  {
    id: 'background',
    label: 'Háttér',
    options: [
      { id: 'keep', label: 'Eredeti', hint: 'nem cseréli', prompt: '' },
      { id: 'white', label: 'Fehér stúdió', hint: 'tiszta fehér, lágy árnyék', prompt: 'Replace the background with a clean seamless pure white studio background with a soft natural shadow under the garment.' },
      { id: 'grey', label: 'Világosszürke', hint: 'semleges, elegáns', prompt: 'Replace the background with a smooth, evenly lit light grey studio backdrop.' },
      { id: 'wood', label: 'Világos fa', hint: 'tölgy padló/asztal', prompt: 'Replace the background with a light natural oak wooden floor with fine wood grain.' },
      { id: 'linen', label: 'Bézs vászon', hint: 'meleg, textil', prompt: 'Replace the background with a smooth warm beige linen fabric surface.' },
      { id: 'marble', label: 'Fehér márvány', hint: 'finom erezet', prompt: 'Replace the background with a polished white marble surface with subtle grey veins.' },
      { id: 'room', label: 'Világos szoba', hint: 'fehér fal, növény', prompt: 'Replace the background with a bright minimalist room: a plain off-white wall, soft daylight from a window and a small green plant at the edge, slightly out of focus.' },
      { id: 'window', label: 'Ablak mellett', hint: 'nappali fény, függöny', prompt: 'Replace the background with a bright, realistic interior next to a large window with sheer white curtains; soft natural daylight falls on the garment, the background is gently out of focus.' },
      { id: 'bed', label: 'Ágyon', hint: 'fehér ágynemű', prompt: 'Place the garment on a neatly made bed with crisp, smooth white cotton bedding, photographed in soft natural window light, realistic and homely.' },
      { id: 'brick', label: 'Fehér téglafal', hint: 'loft, festett tégla', prompt: 'Replace the background with a realistic white painted brick wall with subtle texture and soft natural light.' },
      { id: 'concrete', label: 'Beton', hint: 'minimal, szürke', prompt: 'Replace the background with a realistic light grey polished concrete wall in a minimalist loft, soft even daylight.' },
      { id: 'pastel', label: 'Pasztell papír', hint: 'bézs/púder fotóháttér', prompt: 'Replace the background with a seamless soft pastel beige paper studio backdrop with a gentle natural shadow, like a professional product photo.' },
      { id: 'wardrobe', label: 'Gardrób', hint: 'polcok, elmosva', prompt: 'Replace the background with a bright, tidy walk-in wardrobe with white shelves and a few folded clothes, softly blurred (shallow depth of field), realistic.' },
      { id: 'boutique', label: 'Butik', hint: 'ruhabolt, elmosva', prompt: 'Replace the background with a bright, minimalist clothing boutique interior with a softly blurred clothing rail and warm lighting, realistic shallow depth of field.' },
      { id: 'park', label: 'Park', hint: 'kültér, zöld, elmosva', prompt: 'Replace the background with a realistic sunny park with soft, out-of-focus green trees and grass (shallow depth of field), natural daylight.' },
      { id: 'street', label: 'Városi utca', hint: 'kültér, elmosva', prompt: 'Replace the background with a realistic European city street in soft daylight, strongly out of focus (shallow depth of field), neutral colors.' },
      { id: 'custom', label: 'Saját', hint: 'leírod szövegben', prompt: '' },
    ],
  },
  {
    id: 'ironing',
    label: 'Vasalás',
    options: [
      { id: 'none', label: 'Eredeti', hint: 'gyűrődések maradnak', prompt: '' },
      { id: 'light', label: 'Enyhén simítva', hint: 'természetes anyag', prompt: 'Smooth out the garment: remove most of the wrinkles and crumples so the fabric lies fairly flat, leaving only a few soft natural folds.' },
      { id: 'full', label: 'Kivasalva', hint: 'ránctalan, feszes', prompt: 'Iron the garment: remove all wrinkles, creases and crumples completely, so the fabric is perfectly smooth, flat and freshly pressed, like a brand-new garment.' },
    ],
  },
  {
    id: 'depth',
    label: 'Térhatás, fizika',
    help: 'mennyire legyen térbeli a ruha',
    options: [
      { id: 'none', label: 'Lapos', hint: 'ahogy a fotón', prompt: '' },
      { id: 'natural', label: 'Természetes', hint: 'súly, esés, árnyék', prompt: 'Give the garment a physically realistic look: real fabric weight and drape under gravity, soft natural folds only where the fabric bends, subtle volume and realistic contact shadows, so it looks three-dimensional rather than flat.' },
      { id: 'strong', label: 'Erős 3D', hint: 'mintha viselnék', prompt: 'Make the garment look fully three-dimensional, as if worn by an invisible body: rounded volume in the body and sleeves, fabric falling naturally with gravity, realistic depth with soft highlights and shadows.' },
    ],
  },
  {
    id: 'light',
    label: 'Fény és színek',
    options: [
      { id: 'none', label: 'Változatlan', hint: '', prompt: '' },
      { id: 'natural', label: 'Természetes', hint: 'fehéregyensúly, élesség', prompt: 'Correct the white balance so the colors are true to life, and make the photo sharp and well exposed.' },
      { id: 'studio', label: 'Stúdiófény', hint: 'webshop-hatás', prompt: 'Use soft, even, professional studio lighting like a high-end online fashion store photo, with true-to-life colors.' },
    ],
  },
  {
    id: 'cleanup',
    label: 'Tisztítás',
    multi: true,
    options: [
      { id: 'lint', label: 'Szösz, por, szőr', hint: 'apró szennyeződés', prompt: 'Remove loose lint, dust, fluff and stray hairs from the fabric.' },
      { id: 'clutter', label: 'Zavaró tárgyak', hint: 'láb, kábel, cetli…', prompt: 'Remove any objects that are not part of the garment, such as feet, cables, papers or other items.' },
      { id: 'tags', label: 'Árcédula el', hint: 'ha van rajta', prompt: 'Remove the hanging price tag and its string.' },
    ],
  },
];

// Nézetek: a „front” maga a szerkesztett kép, a többi a több-nézőpontos LoRA-val készül a szerkesztett képből.
export interface View { id: string; label: string; hint: string; lora: string; warn?: string }
export const VIEWS: View[] = [
  { id: 'front', label: 'Elölről', hint: 'a fő kép', lora: '' },
  { id: 'left34', label: 'Balról ¾', hint: 'félprofil', lora: '<sks> front-left quarter view eye-level shot medium shot' },
  { id: 'right34', label: 'Jobbról ¾', hint: 'félprofil', lora: '<sks> front-right quarter view eye-level shot medium shot' },
  { id: 'side', label: 'Oldalról', hint: 'profil', lora: '<sks> right side view eye-level shot medium shot' },
  { id: 'back', label: 'Hátulról', hint: 'AI kitalálja!', lora: '<sks> back view eye-level shot medium shot', warn: 'A hátoldalt a fotó nem mutatja, ezt az AI kitalálja. Vinteden csak akkor használd, ha a valódi hátoldal is ilyen (vagy tölts fel róla saját fotót).' },
  { id: 'high', label: 'Felülről', hint: 'magasról', lora: '<sks> front view high-angle shot medium shot' },
  { id: 'detail', label: 'Közeli', hint: 'anyag, részlet', lora: '<sks> front view eye-level shot close-up' },
];

export const RATIOS = [
  { id: '4:5', label: '4:5 álló', w: 4, h: 5 },
  { id: '3:4', label: '3:4 álló', w: 3, h: 4 },
  { id: '1:1', label: '1:1 négyzet', w: 1, h: 1 },
  { id: 'orig', label: 'Eredeti', w: 0, h: 0 },
];

export const FINAL_SIZES = [1350, 1600, 2000, 2048, 3072];

// Platformok: képarány + végleges méret (hosszabb oldal). A Vinted az alap.
export interface Platform { id: string; label: string; ratio: string; size: number; px: string; note: string }
export const PLATFORMS: Platform[] = [
  { id: 'vinted', label: 'Vinted', ratio: '4:5', size: 2000, px: '1600×2000', note: 'Álló 4:5, a ruha középen, körben margóval – a Vinted bélyegképe (álló vagy négyzetes vágás) sem vágja le. Max. 20 kép, az első a borító: az egész ruha látsszon.' },
  { id: 'fb', label: 'Facebook Marketplace', ratio: '1:1', size: 2048, px: '2048×2048', note: 'Négyzet, max. 2048 px, max. 10 kép, az első a bélyegkép.' },
  { id: 'insta', label: 'Instagram', ratio: '4:5', size: 1350, px: '1080×1350', note: 'Álló 4:5 bejegyzés.' },
  { id: 'custom', label: 'Egyéni', ratio: '', size: 0, px: '', note: 'Saját képarány és méret.' },
];

export interface Settings {
  presentation: string; background: string; ironing: string; depth: string; light: string; cleanup: string[];
  customBackground?: string; extra?: string; promptOverride?: string;
  views: string[]; ratio: string; finalSize: number; platform: string;
  finalMode: 'regen' | 'detail' | 'upscale'; seed?: number | null;
  // ruhadarab mód
  extraPresentations: string[]; fabricRef: boolean; includeOriginals: boolean;
  itemMode?: 'simple' | 'full'; // simple: fotónként 1 kép (elöl → elöl, hátul → hátul, anyag → anyag, hiba → hiba)
  profile?: 'vinted' | 'general'; // vinted: a Vinted szabályai és alapbeállításai kötelezők
}

/** Modellen bemutatásnál 8 lépés kell: a 4 lépéses gyorsító „műanyag” bőrt ad. */
export const isModelPres = (p?: string) => p === 'model_f' || p === 'model_m';

/** Vinted mód: fix kimenet (4:5, 1600×2000), fotónként 1 kép, egyedi képnél csak elölnézet. */
export function applyProfile(s: Settings): Settings {
  if (s.profile !== 'general') {
    s.profile = 'vinted';
    s.platform = 'vinted'; s.ratio = '4:5'; s.finalSize = 2000;
    s.itemMode = 'simple'; s.views = ['front'];
  }
  return s;
}

/** A Vinted ajánlott alapbeállítás (a felület és a segítő is ezt használja). */
export const VINTED_RECOMMENDED: Partial<Settings> = {
  presentation: 'ghost', background: 'white', ironing: 'full', depth: 'natural', light: 'natural', cleanup: ['lint'],
  platform: 'vinted', ratio: '4:5', finalSize: 2000, itemMode: 'simple', views: ['front'], extraPresentations: [], finalMode: 'regen',
};

export const DEFAULT_SETTINGS: Settings = {
  presentation: 'ghost', background: 'white', ironing: 'full', depth: 'natural', light: 'natural', cleanup: ['lint'],
  customBackground: '', extra: '', promptOverride: '',
  views: ['front'], ratio: '4:5', finalSize: 2000, platform: 'vinted', finalMode: 'regen', seed: null,
  extraPresentations: [], fabricRef: false, includeOriginals: true, itemMode: 'simple', profile: 'vinted',
};

function opt(group: string, id: string): Option | undefined {
  return GROUPS.find((g) => g.id === group)?.options.find((o) => o.id === id);
}

export interface PromptOpts {
  role?: 'front' | 'back';
  presentation?: string; // felülírja a beállítást (extra bemutatásnál)
  fabricRef?: boolean; // 2. kép = anyag/címke közeli fotó
}

export function buildPrompt(s: Settings, o: PromptOpts = {}): string {
  if (s.promptOverride && s.promptOverride.trim() && !o.role && !o.presentation) return s.promptOverride.trim();
  const pres = o.presentation ?? s.presentation;
  const parts: string[] = [];
  if (o.role === 'back') {
    parts.push('This photo shows the BACK side of the garment. Turn it into a professional product photo of the back of this garment for an online second-hand clothing listing: the garment is seen from behind, showing its real back side with its real color, fabric, print and details.');
  } else {
    parts.push('Turn this photo into a professional product photo of this garment for an online second-hand clothing listing.');
  }
  // Sorrend: bemutatás (a legnagyobb változás), aztán vasalás – a végén lévő „megőrzés” mondat nem nyomhatja el őket.
  // A hátoldal ugyanazokat a beállításokat kapja, így a háttér, a bemutatás és a fény egyezik az elölnézettel.
  const presText = opt('presentation', pres)?.prompt ?? '';
  parts.push(o.role === 'back' && presText ? presText.replace(/photographed straight from the front/g, 'photographed straight from behind') + ' Show it from behind.' : presText);
  parts.push(opt('ironing', s.ironing)?.prompt ?? '');
  if (s.background === 'custom') {
    if (s.customBackground?.trim()) parts.push(`Replace the background with ${s.customBackground.trim()}.`);
  } else parts.push(opt('background', s.background)?.prompt ?? '');
  parts.push(opt('light', s.light)?.prompt ?? '');
  parts.push(opt('depth', s.depth)?.prompt ?? '');
  for (const c of s.cleanup || []) parts.push(opt('cleanup', c)?.prompt ?? '');
  if (o.fabricRef) parts.push('Picture 2 is a close-up photo of the same garment\'s fabric and label: use it only as a reference for the exact fabric texture, knit, weave and color. The result shows only the garment from Picture 1, without the close-up.');
  parts.push('Preserve the identity of the garment: the same color, fabric, pattern, print, logos, text, labels, buttons, zippers, seams, cut and proportions. Every logo, emblem, embroidery and print stays exactly in the same place, size and color. Do not add or remove any design details, and do not add any labels, tags, brand names or text that are not visible in the photo. Keep any real stains, holes or signs of wear visible.');
  parts.push('The whole garment is fully visible and centered with a comfortable empty margin around it, so the photo can also be cropped to a square; nothing is cut off.');
  if (s.extra?.trim()) parts.push(s.extra.trim());
  return parts.filter(Boolean).join(' ');
}

export function viewPrompt(viewId: string): string {
  return VIEWS.find((v) => v.id === viewId)?.lora ?? '';
}

// Képméret: megapixelből és képarányból, 16-tal osztható oldalak.
export function sizeFor(ratio: string, srcW: number, srcH: number, megapixels: number): { w: number; h: number } {
  const r = RATIOS.find((x) => x.id === ratio) ?? RATIOS[0];
  const rw = r.w || srcW, rh = r.h || srcH;
  const px = megapixels * 1_000_000;
  const w = Math.sqrt((px * rw) / rh);
  const h = w * (rh / rw);
  const r16 = (v: number) => Math.max(256, Math.round(v / 16) * 16);
  return { w: r16(w), h: r16(h) };
}

/** A végleges pixelméret: a hosszabb oldal = longSide, a képarány pontos (pl. 4:5 → 1600×2000). */
export function finalSizeFor(base: { w: number; h: number }, longSide: number, ratio?: string) {
  const r = RATIOS.find((x) => x.id === ratio);
  if (r && r.w) {
    return r.w >= r.h ? { w: longSide, h: Math.round((longSide * r.h) / r.w) } : { w: Math.round((longSide * r.w) / r.h), h: longSide };
  }
  const k = longSide / Math.max(base.w, base.h);
  return { w: Math.round(base.w * k), h: Math.round(base.h * k) };
}
