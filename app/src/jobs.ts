// Feladatsor: teszt- és végleges generálás, nézetenként, sorban egymás után.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { comfy } from './comfy.ts';
import { config, DATA_DIR, EXAMPLES_DIR, TEST_DIR, WORK_DIR } from './config.ts';
import { cachedJpeg, imageSize, runPy, toJpeg } from './images.ts';
import { allModelsOk, ggufNodeOk } from './models.ts';
import { items, type Item, type Pick } from './items.ts';
import { buildPrompt, finalSizeFor, GROUPS, isModelPres, sizeFor, viewPrompt, VIEWS, type Settings } from './options.ts';
import { LABELS, editWorkflow, upscaleWorkflow } from './workflow.ts';

export type JobKind = 'test' | 'final' | 'example';
export interface JobResult { view: string; file: string; w: number; h: number; label?: string; ai?: boolean; src?: string }
export interface Job {
  id: string; kind: JobKind; source: string; sourceName: string;
  settings: Settings; views: string[]; seed: number; prompt: string;
  status: 'queued' | 'running' | 'done' | 'error' | 'canceled';
  progress: number; phase: string; results: JobResult[]; error?: string;
  created: number; started?: number; finished?: number;
  fromJob?: string; exampleKey?: string; size?: { w: number; h: number }; outSize?: { w: number; h: number };
  itemId?: string; itemName?: string; steps?: ItemStep[]; outDir?: string; picked?: boolean;
  weight?: number; // AI-lépések száma (időbecsléshez)
  timing?: Record<string, number>; // fázisonként mért másodpercek
}
export interface ItemStep { id: string; label: string; type: 'edit' | 'back' | 'angle' | 'plain' | 'pick'; src?: string; pres?: string; view?: string; file?: string; w?: number; h?: number }

const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
export const jobs: Job[] = fs.existsSync(JOBS_FILE) ? JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8')) : [];
for (const j of jobs) if (j.status === 'running' || j.status === 'queued') { j.status = 'canceled'; j.phase = 'Az alkalmazás újraindult'; }
const stats: Record<string, { sum: number; n: number }> = fs.existsSync(STATS_FILE) ? JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')) : {};

const listeners = new Set<() => void>();
export function onJobsChange(fn: () => void) { listeners.add(fn); }
let saveTimer: NodeJS.Timeout | null = null;
function changed(persist = false) {
  for (const l of listeners) l();
  if (persist) {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const keep = jobs.slice(-400);
      fs.writeFileSync(JOBS_FILE, JSON.stringify(keep));
    }, 300);
  }
}

// Időbecslés módonként: test | final (= teszt + felskálázás) | final_detail (8 lépés, 1,4 MP) | upscale
export type StatKey = 'test' | 'final' | 'final_detail' | 'upscale';
export function statKey(j: { kind: JobKind; fromJob?: string; settings: Settings }): StatKey {
  if (j.kind !== 'final') return 'test';
  if (j.fromJob && j.settings.finalMode === 'upscale') return 'upscale';
  return j.settings.finalMode === 'detail' ? 'final_detail' : 'final';
}
const FIRST_GUESS: Record<StatKey, number> = { test: 70, final: 85, final_detail: 130, upscale: 8 }; // mért értékek, 8 GB-os RTX 5070 laptop
export function avgSeconds(k: StatKey): number {
  const s = stats[k];
  return s && s.n ? s.sum / s.n : FIRST_GUESS[k];
}
function addStat(k: StatKey, secPerView: number) {
  stats[k] = stats[k] || { sum: 0, n: 0 };
  stats[k].sum += secPerView; stats[k].n++;
  if (stats[k].n > 20) { stats[k].sum *= 20 / stats[k].n; stats[k].n = 20; }
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats));
}

