// ComfyUI kapcsolat: indítás/leállítás, feltöltés, sorba állítás, haladás (WebSocket), eredmény letöltése.
import { spawn, execFile, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config, DATA_DIR } from './config.ts';

export interface ProgressEvent { promptId: string; node?: string; value?: number; max?: number; kind: 'executing' | 'progress' | 'done' | 'error'; error?: string }

class ComfyClient {
  clientId = crypto.randomUUID();
  online = false;
  stats: any = null;
  starting = false;
  proc: ChildProcess | null = null;
  log: string[] = [];
  private ws: WebSocket | null = null;
  private listeners = new Set<(e: ProgressEvent) => void>();
  private onStatus = new Set<() => void>();

  get url() { return config.comfyUrl.replace(/\/$/, ''); }

  subscribe(fn: (e: ProgressEvent) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  onStatusChange(fn: () => void) { this.onStatus.add(fn); }
  private emit(e: ProgressEvent) { for (const l of this.listeners) l(e); }

  async poll() {
    let ok = false;
    try {
      const r = await fetch(this.url + '/system_stats', { signal: AbortSignal.timeout(2500) });
      if (r.ok) { this.stats = await r.json(); ok = true; }
    } catch { /* nem fut */ }
    if (ok !== this.online) {
      this.online = ok;
      if (ok) { this.starting = false; this.connectWs(); }
      for (const f of this.onStatus) f();
    }
    if (ok && !this.ws) this.connectWs();
    return ok;
  }

  private connectWs() {
    if (this.ws) return;
    try {
      const ws = new WebSocket(this.url.replace(/^http/, 'ws') + '/ws?clientId=' + this.clientId);
      this.ws = ws;
      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string') return;
        let m: any;
        try { m = JSON.parse(ev.data); } catch { return; }
        const d = m.data || {};
        if (m.type === 'executing' && d.prompt_id) this.emit({ kind: 'executing', promptId: d.prompt_id, node: d.node ?? undefined });
        else if (m.type === 'progress' && d.prompt_id) this.emit({ kind: 'progress', promptId: d.prompt_id, node: d.node, value: d.value, max: d.max });
        else if (m.type === 'execution_success') this.emit({ kind: 'done', promptId: d.prompt_id });
        else if (m.type === 'execution_error') this.emit({ kind: 'error', promptId: d.prompt_id, error: `${d.exception_type}: ${d.exception_message}` });
        else if (m.type === 'execution_interrupted') this.emit({ kind: 'error', promptId: d.prompt_id, error: 'Megszakítva' });
      };
      ws.onclose = () => { this.ws = null; };
      ws.onerror = () => { try { ws.close(); } catch { /* */ } };
    } catch { this.ws = null; }
  }

  start() {
    if (this.online || this.starting) return;
    const py = path.join(config.comfyDir, 'python_embeded', 'python.exe');
    if (!fs.existsSync(py)) throw new Error('Nem található a ComfyUI: ' + py);
    const port = new URL(this.url).port || '8188';
    this.starting = true;
    this.log = [];
    const logFile = fs.openSync(path.join(DATA_DIR, 'comfyui.log'), 'w');
    // Leválasztva indul, így az alkalmazás újraindítása nem állítja le.
    this.proc = spawn(py, ['-s', 'ComfyUI\\main.py', '--windows-standalone-build', '--disable-auto-launch', '--listen', '127.0.0.1', '--port', port],
      { cwd: config.comfyDir, detached: true, windowsHide: true, stdio: ['ignore', logFile, logFile] });
    this.proc.on('exit', () => { this.proc = null; this.starting = false; });
    this.proc.unref();
    for (const f of this.onStatus) f();
  }

