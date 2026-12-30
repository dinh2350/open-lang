"""Reads a JSON list of sentences and writes the sounds each one should have."""

import json
import sys

from pronunciada.core import phones_for

sentences = json.load(sys.stdin)
# One sentence a line, so that a changed lesson is a readable diff.
lines = (
    f"{json.dumps(text, ensure_ascii=False)}:"
    + json.dumps(phones_for(text, "en"), ensure_ascii=False, separators=(",", ":"))
    for text in sorted(sentences)
)
print("{\n" + ",\n".join(lines) + "\n}")
