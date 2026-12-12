# KOVA Ruhafotó stúdió – projekt-összefoglaló

*Utolsó frissítés: 2026-12-12 (ruhadarab mód, platformok, KOVA logó)*

## Mi ez?
Helyi alkalmazás a Vintedre szánt ruhafotók feljavításához. A gépen futó ComfyUI és a **Qwen-Image-Edit 2511** képszerkesztő modell dolgozik, a képek nem kerülnek fel az internetre.

Amit tud:
- **háttércsere:** fehér stúdió, szürke, fa, vászon, márvány, világos szoba vagy saját leírás,
- **„vasalás”:** a gyűrődések eltüntetése,
- **bemutatás:** kiterítve, vállfán, láthatatlan babán, próbababán vagy modellen (arc nélkül),
- **több nézet,** mint egy webshopban: ¾ balról és jobbról, oldalról, hátulról, felülről, közeli,
- **fény- és színjavítás, tisztítás:** szösz, zavaró tárgyak, árcédula,
- **a gép terhelésének élő figyelése:** GPU, VRAM, hőmérséklet, fogyasztás, CPU, RAM, lemez.

## Indítás
- **Asztali parancsikon:** „KOVA Ruhafotó stúdió” (vagy `C:\Akos_uj\VINTED\Inditas.bat`).
- A böngészőben nyílik meg: http://127.0.0.1:5177
- A háttérben futó fekete ablak (a tálcán, kis méretben) maga az alkalmazás, ne zárd be használat közben.
- A ComfyUI-t a jobb felső gomb indítja, vagy magától elindul az első generálásnál (15–60 mp).
- Befejezéskor: ComfyUI gomb → **Leállítás**, majd a fekete ablak bezárása.

## Ruhadarab mód (a fő munkafolyamat)
Egy ruháról általában 3 fotó készül, hibás darabnál 4–5:

| Fotó | Szerep | Mi lesz belőle |
|---|---|---|
| 1. elölről | Elöl | AI: borítókép (bemutatás, háttér, vasalás, térhatás) + 3D nézetek (¾, oldal…) + extra bemutatás (pl. modellen is) |
| 2. hátulról | Hátul | AI: a **valódi** hátoldal, ugyanazokkal a beállításokkal (nem kitalált) |
| 3. anyag + márka (címke) | Címke / anyag | **Valódi fotó, AI nélkül**: fehéregyensúly, kontraszt, élesítés, képarány |
| 4–5. hiba | Hiba | **Valódi fotó, AI nélkül** – a hiba hűen látszik |

Lépések:
1. **Legegyszerűbb:** a bal felső kék **„Új ruhadarab”** mezőre húzd rá egyszerre a ruha 3–5 fotóját (vagy kattints rá, és Ctrl+kattintással jelöld ki őket). Feltölti, a fájlnév szerinti sorrendben (iPhone: fotózási sorrend) szerepet ad, és megnyitja a ruhadarabot.
   Másik út: „Fotók” fül → pipáld ki egy ruha fotóit **sorrendben** (a pipán a sorszám látszik) → **➕ Ruhadarab a kijelöltekből**.
2. Középen a szerepek módosíthatók (lenyíló lista), a **Képsor** mutatja, milyen képek készülnek („AI” / „valódi” jelöléssel).
3. **Teszt képsor** (kb. 1 MP) → átnézed a csempéken, az összehasonlító csúszkával.
4. **✔ Jó – végleges ebből** → ugyanezek a képek a platform méretére skálázva, pár mp/kép.
5. Eredmény: `KÉSZ\<ruha neve>\01_elol.jpg, 02_hatul.jpg, 03_jobbrol34.jpg, 04_cimke.jpg, 05_hiba1.jpg, …` – a sorszám a feltöltési sorrend (az 1. a Vinted-borító).

**Képsor mód** (a ruhadarab beállításainál):
- **Fotónként 1 kép** (alap, `itemMode: 'simple'`): elöl → `01_elol`, hátul → `02_hatul`, címke/anyag → `03_anyag`, hiba → `hiba1…`. 3 fotó = 3 kép. A 3D nézetek kimaradnak, a Nézetek rész elhalványul.
- **Bővített** (`'full'`): a 3D nézetek és az eredeti fotók is bekerülnek (a régi viselkedés).

