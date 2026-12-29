#!/usr/bin/env python3
"""Build the compact, standalone web catalog from the repository metadata.

Run from anywhere with:
    python3 WebPreview/generate_data.py

The generated data.js is intentionally compact: each combination stores its
actual left/right codepoints and the three URL components. The browser derives
emoji strings and the original gStatic URL at runtime. No network metadata or
third-party Python packages are required.
"""

from __future__ import annotations

import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "Gboard" / "EmojiData"
EMOJI_LIST = ROOT / "Gboard" / "EmojiList.swift"
OUTPUT = Path(__file__).resolve().with_name("data.js")
URL_PATTERN = re.compile(
    r"^https://www\.gstatic\.com/android/keyboard/emojikitchen/"
    r"(\d+)/u([^/]+)/u\2_u([^/]+)\.png$"
)


def codepoint(emoji: str) -> str:
    return "-".join(format(ord(character), "x") for character in emoji)


def normalized(value: str) -> str:
    return "-".join(
        part
        for part in value.lower().split("-")
        if part and part != "fe0f"
    )


def base_emojis() -> list[tuple[str, str]]:
    """Return (emoji, source category) pairs in EmojiList order."""
    source = EMOJI_LIST.read_text(encoding="utf-8")
    result: list[tuple[str, str]] = []
    pattern = re.compile(r"static let (\w+): \[String\] = \[\n(.*?)\n    \]", re.S)
    for match in pattern.finditer(source):
        category = match.group(1)
        tokens = re.findall(r'^\s*("(?:\\.|[^"\\])*"),', match.group(2), re.M)
        result.extend((json.loads(token), category) for token in tokens)
    if not result:
        raise RuntimeError(f"No base emojis found in {EMOJI_LIST}")
    return result


def load_metadata() -> tuple[dict[str, dict], dict[str, dict]]:
    exact: dict[str, dict] = {}
    normalized_map: dict[str, dict] = {}
    for path in DATA_DIR.glob("*.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        exact_code = data.get("emojiCodepoint") or path.stem
        exact[exact_code.lower()] = data
        normalized_map.setdefault(normalized(exact_code), data)
    return exact, normalized_map


def base_rows(
    bases: list[tuple[str, str]],
    exact: dict[str, dict],
    normalized_map: dict[str, dict],
) -> list[dict]:
    rows = []
    for emoji, source_category in bases:
        exact_code = codepoint(emoji)
        data = exact.get(exact_code.lower()) or normalized_map.get(normalized(exact_code), {})
        rows.append(
            {
                "c": emoji,
                "k": data.get("category") or source_category,
                "w": data.get("keywords") or [],
                "a": data.get("alt") or (data.get("keywords") or [""])[0],
            }
        )
    return rows


def combination_rows() -> list[list[str]]:
    rows: list[list[str]] = []
    seen: dict[tuple[str, str], str] = {}
    for path in sorted(DATA_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        for key, entries in data.get("combinations", {}).items():
            for combination in entries:
                if not combination.get("isLatest"):
                    continue
                left = (
                    combination.get("leftEmojiCodepoint")
                    or (codepoint(combination["leftEmoji"]) if combination.get("leftEmoji") else None)
                    or data.get("emojiCodepoint")
                    or key
                )
                right = (
                    combination.get("rightEmojiCodepoint")
                    or (codepoint(combination["rightEmoji"]) if combination.get("rightEmoji") else None)
                    or key
                )
                identity = (normalized(left), normalized(right))
                url = combination["gStaticUrl"]
                if identity in seen:
                    if seen[identity] != url:
                        raise RuntimeError(f"Conflicting URLs for {identity}")
                    continue
                match = URL_PATTERN.match(url)
                if not match:
                    raise RuntimeError(f"Unexpected image URL format: {url}")
                date, left_path, right_path = match.groups()
                reconstructed = (
                    "https://www.gstatic.com/android/keyboard/emojikitchen/"
                    f"{date}/u{left_path}/u{left_path}_u{right_path}.png"
                )
                if reconstructed != url:
                    raise RuntimeError(f"URL compression mismatch: {url}")
                seen[identity] = url
                rows.append([left, right, date, left_path, right_path])
    rows.sort(key=lambda row: (normalized(row[0]), normalized(row[1])))
    return rows


def main() -> None:
    bases = base_emojis()
    exact, normalized_map = load_metadata()
    payload = {
        "bases": base_rows(bases, exact, normalized_map),
        "combinations": combination_rows(),
    }
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    header = (
        "// Generated by WebPreview/generate_data.py. Do not edit manually.\n"
        f"// {len(payload['bases'])} base emojis; {len(payload['combinations'])} unique oriented combinations.\n"
    )
    OUTPUT.write_text(header + "window.EMOJI_KITCHEN_DATA=" + encoded + ";\n", encoding="utf-8")
    print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size:,} bytes)")
    print(f"Bases: {len(payload['bases'])}; combinations: {len(payload['combinations'])}")


if __name__ == "__main__":
    main()
