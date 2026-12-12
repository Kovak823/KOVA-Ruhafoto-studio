// Ruhafotó stúdió – helyi szerver. Indítás: node server.ts  (Node 22.18+ / 23.6+, nincs npm install)
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { comfy } from './src/comfy.ts';
import { config, EXAMPLES_DIR, PORT, PUBLIC_DIR, saveConfig, UPLOAD_DIR } from './src/config.ts';
import { cachedJpeg, imageSize, isImage, listFolder, runPy } from './src/images.ts';
import { avgSeconds, statKey, cancelJob, clearFinished, createJob, createPickJob, deleteResults, jobs, onJobsChange, planItem, removeJob, type JobKind } from './src/jobs.ts';
import { createItem, defaultRoles, deleteItem, items, ROLES, updateItem, type Pick } from './src/items.ts';
import { dl, downloadMissing, ggufNodeOk, modelStatus } from './src/models.ts';
import { applyProfile, VINTED_RECOMMENDED, buildPrompt, DEFAULT_SETTINGS, FINAL_SIZES, GROUPS, PLATFORMS, RATIOS, VIEWS, type Settings } from './src/options.ts';
import { history, onSample, startSysinfo } from './src/sysinfo.ts';

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };

// ---- élő események (Server-Sent Events) ----
const clients = new Set<http.ServerResponse>();
function broadcast(type: string, data: unknown) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.write(msg);
}
const jobView = () => jobs.map((j) => ({ ...j, eta: j.status === 'queued' || j.status === 'running' ? Math.round(avgSeconds(statKey(j)) * (j.weight ?? j.views.length) * (1 - j.progress)) : 0 }));
const comfyState = () => ({ online: comfy.online, starting: comfy.starting, url: config.comfyUrl, stats: comfy.stats });
const modelsState = () => ({ files: modelStatus(), download: { ...dl }, gguf: ggufNodeOk(), comfyDir: config.comfyDir, comfyOk: fs.existsSync(path.join(config.comfyDir, 'python_embeded', 'python.exe')) });

let jobTimer: NodeJS.Timeout | null = null;
onJobsChange(() => { if (!jobTimer) jobTimer = setTimeout(() => { jobTimer = null; broadcast('jobs', jobView()); }, 150); });
onSample((s) => broadcast('sys', s));
comfy.onStatusChange(() => broadcast('comfy', comfyState()));
setInterval(() => comfy.poll(), 2000);
setInterval(() => broadcast('models', modelsState()), 3000);

// ---- segédek ----
function send(res: http.ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readBody(req: http.IncomingMessage, limit = 200 * 1024 * 1024): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw new Error('Túl nagy fájl'); chunks.push(c as Buffer); }
  return Buffer.concat(chunks);
}
async function json(req: http.IncomingMessage) { return JSON.parse((await readBody(req)).toString('utf8') || '{}'); }
async function sendFile(res: http.ServerResponse, file: string, cache = 'no-cache') {
  const st = await fsp.stat(file).catch(() => null);
  if (!st?.isFile()) return send(res, 404, { error: 'Nincs ilyen fájl' });
  res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size, 'cache-control': cache });
  fs.createReadStream(file).pipe(res);
}
const safeName = (s: string) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120);
const mergeSettings = (s: Partial<Settings> | undefined): Settings => applyProfile({ ...DEFAULT_SETTINGS, ...(s || {}) });

