"""Reads files of lessons and writes the sounds each of their words should have.

Only words are written, never a sentence: the lessons are not in the repository.
A sound that may be said another way beside some word may be so beside any.
"""

import json
import sys
from collections import defaultdict

from pronunciada.core import phones_for


def sentences(paths):
    for path in paths:
        with open(path, encoding="utf-8") as file:
            stages = json.load(file)["stages"]
        for stage in stages:
            for topic in stage["topics"]:
                for lesson in topic["lessons"]:
                    for sentence in lesson["sentences"]:
                        yield sentence["english"]


def sounds(readings):
    """One reading of the word, with every other way its sounds may be said."""
    shape = lambda word: [
        [(phone["ipa"], phone["nucleus"]) for phone in syllable["phones"]]
        for syllable in word["syllables"]
    ]
    first = readings[0]
    alike = [word for word in readings if shape(word) == shape(first)]
    result = []
    for place, syllable in enumerate(first["syllables"]):
        phones = []
        for index, phone in enumerate(syllable["phones"]):
            others = {}
            for word in alike:
                for ipa, weight in word["syllables"][place]["phones"][index]["alts"]:
                    others[ipa] = max(weight, others.get(ipa, weight))
            phones.append([
                phone["ipa"],
                int(phone["nucleus"]),
                [[ipa, round(weight, 4)] for ipa, weight in sorted(others.items())],
            ])
        result.append([syllable["stress"], phones])
    return result


words = defaultdict(list)
for text in sorted(set(sentences(sys.argv[1:]))):
    for word in phones_for(text, "en")["words"]:
        words[word["text"].lower()].append(word)

# One word a line, so that a change is a readable diff.
lines = (
    f"{json.dumps(word, ensure_ascii=False)}:"
    + json.dumps(sounds(words[word]), ensure_ascii=False, separators=(",", ":"))
    for word in sorted(words)
)
print("{\n" + ",\n".join(lines) + "\n}")
