// Képek beolvasása (HEIC is) a Python segéddel, gyorsítótárral.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { CACHE_DIR, IMGTOOL, PY } from './config.ts';

export const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.bmp', '.tif', '.tiff'];
export const isImage = (p: string) => IMAGE_EXT.includes(path.extname(p).toLowerCase());

let active = 0;
const waiters: (() => void)[] = [];
async function acquire() {
  while (active >= 4) await new Promise<void>((r) => waiters.push(r));
  active++;
}
function release() {
  active--;
  waiters.shift()?.();
}

export async function runPy(args: string[]): Promise<string> {
  await acquire();
  try {
    return await new Promise<string>((resolve, reject) => {
      const p = spawn(PY, [IMGTOOL, ...args], { windowsHide: true });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (out += d));
      p.on('error', reject);
      p.on('close', (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(out.trim() || 'képsegéd hiba'))));
    });
  } finally {
    release();
  }
}

const inflight = new Map<string, Promise<string>>();

/** JPG változat a gyorsítótárban; size = leghosszabb oldal (0 = eredeti). */
export async function cachedJpeg(src: string, size: number): Promise<string> {
  const st = await fsp.stat(src);
  const key = crypto.createHash('sha1').update(`${path.resolve(src)}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 20);
  const out = path.join(CACHE_DIR, `${key}_${size}.jpg`);
  if (fs.existsSync(out)) return out;
  let job = inflight.get(out);
  if (!job) {
    job = runPy(['convert', src, out, String(size), size && size <= 480 ? '82' : '93'])
      .then(() => out)
      .finally(() => inflight.delete(out));
    inflight.set(out, job);
  }
  return job;
}

export async function imageSize(src: string): Promise<{ w: number; h: number }> {
  const j = await cachedJpeg(src, 2048);
  const [w, h] = (await runPy(['info', j])).split(/\s+/).map(Number);
  return { w, h };
}

export async function toJpeg(src: string, dst: string, quality = 95) {
  await fsp.mkdir(path.dirname(dst), { recursive: true });
  await runPy(['convert', src, dst, '0', String(quality)]);
}

export async function listFolder(dir: string) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const folders: { name: string; path: string }[] = [];
  const images: { name: string; path: string; size: number; mtime: number }[] = [];
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith('.')) folders.push({ name: e.name, path: p });
    } else if (isImage(e.name)) {
      const st = await fsp.stat(p);
      images.push({ name: e.name, path: p, size: st.size, mtime: st.mtimeMs });
    }
  }
  const coll = new Intl.Collator('hu', { numeric: true });
  folders.sort((a, b) => coll.compare(a.name, b.name));
  images.sort((a, b) => coll.compare(a.name, b.name));
  const parent = path.dirname(dir);
  return { path: dir, parent: parent !== dir ? parent : null, folders, images };
}
