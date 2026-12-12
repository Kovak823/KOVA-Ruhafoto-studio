#!/usr/bin/env bash
# Qwen-Image-Edit-2511 modellek letöltése a ComfyUI-ba, egyenként, folytatható módon.
M="/c/Akos_uj/DigitalWeddingCard/ComfyUI_windows_portable/ComfyUI/models"
HF="https://huggingface.co"
dl() { # url cél
  local url="$1" out="$2"
  mkdir -p "$(dirname "$out")"
  for i in $(seq 1 60); do
    curl -L -C - --fail --retry 3 --speed-limit 500000 --speed-time 30 -o "$out.part" "$url" && { mv "$out.part" "$out"; echo "KESZ $out"; return 0; }
    echo "ujraprobalas $i: $out"; 
  done
  return 1
}
get() { [ -f "$2" ] && { echo "MEGVAN $2"; return; }; dl "$1" "$2"; }
get "$HF/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA/resolve/main/qwen-image-edit-2511-multiple-angles-lora.safetensors" "$M/loras/qwen-edit-2511-angles.safetensors"
get "$HF/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors" "$M/loras/qwen-edit-2511-lightning-4step.safetensors"
get "$HF/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors" "$M/loras/qwen-edit-2511-lightning-8step.safetensors"
get "$HF/Comfy-Org/Qwen-Image/resolve/main/split_files/vae/qwen_image_vae.safetensors" "$M/vae/qwen_image_vae.safetensors"
get "$HF/Comfy-Org/Qwen-Image/resolve/main/split_files/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors" "$M/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors"
get "$HF/unsloth/Qwen-Image-Edit-2511-GGUF/resolve/main/qwen-image-edit-2511-Q4_K_M.gguf" "$M/unet/qwen-image-edit-2511-Q4_K_M.gguf"
echo MINDEN_KESZ
