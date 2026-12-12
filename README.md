<p align="center">
  <img src="app/public/logo.jpg" width="160" alt="KOVA logó">
</p>

<h1 align="center">KOVA · Ruhafotó stúdió</h1>

<p align="center">
  Helyben futó alkalmazás, ami a telefonnal készült ruhafotókból <b>webshopos képsort</b> készít Vintedre, Facebook Marketplace-re és Instagramra.<br>
  Kivasalja a ruhát, hátteret cserél, és láthatatlan babán, próbababán vagy modellen is megmutatja, több szögből.<br>
  A háttérben a <a href="https://github.com/Comfy-Org/ComfyUI">ComfyUI</a> és a <b>Qwen-Image-Edit 2511</b> képszerkesztő AI-modell dolgozik, <b>a saját gépeden</b>. A fotóid nem kerülnek fel az internetre.
</p>

> **English summary:** a local Windows app (Node.js + ComfyUI) that turns 3–5 phone photos of a garment (front, back, label, defects) into a clean, webshop-style image set: ironing, background swap, invisible mannequin, dress form or model, extra angles, at Vinted / Facebook / Instagram sizes. Everything runs on your own NVIDIA GPU. The UI is in Hungarian.

---

## Tartalom
- [Mit tud?](#mit-tud)
- [Rendszerkövetelmények](#rendszerkövetelmények)
- [Telepítés lépésről lépésre](#telepítés-lépésről-lépésre)
  1. [Node.js és Python](#1-nodejs-és-python)
  2. [ComfyUI letöltése](#2-comfyui-letöltése)
  3. [ComfyUI-GGUF bővítmény](#3-comfyui-gguf-bővítmény)
  4. [Az alkalmazás letöltése](#4-az-alkalmazás-letöltése)
  5. [A ComfyUI helyének megadása](#5-a-comfyui-helyének-megadása)
  6. [Modellek letöltése](#6-modellek-letöltése)
  7. [Indítás](#7-indítás)
- [Használat röviden](#használat-röviden)
- [Beállítások, mappák](#beállítások-mappák)
- [Hibaelhárítás](#hibaelhárítás)
- [Fontos: Vinted és AI-képek](#fontos-vinted-és-ai-képek)
- [Felépítés](#felépítés)
- [Licencek](#licencek)

---

## Mit tud?

- **Két mód (bal fent):** **🛍 Vinted** – a Vinted szabályai és alapbeállításai érvényesek (4:5, 1600×2000 px, fotónként 1 kép, fix nézet); **🌐 Általános** – minden szabadon állítható (képarány, méret, ¾ / oldal / hátulnézet).
- **Egy ruha = 3–5 fotó, mindegyik a saját helyén.** Az „Új ruhadarab” ablakban külön hely van az **Elölről**, **Hátulról**, **Anyag / címke** és **Hiba** fotónak (húzással cserélhetők), így a program biztosan tudja, melyikből melyik nézet készül.
- **⭐ Vinted ajánlott beállítás:** egy gombbal; a kiválasztott fotót is megméri (ruha fényessége, háttér, kontraszt, felbontás), és ahhoz igazít. A 💬 Segítő elmondja, miért ez az ajánlott.
- **✂ Egyéni képvágás (Menü):** képszerkesztő: szabad vagy fix arányú vágás, platform-sablonok (Vinted, Instagram, Facebook, Story), pontos pixelméret, 90°-os forgatás, tükrözés, egyenesítés automatikus kitöltéssel, harmadolós / aranymetszés / sűrű rács, nagyítás, fényerő–kontraszt–telítettség, visszavonás. A kész kép új fájlként mentődik; Általános módban választott nézetben rögtön generálhatsz is belőle.
- **Nagyítás a középső képen:** görgővel, dupla kattintással vagy a +/− gombokkal, húzással mozgatható; összehasonlításnál az eredeti és az eredmény együtt nagyít.
- **Fotónként 1 kép** (alap): 3 fotóból pontosan 3 kép lesz: elölnézet, hátulnézet, anyag. A „Bővített” mód 3D nézeteket és eredeti fotókat is hozzáad.
- **📁 Végleges mappa:** az eredmények közül húzd (vagy küldd gombbal) a legjobb képeket egy ruhadarab végleges mappájába. A végleges képsor csak ezekből készül, felskálázással, újragenerálás nélkül.
- **📝 Hirdetés + ártipp:** a végleges képsor után cím, leírás, Instagram/Facebook caption és hashtagek készülnek a márka, a méret és az állapot alapján. Mellé egy **ártipp** jön, amely vinted.hu hirdetési árakból és a Vinted árazási ajánlásából számol. Ez becslés, nem garancia. Az eredmény `hirdetes.txt`-be menthető a képek mellé.
- **AI-szerkesztés:**
  - vasalás;
  - háttércsere: fehér stúdió, szürke, fa, vászon, márvány, szoba, ablak mellett, ágyon, téglafal, beton, pasztell papír, gardrób, butik, park, városi utca, vagy saját leírás;
  - bemutatás: kiterítve, vállfán, láthatatlan babán (női vagy férfi alkat), próbababán, női vagy férfi modellen (arc nélkül, valósághű bőr – 8 lépéses generálással);
  - térhatás és fizika;
  - fény;
  - tisztítás (szösz, árcédula).
- **Több bemutatás egyszerre:** amennyit kijelölsz, annyi külön kép készül. Az első a borító.
- **Több nézet:** ¾ balról és jobbról, oldalról, felülről, közeli. Ezek a szerkesztett elölnézetből készülnek, egy nézőpont-LoRA segítségével.
- **Hűség:** a címke- és a hibafotót **nem** módosítja az AI, csak a fényt, az élességet és a képarányt javítja. A hátoldal a valódi hátfotóból készül.
- **Teszt → végleges:** a teszt kb. 1 MP felbontású. A „Jó – végleges ebből” gomb **pontosan ugyanazt** a képet nagyítja fel Real-ESRGAN-nal, pár másodperc alatt.
- **Platformok:**
  - Vinted 4:5, 1600×2000 (ez az alap);
  - Facebook Marketplace 1:1, 2048×2048;
  - Instagram 4:5, 1080×1350;
  - egyéni méret.
- **Kényelem:**
  - összehasonlító csúszka;
  - eredmények szűrése és rendezése;
  - több kép kijelölése, mentése, törlése (Lomtárba);
  - nagyítható példaképek;
  - **💬 offline segítő chatbot**;
  - **terhelés-figyelő**: felugró figyelmeztetés, ha a RAM, a GPU-hőmérséklet, a VRAM vagy a lemez kritikus.
- **HEIC (iPhone)**, JPG, PNG és WEBP fotókat fogad.

## Rendszerkövetelmények

| | Minimum | Ajánlott |
|---|---|---|
| Rendszer | Windows 10 / 11 (64 bit) | Windows 11 |
| Videókártya | NVIDIA, **8 GB VRAM** (RTX 3060 / 4060 / 5060) | 12–16 GB+ VRAM |
| Memória (RAM) | 32 GB | 32–64 GB |
| Szabad hely | ~45 GB (ComfyUI ~10 GB + modellek ~25 GB + képek) | SSD |
| Node.js | **22.18+** vagy **23.6+** (a TypeScriptet magától futtatja) | a legújabb LTS |
| Python | 3.10+ (csak a kis képsegédhez: HEIC → JPG) | 3.12 |

> A modell nagy (20 milliárd paraméter, 4 bites GGUF). 8 GB VRAM-mal egy AI-kép **kb. 1 perc**, és generálás közben a gép szinte az összes RAM-ot használja. Ez nem hiba. A mért idők egy RTX 5070 Laptop (8 GB) és 31 GB RAM mellett: teszt kb. 55–80 mp/kép, végleges (felnagyítás) kb. 6–8 mp/kép.

## Telepítés lépésről lépésre

### 1. Node.js és Python

1. **Node.js:** https://nodejs.org → *LTS* telepítő (Windows Installer, `.msi`). Ellenőrzés parancssorban:
   ```bat
   node --version
   ```
   Legalább `v22.18.0` legyen.
2. **Python:** https://www.python.org/downloads/windows/ → a telepítőben pipáld be az **„Add python.exe to PATH”** lehetőséget. Ellenőrzés:
   ```bat
   python --version
   ```
3. *(Ajánlott)* **Git:** https://git-scm.com/download/win
4. *(Ajánlott)* **7-Zip** a ComfyUI kicsomagolásához: https://www.7-zip.org

### 2. ComfyUI letöltése

Az alkalmazás a **ComfyUI Windows portable** változatát használja. Ez egy kicsomagolható mappa saját Pythonnal, nem kell telepíteni.

1. Nyisd meg: **https://github.com/Comfy-Org/ComfyUI/releases**
2. A legfrissebb kiadásnál az *Assets* alatt töltsd le ezt: **`ComfyUI_windows_portable_nvidia.7z`**
   - RTX 50-es (Blackwell) kártyához mindenképp a legfrissebb kiadás kell, mert a régebbiek nem ismerik ezeket a kártyákat.
3. Csomagold ki 7-Zippel egy rövid, ékezet nélküli helyre, például:
   ```
   C:\ComfyUI_windows_portable\
   ├─ ComfyUI\
   ├─ python_embeded\
   └─ run_nvidia_gpu.bat
   ```
4. Próbaként indítsd el a `run_nvidia_gpu.bat` fájlt. Ha megnyílik a ComfyUI a böngészőben (http://127.0.0.1:8188), működik. Utána zárd be: **az alkalmazás magától indítja és leállítja.**

> Részletes leírás: [ComfyUI telepítési útmutató](https://docs.comfy.org/installation/comfyui_portable_windows)

### 3. ComfyUI-GGUF bővítmény

A modell GGUF formátumú, ezért kell hozzá a **[city96/ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF)** egyedi node.

**Gittel** (a `ComfyUI_windows_portable` mappában nyiss parancssort):
```bat
cd ComfyUI\custom_nodes
git clone https://github.com/city96/ComfyUI-GGUF
cd ..\..
python_embeded\python.exe -s -m pip install -r ComfyUI\custom_nodes\ComfyUI-GGUF\requirements.txt
```

**Git nélkül:**
1. https://github.com/city96/ComfyUI-GGUF → zöld **Code** gomb → **Download ZIP**.
2. Csomagold ki a `ComfyUI\custom_nodes\` mappába, és nevezd át a mappát **`ComfyUI-GGUF`**-ra (a `-main` végződés nélkül).
3. Futtasd a fenti `pip install` sort.

### 4. Az alkalmazás letöltése

```bat
git clone https://github.com/Kovak823/KOVA-Ruhafoto-studio.git
```
Git nélkül: a GitHub-oldalon **Code → Download ZIP**, majd csomagold ki.

### 5. A ComfyUI helyének megadása

Az alkalmazás magától keresi a ComfyUI-t ezeken a helyeken, ebben a sorrendben:

1. a `COMFYUI_DIR` környezeti változó;
2. `<az alkalmazás mappája>\ComfyUI_windows_portable`;
3. az alkalmazás mappája melletti `ComfyUI_windows_portable`;
4. `C:\ComfyUI_windows_portable`.

Ha máshol van, indítás után a **Modellek** gombra kattintva a **„ComfyUI mappa → módosít”** pontnál add meg. Ez a `app\data\config.json` fájlba mentődik.

### 6. Modellek letöltése

Indítsd el az alkalmazást (következő lépés), kattints a **Modellek** gombra, majd a **„Hiányzók letöltése”** gombra. Kb. 24 GB, megszakítás után folytatható. A fájlok a ComfyUI `models` mappájába kerülnek.

Kézzel is letöltheted őket, ilyenkor **pontosan ezekkel a fájlnevekkel** mentsd el őket (a bal oldali név a mentési név):

| Mentsd így | Ide: `ComfyUI\models\…` | Méret | Forrás |
|---|---|---|---|
| `qwen-image-edit-2511-Q4_K_M.gguf` | `unet` | 12,8 GB | [unsloth/Qwen-Image-Edit-2511-GGUF](https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF/resolve/main/qwen-image-edit-2511-Q4_K_M.gguf) |
| `qwen_2.5_vl_7b_fp8_scaled.safetensors` | `text_encoders` | 9,4 GB | [Comfy-Org/Qwen-Image](https://huggingface.co/Comfy-Org/Qwen-Image/resolve/main/split_files/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors) |
| `qwen_image_vae.safetensors` | `vae` | 0,25 GB | [Comfy-Org/Qwen-Image](https://huggingface.co/Comfy-Org/Qwen-Image/resolve/main/split_files/vae/qwen_image_vae.safetensors) |
| `qwen-edit-2511-lightning-4step.safetensors` | `loras` | 0,85 GB | [lightx2v – 4 lépés](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors) |
| `qwen-edit-2511-lightning-8step.safetensors` | `loras` | 0,85 GB | [lightx2v – 8 lépés](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors) |
| `qwen-edit-2511-angles.safetensors` | `loras` | 0,3 GB | [fal – Multiple Angles LoRA](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA/resolve/main/qwen-image-edit-2511-multiple-angles-lora.safetensors) |
| `RealESRGAN_x4plus.safetensors` | `upscale_models` | 0,07 GB | [Comfy-Org/Real-ESRGAN_repackaged](https://huggingface.co/Comfy-Org/Real-ESRGAN_repackaged/resolve/main/RealESRGAN_x4plus.safetensors) |

> Ha a Hugging Face egy szálon lassú (kb. 2 MB/s), Git Bash-ből így lehet 8 szálon letölteni:
> `bash app/tools/parallel_dl.sh <url> <célfájl>`

### 7. Indítás

Dupla kattintás az **`Inditas.bat`** fájlra.

- Első indításkor létrehoz egy kis Python-környezetet (`app\.venv`, benne a `pillow` és a `pillow-heif` csomag a HEIC-fotókhoz). Ez kb. 1 perc.
- Utána megnyílik a böngészőben: **http://127.0.0.1:5177**
- A ComfyUI-t az első generáláskor **magától elindítja**, ez kb. 30–60 mp. A jobb felső **ComfyUI** gombbal kézzel is indíthatod és leállíthatod.

Kézi indítás parancssorból:
```bat
cd app
node server.ts
```

*(Tipp: az `Inditas.bat` fájlról asztali parancsikont is készíthetsz, ikonnak ott van az `app\tools\ruhafoto.ico`.)*

## Használat röviden

1. **Új ruhadarab:** húzd a bal felső kék mezőre egy ruha 3–5 fotóját. A sorrendet a fájlnév adja: elöl → hátul → címke → hibák. A szerepek a fotók alatt átállíthatók.
2. **Beállítások** (jobb oldal): bemutatás (több is választható), háttér, vasalás, térhatás, fény, tisztítás, nézetek, kimenet (Vinted az alap). A példaképekre kattintva nagyíthatsz.
3. **Teszt képsor:** kb. 1 perc AI-képenként. A csempéken és az összehasonlító csúszkával nézd át az eredményt.
4. **„✔ Jó – végleges ebből”:** ugyanazok a képek a platform méretében, ide: `KÉSZ\<ruha neve>\01_elol.jpg, 02_hatul.jpg…`
5. **💾 Mentés** (vagy Ctrl+S) bárhová. Elakadtál? **💬 Segítő** a jobb felső sarokban.

## Beállítások, mappák

| Mi | Hol |
|---|---|
| Kész képek | `KÉSZ\` (az alkalmazás mellett; a felületen módosítható) |
| Gyorsmappák | `NYERS\`, `VÁLOGATÁS\`, `KÉSZ\` |
| Feltöltött fotók, tesztek, napló | `app\data\` (törölhető, újra létrejön) |
| Beállítások | `app\data\config.json` (`comfyDir`, `outputDir`, `quickFolders`, `testMegapixels`…) |
| Port | `VINTED_PORT` környezeti változó (alap: 5177) |
| ComfyUI helye | `COMFYUI_DIR` környezeti változó, vagy a Modellek panel |
| ComfyUI napló | `app\data\comfyui.log` |

## Hibaelhárítás

| Jelenség | Megoldás |
|---|---|
| `SyntaxError` a `server.ts`-ben induláskor | Túl régi a Node.js. Telepítsd a 22.18+ vagy 23.6+ verziót. |
| `'python' is not recognized` első indításkor | A Python nincs a PATH-ban. Telepítsd újra az „Add python.exe to PATH” opcióval. |
| „Hiányzik a ComfyUI-GGUF egyedi node” | Végezd el a [3. lépést](#3-comfyui-gguf-bővítmény), majd indítsd újra a ComfyUI-t. |
| A Modellek panelen piros a „ComfyUI mappa” | Add meg a `ComfyUI_windows_portable` helyét („módosít”). |
| A ComfyUI nem indul | Nézd meg az `app\data\comfyui.log` fájlt. Próbáld a `run_nvidia_gpu.bat`-tal kézzel. RTX 50-eshez a legfrissebb portable kell. |
| `out of memory` vagy lefagy generálás közben | Zárd be a nehéz programokat (játék, sok böngészőfül). Ellenőrizd, hogy a Windows lapozófájl rendszer által kezelt legyen. |
| Nagyon lassú | 8 GB VRAM-mal kb. 1 perc/kép normális. Laptopon legyen bedugva a töltő. Kevesebb nézet = gyorsabb. |
| „A port foglalt” (EADDRINUSE) | Már fut egy példány: zárd be a fekete ablakát, vagy indítsd másik porton: `set VINTED_PORT=5178`. |

## Fontos: Vinted és AI-képek

A Vinted szabályzata szerint a hirdetésben **saját fotók** kellenek, és az AI-val generált képek miatt a hirdetést moderálhatják. Ezért ajánlott:
- legyen a képsorban **valódi fotó** is. Az „Eredeti fotók is a képsorba” opció ezt csinálja, és alapból be van kapcsolva.
- A címke- és a hibafotó amúgy is AI nélkül, valódi fotóként kerül a képsorba.
- A leírásban érdemes jelezni, hogy az első kép digitálisan feljavított. A beépített segítő hirdetésszöveg-sablonja ezt tartalmazza.
- Feltöltés előtt mindig nézd át a képeket: az AI ritkán, de elronthat logót vagy mintát.

## Felépítés

```
Inditas.bat            indító (Python-segéd telepítése első indításkor, node server.ts)
app/
├─ server.ts           HTTP-szerver + élő események (SSE), API
├─ src/
│  ├─ config.ts        útvonalak, beállítások, modelllista
│  ├─ options.ts       beállítások és az AI-utasítások (promptok)
│  ├─ workflow.ts      ComfyUI workflow (GGUF → Lightning LoRA (+ nézőpont LoRA) → KSampler → ESRGAN)
│  ├─ jobs.ts          feladatsor, képsor-tervezés, időmérés, eredmények
│  ├─ items.ts         ruhadarabok (fotók + szerepek)
│  ├─ comfy.ts         ComfyUI-kliens (indítás/leállítás, feltöltés, WebSocket-haladás)
│  ├─ models.ts        modellek állapota, folytatható letöltés
│  ├─ images.ts        képátalakítás, előnézetek
│  └─ sysinfo.ts       CPU / RAM / GPU / lemez figyelése (nvidia-smi)
├─ public/             a felület (HTML/CSS/JS, keretrendszer nélkül)
│  ├─ app.js, app.css  fő felület
│  ├─ tray.js          „Végleges mappa” (húzd-és-ejtsd válogatás)
│  ├─ profile.js       Vinted / Általános mód, menü, ajánlott beállítás képelemzéssel
│  ├─ newitem.js       új ruhadarab: elöl / hátul / anyag / hiba külön helyen
│  ├─ crop.js          egyéni képvágás (képszerkesztő)
│  ├─ listing.js       hirdetés-sablon és ártipp
│  ├─ helper.js        offline segítő chatbot
│  ├─ alerts.js        terhelés-figyelő
│  ├─ lightbox.js      példaképek nagyítása
│  └─ examples/        példaképek a beállítás-kártyákhoz
└─ tools/
   ├─ imgtool.py       HEIC/JPG átalakítás, „valódi fotó” javítás (Pillow)
   └─ parallel_dl.sh   8 szálas letöltő
```

Nincs `npm install`: a Node.js beépítetten futtatja a TypeScriptet, és nincs külső csomagfüggőség.

## Licencek

- Az alkalmazás kódja: **MIT licenc**, lásd a [`LICENSE`](LICENSE) fájlt. Szabadon használható, módosítható és terjeszthető, a szerzői jogi megjegyzés megtartásával.
- A felhasznált modellek és a ComfyUI **a saját licencük alatt** állnak. Használat előtt nézd meg őket a forrásoldalakon:
  - [ComfyUI](https://github.com/Comfy-Org/ComfyUI)
  - [ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF)
  - [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511)
  - [unsloth GGUF](https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF)
  - [lightx2v Lightning](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning)
  - [fal Multiple Angles LoRA](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA)
  - [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN)
