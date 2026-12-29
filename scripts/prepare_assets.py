#!/usr/bin/env python3
"""Prepare the bundled, offline catalog. Only run when explicitly updating assets."""
from __future__ import annotations

import argparse
import base64
import concurrent.futures
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache'
PUBLIC = ROOT / 'public'
DATA = PUBLIC / 'data'
ART = PUBLIC / 'art'
HIRES = CACHE / 'hires'
ANCHORS = ['1f431', '1f525', '1f60d', '1f451', '1f951', '1f438', '1f47b', '1f308']
POPULAR = ['1f431', '1f525', '1f60d', '1f451', '1f951', '1f438', '1f47b', '1f308', '1f353', '1f355', '1f436', '2b50', '1f600', '2764-fe0f', '1f43b', '1f435', '1f680', '2615', '1f98b', '1f480', '2728', '26a1', '2600-fe0f', '1f319', '1f984', '1f981', '1f42f', '1f419', '1f34e', '1f370', '1f382', '1f48e', '1f52e', '1f33b', '1f339', '1f337', '1f335', '1f34d', '1f95e', '1f369', '1f36d', '1f363', '1f354', '1f32e', '1f9c0', '1f37f', '1f9cb', '1f31f', '1f30d', '1f4a9', '1f47d', '1f916', '1f921', '1f60e', '1f970', '1f973', '1f602', '1f62d', '1f914', '1f92e', '1f92f', '1f92b', '1f92a', '1f608', '1f9e1', '1f49a', '1f499', '1f49c', '1f90d', '1f5a4', '1f4a5', '1f4af', '1f389', '1f388', '1f381', '1f3ae', '1f3a8', '1f3b5', '1f4a1', '1f4f7', '1f4bb', '1f6f8', '1f6a8', '1f697', '1f334', '1f333', '1f30a', '1f32a-fe0f', '1f40d', '1f422', '1f427', '1f988', '1f989', '1f999', '1f99d', '1f98a', '1f430', '1f437', '1f42d', '1f428', '1f43c', '1f414', '1f41d', '1f41e', '1f40c', '1f577-fe0f', '1f41a', '1f408', '1f40e', '1f98c', '1f9a5', '1f994', '1f987', '1f54a-fe0f', '1f426', '1f99e', '1f980', '1f9aa', '1f982', '1fab8', '1f9a9', '1f9a4', '1f9a3', '1f9b8', '1f9b9', '1f9d9', '1f9d1-200d-1f680', '1f9d1-200d-1f3a8', '1f9d1-200d-1f4bb', '1f9d1-200d-1f373', '1f9d1-200d-1f52c', '1f3c6', '1f3c0', '26bd', '1f3af', '1f3b2', '1f3b0', '1f3b1', '1f3b3', '1f3a7', '1f3b8', '1f3b9', '1f3ba', '1f3bb', '1f3b7', '1f3b6', '1f3b4', '1f3b5', '1f3b7', '1f3a4', '1f3a5', '1f4fa', '1f4f1', '1f4de', '1f50c', '1f50b', '1f4be', '1f4bf', '1f4da', '1f4d6', '1f4d3', '1f4d5', '1f4d7', '1f4d8', '1f4d9', '1f4d2', '1f4d4', '1f4c8', '1f4c9', '1f4ca', '1f4e6', '1f4e7', '1f4e8', '1f4e9', '1f4ea', '1f4eb', '1f4ec', '1f4ed', '1f4ee', '1f4ef', '1f4f0', '1f4f1', '1f4f2', '1f4f3', '1f4f4', '1f4f5', '1f4f6', '1f4f7', '1f4f8', '1f4f9', '1f4fa', '1f4fb', '1f4fc', '1f4fd', '1f4fe', '1f4ff', '1f500', '1f501', '1f502', '1f503', '1f504', '1f505', '1f506', '1f507', '1f508', '1f509', '1f50a', '1f50b', '1f50c', '1f50d', '1f50e', '1f50f', '1f510', '1f511', '1f512', '1f513', '1f514', '1f515', '1f516', '1f517', '1f518', '1f519', '1f51a', '1f51b', '1f51c', '1f51d', '1f51e', '1f51f', '1f520', '1f521', '1f522', '1f523', '1f524', '1f525', '1f526', '1f527', '1f528', '1f529', '1f52a', '1f52b', '1f52c', '1f52d', '1f52e', '1f52f', '1f530', '1f531', '1f532', '1f533', '1f534', '1f535', '1f536', '1f537', '1f538', '1f539', '1f53a', '1f53b', '1f53c', '1f53d', '1f53e', '1f53f', '1f540', '1f541', '1f542', '1f543', '1f544', '1f545', '1f546', '1f547', '1f548', '1f549', '1f54a', '1f54b', '1f54c', '1f54d', '1f54e', '1f54f', '1f550']
# The curated order is also used for the first screen of the emoji library.
POPULAR = list(dict.fromkeys(POPULAR))[:120]


def normalize(value):
    return value.lower().replace('-fe0f', '').replace('fe0f-', '')


def get_json(path):
    return json.loads(path.read_text())


def api(path):
    url = 'https://api.github.com/repos/' + path
    headers = {'User-Agent': 'EmojiKitchenStudio/1.0', 'Accept': 'application/vnd.github.raw+json'}
    token = os.environ.get('GH_TOKEN')
    if token:
        headers['Authorization'] = 'Bearer ' + token
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code in (404, 422):
                return None
            if error.code == 403:
                time.sleep(2 + attempt * 3)
            elif attempt == 2:
                raise
        except (TimeoutError, OSError):
            if attempt == 2:
                raise
            time.sleep(attempt + 1)
    return None


