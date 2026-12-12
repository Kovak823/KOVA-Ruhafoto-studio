// ComfyUI API-workflow a Qwen-Image-Edit-2511 (GGUF) modellel.
// Forrás: a fal multiple-angles LoRA hivatalos ComfyUI példája, GGUF-betöltővel és saját latens mérettel.
import { MODELS } from './config.ts';

export interface EditParams {
  image: string; // ComfyUI input név (pl. "vinted/abc.jpg")
  prompt: string;
  width: number;
  height: number;
  steps: 4 | 8;
  seed: number;
  angles: boolean; // több nézőpont LoRA
  upscaleTo?: { w: number; h: number };
  refs?: string[]; // további referenciaképek (Picture 2, 3)
}

type Node = { class_type: string; inputs: Record<string, unknown>; _meta?: { title: string } };

export const LABELS: Record<string, string> = {
  '1': 'Modell betöltése', '2': 'Nézőpont LoRA', '3': 'Gyorsító LoRA', '6': 'Szövegkódoló betöltése', '7': 'VAE',
  '8': 'Kép betöltése', '10': 'Utasítás + kép értelmezése', '11': 'Utasítás + kép értelmezése', '15': 'Generálás',
  '16': 'Kép visszafejtése', '20': 'Felskálázó betöltése', '21': 'Felskálázás (ESRGAN)', '22': 'Átméretezés',
};

export function editWorkflow(p: EditParams): Record<string, Node> {
  const wf: Record<string, Node> = {
    '1': { class_type: 'UnetLoaderGGUF', inputs: { unet_name: MODELS.unet.file } },
    '3': { class_type: 'LoraLoaderModelOnly', inputs: { model: p.angles ? ['2', 0] : ['1', 0], lora_name: p.steps === 8 ? MODELS.lora8.file : MODELS.lora4.file, strength_model: 1 } },
    '4': { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['3', 0], shift: 3.1 } },
    '5': { class_type: 'CFGNorm', inputs: { model: ['4', 0], strength: 1 } },
    '6': { class_type: 'CLIPLoader', inputs: { clip_name: MODELS.clip.file, type: 'qwen_image', device: 'default' } },
    '7': { class_type: 'VAELoader', inputs: { vae_name: MODELS.vae.file } },
    '8': { class_type: 'LoadImage', inputs: { image: p.image } },
    '10': { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['6', 0], vae: ['7', 0], image1: ['8', 0], prompt: p.prompt } },
    '11': { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['6', 0], vae: ['7', 0], image1: ['8', 0], prompt: '' } },
    '12': { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['10', 0], reference_latents_method: 'index_timestep_zero' } },
    '13': { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['11', 0], reference_latents_method: 'index_timestep_zero' } },
    '14': { class_type: 'EmptySD3LatentImage', inputs: { width: p.width, height: p.height, batch_size: 1 } },
    '15': { class_type: 'KSampler', inputs: { model: ['5', 0], seed: p.seed, steps: p.steps, cfg: 1, sampler_name: 'euler', scheduler: 'simple', positive: ['12', 0], negative: ['13', 0], latent_image: ['14', 0], denoise: 1 } },
    '16': { class_type: 'VAEDecode', inputs: { samples: ['15', 0], vae: ['7', 0] } },
    '17': { class_type: 'PreviewImage', inputs: { images: ['16', 0] }, _meta: { title: 'base' } },
  };
  (p.refs || []).slice(0, 2).forEach((name, i) => {
    const id = String(30 + i);
    wf[id] = { class_type: 'LoadImage', inputs: { image: name } };
    wf['10'].inputs['image' + (i + 2)] = [id, 0];
    wf['11'].inputs['image' + (i + 2)] = [id, 0];
  });
  if (p.angles) wf['2'] = { class_type: 'LoraLoaderModelOnly', inputs: { model: ['1', 0], lora_name: MODELS.angles.file, strength_model: 1 } };
  if (p.upscaleTo) Object.assign(wf, upscaleNodes(['16', 0], p.upscaleTo));
  return wf;
}

function upscaleNodes(src: [string, number], to: { w: number; h: number }): Record<string, Node> {
  return {
    '20': { class_type: 'UpscaleModelLoader', inputs: { model_name: MODELS.esrgan.file } },
    '21': { class_type: 'ImageUpscaleWithModel', inputs: { upscale_model: ['20', 0], image: src } },
    '22': { class_type: 'ImageScale', inputs: { image: ['21', 0], upscale_method: 'lanczos', width: to.w, height: to.h, crop: 'disabled' } },
    '23': { class_type: 'PreviewImage', inputs: { images: ['22', 0] }, _meta: { title: 'upscaled' } },
  };
}

// Csak felskálázás (egy jóváhagyott teszt kép pontos, nagyobb változata).
export function upscaleWorkflow(image: string, to: { w: number; h: number }): Record<string, Node> {
  return { '8': { class_type: 'LoadImage', inputs: { image } }, ...upscaleNodes(['8', 0], to) };
}
