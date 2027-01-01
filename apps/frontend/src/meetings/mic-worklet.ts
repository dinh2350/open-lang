/*
 * Runs on the browser's audio thread: hands the microphone's samples to the
 * page in blocks. TypeScript's DOM library leaves this scope out, so the two
 * names it uses are declared here.
 */
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new () => AudioWorkletProcessor,
): void;

/** About a tenth of a second at 48 000 samples a second. */
const BLOCK = 4800;

class MicProcessor extends AudioWorkletProcessor {
  private block = new Float32Array(BLOCK);
  private filled = 0;

  process([input]: (readonly (Float32Array | undefined)[])[]): boolean {
    for (const sample of input[0] ?? []) {
      this.block[this.filled] = sample;
      this.filled += 1;
      if (this.filled === BLOCK) {
        this.port.postMessage(this.block, [this.block.buffer]);
        this.block = new Float32Array(BLOCK);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('mic', MicProcessor);