def key(a, b):
    return '|'.join(sorted([a, b]))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--all', action='store_true', help='Download all original Google combinations (large; optional).')
    parser.add_argument('--art-only', action='store_true', help='Skip high-resolution base emoji downloads.')
    args = parser.parse_args()
    for folder in [CACHE, DATA, ART, HIRES / 'apple', HIRES / 'google']:
        folder.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ROOT / 'Gboard/emoji_metadata.json.zip') as archive:
        metadata = json.loads(archive.read(archive.namelist()[0]))
    kitchen = metadata['data']
    pairs = {}
    for a, entry in kitchen.items():
        for b, variants in entry['combinations'].items():
            latest = next((v for v in variants if v.get('isLatest')), variants[0] if variants else None)
            if latest:
                pairs[key(a, b)] = latest
    print(f'Catálogo: {len(kitchen)} emojis de Google; {len(pairs)} combinaciones únicas.', flush=True)

    # The small, curated offline set prioritizes the most useful Gboard anchors.
    selected = set()
    if args.all:
        selected = set(pairs)
    else:
        for a in ANCHORS:
            for b in kitchen.get(a, {}).get('combinations', {}):
                if key(a, b) in pairs:
                    selected.add(key(a, b))
        for a in POPULAR[:45]:
            for b in POPULAR[:45]:
                if key(a, b) in pairs:
                    selected.add(key(a, b))
        # Explicit combinations for the inspiration cards and common multi-emoji recipes.
        for a, b in [('1f431','1f451'),('1f431','1f308'),('1f951','2764-fe0f'),('1f438','2615'),('1f47b','1f525'),('1f43b','1f353'),('1f436','1f525'),('1f355','1f525'),('1f480','2764-fe0f'),('1f600','2b50'),('1f431','1f353'),('1f431','1f680'),('1f431','1f98b'),('1f431','1f382'),('1f431','1f48b'),('1f431','1f48e'),('1f431','1f52e')]:
            if key(a,b) in pairs:
                selected.add(key(a,b))

    def download_art(pair):
        a, b = pair.split('|')
        target = ART / (a + '_' + b + '.png')
        if target.exists() or target.with_suffix('.webp').exists():
            return pair
        combo = pairs[pair]
        path = combo['gStaticUrl'].split('/emojikitchen/')[-1]
        # The archive stores the same Google artwork without the date folder.
        parts = path.split('/')
        official = f'iebb/emoji-kitchen-ext/contents/official/{parts[1]}/{parts[2]}'
        data = None
        if args.all:
            try:
                request = urllib.request.Request(combo['gStaticUrl'], headers={'User-Agent': 'EmojiKitchenStudio/1.0'})
                with urllib.request.urlopen(request, timeout=20) as response:
                    data = response.read()
            except (OSError, urllib.error.URLError):
                pass
        if not data or not data.startswith(b'\x89PNG'):
            data = api(official)
        if not data or not data.startswith(b'\x89PNG'):
            # The canonical mirror is sorted lexicographically and lossless WebP.
            data = api(f'KnlnKS/emoji-kitchen/contents/combos/{a}/{b}.webp?ref=artwork')
            if data and data.startswith(b'RIFF'):
                target = ART / (a + '_' + b + '.webp')
        if data and (data.startswith(b'\x89PNG') or data.startswith(b'RIFF')):
            target.write_bytes(data)
            return pair
        return None

    print(f'Descargando {len(selected)} originales locales…', flush=True)
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as executor:
        for result in executor.map(download_art, sorted(selected)):
            if result:
                done += 1
            if done and done % 200 == 0:
                print(f'  {done}/{len(selected)}', flush=True)
    print(f'  {done} originales disponibles.', flush=True)

    def download_hires(item):
        code, style = item
        filename = HIRES / style / (code + '.png')
        if filename.exists():
            return True
        folder = 'img-apple-160' if style == 'apple' else 'img-google-136'
        data = api(f'iamcal/emoji-data/contents/{folder}/{code}.png')
        if not data or not data.startswith(b'\x89PNG'):
            alt = code.replace('-fe0f', '')
            if alt != code:
                data = api(f'iamcal/emoji-data/contents/{folder}/{alt}.png')
        if data and data.startswith(b'\x89PNG'):
            filename.write_bytes(data)
            return True
        return False

    if not args.art_only:
        hires = [(code, style) for code in dict.fromkeys([*kitchen, *POPULAR]) for style in ['apple', 'google']]
        print(f'Descargando {len(hires)} emojis de alta resolución…', flush=True)
        with concurrent.futures.ThreadPoolExecutor(max_workers=16) as executor:
            count = sum(bool(x) for x in executor.map(download_hires, hires))
        print(f'  {count} emojis de alta resolución disponibles.', flush=True)

    # The frontend reads only this compact, public index; no runtime network calls.
    manifest = sorted(p.name for p in ART.iterdir() if p.suffix in ('.png', '.webp'))
    # Store only the fields actually used by the app; the ZIP remains the source of truth.
    compact = {}
    for code, entry in kitchen.items():
        compact[code] = {k: entry.get(k) for k in ['emoji', 'alt', 'keywords', 'category', 'gBoardOrder']}
    (CACHE / 'kitchen.json').write_text(json.dumps({'emoji': compact, 'pairs': sorted(pairs), 'art': manifest, 'popular': POPULAR}, ensure_ascii=False, separators=(',', ':')))
    print(f'Índice guardado: {len(manifest)} originales, {len(pairs)} combinaciones.', flush=True)


if __name__ == '__main__':
    main()
