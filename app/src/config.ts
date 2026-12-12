import fs from 'node:fs';
import path from 'node:path';

export const APP_DIR = path.resolve(import.meta.dirname, '..');
export const ROOT_DIR = path.resolve(APP_DIR, '..'); // C:\Akos_uj\VINTED
export const DATA_DIR = path.join(APP_DIR, 'data');
export const CACHE_DIR = path.join(DATA_DIR, 'cache');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const TEST_DIR = path.join(DATA_DIR, 'tests');
export const WORK_DIR = path.join(DATA_DIR, 'work');
export const PUBLIC_DIR = path.join(APP_DIR, 'public');
export const EXAMPLES_DIR = path.join(PUBLIC_DIR, 'examples');
export const PY = path.join(APP_DIR, '.venv', 'Scripts', 'python.exe');
export const IMGTOOL = path.join(APP_DIR, 'tools', 'imgtool.py');
export const PORT = Number(process.env.VINTED_PORT || 5177);

export interface AppConfig {
  comfyDir: string; // a ComfyUI_windows_portable mappa
  comfyUrl: string;
  outputDir: string; // ide kerülnek a végleges képek (forrásmappánként almappa)
  quickFolders: string[];
  testMegapixels: number;
  finalMegapixels: number;
}

const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
// A ComfyUI portable mappa keresése: COMFYUI_DIR környezeti változó, vagy a szokásos helyek.
function findComfy(): string {
  const cands = [
    process.env.COMFYUI_DIR,
    path.join(ROOT_DIR, 'ComfyUI_windows_portable'),
    path.join(ROOT_DIR, '..', 'ComfyUI_windows_portable'),
    'C:\\ComfyUI_windows_portable',
    'C:\\Akos_uj\\DigitalWeddingCard\\ComfyUI_windows_portable',
  ].filter(Boolean) as string[];
  return cands.find((d) => fs.existsSync(path.join(d, 'python_embeded', 'python.exe'))) || cands[0] || path.join(ROOT_DIR, 'ComfyUI_windows_portable');
}
const defaults: AppConfig = {
  comfyDir: findComfy(),
  comfyUrl: 'http://127.0.0.1:8188',
  outputDir: path.join(ROOT_DIR, 'KÉSZ'),
  quickFolders: [path.join(ROOT_DIR, 'NYERS'), path.join(ROOT_DIR, 'VÁLOGATÁS'), path.join(ROOT_DIR, 'KÉSZ')],
  testMegapixels: 1.0,
  finalMegapixels: 1.4,
};

for (const d of [DATA_DIR, CACHE_DIR, UPLOAD_DIR, TEST_DIR, WORK_DIR, EXAMPLES_DIR, path.join(EXAMPLES_DIR, 'large')]) fs.mkdirSync(d, { recursive: true });

export const config: AppConfig = {
  ...defaults,
  ...(fs.existsSync(CONFIG_FILE) ? JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) : {}),
};
if (process.env.COMFYUI_DIR) config.comfyDir = process.env.COMFYUI_DIR;
export function saveConfig() {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}
if (!fs.existsSync(CONFIG_FILE)) saveConfig();

// A ComfyUI models mappán belüli fájlok (a letöltő ugyanezeket a neveket használja).
export const MODELS = {
  unet: { dir: 'unet', file: 'qwen-image-edit-2511-Q4_K_M.gguf', label: 'Qwen-Image-Edit 2511 (Q4_K_M)', url: 'https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF/resolve/main/qwen-image-edit-2511-Q4_K_M.gguf', size: 12.84e9 },
  clip: { dir: 'text_encoders', file: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', label: 'Qwen2.5-VL szövegkódoló', url: 'https://huggingface.co/Comfy-Org/Qwen-Image/resolve/main/split_files/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors', size: 9.38e9 },
  vae: { dir: 'vae', file: 'qwen_image_vae.safetensors', label: 'Qwen VAE', url: 'https://huggingface.co/Comfy-Org/Qwen-Image/resolve/main/split_files/vae/qwen_image_vae.safetensors', size: 0.25e9 },
  lora4: { dir: 'loras', file: 'qwen-edit-2511-lightning-4step.safetensors', label: 'Lightning 4 lépés (teszt)', url: 'https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', size: 0.85e9 },
  lora8: { dir: 'loras', file: 'qwen-edit-2511-lightning-8step.safetensors', label: 'Lightning 8 lépés (végleges)', url: 'https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors', size: 0.85e9 },
  angles: { dir: 'loras', file: 'qwen-edit-2511-angles.safetensors', label: 'Több nézőpont LoRA', url: 'https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA/resolve/main/qwen-image-edit-2511-multiple-angles-lora.safetensors', size: 0.3e9 },
  esrgan: { dir: 'upscale_models', file: 'RealESRGAN_x4plus.safetensors', label: 'Real-ESRGAN x4 felskálázó', url: 'https://huggingface.co/Comfy-Org/Real-ESRGAN_repackaged/resolve/main/RealESRGAN_x4plus.safetensors', size: 0.07e9 },
} as const;
export type ModelKey = keyof typeof MODELS;

export function modelPath(k: ModelKey) {
  return path.join(config.comfyDir, 'ComfyUI', 'models', MODELS[k].dir, MODELS[k].file);
}