Opciók: **Extra bemutatás** (pl. láthatatlan baba mellé modellen is), **Anyagminta a címkefotóról** (alapból ki – a közeli fotó gyűrődéseit is átveheti), **Eredeti fotók is a képsorba** (alapból be – Vinteden legyen valódi fotó is).

## Segítő chatbot (💬 Segítő, jobb felső sarok)
Beépített, **offline** segítő: nem kell hozzá internet, API-kulcs vagy AI (a 8 GB-os videókártya úgyis a képgenerálásé). Kulcsszavas felismerés magyarul, ékezet nélkül is. Az alkalmazás **állapotát nézi**: van-e megnyitott ruha, kész-e a teszt, fut-e a ComfyUI, hiányzik-e modell, volt-e hibás feladat, mennyi a RAM. Rövid választ ad, és **gombokkal végre is hajtja** a megoldást.
- „Mit csináljak most?” → a következő lépés az aktuális állapot szerint (fotók → teszt → végleges → mappa).
- „Mi a baj?” → hibakeresés (modellek, ComfyUI, utolsó hiba magyarázata, memória, lemez).
- „Hol tart?” → a futó feladat fázisa, százaléka, hátralévő idő.
- Beállítás szóban: „fehér háttér”, „legyen próbababán és 3D”, „női modellen”, „facebook” → beállítja.
- GYIK: feltöltés, szerepek, hibás ruha, címke, sebesség, mentés helye, Vinted-szabályok, méretek, rossz eredmény, leállítás.
- Továbbiak: mentés, terhelés („mi terheli a gépet?”), hirdetésszöveg-sablon másolás gombbal, árazási tippek, fotózási tippek, Vinted feltöltési sorrend és képszám, több ruha sorba állítása, átnevezés/törlés, hátterek és bemutatások gombsorral, jelenlegi beállítások, gyorsbillentyűk, adatvédelem, laptop/töltő, helyfelszabadítás. „📋 Mit tudsz?” = témamenü.
- „igen / ok / mehet” → végrehajtja az utoljára felajánlott első gombot; „nem” → elveti. Elírásokat (1 betű) a 8+ betűs szavaknál tűr, a rövid kulcsszavak csak szó elején illeszkednek.
A tudás a `public/helper.js` `T` (témák) és `SET` (beállítások) listájában bővíthető.

## Kész képek mentése
- **💾 Mentés** gomb a nagy kép jobb alsó sarkában, **💾 Kép mentése** és **💾 Összes mentése** az eredmény alatt, valamint **Ctrl+S**.
- Chrome/Edge alatt „Mentés másként” ablak nyílik (hely és név választható). Az „Összes mentése” egy választott mappába, a ruha nevével almappát nyitva menti a képsort. Más böngészőben a Letöltések mappába tölt le.
- Fájlnév: `<ruha neve> - 01_elol.jpg` (a teszt-azonosító lemarad).

## Bemutatás: több is választható
- A „Bemutatás” kártyáin bármennyi kijelölhető; a sorszám mutatja a sorrendet, az **1. = fő kép** (borító, ebből készülnek a további nézetek). A többi egy-egy extra elölnézet.
- Tárolás: `settings.presentation` (fő) + `settings.extraPresentations` (többi). Ruhadarab módban a `planItem` már ezt használta; egyedi kép módban a szerver minden extra bemutatásra külön (csak elölnézeti) feladatot hoz létre.
- A régi „Extra bemutatás” chipsor megszűnt (ugyanezt tudja a kártyás választás).

## Példaképek nagyítása (`public/lightbox.js`)
- A beállítás-kártya képére kattintva nagy nézet nyílik: fent a kategória és az opció neve (pl. „HÁTTÉR · Bézs vászon”), a leírás és a felbontás.
- Kattintás = 3× nagyítás a kattintás helyére, görgő = 1–6×, nagyítva húzással mozgatható; ← → lapozás, Esc bezárás; „Ezt választom / Hozzáadom” gomb.
- A példaképek mostantól nagyban is mentődnek (`public/examples/large/<kulcs>.jpg`, 1600 px). A régiek 480 px-esek → a nagyítóban „Nagy felbontású példa készítése” (az aktív fotóból, kb. 1 perc), vagy a „Példaképek készítése” mindet újragenerálja.