export function createJob(p: { kind: JobKind; source: string; settings: Settings; seed?: number | null; fromJob?: string; exampleKey?: string; views?: string[]; item?: Item }): Job {
  if (p.item) return createItemJob(p.kind === 'final' ? 'final' : 'test', p.item, p.settings, p.seed, p.fromJob);
  const views = p.kind === 'example' ? ['front'] : ['front', ...(p.views ?? p.settings.views).filter((v) => v !== 'front' && VIEWS.some((x) => x.id === v))];
  const job: Job = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    kind: p.kind, source: p.source, sourceName: path.basename(p.source),
    settings: p.settings, views,
    seed: p.seed ?? p.settings.seed ?? Math.floor(Math.random() * 2 ** 40),
    prompt: buildPrompt(p.settings),
    status: 'queued', progress: 0, phase: 'Sorban áll', results: [], created: Date.now(),
    fromJob: p.fromJob, exampleKey: p.exampleKey,
  };
  jobs.push(job);
  changed(true);
  pump();
  return job;
}

const cancelFlags = new Map<string, { canceled: boolean }>();
export function cancelJob(id: string) {
  const j = jobs.find((x) => x.id === id);
  if (!j) return;
  if (j.status === 'queued') { j.status = 'canceled'; j.phase = 'Törölve'; changed(true); }
  else if (j.status === 'running') { const f = cancelFlags.get(id); if (f) f.canceled = true; j.phase = 'Megszakítás…'; changed(); }
}
export function clearFinished() {
  for (let i = jobs.length - 1; i >= 0; i--) if (['done', 'error', 'canceled'].includes(jobs[i].status)) jobs.splice(i, 1);
  changed(true);
}
export function removeJob(id: string) {
  const i = jobs.findIndex((j) => j.id === id && j.status !== 'running');
  if (i >= 0) { jobs.splice(i, 1); changed(true); }
}

// Kijelölt eredmények törlése: a fájl a Lomtárba kerül (visszaállítható), és kikerül a feladat eredményei közül.
// Csak az alkalmazás saját kimeneti mappáiban lévő fájlt töröl.
export async function deleteResults(list: { jobId: string; view: string }[]): Promise<{ removed: number; files: number }> {
  const inside = (f: string, dir: string) => { const r = path.relative(path.resolve(dir), path.resolve(f)); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
  const files: string[] = [];
  let removed = 0;
  for (const { jobId, view } of list) {
    const j = jobs.find((x) => x.id === jobId);
    if (!j || j.status === 'running') continue;
    const i = j.results.findIndex((r) => r.view === view);
    if (i < 0) continue;
    const [r] = j.results.splice(i, 1); removed++;
    const shared = jobs.some((x) => x.results.some((y) => y.file === r.file)); // más feladat is erre mutat?
    if (!shared && fs.existsSync(r.file) && (inside(r.file, TEST_DIR) || inside(r.file, config.outputDir))) files.push(r.file);
  }
  for (let k = jobs.length - 1; k >= 0; k--) if (jobs[k].status === 'done' && !jobs[k].results.length && jobs[k].kind !== 'example') jobs.splice(k, 1);
  changed(true);
  if (files.length) await recycle(files);
  return { removed, files: files.length };
}
function recycle(files: string[]): Promise<void> {
  const list = path.join(WORK_DIR, `recycle_${Date.now()}.txt`);
  fs.mkdirSync(WORK_DIR, { recursive: true });
  fs.writeFileSync(list, '﻿' + files.join('\r\n'), 'utf8');
  const ps = `Add-Type -AssemblyName Microsoft.VisualBasic; Get-Content -LiteralPath '${list.replace(/'/g, "''")}' -Encoding UTF8 | Where-Object { $_ } | ForEach-Object { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($_, 'OnlyErrorDialogs', 'SendToRecycleBin') }`;
  return new Promise((res) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true }, (err) => {
      fs.rmSync(list, { force: true });
      if (err) for (const f of files) fs.rmSync(f, { force: true }); // ha a Lomtár nem érhető el
      res();
    });
  });
}