  async stop() {
    try { await this.interrupt(); } catch { /* */ }
    const port = new URL(this.url).port || '8188';
    const pids = await findListeningPids(port);
    if (this.proc?.pid) pids.add(this.proc.pid);
    for (const pid of pids) await new Promise((r) => execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => r(null)));
    this.starting = false;
  }

  readLog(lines = 120): string {
    try {
      const t = fs.readFileSync(path.join(DATA_DIR, 'comfyui.log'), 'utf8');
      return t.split(/\r?\n/).slice(-lines).join('\n');
    } catch { return ''; }
  }

  async upload(file: string, name: string): Promise<string> {
    const buf = await fsp.readFile(file);
    const fd = new FormData();
    fd.append('image', new Blob([buf], { type: 'image/jpeg' }), name);
    fd.append('subfolder', 'vinted');
    fd.append('overwrite', 'true');
    const r = await fetch(this.url + '/upload/image', { method: 'POST', body: fd });
    if (!r.ok) throw new Error('Feltöltési hiba a ComfyUI-ba: ' + r.status);
    const j: any = await r.json();
    return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
  }

  async queue(prompt: object): Promise<string> {
    const r = await fetch(this.url + '/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, client_id: this.clientId }) });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || j.error) {
      const nodeErr = j.node_errors ? Object.values(j.node_errors).map((n: any) => n.errors?.map((e: any) => `${n.class_type}: ${e.message} ${e.details || ''}`).join('; ')).join(' | ') : '';
      throw new Error(`ComfyUI elutasította: ${j.error?.message || r.status} ${nodeErr}`);
    }
    return j.prompt_id;
  }

  /** Megvárja a futás végét; a haladást a WebSocketből adja tovább. */
  async run(prompt: object, onProgress: (e: ProgressEvent) => void, signal: { canceled: boolean }): Promise<any> {
    const id = await this.queue(prompt);
    let err: string | null = null;
    let finished = false;
    const unsub = this.subscribe((e) => {
      if (e.promptId !== id) return;
      if (e.kind === 'error') err = e.error || 'hiba';
      if (e.kind === 'done' || e.kind === 'error') finished = true;
      onProgress(e);
    });
    try {
      let n = 0;
      while (true) {
        if (signal.canceled) { await this.cancel(id); throw new Error('Megszakítva'); }
        await new Promise((r) => setTimeout(r, 700));
        if (!finished && n++ % 3 !== 0) continue; // a WS jelzi a végét; biztonságból 2 mp-enként a history is
        const h = await fetch(this.url + '/history/' + id).then((r) => r.json()).catch(() => null);
        const entry = h?.[id];
        if (entry?.status?.completed) return entry.outputs;
        if (entry?.status?.status_str === 'error') {
          const msg = entry.status.messages?.find((m: any) => m[0] === 'execution_error')?.[1];
          throw new Error(msg ? `${msg.node_type}: ${msg.exception_message}` : err || 'Hiba a ComfyUI-ban');
        }
        if (err) throw new Error(err);
        if (!this.online) throw new Error('A ComfyUI leállt');
      }
    } finally { unsub(); }
  }

  async cancel(id: string) {
    await fetch(this.url + '/queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ delete: [id] }) }).catch(() => {});
    await this.interrupt().catch(() => {});
  }

  async interrupt() { await fetch(this.url + '/interrupt', { method: 'POST' }); }

  async download(img: { filename: string; subfolder: string; type: string }, dst: string) {
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
    const r = await fetch(this.url + '/view?' + q);
    if (!r.ok) throw new Error('Nem sikerült letölteni az eredményt');
    await fsp.mkdir(path.dirname(dst), { recursive: true });
    await fsp.writeFile(dst, Buffer.from(await r.arrayBuffer()));
  }
}

function findListeningPids(port: string): Promise<Set<number>> {
  return new Promise((resolve) => {
    execFile('netstat', ['-ano', '-p', 'tcp'], { windowsHide: true }, (_e, out) => {
      const pids = new Set<number>();
      for (const line of (out || '').split(/\r?\n/)) {
        const c = line.trim().split(/\s+/);
        if (c.length >= 5 && c[1].endsWith(':' + port) && /LISTEN/i.test(c[3])) pids.add(Number(c[4]));
      }
      resolve(pids);
    });
  });
}

export const comfy = new ComfyClient();
