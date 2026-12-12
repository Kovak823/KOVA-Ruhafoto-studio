// Rendszerinfó: GPU (nvidia-smi folyamatos lekérdezés), CPU, RAM, lemez. Másodpercenként egy minta.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { config } from './config.ts';

export interface GpuInfo { name: string; util: number; memUsed: number; memTotal: number; temp: number; power: number; powerLimit: number; clock: number; driver: string }
export interface SysSample {
  t: number; cpu: number; cpuModel: string; cores: number; ramUsed: number; ramTotal: number;
  diskFree: number; diskTotal: number; gpu: GpuInfo | null;
}

let gpu: GpuInfo | null = null;
let smi: ChildProcess | null = null;
let gpuName = '', driver = '';

function startSmi() {
  try {
    smi = spawn('nvidia-smi', ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit,clocks.gr,driver_version', '--format=csv,noheader,nounits', '-lms', '1000'], { windowsHide: true });
  } catch { smi = null; return; }
  let buf = '';
  smi.stdout?.on('data', (d) => {
    buf += d;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || '';
    for (const l of lines) {
      const c = l.split(',').map((s) => s.trim());
      if (c.length < 9) continue;
      const n = (s: string) => (isFinite(Number(s)) ? Number(s) : NaN);
      gpuName = c[0]; driver = c[8];
      gpu = { name: c[0], util: n(c[1]), memUsed: n(c[2]), memTotal: n(c[3]), temp: n(c[4]), power: n(c[5]), powerLimit: n(c[6]), clock: n(c[7]), driver: c[8] };
    }
  });
  smi.on('error', () => { smi = null; });
  smi.on('exit', () => { smi = null; gpu = null; setTimeout(startSmi, 5000); });
}

let prevCpu = os.cpus().map((c) => c.times);
function cpuUsage(): number {
  const cur = os.cpus().map((c) => c.times);
  let idle = 0, total = 0;
  cur.forEach((t, i) => {
    const p = prevCpu[i] || t;
    const tt = t.user + t.nice + t.sys + t.idle + t.irq - (p.user + p.nice + p.sys + p.idle + p.irq);
    total += tt;
    idle += t.idle - p.idle;
  });
  prevCpu = cur;
  return total > 0 ? Math.max(0, Math.min(100, 100 * (1 - idle / total))) : 0;
}

export const history: SysSample[] = [];
const listeners = new Set<(s: SysSample) => void>();
export function onSample(fn: (s: SysSample) => void) { listeners.add(fn); }

export function startSysinfo() {
  startSmi();
  const cpuModel = os.cpus()[0]?.model?.trim() || 'CPU';
  setInterval(() => {
    let diskFree = 0, diskTotal = 0;
    try {
      const drive = config.comfyDir.slice(0, 3) || 'C:\\';
      const st = fs.statfsSync(drive);
      diskFree = st.bavail * st.bsize; diskTotal = st.blocks * st.bsize;
    } catch { /* */ }
    const s: SysSample = {
      t: Date.now(), cpu: Math.round(cpuUsage()), cpuModel, cores: os.cpus().length,
      ramUsed: os.totalmem() - os.freemem(), ramTotal: os.totalmem(), diskFree, diskTotal,
      gpu: gpu ? { ...gpu } : null,
    };
    history.push(s);
    if (history.length > 300) history.shift();
    for (const l of listeners) l(s);
  }, 1000);
}
export const gpuStatic = () => ({ gpuName, driver });
