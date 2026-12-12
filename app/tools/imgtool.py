"""Képsegéd az alkalmazáshoz (HEIC is).

Használat:
  imgtool.py convert <forrás> <cél.jpg|png> [max_oldal] [minőség]
      Beolvas (HEIC/JPG/PNG/WEBP), EXIF szerint elforgat, max_oldal-ra kicsinyít
      (0 = eredeti méret), és elmenti. Kiírja: OK <szél> <mag>
  imgtool.py info <forrás>
      Kiírja: <szél> <mag> (elforgatás után)
  imgtool.py sheet <cél.jpg> <oszlop> <cella> <kép1> <kép2> ...
      Kontaktlap (ellenőrzéshez).
"""
import sys

import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()


def load(path):
    im = Image.open(path)
    im = ImageOps.exif_transpose(im)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    return im


def convert(src, dst, max_side=0, quality=92):
    im = load(src)
    if max_side and max(im.size) > max_side:
        im.thumbnail((max_side, max_side), Image.LANCZOS)
    if dst.lower().endswith((".jpg", ".jpeg")):
        if im.mode == "RGBA":
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.split()[3])
            im = bg
        im.save(dst, "JPEG", quality=quality, optimize=True)
    else:
        im.save(dst)
    print("OK", im.size[0], im.size[1])


def enhance(src, dst, w, h, quality=93):
    """AI nélküli javítás valódi fotókhoz (címke, hiba, eredeti): enyhe fehéregyensúly,
    kontraszt és élesítés, majd a kért képarányra igazítás. Ha az arány alig tér el, középre
    vág; különben nem vág le semmit, hanem a kép elmosott, sötétített változatával tölti ki a szélét."""
    from PIL import ImageEnhance, ImageFilter, ImageStat
    im = load(src).convert("RGB")
    # fehéregyensúly (szürke-világ, csak félerősséggel, hogy ne torzítson)
    r, g, b = ImageStat.Stat(im).mean
    avg = (r + g + b) / 3
    gains = [1 + 0.5 * (avg / max(c, 1) - 1) for c in (r, g, b)]
    im = Image.merge("RGB", [ch.point(lambda v, k=k: min(255, int(v * k))) for ch, k in zip(im.split(), gains)])
    im = ImageOps.autocontrast(im, cutoff=0.5)
    im = ImageEnhance.Brightness(im).enhance(1.03)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=3))
    sw, sh = im.size
    target = w / h
    if abs(sw / sh - target) / target < 0.04:
        if sw / sh > target:
            nw = int(sh * target); im = im.crop(((sw - nw) // 2, 0, (sw - nw) // 2 + nw, sh))
        else:
            nh = int(sw / target); im = im.crop((0, (sh - nh) // 2, sw, (sh - nh) // 2 + nh))
        im = im.resize((w, h), Image.LANCZOS)
    else:
        bg = ImageOps.fit(im, (w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(40))
        bg = ImageEnhance.Brightness(bg).enhance(0.75)
        fg = im.copy(); fg.thumbnail((w, h), Image.LANCZOS)
        bg.paste(fg, ((w - fg.size[0]) // 2, (h - fg.size[1]) // 2))
        im = bg
    im.save(dst, "JPEG", quality=quality, optimize=True)
    print("OK", w, h)


def sheet(dst, cols, cell, paths):
    rows = (len(paths) + cols - 1) // cols
    out = Image.new("RGB", (cols * cell, rows * cell), (40, 40, 40))
    for i, p in enumerate(paths):
        im = load(p).convert("RGB")
        im.thumbnail((cell - 4, cell - 4))
        x = (i % cols) * cell + (cell - im.size[0]) // 2
        y = (i // cols) * cell + (cell - im.size[1]) // 2
        out.paste(im, (x, y))
    out.save(dst, quality=85)
    print("OK", out.size[0], out.size[1])


def analyze(src):
    """Egyszerű mérés a segítőnek: a kép közepe ≈ a ruha, a széle ≈ a háttér. JSON-t ír ki."""
    import json
    from PIL import ImageStat
    im = load(src).convert("RGB")
    im.thumbnail((400, 400))
    w, h = im.size
    center = im.crop((int(w * .3), int(h * .3), int(w * .7), int(h * .7)))
    bw, bh = max(1, int(w * .08)), max(1, int(h * .08))
    ring = [im.crop((0, 0, w, bh)), im.crop((0, h - bh, w, h)), im.crop((0, 0, bw, h)), im.crop((w - bw, 0, w, h))]

    def lum(part):
        st = ImageStat.Stat(part.convert("L"))
        return st.mean[0], st.stddev[0]

    def sat(part):
        return ImageStat.Stat(part.convert("HSV")).mean[1]

    gl, gstd = lum(center)
    bl = sum(lum(r)[0] for r in ring) / 4
    bstd = sum(lum(r)[1] for r in ring) / 4
    al, _ = lum(im)
    rgb = ImageStat.Stat(center).mean
    print(json.dumps({
        "brightness": round(al), "garmentLum": round(gl), "garmentStd": round(gstd), "bgLum": round(bl), "bgStd": round(bstd),
        "garmentSat": round(sat(center)), "bgSat": round(sum(sat(r) for r in ring) / 4),
        "garmentRgb": [round(x) for x in rgb], "contrast": round(abs(gl - bl)),
    }))


if __name__ == "__main__":
    a = sys.argv[1:]
    try:
        if a[0] == "convert":
            convert(a[1], a[2], int(a[3]) if len(a) > 3 else 0, int(a[4]) if len(a) > 4 else 92)
        elif a[0] == "enhance":
            enhance(a[1], a[2], int(a[3]), int(a[4]), int(a[5]) if len(a) > 5 else 93)
        elif a[0] == "info":
            im = load(a[1])
            print(im.size[0], im.size[1])
        elif a[0] == "analyze":
            analyze(a[1])
        elif a[0] == "sheet":
            sheet(a[1], int(a[2]), int(a[3]), a[4:])
        else:
            raise SystemExit("ismeretlen parancs")
    except Exception as e:  # az alkalmazás a kimenetből olvassa a hibát
        print("ERR", e)
        sys.exit(1)