let busy = false;
async function pump() {
  if (busy) return;
  const job = jobs.find((j) => j.status === 'queued');
  if (!job) return;
  busy = true;
  const flag = { canceled: false };
  cancelFlags.set(job.id, flag);
  job.status = 'running'; job.started = Date.now(); job.phase = 'Előkészítés'; changed();
  try {
    await (job.itemId ? runItemJob(job, flag) : runJob(job, flag));
    job.status = 'done'; job.progress = 1; job.phase = 'Kész';
    const secs = (Date.now() - job.started) / 1000 / Math.max(1, job.weight ?? job.views.length);
    if (!(job.itemId && (job.fromJob || job.picked))) addStat(statKey(job), secs);
  } catch (e) {
    job.status = flag.canceled ? 'canceled' : 'error';
    job.error = flag.canceled ? undefined : (e as Error).message;
    job.phase = flag.canceled ? 'Megszakítva' : 'Hiba';
  } finally {
    job.finished = Date.now();
    cancelFlags.delete(job.id);
    busy = false;
    changed(true);
    setTimeout(pump, 50);
  }
}

function uniquePath(p: string) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), base = p.slice(0, -ext.length);
  for (let i = 2; ; i++) if (!fs.existsSync(`${base}_${i}${ext}`)) return `${base}_${i}${ext}`;
}

function outPath(job: Job, view: string): string {
  const base = path.basename(job.source, path.extname(job.source));
  if (job.kind === 'example') return path.join(EXAMPLES_DIR, `${job.exampleKey}.jpg`);
  if (job.kind === 'test') return path.join(TEST_DIR, `${job.id}_${view}.jpg`);
  const folder = path.basename(path.dirname(job.source)) || 'kepek';
  return uniquePath(path.join(config.outputDir, folder, `${base}_${view}.jpg`));
}

