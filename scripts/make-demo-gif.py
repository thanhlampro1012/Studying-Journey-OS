"""Ghép các cảnh do scripts/record-demo.mjs chụp thành ảnh GIF cho README.

Chạy (PowerShell):  python scripts/make-demo-gif.py <thư mục cảnh> docs/media/demo.gif
Cần Pillow (`pip install pillow`). Đây là công cụ làm tài liệu, không phải thư viện của app.

- Thu nhỏ 1280x800 -> 960x600 cho file nhẹ mà chữ vẫn đọc được.
- Một bảng màu chung cho mọi cảnh (lấy mẫu từ tất cả cảnh) -> màu ổn định, không nhấp nháy giữa các cảnh.
- Mỗi lần chuyển cảnh có 3 khung hòa trộn ngắn (~180 ms) cho mượt.
"""
import json
import pathlib
import sys

from PIL import Image

WIDTH, HEIGHT = 960, 600
FADE_STEPS = 3
FADE_MS = 60


def main(src: str, dest: str) -> None:
    folder = pathlib.Path(src)
    scenes = json.loads((folder / 'frames.json').read_text(encoding='utf-8'))
    shots = [Image.open(folder / s['file']).convert('RGB').resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS) for s in scenes]

    # Bảng màu chung: ghép các cảnh thành một ảnh lớn rồi lượng tử hóa 1 lần
    sheet = Image.new('RGB', (WIDTH, HEIGHT * len(shots)))
    for i, im in enumerate(shots):
        sheet.paste(im, (0, HEIGHT * i))
    palette = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT)

    frames: list[Image.Image] = []
    durations: list[int] = []
    for i, (im, scene) in enumerate(zip(shots, scenes)):
        if i > 0:
            for step in range(1, FADE_STEPS + 1):
                mix = Image.blend(shots[i - 1], im, step / (FADE_STEPS + 1))
                frames.append(mix.quantize(palette=palette, dither=Image.Dither.NONE))
                durations.append(FADE_MS)
        frames.append(im.quantize(palette=palette, dither=Image.Dither.NONE))
        durations.append(int(scene['ms']))

    out = pathlib.Path(dest)
    out.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True, disposal=1)
    total = sum(durations) / 1000
    print(f'{out} · {len(scenes)} cảnh · {total:.1f} giây · {out.stat().st_size / 1024 / 1024:.2f} MB')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Cách dùng: python scripts/make-demo-gif.py <thư mục cảnh> <file .gif>')
    main(sys.argv[1], sys.argv[2])
