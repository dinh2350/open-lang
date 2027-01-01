# Word sounds

`apps/frontend/src/generated/word-sounds.json` holds the sounds of the words of
the lessons, which the pronunciation hint puts together into the target of a
sentence. It holds no sentence: the lessons are in the database, not in the
repository. A sentence with a word that is not there gets no hint. Make the file
again from the import files of the lessons when many were added, or when the
`pronunciada` npm package is upgraded. The two packages must have the same
version:

```sh
python3.12 -m venv /tmp/pronunciada && /tmp/pronunciada/bin/pip install pronunciada==2.0.0
/tmp/pronunciada/bin/python scripts/pronunciation-targets/targets.py import/*.json \
  > apps/frontend/src/generated/word-sounds.json
```
