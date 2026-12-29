"""Data-level regression tests for Emoji Kitchen combination lookup.

These tests do not replace an iOS build. They validate the metadata contract
used by `EmojiKitchen`: actual left/right orientation, deduplication, and the
existence of a valid left-hand candidate for every base emoji.
"""

import json
import re
import unittest
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "Gboard" / "EmojiData"


def codepoint(emoji):
    return "-".join(format(ord(character), "x") for character in emoji)


def normalized(code):
    return "-".join(
        component
        for component in code.split("-")
        if component and component.lower() != "fe0f"
    ).lower()


def search_text(text):
    return " ".join(text.lower().replace("_", " ").split())


def base_emojis():
    source = (ROOT / "Gboard" / "EmojiList.swift").read_text(encoding="utf-8")
    result = []
    for name in (
        "smileys",
        "people",
        "animals",
        "food",
        "travel",
        "activities",
        "objects",
        "symbols",
    ):
        match = re.search(
            rf"static let {name}: \[String\] = \[\n(.*?)\n    \]",
            source,
            re.S,
        )
        if match is None:
            raise AssertionError(f"Missing EmojiList category: {name}")
        result.extend(
            json.loads(token)
            for token in re.findall(r'^\s*("(?:\\.|[^"\\])*"),', match.group(1), re.M)
        )
    return result


class EmojiDataContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = {}
        cls.by_left = defaultdict(dict)
        cls.resource_by_left = defaultdict(set)
        cls.locations = defaultdict(list)
        cls.base_emojis = base_emojis()
        cls.latest_entries = 0
        cls.file_is_right = 0

        for path in DATA_DIR.glob("*.json"):
            data = json.loads(path.read_text(encoding="utf-8"))
            file_code = normalized(data.get("emojiCodepoint", path.stem))
            for key, combinations in data.get("combinations", {}).items():
                for combination in combinations:
                    if not combination.get("isLatest"):
                        continue
                    cls.latest_entries += 1
                    left_code = combination["leftEmojiCodepoint"]
                    right_code = combination["rightEmojiCodepoint"]
                    left_emoji = combination.get("leftEmoji") or cls.emoji_from_code(left_code)
                    right_emoji = combination.get("rightEmoji") or cls.emoji_from_code(right_code)
                    url = combination["gStaticUrl"]
                    identity = (normalized(left_code), normalized(right_code))
                    if file_code == identity[0]:
                        cls.resource_by_left[file_code].add(identity[1])

                    if file_code == normalized(right_code):
                        cls.file_is_right += 1
                    elif file_code == normalized(left_code):
                        pass
                    else:
                        raise AssertionError(
                            f"File {path.name} is neither operand for {identity}"
                        )

                    location = (file_code, url, left_emoji, right_emoji)
                    cls.locations[identity].append(location)
                    if identity in cls.catalog:
                        if cls.catalog[identity][2] != url:
                            raise AssertionError(f"Conflicting URLs for {identity}")
                        continue

                    cls.catalog[identity] = (left_emoji, right_emoji, url)
                    cls.by_left[identity[0]][identity[1]] = cls.catalog[identity]

    @staticmethod
    def emoji_from_code(code):
        return "".join(chr(int(component, 16)) for component in code.split("-"))

    def test_every_base_emoji_has_a_left_hand_combination(self):
        self.assertGreater(len(self.base_emojis), 0)
        for emoji in self.base_emojis:
            with self.subTest(emoji=emoji):
                key = normalized(codepoint(emoji))
                candidates = self.by_left.get(key)
                self.assertTrue(candidates)
                self.assertTrue(
                    all(
                        normalized(codepoint(candidate[0])) == key
                        for candidate in candidates.values()
                    )
                )

    def test_direct_table_selection_has_real_left_hand_candidates(self):
        # Mirror the picker path: a base emoji reads its own resource and must
        # be able to produce an oriented left/right pair, not just a reversed
        # entry that happens to exist in another operand's resource.
        for emoji in self.base_emojis:
            with self.subTest(emoji=emoji):
                key = normalized(codepoint(emoji))
                right_keys = self.resource_by_left.get(key, set())
                self.assertTrue(right_keys)
                for right_key in right_keys:
                    self.assertIn((key, right_key), self.catalog)

    def test_catalog_is_oriented_and_deduplicated(self):
        self.assertGreater(self.latest_entries, 0)
        self.assertGreater(len(self.catalog), 0)
        self.assertLess(len(self.catalog), self.latest_entries)
        self.assertEqual(len(self.locations), len(self.catalog))
        self.assertEqual(
            sum(len(items) for items in self.by_left.values()),
            len(self.catalog),
        )
        self.assertGreater(self.file_is_right, 0)
        for (left, right), (left_emoji, right_emoji, url) in self.catalog.items():
            with self.subTest(pair=(left, right)):
                self.assertEqual(normalized(codepoint(left_emoji)), left)
                self.assertEqual(normalized(codepoint(right_emoji)), right)
                self.assertTrue(url.startswith("https://"))

    def test_each_pair_is_available_from_an_operand_resource(self):
        for identity, locations in self.locations.items():
            left, right = identity
            with self.subTest(pair=identity):
                self.assertTrue(
                    any(file_code in (left, right) for file_code, *_ in locations),
                    "Pair is not stored in either operand's resource",
                )

    def test_reversed_storage_is_not_treated_as_left_storage(self):
        # This pair is stored in 1f004.json with mahjong as the right operand.
        # A correct resolver must return coffee + mahjong, not mahjong + coffee.
        identity = ("2615", "1f004")
        self.assertIn(identity, self.catalog)
        self.assertIn(("1f004", "1f600"), self.catalog)
        self.assertNotIn(("1f004", "2615"), self.catalog)
        locations = self.locations[identity]
        self.assertTrue(any(file_code == "1f004" for file_code, *_ in locations))
        left_emoji, right_emoji, _ = self.catalog[identity]
        self.assertEqual(normalized(codepoint(left_emoji)), "2615")
        self.assertEqual(normalized(codepoint(right_emoji)), "1f004")

    def test_search_keywords_cover_example_queries(self):
        cases = (("1f431.json", "cat"), ("1f600.json", "grinning face"))
        for filename, query in cases:
            with self.subTest(filename=filename, query=query):
                data = json.loads((DATA_DIR / filename).read_text(encoding="utf-8"))
                keywords = [search_text(keyword) for keyword in data.get("keywords", [])]
                self.assertTrue(any(search_text(query) in keyword for keyword in keywords))

    def test_fe0f_variants_share_an_identity(self):
        self.assertEqual(normalized("263a-fe0f"), normalized("263a"))
        self.assertEqual(
            normalized("2764-fe0f-200d-1fa79"),
            normalized("2764-200d-1fa79"),
        )
        data = json.loads((DATA_DIR / "263a-fe0f.json").read_text(encoding="utf-8"))
        self.assertEqual(normalized(data["emojiCodepoint"]), "263a")


if __name__ == "__main__":
    unittest.main(verbosity=2)
