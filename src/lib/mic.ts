/** Live microphone: loudness, note attacks, pitch, and chord content. */
import { audio } from './audio.ts';
import { chromaFromDb, detectPitch, type Heard } from './pitch.ts';

export type MicFrame = {
  /** performance.now() when this frame was read */
  at: number;
  level: number;
  pitch: Heard;
  chroma: Float32Array;
  /** Counts up on every new pick attack */
  attacks: number;
  attackAt: number;
};

export class Mic {
  frame: MicFrame = { at: 0, level: 0, pitch: null, chroma: new Float32Array(12), attacks: 0, attackAt: -1e9 };
  private stream: MediaStream | null = null;
  private node: AnalyserNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private raf = 0;
  private buf = new Float32Array(4096);
  private db = new Float32Array(4096);
  private fast = 0;
  private slow = 0;
  private listeners = new Set<(f: MicFrame) => void>();
  threshold = 0.006;

  static devices = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');

  async start(deviceId?: string) {
    if (this.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use a microphone here. Open the app at http://localhost, not from a file.');
    // Speech clean-up features treat a ringing guitar as noise, so turn them off.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { ideal: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const c = audio();
    this.src = c.createMediaStreamSource(this.stream);
    this.node = c.createAnalyser();
    this.node.fftSize = 8192;
    this.node.smoothingTimeConstant = 0.2;
    this.src.connect(this.node);
    const loop = () => { this.tick(c.sampleRate); this.raf = requestAnimationFrame(loop); };
    loop();
  }

  private tick(rate: number) {
    const node = this.node!;
    const all = new Float32Array(8192);
    node.getFloatTimeDomainData(all);
    this.buf = all.subarray(8192 - 4096);
    const tail = this.buf.subarray(4096 - 768);
    let s = 0;
    for (const v of tail) s += v * v;
    const level = Math.sqrt(s / tail.length);
    const now = performance.now();
    this.fast += (level - this.fast) * 0.75;
    const f = this.frame;
    let { attacks, attackAt } = f;
    if (this.fast > this.threshold && this.fast > this.slow * 1.45 + 0.0015 && now - attackAt > 70) { attacks++; attackAt = now; this.slow = this.fast; }
    this.slow += (this.fast - this.slow) * (this.fast > this.slow ? 0.35 : 0.12);
    const loud = level > this.threshold * 0.6;
    let chroma = f.chroma;
    if (loud) { node.getFloatFrequencyData(this.db); chroma = chromaFromDb(this.db, rate, 8192); }
    // A shorter window reacts sooner; low strings need the longer one.
    const quick = loud ? detectPitch(this.buf.subarray(4096 - 2048), rate, 140) : null;
    const pitch = quick && quick.clarity > 0.9 ? quick : loud ? detectPitch(this.buf, rate) : null;
    this.frame = { at: now, level, pitch, chroma, attacks, attackAt };
    this.listeners.forEach((l) => l(this.frame));
  }

  onFrame(l: (f: MicFrame) => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  get on() { return !!this.stream; }

  stop() {
    cancelAnimationFrame(this.raf);
    this.src?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.src = null; this.node = null;
    this.frame = { ...this.frame, level: 0, pitch: null };
  }
}

export const mic = new Mic();
export function micError(e: unknown): string {
  const n = (e as Error)?.name;
  if (n === 'NotAllowedError') return 'The browser blocked the microphone. Click the icon next to the address bar, allow the microphone, and try again.';
  if (n === 'NotFoundError') return 'No microphone found. Plug one in and try again.';
  if (n === 'NotReadableError') return 'Another app is using the microphone. Close it and try again.';
  return (e as Error)?.message ?? 'The microphone didn’t start.';
}