## Végleges mappa (`public/tray.js`)
- Az „Eredmények” alatt (ruhadarab módban a képsor alatt) egy **📁 Végleges mappa** sáv.
- Fent kiválasztható, melyik ruhadarabhoz tartozik. Ruhadarab módban az aktív ruhához van kötve. Ha nincs kiválasztva, az első húzáskor létrejön egy új ruhadarab az aktuális fotóból.
- Bekerülés: húzás az eredmény-csempékről (a kijelölt képek együtt mennek), a képsor kész csempéiről, vagy a **📁 Végleges mappába (n)** gombbal. Átrendezés húzással, átnevezés a címkén, ✕ kivesz.
- **Végleges generálás**: `POST /api/items/:id/final-picks` létrehoz egy `picked` végleges feladatot (`createPickJob`). Az AI-képek ESRGAN felskálázást kapnak; ha már végleges méretűek, csak átmásolódnak. A valódi fotókat az `enhance` javítja. Kimenet: `KÉSZ\<ruha>\01_<név>.jpg…`
- Tárolás: `item.finalPicks` (`POST /api/items/:id/picks` – a szerver a feladatsorból tölti ki a fájlt, a méretet, az AI-jelzőt és a forrást; az ismétlődő fájlokat kiszűri).

## Hirdetés + ártipp (`public/listing.js`)
- Ruhadarab végleges feladata után **magától megnyílik**. Elérhető még: a Végleges mappa „📝 Hirdetés” gombja, a képsor „📝 Hirdetés + ártipp” gombja és a chatbot („mennyiért adjam el?”).
- Mezők: kategória (a névből felismeri), nem, márka (lista, a szintet felismeri), márkaszint, méret (gyorsgombok kategória szerint), **állapot** (a Vinted HU 5 címkéje magyarázattal; ha van hibafotó, „Jó”-t javasol), szín, anyag, méretek, hibák, bolti ár, hirdetési ár, egyéb, „digitálisan javított fotók” jelzés.
- Kimenet: **cím, leírás, caption** (Instagram/Facebook) és hashtagek, másolás gombokkal. A „💾 Mentés a kész mappába” `hirdetes.txt`-t ír (csak a KÉSZ mappán belülre). Az adatok a ruhadarabhoz mentődnek (`item.listing`).
- **Ármodell** (2026. decemberi kutatás alapján):
  - kategória alapsáv „Jó” állapotban, H&M/Zara szinten: póló 1000–2500, ing 1500–3500, pulóver 2000–4500, kapucnis 2500–5000, farmer 2000–4500, nadrág 1500–3500, rövidnadrág 1000–2500, szoknya 1500–3500, ruha 2000–5000, dzseki 3000–7000, kabát 5000–12 000, sport 1500–4000, cipő 2500–7000, táska 2000–6000, kiegészítő 500–2500 Ft;
  - márka szorzó: noname ×0,6 · fast fashion ×1 · márkás ×1,4 · prémium ×2,2 · luxus ×5 (alacsony megbízhatóság);
  - állapot szorzó: új címkével ×1,8 · új ×1,5 · kiváló ×1,25 · jó ×1 · kielégítő ×0,6; gyerekruha ×0,6; leírt hiba ×0,85;
  - bolti árból (ha megadva): új címkével 50–70%, új 40–60%, kiváló 30–45%, jó 20–35%, kielégítő 10–20%. Ez a Vinted ajánlásánál kb. 10 százalékponttal lejjebb van, a magyar piachoz igazítva. A végső sáv súlyozott átlag: 2/3 modell, 1/3 bolti ár;
  - javasolt kezdőár: a sáv közepe +10% (alkuhoz), …90-re kerekítve; „gyors eladás” = a sáv alja.
- Források: vinted.hu katalógus (kabátok, Tommy Hilfiger pulóverek/ingek), Vinted súgó (állapotok, árazás), Post Office útmutató, Eurotex, Extra Használtruha és BeSmart blog, Relisted, Plott Data, Zara HU árak.

