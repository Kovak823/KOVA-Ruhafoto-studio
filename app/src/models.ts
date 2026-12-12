// Modellfájlok állapota és folytatható letöltése (Hugging Face).
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config, MODELS, modelPath, type ModelKey } from './config.ts';

export interface ModelStatus { key: string; label: string; file: string; ok: boolean; size: number; expected: number; partial: number; downloadable: boolean }

export const dl = { running: false, current: '' as string, speed: 0, error: '' };

export function modelStatus(): ModelStatus[] {
  return (Object.keys(MODELS) as ModelKey[]).map((k) => {
    const m = MODELS[k];
    const p = modelPath(k);
    const size = fs.existsSync(p) ? fs.statSync(p).size : 0;
    const partial = fs.existsSync(p + '.part') ? fs.statSync(p + '.part').size : 0;
    return { key: k, label: m.label, file: m.file, ok: size > 0, size, expected: m.size, partial, downloadable: !!m.url };
  });
}
export const allModelsOk = () => modelStatus().every((m) => m.ok) && ggufNodeOk();
// A GGUF modellbetöltő egyedi node (city96/ComfyUI-GGUF) nélkül a ComfyUI nem tudja betölteni a modellt.
export const ggufNodeOk = () => fs.existsSync(path.join(config.comfyDir, 'ComfyUI', 'custom_nodes', 'ComfyUI-GGUF'));

async function downloadOne(url: string, dst: string) {
  const part = dst + '.part';
  await fsp.mkdir(path.dirname(dst), { recursive: true });
  for (let attempt = 1; attempt <= 60; attempt++) {
    const have = fs.existsSync(part) ? fs.statSync(part).size : 0;
    const ac = new AbortController();
    let last = Date.now(), bytes = 0, t0 = Date.now();
    const watchdog = setInterval(() => { if (Date.now() - last > 30000) ac.abort(); }, 5000);
    try {
      const r = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: ac.signal, redirect: 'follow' });
      if (r.status === 416) break; // már teljes
      if (!r.ok && r.status !== 206) throw new Error('HTTP ' + r.status);
      const append = r.status === 206 && have > 0;
      const out = fs.createWriteStream(part, { flags: append ? 'a' : 'w' });
      const reader = r.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        last = Date.now(); bytes += value.length;
        dl.speed = bytes / Math.max(1, (Date.now() - t0) / 1000);
        if (!out.write(value)) await new Promise((res) => out.once('drain', res));
      }
      await new Promise((res) => out.end(res));
      clearInterval(watchdog);
      break;
    } catch (e) {
      clearInterval(watchdog);
      dl.error = `újrapróbálás (${attempt}): ${(e as Error).message}`;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  await fsp.rename(part, dst);
}

export async function downloadMissing() {
  if (dl.running) return;
  dl.running = true; dl.error = '';
  try {
    for (const s of modelStatus().filter((s) => !s.ok && s.downloadable).sort((a, b) => a.expected - b.expected)) {
      dl.current = s.label;
      await downloadOne(MODELS[s.key as ModelKey].url, modelPath(s.key as ModelKey));
    }
    dl.error = '';
  } catch (e) { dl.error = (e as Error).message; }
  finally { dl.running = false; dl.current = ''; dl.speed = 0; }
}