async function runJob(job: Job, flag: { canceled: boolean }) {
  if (!comfy.online && !(await comfy.poll())) {
    // Nem fut: elindítjuk és megvárjuk (első indításkor kb. 15–60 mp).
    job.phase = 'ComfyUI indítása…'; changed();
    if (!comfy.starting) comfy.start();
    const t0 = Date.now();
    while (!(await comfy.poll())) {
      if (flag.canceled) throw new Error('Megszakítva');
      if (Date.now() - t0 > 240000) throw new Error('A ComfyUI nem indult el 4 perc alatt. Nézd meg a naplóját (ComfyUI gomb).');
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (!ggufNodeOk()) throw new Error('Hiányzik a ComfyUI-GGUF egyedi node a ComfyUI custom_nodes mappájából (telepítés: README).');
  if (!allModelsOk()) throw new Error('Hiányzó modellfájlok. Nézd meg a „Modellek” panelt.');
  const n = job.views.length;
  const step = (i: number, frac: number, phase: string) => { job.progress = Math.min(0.999, (i + frac) / n); job.phase = phase; changed(); };
  const track = timeTracker(job); // a felskálázó ág is használja, ezért itt kell létrehozni

  // „Végleges = a jóváhagyott teszt felskálázása”: nincs új generálás, csak ESRGAN.
  if (job.kind === 'final' && job.fromJob && job.settings.finalMode === 'upscale') {
    const src = jobs.find((j) => j.id === job.fromJob);
    if (!src || !src.results.length) throw new Error('A teszt eredménye nem található');
    job.views = src.results.map((r) => r.view);
    for (const [i, r] of src.results.entries()) {
      const to = finalSizeFor({ w: r.w, h: r.h }, job.settings.finalSize, job.settings.ratio);
      step(i, 0.05, `${viewLabel(r.view)}: feltöltés`);
      const name = await comfy.upload(r.file, `up_${job.id}_${r.view}.jpg`);
      const outs = await comfy.run(upscaleWorkflow(name, to), (e) => onProg(e, i, r.view), flag);
      await saveResult(job, outs['23'], r.view, to);
    }
    return;
  }

  step(0, 0.01, 'Forráskép előkészítése');
  const srcJpg = await cachedJpeg(job.source, 2048);
  const dim = await imageSize(job.source);
  // A végleges kép alapból ugyanúgy készül, mint a teszt (ugyanaz a kép lesz), csak felskálázva.
  const detail = job.kind === 'final' && job.settings.finalMode === 'detail';
  const mp = detail ? config.finalMegapixels : config.testMegapixels;
  const size = sizeFor(job.settings.ratio, dim.w, dim.h, mp);
  job.size = size;
  const upscaleTo = job.kind === 'final' ? finalSizeFor(size, job.settings.finalSize, job.settings.ratio) : undefined;
  job.outSize = upscaleTo ?? size;
  const srcName = await comfy.upload(srcJpg, `src_${job.id}.jpg`);
  let baseName = '';

  function onProg(e: { kind: string; node?: string; value?: number; max?: number }, i: number, view: string) {
    track(e);
    if (e.kind === 'executing' && e.node) {
      const f = e.node === '15' ? 0.12 : e.node === '16' ? 0.86 : e.node === '21' ? 0.9 : e.node === '22' ? 0.97 : 0.04;
      step(i, f, `${viewLabel(view)}: ${LABELS[e.node] ?? 'feldolgozás'}`);
    } else if (e.kind === 'progress' && e.node === '15' && e.max) {
      step(i, 0.12 + 0.72 * (e.value! / e.max), `${viewLabel(view)}: generálás ${e.value}/${e.max} lépés`);
    } else if (e.kind === 'progress' && e.node === '21' && e.max) {
      step(i, 0.9 + 0.07 * (e.value! / e.max), `${viewLabel(view)}: felskálázás`);
    }
  }

  for (const [i, view] of job.views.entries()) {
    if (flag.canceled) throw new Error('Megszakítva');
    const isFront = view === 'front';
    const wf = editWorkflow({
      image: isFront ? srcName : baseName,
      prompt: isFront ? job.prompt : viewPrompt(view),
      width: size.w, height: size.h,
      steps: detail || (isFront && isModelPres(job.settings.presentation)) ? 8 : 4,
      seed: job.seed + i,
      angles: !isFront,
      upscaleTo,
    });
    step(i, 0.02, `${viewLabel(view)}: sorba állítva`);
    const outs = await comfy.run(wf, (e) => onProg(e, i, view), flag);
    if (isFront) {
      // A többi nézet a szerkesztett elölnézetből készül.
      const basePng = path.join(WORK_DIR, `${job.id}_front_base.png`);
      await comfy.download(outs['17'].images[0], basePng);
      if (job.views.length > 1) baseName = await comfy.upload(basePng, `base_${job.id}.png`);
    }
    await saveResult(job, upscaleTo ? outs['23'] : outs['17'], view, upscaleTo ?? size);
  }
}

async function saveResult(job: Job, out: any, view: string, size: { w: number; h: number }) {
  const img = out?.images?.[0];
  if (!img) throw new Error('A ComfyUI nem adott vissza képet');
  const tmp = path.join(WORK_DIR, `${job.id}_${view}_${Date.now()}.png`);
  await comfy.download(img, tmp);
  const dst = outPath(job, view);
  if (job.kind === 'example') { // kicsi a kártyára, nagy a nagyításhoz
    await runPy(['convert', tmp, dst, '480', '85']);
    await runPy(['convert', tmp, path.join(EXAMPLES_DIR, 'large', path.basename(dst)), '1600', '90']);
  }
  else await toJpeg(tmp, dst, job.kind === 'final' ? 95 : 90);
  await fsp.rm(tmp, { force: true });
  job.results.push({ view, file: dst, w: size.w, h: size.h });
  changed(true);
}

// Fázisonkénti időmérés (a ComfyUI 'executing' eseményeiből).
const PHASE: Record<string, string> = {
  '1': 'Modellek betöltése', '2': 'Modellek betöltése', '3': 'Modellek betöltése', '6': 'Modellek betöltése', '7': 'Modellek betöltése',
  '8': 'Kép betöltése', '30': 'Kép betöltése', '31': 'Kép betöltése',
  '10': 'Kép + utasítás értelmezése', '11': 'Kép + utasítás értelmezése', '12': 'Kép + utasítás értelmezése', '13': 'Kép + utasítás értelmezése',
  '4': 'Modellek betöltése', '5': 'Modellek betöltése', '14': 'Generálás', '15': 'Generálás', '16': 'Visszafejtés (VAE)',
  '20': 'Felskálázás', '21': 'Felskálázás', '22': 'Felskálázás',
};
function timeTracker(job: Job) {
  let cur: string | null = null, t = Date.now();
  return (e: { kind: string; node?: string }) => {
    if (e.kind !== 'executing' && e.kind !== 'done' && e.kind !== 'error') return;
    const now = Date.now();
    if (cur) {
      job.timing = job.timing || {};
      const k = PHASE[cur] ?? 'Egyéb';
      job.timing[k] = Math.round(((job.timing[k] || 0) + (now - t) / 1000) * 10) / 10;
    }
    cur = e.kind === 'executing' ? e.node ?? null : null;
    t = now;
  };
}

function viewLabel(id: string) { return VIEWS.find((v) => v.id === id)?.label ?? id; }

// Munkafájlok takarítása induláskor (1 napnál régebbiek).
for (const f of fs.existsSync(WORK_DIR) ? fs.readdirSync(WORK_DIR) : []) {
  const p = path.join(WORK_DIR, f);
  if (Date.now() - fs.statSync(p).mtimeMs > 86400000) fs.rmSync(p, { force: true });
}

// ======================= Ruhadarab mód =======================
// Egy ruha 3–5 fotójából webshop-képsor: elöl (AI), extra bemutatások (AI), hátul (AI, a kész elölnézet
// stílusában, a VALÓDI hátoldalból), 3D nézetek (AI, az elölnézetből), címke és hibák (valódi fotó, AI nélkül).

const presLabel = (id: string) => GROUPS.find((g) => g.id === 'presentation')?.options.find((o) => o.id === id)?.label ?? id;

export function planItem(item: Item, s: Settings): ItemStep[] {
  const by = (r: string) => item.photos.filter((p) => p.role === r).map((p) => p.path);
  const front = by('front')[0], back = by('back')[0];
  if (!front) throw new Error('A ruhadarabnak nincs „Elöl” fotója');
  const steps: ItemStep[] = [{ id: 'elol', label: 'Elölről', type: 'edit', src: front }];
  for (const p of s.extraPresentations || []) if (p !== s.presentation) steps.push({ id: `elol_${p}`, label: `Elölről – ${presLabel(p)}`, type: 'edit', src: front, pres: p });
  if (back) steps.push({ id: 'hatul', label: 'Hátulról', type: 'back', src: back });
  if (s.itemMode !== 'full') { // fotónként 1 kép: elöl, hátul, anyag/címke, hibák – nézetek és eredeti fotók nélkül
    by('label').forEach((p, i, a) => steps.push({ id: a.length > 1 ? `anyag${i + 1}` : 'anyag', label: 'Anyag / címke', type: 'plain', src: p }));
    by('defect').forEach((p, i) => steps.push({ id: `hiba${i + 1}`, label: `Hiba ${i + 1}`, type: 'plain', src: p }));
    return steps;
  }
  for (const v of s.views || []) {
    if (v === 'front' || (v === 'back' && back)) continue; // valódi hátoldal van → nem találunk ki
    const vv = VIEWS.find((x) => x.id === v);
    const FILE_ID: Record<string, string> = { left34: 'balrol34', right34: 'jobbrol34', side: 'oldalrol', back: 'hatul_ai', high: 'felulrol', detail: 'kozeli' };
    if (vv) steps.push({ id: FILE_ID[v] ?? v, label: vv.label + (v === 'back' ? ' (AI találja ki!)' : ''), type: 'angle', view: v });
  }
  by('label').forEach((p, i, a) => steps.push({ id: a.length > 1 ? `cimke${i + 1}` : 'cimke', label: 'Címke / anyag', type: 'plain', src: p }));
  by('defect').forEach((p, i) => steps.push({ id: `hiba${i + 1}`, label: `Hiba ${i + 1}`, type: 'plain', src: p }));
  if (s.includeOriginals) {
    steps.push({ id: 'eredeti_elol', label: 'Eredeti fotó – elöl', type: 'plain', src: front });
    if (back) steps.push({ id: 'eredeti_hatul', label: 'Eredeti fotó – hátul', type: 'plain', src: back });
  }
  return steps;
}

function createItemJob(kind: 'test' | 'final', item: Item, settings: Settings, seed?: number | null, fromJob?: string): Job {
  let steps: ItemStep[];
  const src = fromJob ? jobs.find((j) => j.id === fromJob) : undefined;
  if (src) {
    steps = src.steps ?? [];
    settings = { ...src.settings, finalSize: settings.finalSize, ratio: src.settings.ratio, platform: settings.platform };
  } else steps = planItem(item, settings);
  const job: Job = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    kind, source: item.photos.find((p) => p.role === 'front')?.path ?? item.photos[0].path, sourceName: item.name,
    itemId: item.id, itemName: item.name, steps,
    settings, views: steps.map((s) => s.id),
    seed: src?.seed ?? seed ?? settings.seed ?? Math.floor(Math.random() * 2 ** 40),
    prompt: buildPrompt(settings),
    status: 'queued', progress: 0, phase: 'Sorban áll', results: [], created: Date.now(),
    fromJob: src?.id, weight: src ? 0 : steps.filter((s) => s.type !== 'plain').length,
  };
  if (src) job.settings.finalMode = 'upscale';
  jobs.push(job);
  changed(true);
  pump();
  return job;
}

/** Végleges a „Végleges mappába” húzott képekből: az AI-képek pontos felskálázása, a valódi fotók javítása. */
export function createPickJob(item: Item, picks: Pick[], settings: Settings): Job {
  if (!picks.length) throw new Error('A végleges mappa üres – húzz bele képeket az eredmények közül');
  const used = new Set<string>();
  const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'kep';
  const steps: ItemStep[] = picks.map((p) => {
    let id = slug(p.label); for (let k = 2; used.has(id); k++) id = `${slug(p.label)}_${k}`;
    used.add(id);
    return p.ai ? { id, label: p.label, type: 'pick', file: p.file, src: p.src, w: p.w, h: p.h } : { id, label: p.label, type: 'plain', src: p.src || p.file };
  });
  const job: Job = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    kind: 'final', source: picks.find((p) => p.src)?.src ?? item.photos[0]?.path ?? picks[0].file, sourceName: item.name,
    itemId: item.id, itemName: item.name, steps,
    settings: { ...settings, finalMode: 'upscale' }, views: steps.map((s) => s.id),
    seed: 0, prompt: '', status: 'queued', progress: 0, phase: 'Sorban áll', results: [], created: Date.now(), weight: 0, picked: true,
  };
  jobs.push(job);
  changed(true);
  pump();
  return job;
}

