# KOVA Ruhafotó stúdió

Helyi alkalmazás Vinted-fotók feljavításához: háttércsere, „vasalás”, vállfa / láthatatlan baba / próbababa / modell, több nézőpont – a gépen futó **ComfyUI + Qwen-Image-Edit 2511** modellel. Semmi nem megy fel az internetre.

## Indítás
Dupla klikk: `C:\Akos_uj\VINTED\Inditas.bat` → megnyílik a böngészőben: http://127.0.0.1:5177

- A ComfyUI-t a jobb felső **„ComfyUI indítása”** gomb indítja (vagy magától elindul az első feladatnál). Kb. 15–60 mp.
- Node.js 23.6+ kell (most 26 van fent), `npm install` nem kell.

## Használat
A fő munkafolyamat a **ruhadarab mód** (3–5 fotó egy ruháról → webshop-képsor): a bal felső kék **„Új ruhadarab”** mezőre húzd rá egyszerre a ruha fotóit (vagy kattints rá). Részletek a `..\PROJEKT_OSSZEFOGLALO.md`-ben.

Elakadtál? **💬 Segítő** (jobb felső sarok): offline chatbot, ami az alkalmazás állapotából rövid választ és egy kattintásos megoldást ad (`public/helper.js`).

### Egyedi kép mód
1. **Képek** (bal oldal): mappa elérési útja → *Megnyit*, vagy a gyorsgombok (NYERS, VÁLOGATÁS, KÉSZ), vagy húzd be a képeket/mappát az ablakba. HEIC (iPhone) is megy.
   Kattintás = aktív kép; a pipa (vagy Ctrl+klikk, Shift+klikk) = kijelölés a végleges generáláshoz.
2. **Beállítások** (jobb oldal): bemutatás, háttér, vasalás, fény, tisztítás, nézetek. A kártyák példaképei ugyanabból a pólóból készültek.
3. **Teszt kép**: az aktív képből, ~1 MP, kb. 1–1,5 perc/nézet. Középen az összehasonlító csúszkával nézd meg.
4. Ha jó: **„✔ Jó – végleges ebből”** → pontosan ez a kép, felskálázva (1600 / 2048 / 3072 px), pár mp.
   Vagy a **Végleges** gomb az összes kijelölt képre ugyanezekkel a beállításokkal (rögzített seed esetén ugyanazt adja, mint a teszt).
5. Az eredmény: `C:\Akos_uj\VINTED\KÉSZ\<forrásmappa neve>\<fájlnév>_<nézet>.jpg`

## Mért idők (RTX 5070 Laptop 8 GB, 31 GB RAM)
| Feladat | Idő |
|---|---|
| Teszt, 1 nézet (~1 MP, 4 lépés) | 55–80 mp (az első a modell betöltése miatt lassabb) |
| Végleges (mint a teszt + ESRGAN 2048 px) | ~70 mp / nézet |
| Részletgazdagabb (8 lépés, 1,4 MP) | ~2 perc / nézet – eltérhet a teszttől! |
| Teszt pontos felskálázása | ~6 mp / kép |

⚠️ Generálás közben a RAM ~30/31 GB-ig megy fel: közben ne fusson más nagy program (böngésző sok füllel, játék).

## Fontos (Vinted)
- A **hátulnézetet** és a ruhán nem látszó részeket az AI **kitalálja**. Csak akkor használd, ha a valódi darab is ilyen.
- A prompt kéri, hogy a valódi foltok, kopások maradjanak meg, és ne kerüljön rá kitalált címke vagy márkanév – mégis mindig nézd át a képet feltöltés előtt.
- A „Részletgazdagabb” mód egyszer egy nem létező márkacímkét rajzolt a nyakba és eltüntette a logót → ellenőrizd.

## Modellek (a ComfyUI `models` mappájában)
| Fájl | Mappa |
|---|---|
| `qwen-image-edit-2511-Q4_K_M.gguf` (12,8 GB, unsloth) | `unet` |
| `qwen_2.5_vl_7b_fp8_scaled.safetensors` (9,4 GB) | `text_encoders` |
| `qwen_image_vae.safetensors` | `vae` |
| `qwen-edit-2511-lightning-4step/8step.safetensors` (lightx2v) | `loras` |
| `qwen-edit-2511-angles.safetensors` (fal, több nézőpont) | `loras` |
| `RealESRGAN_x4plus.safetensors` (már megvolt) | `upscale_models` |

Hiányzó fájl esetén a **Modellek** gomb → *Hiányzók letöltése*. A Hugging Face egy kapcsolaton néha csak ~2 MB/s; gyorsabb: `bash tools/parallel_dl.sh <url> <cél>` (8 szálon).

## Felépítés
- `server.ts` – HTTP szerver + élő események (SSE)
- `src/options.ts` – a beállítások és a prompt (itt lehet finomítani a szövegeket)
- `src/workflow.ts` – a ComfyUI workflow (GGUF → Lightning LoRA (+ nézőpont LoRA) → KSampler → ESRGAN)
- `src/items.ts` – ruhadarabok (fotók + szerepek), `src/jobs.ts` – feladatsor (egyedi kép és ruhadarab képsor), `src/comfy.ts` – ComfyUI kliens, `src/sysinfo.ts` – GPU/CPU/RAM figyelés
- `tools/imgtool.py` – HEIC/JPG átalakítás (saját `.venv`-ben: pillow + pillow-heif)
- `data/` – gyorsítótár, tesztképek, feladatlista, napló (törölhető)