// ---- útvonalak ----
async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
  const u = new URL(req.url || '/', 'http://x');
  const p = decodeURIComponent(u.pathname);
  const q = u.searchParams;
  const M = req.method || 'GET';

  if (p === '/api/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(`event: hello\ndata: {}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (p === '/api/state') {
    const examples = fs.readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4));
    const examplesLarge = fs.readdirSync(path.join(EXAMPLES_DIR, 'large')).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4));
    return send(res, 200, {
      config: { ...config, uploadDir: UPLOAD_DIR }, comfy: comfyState(), models: modelsState(), jobs: jobView(), sys: history.slice(-120),
      options: { groups: GROUPS, views: VIEWS, ratios: RATIOS, finalSizes: FINAL_SIZES, platforms: PLATFORMS, roles: ROLES, defaults: DEFAULT_SETTINGS, recommended: VINTED_RECOMMENDED },
      items,
      examples, examplesLarge, avg: { test: avgSeconds('test'), final: avgSeconds('final'), final_detail: avgSeconds('final_detail'), upscale: avgSeconds('upscale') },
    });
  }
  if (p === '/api/prompt' && M === 'POST') return send(res, 200, { prompt: buildPrompt(mergeSettings(await json(req))) });

  if (p === '/api/folder') {
    const dir = q.get('path') || '';
    if (!dir || !fs.existsSync(dir)) return send(res, 404, { error: 'A mappa nem található: ' + dir });
    const st = fs.statSync(dir);
    if (st.isFile()) { // fájl elérési útja → a mappáját nyitjuk, a fájl legyen kijelölve
      if (!isImage(dir)) return send(res, 400, { error: 'Ez nem kép: ' + dir });
      return send(res, 200, { ...(await listFolder(path.dirname(dir))), focus: dir });
    }
    return send(res, 200, await listFolder(dir));
  }
  if (p === '/api/thumb' || p === '/api/image') {
    const f = q.get('path') || '';
    if (!isImage(f) || !fs.existsSync(f)) return send(res, 404, { error: 'Nincs ilyen kép' });
    const size = Number(q.get('size')) || (p === '/api/thumb' ? 360 : 1800);
    try { return await sendFile(res, await cachedJpeg(f, size), 'max-age=3600'); }
    catch (e) { return send(res, 500, { error: (e as Error).message }); }
  }
  if (p === '/api/analyze') { // egyszerű képelemzés a segítő ajánlásához (fényerő, háttér, ruha színe)
    const f = q.get('path') || '';
    if (!isImage(f) || !fs.existsSync(f)) return send(res, 404, { error: 'Nincs ilyen kép' });
    try { const out = await runPy(['analyze', await cachedJpeg(f, 800)]); return send(res, 200, { ...JSON.parse(out.trim().split('\n').pop() || '{}'), size: await imageSize(f) }); }
    catch (e) { return send(res, 500, { error: (e as Error).message }); }
  }
  if (p === '/api/file') { // eredmények kiszolgálása (teszt és végleges)
    const f = q.get('path') || '';
    if (!isImage(f)) return send(res, 400, { error: 'Csak kép' });
    return sendFile(res, f);
  }
  if (p === '/api/upload' && M === 'POST') {
    const batch = safeName(q.get('batch') || new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'));
    const rel = (q.get('name') || 'kep.jpg').split(/[\\/]/).map(safeName).filter(Boolean);
    const name = rel.pop()!;
    if (!isImage(name)) return send(res, 400, { error: 'Nem képfájl: ' + name });
    const dir = path.join(UPLOAD_DIR, batch, ...rel);
    await fsp.mkdir(dir, { recursive: true });
    const dst = path.join(dir, name);
    await fsp.writeFile(dst, await readBody(req));
    return send(res, 200, { file: dst, folder: path.join(UPLOAD_DIR, batch) });
  }

  // ---- ruhadarabok ----
  if (p === '/api/items' && M === 'GET') return send(res, 200, items);
  if (p === '/api/items' && M === 'POST') {
    const b = await json(req);
    const paths: string[] = (b.paths || []).filter((f: string) => isImage(f) && fs.existsSync(f));
    if (!paths.length) return send(res, 400, { error: 'Jelölj ki 1–5 fotót a ruháról (elöl, hátul, címke, hibák sorrendben)' });
    const it = createItem(b.name, defaultRoles(paths));
    broadcast('items', items);
    return send(res, 200, it);
  }
  const mi = p.match(/^\/api\/items\/([\w-]+)(\/plan)?$/);
  if (mi && mi[2] && M === 'POST') {
    const it = items.find((x) => x.id === mi[1]);
    if (!it) return send(res, 404, { error: 'Nincs ilyen ruhadarab' });
    try { return send(res, 200, planItem(it, mergeSettings(await json(req)))); } catch (e) { return send(res, 400, { error: (e as Error).message }); }
  }
  // Végleges mappa: a kiválasztott eredmények listája (a szerver a feladatsorból tölti ki az adatokat)
  const mp = p.match(/^\/api\/items\/([\w-]+)\/(picks|final-picks|listing)$/);
  if (mp && M === 'POST') {
    const it = items.find((x) => x.id === mp[1]);
    if (!it) return send(res, 404, { error: 'Nincs ilyen ruhadarab' });
    const b = await json(req);
    if (mp[2] === 'picks') {
      const out: Pick[] = [];
      for (const x of b.picks || []) {
        const j = jobs.find((y) => y.id === x.jobId), r = j?.results.find((y) => y.view === x.view);
        if (!j || !r || out.some((o) => o.file === r.file)) continue;
        const pres = GROUPS.find((g) => g.id === 'presentation')?.options.find((o) => o.id === j.settings.presentation)?.label;
        const auto = r.label || `${VIEWS.find((v) => v.id === r.view)?.label ?? r.view}${!j.itemId && pres ? ' – ' + pres : ''}`;
        out.push({ jobId: j.id, view: r.view, file: r.file, label: String(x.label || auto).slice(0, 60), ai: r.ai !== false, src: r.src ?? (j.itemId ? undefined : j.source), w: r.w, h: r.h });
      }
      updateItem(it.id, { finalPicks: out }); broadcast('items', items);
      return send(res, 200, it);
    }
    if (mp[2] === 'final-picks') {
      try { const j = createPickJob(it, it.finalPicks || [], mergeSettings(b.settings)); return send(res, 200, { ids: [j.id] }); }
      catch (e) { return send(res, 400, { error: (e as Error).message }); }
    }
    // hirdetés: adatok mentése a ruhadarabhoz + hirdetes.txt a kész mappába
    updateItem(it.id, { listing: b.listing || {} }); broadcast('items', items);
    let file = '';
    const dir = typeof b.outDir === 'string' ? path.resolve(b.outDir) : '';
    const rel = dir ? path.relative(path.resolve(config.outputDir), dir) : '..';
    if (dir && !rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(dir) && typeof b.text === 'string') {
      file = path.join(dir, 'hirdetes.txt');
      await fsp.writeFile(file, '﻿' + b.text.replace(/\r?\n/g, '\r\n'), 'utf8');
    }
    return send(res, 200, { ok: true, file });
  }
  if (mi && M === 'PUT') { const it = updateItem(mi[1], await json(req)); broadcast('items', items); return it ? send(res, 200, it) : send(res, 404, { error: 'Nincs ilyen ruhadarab' }); }
  if (mi && M === 'DELETE') { deleteItem(mi[1]); broadcast('items', items); return send(res, 200, { ok: true }); }

  if (p === '/api/jobs' && M === 'POST') {
    const b = await json(req);
    if (b.itemId) {
      const it = items.find((x) => x.id === b.itemId);
      if (!it) return send(res, 404, { error: 'Nincs ilyen ruhadarab' });
      try {
        const j = createJob({ kind: b.kind === 'final' ? 'final' : 'test', source: '', settings: mergeSettings(b.settings), seed: b.seed, fromJob: b.fromJob, item: it });
        return send(res, 200, { ids: [j.id] });
      } catch (e) { return send(res, 400, { error: (e as Error).message }); }
    }
    const kind: JobKind = b.kind === 'final' ? 'final' : b.kind === 'example' ? 'example' : 'test';
    const list: string[] = (b.images || []).filter((f: string) => isImage(f) && fs.existsSync(f));
    if (!list.length && !b.fromJob) return send(res, 400, { error: 'Nincs kiválasztott kép' });
    const created = [];
    if (b.fromJob) {
      const src = jobs.find((j) => j.id === b.fromJob);
      if (!src) return send(res, 404, { error: 'A teszt nem található' });
      created.push(createJob({ kind: 'final', source: src.source, settings: mergeSettings(b.settings), seed: src.seed, fromJob: src.id }));
    } else {
      for (const f of list) {
        const ms = mergeSettings(b.settings);
        created.push(createJob({ kind, source: f, settings: ms, seed: b.seed, exampleKey: b.exampleKey }));
        // Bemutatás: minden további kijelölt bemutatás egy külön elölnézeti kép (a fő bemutatásé a többi nézet)
        if (kind !== 'example') for (const pres of (ms.extraPresentations || []).filter((x) => x !== ms.presentation)) {
          created.push(createJob({ kind, source: f, settings: { ...ms, presentation: pres, extraPresentations: [] }, seed: b.seed, views: [] }));
        }
      }
    }
    return send(res, 200, { ids: created.map((j) => j.id) });
  }
  if (p === '/api/examples' && M === 'POST') { // minden beállítás-opcióról egy példakép ugyanabból a fotóból
    const b = await json(req);
    if (!b.image || !fs.existsSync(b.image)) return send(res, 400, { error: 'Válassz ki egy képet' });
    const base: Settings = { ...DEFAULT_SETTINGS, presentation: 'keep', background: 'white', ironing: 'full', light: 'natural', cleanup: ['lint'], views: ['front'], seed: 12345 };
    const plan: [string, Partial<Settings>][] = [];
    for (const g of GROUPS) {
      if (g.multi) continue;
      for (const o of g.options) if (o.id !== 'custom') plan.push([`${g.id}_${o.id}`, { [g.id]: o.id, ...(g.id === 'ironing' || g.id === 'light' ? { background: 'keep' } : {}) }]);
    }
    const only: string[] | undefined = b.only;
    const todo = plan.filter(([key]) => !only || only.includes(key));
    for (const [key, s] of todo) createJob({ kind: 'example', source: b.image, settings: { ...base, ...s }, seed: 12345, exampleKey: key });
    return send(res, 200, { count: todo.length });
  }
  const mj = p.match(/^\/api\/jobs\/([\w-]+)(\/cancel)?$/);
  if (mj && M === 'POST' && mj[2]) { cancelJob(mj[1]); return send(res, 200, { ok: true }); }
  if (mj && M === 'DELETE') { removeJob(mj[1]); return send(res, 200, { ok: true }); }
  if (p === '/api/jobs/clear' && M === 'POST') { clearFinished(); return send(res, 200, { ok: true }); }
  if (p === '/api/results/delete' && M === 'POST') {
    const b = await json(req);
    if (!Array.isArray(b.items) || !b.items.length) return send(res, 400, { error: 'Nincs kijelölt kép' });
    return send(res, 200, await deleteResults(b.items));
  }

  if (p === '/api/comfy/start' && M === 'POST') {
    try { comfy.start(); broadcast('comfy', comfyState()); return send(res, 200, { ok: true }); }
    catch (e) { return send(res, 500, { error: (e as Error).message }); }
  }
  if (p === '/api/comfy/stop' && M === 'POST') { await comfy.stop(); await comfy.poll(); return send(res, 200, { ok: true }); }
  if (p === '/api/comfy/log') return send(res, 200, { log: comfy.readLog() });
  if (p === '/api/models/download' && M === 'POST') { void downloadMissing(); return send(res, 200, { ok: true }); }

  if (p === '/api/config' && M === 'POST') {
    const b = await json(req);
    if (typeof b.outputDir === 'string' && b.outputDir.trim()) config.outputDir = b.outputDir.trim();
    if (typeof b.comfyDir === 'string' && b.comfyDir.trim()) config.comfyDir = b.comfyDir.trim();
    saveConfig();
    return send(res, 200, { config });
  }
  if (p === '/api/open' && M === 'POST') { // mappa megnyitása Intézőben
    const b = await json(req);
    let target: string = b.path || config.outputDir;
    if (fs.existsSync(target) && fs.statSync(target).isFile()) { execFile('explorer.exe', ['/select,', target]); return send(res, 200, { ok: true }); }
    await fsp.mkdir(target, { recursive: true });
    execFile('explorer.exe', [target]);
    return send(res, 200, { ok: true });
  }

  // ---- statikus fájlok ----
  if (M === 'GET') {
    const f = path.normalize(path.join(PUBLIC_DIR, p === '/' ? 'index.html' : p));
    if (f.startsWith(PUBLIC_DIR)) return sendFile(res, f);
  }
  send(res, 404, { error: 'Nincs ilyen útvonal' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => { if (!res.headersSent) send(res, 500, { error: (e as Error).message }); else res.end(); });
});
server.listen(PORT, '127.0.0.1', () => {
  startSysinfo();
  void comfy.poll();
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`Ruhafotó stúdió fut: ${url}`);
  if (!process.argv.includes('--no-open')) execFile('cmd', ['/c', 'start', '', url], { windowsHide: true });
});
