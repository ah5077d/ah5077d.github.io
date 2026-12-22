#!/usr/bin/env python3
"""image 가 없는 글에 커버 이미지를 자동으로 만든다 (배포 빌드 직전에 실행).

- 커버 큰 글씨: 머리말의 `cover:` 값, 없으면 글 제목
- 아래 줄: `$ cat <첫 카테고리>/<두 번째 카테고리>`
- 만든 이미지는 assets/img/posts/auto/<슬러그>.png, 머리말에 image 를 넣는다 (빌드용 작업 사본에만)
"""
import glob
import os
import re
import sys

import yaml
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets/img/posts/auto")
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
CJK_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"   # index 1 = KR

BG, GRID, FG = (13, 17, 23), (33, 38, 45), (230, 237, 243)
CAT = {  # 카테고리 → (영문 라벨, 포인트 색)
    "설계": ("design", (47, 129, 247)),
    "트러블슈팅": ("troubleshooting", (248, 81, 73)),
    "인프라": ("infra", (63, 185, 80)),
    "공부": ("study", (163, 113, 247)),
}
DEFAULT = ("post", (255, 166, 87))
W, H, SAFE = 1200, 630, 640   # 목록 카드에서 양옆이 잘려도 보이도록 가운데 640px 안에 배치


def font_for(text, size, bold=True):
    if text.isascii():
        return ImageFont.truetype(MONO_B if bold else MONO, size)
    return ImageFont.truetype(CJK_B, size, index=1)


def wrap(draw, text, font, width):
    lines, cur = [], ""
    for ch in text:
        if draw.textlength(cur + ch, font=font) > width and cur:
            if " " in cur.strip():
                head, tail = cur.rstrip().rsplit(" ", 1)
                lines.append(head)
                cur = tail + ch
            else:
                lines.append(cur)
                cur = ch
        else:
            cur += ch
    lines.append(cur)
    return [l.strip() for l in lines if l.strip()]


def render(path, hero, label, color):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    for x in range(30, W, 30):
        for y in range(30, H, 30):
            d.point((x, y), fill=GRID)

    size = 64
    while True:
        f = font_for(hero, size)
        lines = wrap(d, hero, f, SAFE)
        if len(lines) <= 2 or size <= 34:
            break
        size -= 4
    lines = lines[:2]
    lh = int(size * 1.35)
    top = H // 2 - (lh * len(lines)) // 2 - 10
    d.rectangle([W // 2 - 30, top - 44, W // 2 + 30, top - 38], fill=color)
    for i, ln in enumerate(lines):
        d.text((W // 2, top + i * lh + lh // 2), ln, font=f, fill=FG, anchor="mm")
    d.text((W // 2, top + len(lines) * lh + 36), "$ cat " + label,
           font=ImageFont.truetype(MONO, 26), fill=color, anchor="mm")
    im.save(path)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    made = 0
    for post in sorted(glob.glob(os.path.join(ROOT, "_posts", "*.md"))):
        text = open(post, encoding="utf-8").read()
        m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
        if not m:
            continue
        fm = yaml.safe_load(m.group(1)) or {}
        if fm.get("image"):
            continue
        cats = fm.get("categories") or []
        if isinstance(cats, str):
            cats = cats.split()
        name, color = CAT.get(cats[0], DEFAULT) if cats else DEFAULT
        label = name + ("/" + str(cats[1]).lower() if len(cats) > 1 else "")
        hero = str(fm.get("cover") or fm.get("title") or "")
        slug = re.sub(r"^\d{4}-\d{2}-\d{2}-", "", os.path.basename(post))[:-3]
        render(os.path.join(OUT_DIR, slug + ".png"), hero, label, color)

        alt = str(fm.get("title", "")).replace('"', "'")
        insert = f'image:\n  path: /assets/img/posts/auto/{slug}.png\n  alt: "{alt}"\n'
        new = text[: m.end(1)] + "\n" + insert.rstrip("\n") + text[m.end(1):]
        open(post, "w", encoding="utf-8").write(new)
        made += 1
        print(f"cover: {slug}")
    print(f"{made} cover(s) generated")


if __name__ == "__main__":
    sys.exit(main())