## Vinted / Általános mód (`public/profile.js`, `applyProfile` az options.ts-ben)
- Bal fent legördülő: **🛍 Vinted mód** (alap) vagy **🌐 Általános mód**. `settings.profile`.
- Vinted: a szerver (`mergeSettings` → `applyProfile`) és a felület is kényszeríti: platform Vinted, 4:5, 2000 px (1600×2000), `itemMode: 'simple'`, `views: ['front']`. A zárolt részek (Kimenet, Nézetek, Ruhadarab képsor) halványak, 🔒 megjegyzéssel és „Általános módra váltás” linkkel.
- Általános: minden szabad (¾, oldal, hátulnézet, bővített képsor, tetszőleges méret).
- **☰ Menü**: Egyéni képvágás, Új ruhadarab, Vinted ajánlott beállítás, Miért ez az ajánlott?, Kész mappa, Modellek, Segítő.

## Vinted ajánlott beállítás + indoklás
- „⭐ Vinted ajánlott” gomb (Beállítások fejléc) és Menü. Alap: láthatatlan baba (női; „férfi” a ruha nevéből), fehér háttér, kivasalva, természetes térhatás és fény, szösztelenítés, Vinted kimenet, fotónként 1 kép. Cipő/táska/kiegészítő: „Ahogy a fotón”.
- **Képelemzés** (`GET /api/analyze?path=` → `imgtool.py analyze`): a kép közepe ≈ ruha, széle ≈ háttér; fényesség, szórás, telítettség, kontraszt, méret. Nagyon világos ruha → **világosszürke** háttér (fehéren eltűnne), sötét fotó → **stúdiófény**, zajos háttér / alacsony kontraszt / kis felbontás → megjegyzés.
- A chatbot („miért ez az ajánlott?”) pontokba szedi az indoklást és a mért tényeket; a segítő válaszai mostantól lehetnek aszinkronok.

## Új ruhadarab helyekkel (`public/newitem.js`)
- Az „Új ruhadarab” mező (kattintás vagy ráhúzás) és a „➕ Ruhadarab a kijelöltekből” egy ablakot nyit 4 hellyel: **1 Elölről (kötelező) · 2 Hátulról · 3 Anyag / címke · 4 Hiba (0–3)**. Ráhúzott fotók sorrendben kerülnek a szabad helyekre, a fölöslegesek a „Még nincs helye” sávba; húzással cserélhetők. Létrehozáskor a szerepek PUT-tal mentődnek.
- A megnyitott ruhadarab fotói szerep szerinti oszlopokban (Elölről · Hátulról · Anyag / címke · Hiba · Kihagy), oszlopok között húzással áthelyezhetők (elöl/hátul cserél).

## Egyéni képvágás (`public/crop.js`)
- Teljes képernyős szerkesztő (Menü → ✂). Kutatás alapján (Windows Fényképek, Pixlr, VSCO, Lightroom, img2go, Renderfire) az amatőr vágóprogramok szokásos funkciói: szabad és fix arányok (Eredeti, 1:1, 4:5, 3:4, 2:3, 9:16, 5:4, 4:3, 3:2, 16:9), álló/fekvő csere, teljes kép, középre; sablonok (Vinted 1600×2000, Instagram 1080×1350, Facebook 2048×2048, Story 1080×1920, fekvő 1920×1080); kimeneti méret (eredeti / hosszabb oldal / pontos szél.×mag.); 90°-os forgatás, vízszintes/függőleges tükrözés, **egyenesítés** ±45° (a legnagyobb üres sarok nélküli kivágásra áll); harmadolás / aranymetszés / sűrű rács; nagyítás (görgő); fényerő, kontraszt, telítettség; visszavonás/újra (Ctrl+Z / Ctrl+Y); nyilakkal 1 px (Shift: 10 px) mozgatás.
- A kép a szerverről jön (`/api/image?size=8000`, így HEIC is megy); az előnézet 1400 px-es, a mentés teljes felbontásból készül. Mentés: `data\uploads\vagas\<név>_vagott_<idő>.jpg`, majd megnyitja; „Mentés másként…” a választott helyre.
- „▶ Mentés + teszt kép”: Vinted módban fix elölnézet, Általános módban választható nézet (Elölről, ¾, oldal, hátul, felülről, közeli).

## Nagyítás a nézőben
- Görgő (a kurzor körül), dupla kattintás (1× ↔ 3×), − / % / + / ⤢ gombok fent középen; nagyítva húzással mozgatható. Összehasonlításnál a két réteg egy közös keretben nagyít, a csúszka a képernyőn marad (a fogója közelében húzva a csúszka mozdul).

