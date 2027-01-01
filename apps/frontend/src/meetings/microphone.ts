import workletUrl from './mic-worklet.ts?worker&url';
import { toHeardPcm } from './pcm';

/**
 * Opens the microphone and hands over what it hears as the translation model
 * takes it. Echo cancellation keeps the translation, spoken by this same
 * device, from being heard as a person. Returns how to close it.
 */
export async function openMicrophone(
  audio: AudioContext,
  onHeard: (pcm: Uint8Array) => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const close = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  try {
    await audio.audioWorklet.addModule(workletUrl);
    const source = audio.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(audio, 'mic', { numberOfOutputs: 0 });
    worklet.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      onHeard(toHeardPcm(data, audio.sampleRate));
    };
    source.connect(worklet);
    return () => {
      worklet.port.onmessage = null;
      source.disconnect();
      close();
    };
  } catch (error) {
    close();
    throw error;
  }
}
