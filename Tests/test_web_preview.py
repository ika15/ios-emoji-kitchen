"""Regression tests for the standalone, full-catalog web prototype.

These tests use only the Python standard library. They validate the compact
catalog and the editable HTML contract; browser interaction tests are separate
because they require a DOM implementation.
"""

import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WEB_DIR = ROOT / "WebPreview"
DATA_FILE = WEB_DIR / "data.js"
URL_PATTERN = re.compile(
    r"^https://www\.gstatic\.com/android/keyboard/emojikitchen/"
    r"(\d+)/u([^/]+)/u\2_u([^/]+)\.png$"
)


def codepoint(emoji):
    return "-".join(format(ord(character), "x") for character in emoji)


def normalized(code):
    return "-".join(
        part
        for part in str(code).lower().split("-")
        if part and part != "fe0f"
    )


def path_normalized(path):
    # gStatic uses uFE0F/u200D for components after the first one.
    decoded = "-".join(
        part[1:] if part.startswith("u") else part
        for part in str(path).lower().split("-")
    )
    return normalized(decoded)


def load_payload():
    text = DATA_FILE.read_text(encoding="utf-8")
    prefix = "window.EMOJI_KITCHEN_DATA="
    start = text.index(prefix) + len(prefix)
    end = text.rindex(";")
    return json.loads(text[start:end])


class WebPreviewCatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = load_payload()
        cls.bases = cls.payload["bases"]
        cls.rows = cls.payload["combinations"]
        cls.base_keys = {normalized(codepoint(base["c"])) for base in cls.bases}
        cls.pairs = {
            (normalized(row[0]), normalized(row[1])): row
            for row in cls.rows
        }

    def test_full_catalog_is_present_and_deduplicated(self):
        self.assertEqual(len(self.bases), 618)
        self.assertEqual(len(self.rows), 144345)
        self.assertEqual(len(self.pairs), len(self.rows))
        self.assertTrue(all(len(row) >= 5 for row in self.rows))

    def test_every_base_is_an_operand_and_every_pair_is_oriented(self):
        operands = {
            normalized(code)
            for row in self.rows
            for code in (row[0], row[1])
        }
        self.assertEqual(operands, self.base_keys)
        for row in self.rows:
            with self.subTest(pair=(row[0], row[1])):
                self.assertEqual(path_normalized(row[3]), normalized(row[0]))
                self.assertEqual(path_normalized(row[4]), normalized(row[1]))
                url = (
                    "https://www.gstatic.com/android/keyboard/emojikitchen/"
                    f"{row[2]}/u{row[3]}/u{row[3]}_u{row[4]}.png"
                )
                self.assertRegex(url, URL_PATTERN)

    def test_known_pairs_keep_left_right_orientation(self):
        taco = self.pairs[("1f32e", "1f600")]
        coffee = self.pairs[("2615", "1f004")]
        self.assertEqual(taco[3:5], ["1f32e", "1f600"])
        self.assertEqual(coffee[3:5], ["2615", "1f004"])
        self.assertIn(("1f600", "2615"), self.pairs)
        self.assertNotIn(("1f004", "2615"), self.pairs)

    def test_generated_rows_match_source_metadata(self):
        source = {}
        for path in (ROOT / "Gboard" / "EmojiData").glob("*.json"):
            data = json.loads(path.read_text(encoding="utf-8"))
            for entries in data.get("combinations", {}).values():
                for combination in entries:
                    if not combination.get("isLatest"):
                        continue
                    left = combination.get("leftEmojiCodepoint") or codepoint(combination["leftEmoji"])
                    right = combination.get("rightEmojiCodepoint") or codepoint(combination["rightEmoji"])
                    identity = (normalized(left), normalized(right))
                    url = combination["gStaticUrl"]
                    if identity in source:
                        self.assertEqual(source[identity], url)
                    source[identity] = url
        self.assertEqual(len(source), len(self.rows))
        for row in self.rows:
            identity = (normalized(row[0]), normalized(row[1]))
            url = (
                "https://www.gstatic.com/android/keyboard/emojikitchen/"
                f"{row[2]}/u{row[3]}/u{row[3]}_u{row[4]}.png"
            )
            self.assertEqual(source.get(identity), url)

    def test_html_has_editable_operands_and_full_emoji_picker(self):
        html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
        for operand in ("leftOperand", "rightOperand"):
            self.assertRegex(
                html,
                rf'<input[^>]*\bid="{operand}"[^>]*>',
                f"{operand} must be an input, not a read-only div",
            )
        self.assertIn('id="emojiPicker"', html)
        self.assertEqual(html.count('data-action="open-picker"'), 2)
        self.assertIn('"pick-base"', (WEB_DIR / "app.js").read_text(encoding="utf-8"))
        self.assertNotIn('class="operand" id="leftOperand"', html)
        self.assertNotIn('class="operand" id="rightOperand"', html)


if __name__ == "__main__":
    unittest.main(verbosity=2)