## Bemutatás: női / férfi
- **Láthatatlan baba – női** (`ghost`, női alkat) és **– férfi** (`ghost_m`, széles váll, egyenes törzs).
- Modellek valósághűbben: a prompt „valódi embert”, természetes bőrtextúrát (pórusok, bőrtónus-eltérések), valódi kezeket, 50 mm-es objektívet és természetes fényt kér, és kizárja a 3D-render / baba / „airbrush” hatást (a „photorealistic” szót szándékosan kerüli, mert attól lesz műanyag a bőr). Modellen bemutatásnál **8 lépéses** Lightning fut (lassabb, de részletesebb bőr és anyag).
- Mérés (szürke póló példa): a bőr és a test természetesebb, de a modell hajlamos a felső szélen a szájat/állat is mutatni – „valódi ember” kifejezésre az egész arcot behozta, ezért a prompt a régi „cropped at the chin” mondatot használja, a végén megismételve. Ha belelóg, az Egyéni képvágással levágható. Modell kb. 94 mp/kép (8 lépés), láthatatlan baba kb. 60–75 mp.

## Hátterek
Fehér stúdió, világosszürke, világos fa, bézs vászon, fehér márvány, világos szoba, **ablak mellett, ágyon, fehér téglafal, beton, pasztell papír, gardrób, butik, park, városi utca**, saját. A beltéri és kültéri hátterek promptja kis mélységélességet (elmosott háttér) kér, így realisztikusabb és a ruha marad fókuszban. Az új hátterekhez rajzolt illusztráció tartozik; valódi példakép a nagyítóban a „Nagy felbontású példa készítése” gombbal készíthető.

## GitHub
- `README.md` (gyökér): telepítés (Node.js, Python, ComfyUI portable a Comfy-Org/ComfyUI releases oldalról, ComfyUI-GGUF, modellek táblázata linkekkel), indítás, használat, hibaelhárítás, licencek.
- `.gitignore`: a saját fotók (NYERS, VÁLOGATÁS, KÉSZ), az `app/data`, `.venv`, modellek, nagy példaképek kimaradnak.
- A ComfyUI helye: `COMFYUI_DIR` változó, vagy automatikus keresés (alkalmazás mappája, mellette, `C:\ComfyUI_windows_portable`), vagy a Modellek panel „módosít” gombja. A Modellek panel a ComfyUI-GGUF node meglétét is jelzi.
- A Real-ESRGAN modellnek is van letöltési címe (Comfy-Org/Real-ESRGAN_repackaged).

## Eredmények doboz (egyedi kép mód)
- A nagy kép alatt külön keretben; a kép fölötti **⬇ Eredmények (n)** gomb odaugrik.
- Szűrés: Mind / Végleges / Teszt / Ruhadarab; rendezés: típus szerint (csoportok, azon belül feladatonként) / legújabb / legrégebbi / nézet szerint (mentve).
- Többes kijelölés: ☐ a csempe sarkában, Ctrl+kattintás, Shift+kattintás (tartomány), feladat-fejléc ☐ (a feladat összes képe), „Mind kijelölése”.
- **💾 Mentés (n)**: 1 képnél „Mentés másként”, többnél mappaválasztó. **🗑 Törlés (n)**: stilizált megerősítő ablak bélyegképekkel, a fájlok a **Lomtárba** kerülnek (`POST /api/results/delete`; csak a data\tests és a KÉSZ mappában töröl, közös fájlt nem).
- Összehasonlításnál a „Eredeti” a találat saját forrásfotója (pl. címke-eredménynél a címkefotó).
- Javítva: a csúszkánál a böngésző a képet kezdte húzni (feltöltés-réteg jelent meg) → a képek nem húzhatók, a csúszka pointer capture-rel megy; az oldalon belüli húzás nem nyitja meg a feltöltés-réteget.
- Javítva: egyedi kép „Jó – végleges ebből” (felskálázás) leállította a szervert (`track` a deklaráció előtt) → a `timeTracker` a `runJob` elejére került.

## Terhelés-figyelő (`public/alerts.js`)
Minden másodperces mintánál ellenőriz. Ha egy szabály a megadott ideig fennáll: villogó **⚠ jelzés a fejlécben**, és egy **stilizált felugró ablak** (érték, sáv, magyarázat, tippek, megoldás gomb, Részletek, Segítő, „Némítás 1 órára”). Opcionálisan Windows-értesítést is küld, ha a lap a háttérben van.

