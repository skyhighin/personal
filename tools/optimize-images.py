#!/usr/bin/env python3
"""把站点的图片压小：壁纸、hero 背景、头像转 WebP，足迹照片生成缩略图。

需要 Pillow（`pip install Pillow`）。原图默认保留，加 `--replace` 才把原文件删掉。

用法
----
    python tools/optimize-images.py                 # 处理全部
    python tools/optimize-images.py --thumbs        # 只生成足迹缩略图
    python tools/optimize-images.py --heroes --max-width 1920
    python tools/optimize-images.py --replace       # 转完删掉原文件（确认无误后再用）
    python tools/optimize-images.py --dry-run       # 只报告，不写文件

分组
----
    --wallpapers   全站固定壁纸 home-lower-light/dark.png
    --heroes       首页与子页 hero 轮播背景 home-01..08
    --avatar       导航头像
    --thumbs       足迹相册缩略图（写到 assets/photos/<城市>/thumbs/<名字>.webp）

约定
----
    - 缩略图路径是可推导的：assets/photos/<城市>/<名字>.<ext>
      → assets/photos/<城市>/thumbs/<名字>.webp
      travel.js 会按这个规则自动找，找不到才回落到原图。
    - 新增照片后重跑 --thumbs 即可，已存在且不比原图旧的缩略图会跳过。
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    print('需要 Pillow：pip install Pillow')
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[1]

# 各分组的目标最长边与质量
WALLPAPER_WIDTH = 2400
WALLPAPER_QUALITY = 82
HERO_WIDTH = 2400
HERO_QUALITY = 80
AVATAR_SIZE = 128
AVATAR_QUALITY = 86
THUMB_WIDTH = 320
THUMB_QUALITY = 76


def human(size: int) -> str:
    if size >= 1024 * 1024:
        return f'{size / 1024 / 1024:.2f} MB'
    return f'{size / 1024:.0f} KB'


def load(path: Path) -> Image.Image:
    image = Image.open(path)
    image = ImageOps.exif_transpose(image)  # 按 EXIF 摆正，免得缩略图躺着
    if image.mode in ('P', 'LA'):
        image = image.convert('RGBA' if 'transparency' in image.info else 'RGB')
    return image


def has_alpha(image: Image.Image) -> bool:
    return image.mode in ('RGBA', 'LA') or (image.mode == 'P' and 'transparency' in image.info)


def save_webp(image: Image.Image, target: Path, quality: int, max_width: int | None) -> int:
    if max_width and image.width > max_width:
        height = round(image.height * max_width / image.width)
        image = image.resize((max_width, height), Image.Resampling.LANCZOS)
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, 'WEBP', quality=quality, method=5)
    return target.stat().st_size


def convert(source: Path, target: Path, quality: int, max_width: int | None,
            dry_run: bool, report: list, label: str) -> None:
    if not source.exists():
        print(f'  跳过（找不到）：{source.relative_to(ROOT)}')
        return
    before = source.stat().st_size
    if dry_run:
        print(f'  [预演] {label}: {source.name} → {target.name}（原 {human(before)}）')
        return
    try:
        image = load(source)
        after = save_webp(image, target, quality, max_width)
    except Exception as exc:
        print(f'  失败：{source.name} —— {exc}')
        return
    ratio = after / before if before else 0
    print(f'  {label}: {source.name} → {target.name}  {human(before)} → {human(after)}  ({ratio:.0%})')
    report.append({
        'from': str(source.relative_to(ROOT)).replace('\\', '/'),
        'to': str(target.relative_to(ROOT)).replace('\\', '/'),
        'before': before, 'after': after,
    })


def do_wallpapers(args, report) -> None:
    print('固定壁纸：')
    for name in ('home-lower-light.png', 'home-lower-dark.png'):
        source = ROOT / 'assets' / 'backgrounds' / name
        convert(source, source.with_suffix('.webp'), WALLPAPER_QUALITY,
                args.max_width or WALLPAPER_WIDTH, args.dry_run, report, '壁纸')
        if args.replace and source.exists() and not args.dry_run:
            source.unlink()


def do_heroes(args, report) -> None:
    print('hero 背景：')
    folder = ROOT / 'assets' / 'backgrounds'
    for source in sorted(folder.glob('home-0*')):
        if source.suffix.lower() not in ('.jpg', '.jpeg', '.png'):
            continue
        convert(source, source.with_suffix('.webp'), HERO_QUALITY,
                args.max_width or HERO_WIDTH, args.dry_run, report, 'hero')
        if args.replace and source.exists() and not args.dry_run:
            source.unlink()


def do_avatar(args, report) -> None:
    print('导航头像：')
    folder = ROOT / 'assets' / 'profile'
    for source in sorted(folder.iterdir()):
        if source.suffix.lower() not in ('.jpg', '.jpeg', '.png'):
            continue
        convert(source, source.with_suffix('.webp'), AVATAR_QUALITY,
                AVATAR_SIZE, args.dry_run, report, '头像')
        if args.replace and source.exists() and not args.dry_run:
            source.unlink()


def do_thumbs(args, report) -> None:
    print('足迹相册缩略图：')
    root = ROOT / 'assets' / 'photos'
    if not root.is_dir():
        print('  找不到 assets/photos')
        return
    made = skipped = failed = 0
    total_before = total_after = 0
    for source in sorted(root.rglob('*')):
        if not source.is_file():
            continue
        if source.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp'):
            continue
        if source.parent.name == 'thumbs':
            continue
        target = source.parent / 'thumbs' / (source.stem + '.webp')
        if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
            skipped += 1
            continue
        before = source.stat().st_size
        if args.dry_run:
            made += 1
            continue
        try:
            image = load(source)
            after = save_webp(image, target, THUMB_QUALITY, THUMB_WIDTH)
        except Exception as exc:
            print(f'  失败：{source.relative_to(ROOT)} —— {exc}')
            failed += 1
            continue
        made += 1
        total_before += before
        total_after += after
    print(f'  生成 {made} 张，跳过 {skipped} 张（已是最新），失败 {failed} 张')
    if made and not args.dry_run:
        print(f'  原图合计 {human(total_before)} → 缩略图合计 {human(total_after)}')


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

    parser = argparse.ArgumentParser(description='压缩站点图片（Pillow）')
    parser.add_argument('--wallpapers', action='store_true')
    parser.add_argument('--heroes', action='store_true')
    parser.add_argument('--avatar', action='store_true')
    parser.add_argument('--thumbs', action='store_true')
    parser.add_argument('--max-width', type=int, default=0, help='覆盖默认最长边')
    parser.add_argument('--replace', action='store_true', help='转完删掉原文件')
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--manifest', default='', help='把对照表写成 JSON')
    args = parser.parse_args()

    selected = args.wallpapers or args.heroes or args.avatar or args.thumbs
    if not selected:
        args.wallpapers = args.heroes = args.avatar = args.thumbs = True

    started = time.time()
    report: list = []
    if args.wallpapers:
        do_wallpapers(args, report)
    if args.heroes:
        do_heroes(args, report)
    if args.avatar:
        do_avatar(args, report)
    if args.thumbs:
        do_thumbs(args, report)

    if report:
        before = sum(item['before'] for item in report)
        after = sum(item['after'] for item in report)
        print(f'\n合计 {len(report)} 个文件：{human(before)} → {human(after)}（省 {human(before - after)}）')
    if args.manifest and report:
        Path(args.manifest).write_text(
            json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
        print('对照表已写入', args.manifest)
    print(f'用时 {time.time() - started:.1f}s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