function uniqueDir(p: string) {
  if (!fs.existsSync(p) || !fs.readdirSync(p).length) return p;
  for (let i = 2; ; i++) if (!fs.existsSync(`${p}_${i}`)) return `${p}_${i}`;
}
const safeDirName = (s: string) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 80) || 'ruha';

async function runItemJob(job: Job, flag: { canceled: boolean }) {
  const steps = job.steps ?? [];
  const n = steps.length;
  const s = job.settings;
  const setP = (i: number, f: number, phase: string) => { job.progress = Math.min(0.999, (i + f) / n); job.phase = phase; changed(); };
  const final = job.kind === 'final';
  if (final) job.outDir = uniqueDir(path.join(config.outputDir, safeDirName(job.itemName || 'ruha')));
  const outFile = (i: number, st: ItemStep) => final
    ? path.join(job.outDir!, `${String(i + 1).padStart(2, '0')}_${st.id}.jpg`)
    : path.join(TEST_DIR, `${job.id}_${String(i + 1).padStart(2, '0')}_${st.id}.jpg`);
  const needsAi = steps.some((st) => st.type !== 'plain');

  // ---- végleges a „Végleges mappába” húzott képekből ----
  if (job.picked) {
    const big = (st: ItemStep) => { const to = finalSizeFor({ w: st.w || 1024, h: st.h || 1280 }, s.finalSize, s.ratio); return (st.w || 0) >= to.w * 0.95 && (st.h || 0) >= to.h * 0.95; };
    if (steps.some((st) => st.type === 'pick' && !big(st))) await ensureComfy(job, flag);
    for (const [i, st] of steps.entries()) {
      if (flag.canceled) throw new Error('Megszakítva');
      const dst = outFile(i, st);
      await fsp.mkdir(path.dirname(dst), { recursive: true });
      if (st.type === 'pick') {
        if (!st.file || !fs.existsSync(st.file)) throw new Error(`A kép már nem található: ${st.label}`);
        const to = finalSizeFor({ w: st.w || 1024, h: st.h || 1280 }, s.finalSize, s.ratio);
        if ((st.w || 0) >= to.w * 0.95 && (st.h || 0) >= to.h * 0.95) { // már végleges méretű kép: nincs mit felskálázni
          await fsp.copyFile(st.file, dst);
          job.results.push({ view: st.id, label: st.label, file: dst, w: st.w!, h: st.h!, ai: true, src: st.src });
          changed(true); continue;
        }
        setP(i, 0.1, `${st.label}: felskálázás`);
        const name = await comfy.upload(st.file, `up_${job.id}_${st.id}.jpg`);
        const outs = await comfy.run(upscaleWorkflow(name, to), () => {}, flag);
        await saveTo(outs['23'], dst, 95);
        job.results.push({ view: st.id, label: st.label, file: dst, w: to.w, h: to.h, ai: true, src: st.src });
      } else {
        const d = await imageSize(st.src!);
        const to = finalSizeFor({ w: d.w, h: d.h }, s.finalSize, s.ratio);
        setP(i, 0.3, `${st.label}: javítás (AI nélkül)`);
        await runPy(['enhance', st.src!, dst, String(to.w), String(to.h), '95']);
        job.results.push({ view: st.id, label: st.label, file: dst, w: to.w, h: to.h, ai: false, src: st.src });
      }
      changed(true);
    }
    return;
  }

  // ---- végleges a tesztből: az AI-képek pontos felskálázása, a valódi fotók újra, teljes méretben ----
  if (job.fromJob) {
    const src = jobs.find((j) => j.id === job.fromJob);
    if (!src) throw new Error('A teszt nem található');
    if (src.results.some((r) => r.ai)) await ensureComfy(job, flag);
    for (const [i, st] of steps.entries()) {
      if (flag.canceled) throw new Error('Megszakítva');
      const r = src.results.find((x) => x.view === st.id);
      if (!r) continue;
      const to = finalSizeFor({ w: r.w, h: r.h }, s.finalSize, s.ratio);
      const dst = outFile(i, st);
      if (r.ai) {
        setP(i, 0.1, `${st.label}: felskálázás`);
        const name = await comfy.upload(r.file, `up_${job.id}_${st.id}.jpg`);
        const outs = await comfy.run(upscaleWorkflow(name, to), () => {}, flag);
        await saveTo(outs['23'], dst, 95);
      } else {
        setP(i, 0.3, `${st.label}: javítás (AI nélkül)`);
        await fsp.mkdir(path.dirname(dst), { recursive: true });
        await runPy(['enhance', st.src!, dst, String(to.w), String(to.h), '95']);
      }
      job.results.push({ view: st.id, label: st.label, file: dst, w: to.w, h: to.h, ai: r.ai, src: st.src });
      changed(true);
    }
    return;
  }

  if (needsAi) await ensureComfy(job, flag);
  const front = steps.find((st) => st.id === 'elol')!.src!;
  const dim = await imageSize(front);
  const detail = final && s.finalMode === 'detail';
  const size = sizeFor(s.ratio, dim.w, dim.h, detail ? config.finalMegapixels : config.testMegapixels);
  const upscaleTo = final ? finalSizeFor(size, s.finalSize, s.ratio) : undefined;
  job.size = size; job.outSize = upscaleTo ?? size;

  const uploaded = new Map<string, string>();
  const up = async (file: string, tag: string) => {
    if (!uploaded.has(file)) uploaded.set(file, await comfy.upload(file.toLowerCase().endsWith('.png') ? file : await cachedJpeg(file, 2048), `${tag}_${job.id}${path.extname(file).toLowerCase() === '.png' ? '.png' : '.jpg'}`));
    return uploaded.get(file)!;
  };
  const labelPhoto = items.find((x) => x.id === job.itemId)?.photos.find((p) => p.role === 'label')?.path
    ?? steps.find((st) => st.id.startsWith('cimke'))?.src;
  let frontBase = ''; // a szerkesztett elölnézet (felskálázás előtti) – a hátoldal és a 3D nézetek alapja
  const track = timeTracker(job);

  for (const [i, st] of steps.entries()) {
    if (flag.canceled) throw new Error('Megszakítva');
    const dst = outFile(i, st);
    if (st.type === 'plain') {
      setP(i, 0.3, `${st.label}: javítás (AI nélkül)`);
      const to = upscaleTo ?? size;
      await fsp.mkdir(path.dirname(dst), { recursive: true });
      await runPy(['enhance', st.src!, dst, String(to.w), String(to.h), final ? '95' : '90']);
      job.results.push({ view: st.id, label: st.label, file: dst, w: to.w, h: to.h, ai: false, src: st.src });
      changed(true);
      continue;
    }
    setP(i, 0.02, `${st.label}: előkészítés`);
    let image: string, prompt: string, refs: string[] = [], angles = false;
    if (st.type === 'edit') {
      image = await up(st.src!, 'src');
      if (s.fabricRef && labelPhoto) refs = [await up(labelPhoto, 'fabric')];
      prompt = buildPrompt(s, { presentation: st.pres, fabricRef: refs.length > 0 });
    } else if (st.type === 'back') {
      image = await up(st.src!, 'back');
      prompt = buildPrompt(s, { role: 'back' });
    } else {
      if (!frontBase) throw new Error('A 3D nézetekhez előbb az elölnézet kell');
      image = frontBase; prompt = viewPrompt(st.view!); angles = true;
    }
    const wf = editWorkflow({ image, prompt, refs, angles, width: size.w, height: size.h, steps: detail || (st.type !== 'angle' && isModelPres(st.pres ?? s.presentation)) ? 8 : 4, seed: st.type === 'back' ? job.seed : job.seed + i, upscaleTo });
    const outs = await comfy.run(wf, (e) => {
      track(e);
      if (e.kind === 'executing' && e.node) setP(i, e.node === '15' ? 0.12 : e.node === '16' ? 0.86 : e.node === '21' ? 0.9 : 0.04, `${st.label}: ${LABELS[e.node] ?? 'feldolgozás'}`);
      else if (e.kind === 'progress' && e.node === '15' && e.max) setP(i, 0.12 + 0.72 * (e.value! / e.max), `${st.label}: generálás ${e.value}/${e.max} lépés`);
    }, flag);
    if (st.id === 'elol') {
      const basePng = path.join(WORK_DIR, `${job.id}_elol_base.png`);
      await comfy.download(outs['17'].images[0], basePng);
      frontBase = await comfy.upload(basePng, `base_${job.id}.png`);
    }
    await saveTo(upscaleTo ? outs['23'] : outs['17'], dst, final ? 95 : 90);
    const sz = upscaleTo ?? size;
    job.results.push({ view: st.id, label: st.label, file: dst, w: sz.w, h: sz.h, ai: true, src: st.src });
    changed(true);
  }
}

async function saveTo(out: any, dst: string, q: number) {
  const img = out?.images?.[0];
  if (!img) throw new Error('A ComfyUI nem adott vissza képet');
  const tmp = path.join(WORK_DIR, `dl_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
  await comfy.download(img, tmp);
  await toJpeg(tmp, dst, q);
  await fsp.rm(tmp, { force: true });
}

async function ensureComfy(job: Job, flag: { canceled: boolean }) {
  if (!ggufNodeOk()) throw new Error('Hiányzik a ComfyUI-GGUF egyedi node a ComfyUI custom_nodes mappájából (telepítés: README).');
  if (!allModelsOk()) throw new Error('Hiányzó modellfájlok. Nézd meg a „Modellek” panelt.');
  if (comfy.online || (await comfy.poll())) return;
  job.phase = 'ComfyUI indítása…'; changed();
  if (!comfy.starting) comfy.start();
  const t0 = Date.now();
  while (!(await comfy.poll())) {
    if (flag.canceled) throw new Error('Megszakítva');
    if (Date.now() - t0 > 240000) throw new Error('A ComfyUI nem indult el 4 perc alatt. Nézd meg a naplóját (ComfyUI gomb).');
    await new Promise((r) => setTimeout(r, 2000));
  }
}
