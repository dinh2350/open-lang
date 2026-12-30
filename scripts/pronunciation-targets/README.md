# Pronunciation targets

`apps/frontend/src/generated/pronunciation-targets.json` holds the sounds of
every lesson sentence, which the pronunciation hint scores a recording against.
Make it again when a lesson sentence changes or the `pronunciada` npm package is
upgraded. The two packages must have the same version:

```sh
python3.12 -m venv /tmp/pronunciada && /tmp/pronunciada/bin/pip install pronunciada==2.0.0
node scripts/pronunciation-targets/sentences.ts |
  /tmp/pronunciada/bin/python scripts/pronunciation-targets/targets.py \
    > apps/frontend/src/generated/pronunciation-targets.json
```
