#!/usr/bin/env python3
"""Generate the 1200x630 Open Graph / Twitter share images into src/assets/share/.

One image per practice set (named <setId>.png, from src/_data/practiceManifest.json), one per hub
(hub-<test>.png, hub-free-practice-tests.png) and a default (default.png).
The build (see src/_lib/seo.cjs) fails with a clear message if a page's image is missing, so after adding a new
practice set to practiceManifest.json run:

    python3 scripts/make-share-images.py          # needs Pillow (pip install pillow)

Brand look: navy #14213D, yellow #FFC83D, "Cognita Kids" wordmark. No publisher logos, only the test names as text.
Fonts: Inter (SIL OFL), looked up in common system locations; set SHARE_FONT_DIR to point at a folder with
Inter-ExtraBold.otf/ttf and Inter-SemiBold.otf/ttf (or Inter-Bold / Inter-Regular).
"""
import json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src' / 'assets' / 'share'
W, H = 1200, 630
NAVY, YELLOW, WHITE, SOFT = (20, 33, 61), (255, 200, 61), (255, 255, 255), (200, 210, 230)

FONT_DIRS = [os.environ.get('SHARE_FONT_DIR'), '/usr/share/fonts/opentype/inter', '/usr/share/fonts/truetype/inter',
             '/usr/share/fonts/truetype/dejavu', '/Library/Fonts', str(Path.home() / 'Library/Fonts'), 'C:/Windows/Fonts']

def font(names, size):
    for d in FONT_DIRS:
        if not d:
            continue
        for n in names:
            p = Path(d) / n
            if p.exists():
                return ImageFont.truetype(str(p), size)
    sys.exit(f'No font found for {names}. Set SHARE_FONT_DIR to a folder containing Inter.')

BOLD = ['Inter-ExtraBold.otf', 'Inter-ExtraBold.ttf', 'Inter-Bold.otf', 'Inter-Bold.ttf', 'DejaVuSans-Bold.ttf']
SEMI = ['Inter-SemiBold.otf', 'Inter-SemiBold.ttf', 'Inter-Medium.otf', 'Inter-Regular.otf', 'DejaVuSans.ttf']

def wrap(draw, text, f, maxw):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=f) <= maxw:
            cur = t
        else:
            lines.append(cur); cur = w
    lines.append(cur)
    return lines

def star(d, cx, cy, r, fill):
    import math
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.42
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=fill)

def render(headline, sub, path, tag=None):
    im = Image.new('RGB', (W, H), NAVY)
    d = ImageDraw.Draw(im)
    # yellow bar on the left edge and a soft corner shape
    d.rectangle([0, 0, 18, H], fill=YELLOW)
    d.ellipse([W - 330, H - 330, W + 150, H + 150], fill=(31, 48, 86))
    # wordmark: star badge + "Cognita Kids"
    d.rounded_rectangle([70, 54, 134, 118], radius=18, fill=NAVY, outline=YELLOW, width=4)
    star(d, 102, 87, 22, YELLOW)
    d.text((152, 86), 'Cognita Kids', font=font(BOLD, 40), fill=WHITE, anchor='lm')
    # headline, shrinking until it fits in 4 lines max
    size = 84
    while True:
        f = font(BOLD, size)
        lines = wrap(d, headline, f, W - 160)
        if len(lines) <= 3 or size <= 52:
            break
        size -= 4
    lh = int(size * 1.14)
    y = 190
    for ln in lines:
        d.text((70, y), ln, font=f, fill=WHITE)
        y += lh
    y += 14
    d.rounded_rectangle([70, y, 70 + 150, y + 8], radius=4, fill=YELLOW)
    y += 36
    fs = font(SEMI, 38)
    for ln in wrap(d, sub, fs, W - 160):
        d.text((70, y), ln, font=fs, fill=YELLOW)
        y += 52
    d.text((70, H - 52), tag or 'Original practice questions. Independent of the test publishers.', font=font(SEMI, 24), fill=SOFT, anchor='lm')
    # palette-quantise: flat colours + antialiased text compress to a small PNG
    im.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(path, optimize=True)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ROOT / 'src/_data/practiceManifest.json').read_text())
    tests = json.loads((ROOT / 'src/_data/practiceTests.json').read_text())
    made = []
    for test, sets in manifest.items():
        code = tests[test]['code'] if test in tests else {'cogat': 'CogAT'}[test]  # CogAT is not in practiceTests.json; its page copy is inline
        for key, m in sets.items():
            render(f"Free {m['gradeLabel']} {code} Practice Questions",
                   f"{m['itemCount']} questions \u00b7 answers explained \u00b7 no sign-up", OUT / f"{m['setId']}.png")
            made.append(f"{m['setId']}.png")
        n = len(sets)
        render(f'Free {code} Practice Questions', f'Grades K to 8 \u00b7 {n} levels \u00b7 no sign-up', OUT / f'hub-{test}.png')
        made.append(f'hub-{test}.png')
    render('Free Practice Tests for Kids', 'CogAT, NNAT and OLSAT style \u00b7 Grades K to 8',
           OUT / 'hub-free-practice-tests.png', 'Original practice questions. Independent of the test publishers.')
    render('Practice that builds confidence', 'Gifted and talented test prep for kids \u00b7 free practice \u00b7 printables',
           OUT / 'default.png')
    made += ['hub-free-practice-tests.png', 'default.png']
    print(f'wrote {len(made)} images to {OUT}')

if __name__ == '__main__':
    main()
