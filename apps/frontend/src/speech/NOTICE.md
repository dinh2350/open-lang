# Notice

The hint of which words to hear again (`words-to-hear-again.ts`) runs
[Pronunciada](https://github.com/moglearn/pronunciada) 2.0.0 (Apache License
2.0) from the `pronunciada` npm package, whose `LICENSE` and `NOTICE` list
everything it contains. It is not changed. What it is built on includes:

- [ZIPA](https://github.com/lingjzhu/zipa) by Zhu et al., CC BY 4.0. The model
  file is made from its later layers, cut down and quantized by Pronunciada.
- Speech from FLEURS, LibriSpeech and speechocean762, CC BY 4.0.
- ONNX Runtime (MIT, © Microsoft Corporation), kaldi-native-fbank (Apache 2.0),
  KISS FFT (BSD-3-Clause, © Mark Borgerding) and Eigen (MPL 2.0).
- The CMU Pronouncing Dictionary (BSD style, © Carnegie Mellon University),
  which `../generated/pronunciation-targets.json` is made from.

The model files are not in this repository: the browser downloads them from
Pronunciada's Hugging Face Space, pinned to one commit.