| Szabály | Küszöb | Kitartás |
|---|---|---|
| RAM | ≥ 95% (≥ 98% kritikus) | 8 mp |
| GPU hő | ≥ 85 °C (≥ 90 °C kritikus) | 10 mp |
| CPU | ≥ 95% | 30 mp |
| VRAM (amikor a ComfyUI nem fut) | ≥ 85% | 15 mp |
| Szabad hely | < 25 GB (< 10 GB kritikus) | azonnal |

Generálás közben a teli RAM várható (a modell ~31 GB-ig tölti), ezért erről munkamenetenként csak egyszer ugrik fel ablak; a fejléc-jelzés végig látszik.

## Kimenet – platformok
| Platform | Arány | Méret | Megjegyzés |
|---|---|---|---|
| **Vinted (alap)** | 4:5 | 1600×2000 | ruha középen, körben margó → a négyzetes / álló bélyegkép sem vágja le; max. 20 kép, az 1. az egész ruha |
| Facebook Marketplace | 1:1 | 2048×2048 | max. 2048 px, max. 10 kép |
| Instagram | 4:5 | 1080×1350 | |
| Egyéni | tetszőleges | 1350–3072 | |

A Vinted pontos képarányáról nincs hivatalos adat (a források 4:5-öt, illetve négyzetes bélyegképet írnak) – ezért 4:5 + margó.
Vinted-szabály: minden fotó a saját fotód legyen; az AI-generált képek moderálási kockázatot jelentenek → maradjon valódi fotó is a képsorban.

## Munkafolyamat (egyedi kép mód)
1. **Képek betöltése** (bal oldal): elérési út, gyorsgombok (NYERS / VÁLOGATÁS / KÉSZ), feltöltés, vagy képek, illetve mappa behúzása. Az iPhone-os HEIC fotókat is kezeli.
2. **Beállítás** (jobb oldal): a kártyákon valódi példaképek mutatják az egyes lehetőségeket.
3. **Teszt kép** az aktív képből (kb. 1 MP). Középen az összehasonlító csúszkával nézheted meg.
4. Ha jó: **„✔ Jó – végleges ebből”**. Ilyenkor pontosan ugyanaz a kép készül el, felskálázva (1600 / 2048 / 3072 px).
   A **Végleges** gomb ugyanezekkel a beállításokkal feldolgozza az összes kijelölt képet.
5. **Eredmény:** `C:\Akos_uj\VINTED\KÉSZ\<forrásmappa>\<fájlnév>_<nézet>.jpg`

## Mappák
| Mappa | Tartalom |
|---|---|
| `NYERS\` | eredeti fotók (pl. `NYERS\20261212\`, 49 HEIC kép) |
| `VÁLOGATÁS\` | válogatott fotók (most üres) |
| `KÉSZ\` | a végleges, feltölthető képek |
| `app\` | az alkalmazás (leírás: `app\README.md`) |
| `app\data\` | gyorsítótár, tesztképek, feltöltések, feladatlista, ComfyUI-napló – törölhető |
| `app\public\examples\` | a beállítás-kártyák példaképei (a szürke V-nyakú pólóból) |

## Technika röviden
- **Alkalmazás:** TypeScript, Node.js 26 futtatja közvetlenül, `npm install` nem kell. A felület egyszerű HTML/JS.
- **Képkezelés (HEIC):** Python segéd (`app\tools\imgtool.py`), saját `.venv`-ben (pillow, pillow-heif).
- **ComfyUI:** a DigitalWeddingCard projekt példánya: `C:\Akos_uj\DigitalWeddingCard\ComfyUI_windows_portable`.
- **Modellek** (`ComfyUI\models\`):
  - `unet\qwen-image-edit-2511-Q4_K_M.gguf` (12,8 GB)
  - `text_encoders\qwen_2.5_vl_7b_fp8_scaled.safetensors` (9,4 GB)
  - `vae\qwen_image_vae.safetensors`
  - `loras\qwen-edit-2511-lightning-4step` és `-8step` (gyorsítók)
  - `loras\qwen-edit-2511-angles` (több nézőpont)
  - `upscale_models\RealESRGAN_x4plus` (felskálázó)
- **Workflow:** GGUF modell → Lightning LoRA (több nézetnél + nézőpont LoRA) → 4 lépéses generálás → végleges képnél Real-ESRGAN felskálázás.
- A többi nézet a már szerkesztett elölnézetből készül.

## Miért lassú a teszt? (mérve)
Egy AI-kép kb. 60–70 mp, ebből **~57 mp maga a generálás** (4 lépés × ~14 mp), ~6 mp a kép+utasítás értelmezése, a többi elhanyagolható.
Ok: a modell 20 milliárd paraméteres; a 12,8 GB-os fájlból a 8 GB-os kártyán csak ~5 GB fér el, a többi (~7,3 GB) minden lépésnél a RAM-ból jön át, és a referenciakép miatt kb. kétszer annyi képpontot dolgoz fel.
A végleges kép a tesztből azért csak pár mp, mert **nem generál újra**: a kész teszt-képet egy kicsi felskálázó (Real-ESRGAN) nagyítja fel.
Gyorsítási lehetőségek: Nunchaku FP4 (RTX 50-es kártyára, 2–3× gyorsabb lehet, külön telepítés), kisebb tömörítésű modell (Q3, gyengébb minőség), vagy ≥16 GB VRAM-os kártya.

## Mért idők (RTX 5070 Laptop, 8 GB VRAM, 31 GB RAM)
| Feladat | Idő |
|---|---|
| Teszt, 1 nézet | 55–80 mp |
| Végleges (mint a teszt + felskálázás) | ~70 mp / nézet |
| Részletgazdagabb mód (8 lépés, 1,4 MP) | ~2 perc / nézet |
| Teszt pontos felskálázása | ~6 mp / kép |
| Ruhadarab teszt (3 AI-kép + valódi fotók) | ~3,5 perc |
| Ruhadarab végleges a tesztből (4 kép) | ~30 mp |

Generálás közben a RAM ~30/31 GB-ig megy fel, ezért ilyenkor ne fusson más nagy program.

## Tanulságok, döntések
- **Prompt-sorrend:** bemutatás → vasalás → háttér → fény → térhatás → megőrzés. A láthatatlan baba csak „alakítsd át, álljon fel” megfogalmazással működik, és ruhatípus-függetlennek kell lennie (különben a farmerhez pólót talál ki).
- **Logók:** a megőrzés-mondat külön kimondja, hogy minden logó/minta a helyén és méretében marad (próbababán enélkül eltűnt).
- **Hátoldal:** a „kövesd az elölnézet stílusát” (2. referenciakép) nem működött; a hátfotót ugyanazokkal a beállításokkal, ugyanazzal a seed-del szerkesztjük.
- **Anyagminta-referencia:** a közeli fotó gyűrődéseit is átvette és elnyomta a bemutatást → alapból ki.
- **A végleges kép = a teszt képe.** A 8 lépéses, nagyobb felbontású újragenerálás egy próbán eltüntette a pólóról a logót, és kitalált egy márkacímkét. Ezért alapból a teszttel azonos módon készül a kép, és csak felskálázás követi. A 8 lépéses mód külön opció, figyelmeztetéssel.
- **Vasalás:** csak akkor működött, amikor az utasítás a prompt elejére került, és a „tartsd meg a ruhát” mondat csak a jellegre (szín, minta, logó, szabás) vonatkozik.
- **Hűség a Vinted miatt:** a prompt kéri, hogy a valódi foltok, kopások maradjanak meg, és ne kerüljön a képre kitalált címke vagy felirat.
- **A hátulnézetet az AI kitalálja,** erre az app figyelmeztet. Feltöltés előtt mindig nézd át a képeket.
- **Modelles bemutatás:** a fej szem alatt van levágva, nem azonosítható arc.
- **Letöltés:** a Hugging Face egy kapcsolaton ~2 MB/s, ezért a nagy fájlokat 8 párhuzamos szálon érdemes letölteni (`app\tools\parallel_dl.sh`).

## Nyitott lehetőségek
- Saját hátoldal-fotó felhasználása a hátulnézethez (kitalálás helyett).
- Erősebb vasalás melírozott, apró mintás anyagokon (ott maradt egy kis „gyűrt” textúra).
- A promptok finomítása: `app\src\options.ts`.
