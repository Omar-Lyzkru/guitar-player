/** Live microphone: loudness, note attacks, pitch, and chord content. */
import { audio } from './audio.ts';
import { detectPitch, Ear, type Heard, type Voice } from './pitch.ts';

export type MicFrame = {
  /** performance.now() when this frame was read */
  at: number;
  level: number;
  pitch: Heard;
  /** The pitch of a string that has almost died away. Too quiet to score a song by, fine for following one bend. */
  faint?: Heard;
  chroma: Float32Array;
  /** The notes the newest pluck added, strongest first, without the strings that were already ringing */
  fresh: Voice[];
  freshChroma: Float32Array;
  /** Counts up on every new pick attack */
  attacks: number;
  attackAt: number;
};

export class Mic {
  frame: MicFrame = { at: 0, level: 0, pitch: null, chroma: new Float32Array(12), fresh: [], freshChroma: new Float32Array(12), attacks: 0, attackAt: -1e9 };
  private ear = new Ear();
  private stream: MediaStream | null = null;
  private node: AnalyserNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private raf = 0;
  private all = new Float32Array(16384);
  private recent: MicFrame[] = [];
  private last = 0;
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
    this.node.fftSize = 16384;
    this.src.connect(this.node);
    const loop = () => { this.tick(c.sampleRate); this.raf = requestAnimationFrame(loop); };
    loop();
  }

  /**
   * Reads everything heard since the last call in steps of about a 60th of a second,
   * so a slow computer that draws only a few frames a second still catches every pluck.
   */
  tick(rate: number) {
    this.node!.getFloatTimeDomainData(this.all);
    const now = performance.now(), back = Math.min(((this.all.length - 8192) / rate) * 1000, now - this.last);
    const steps = Math.max(1, Math.round(back / 17));
    this.last = now;
    for (let k = steps - 1; k >= 0; k--) {
      const ago = (back / steps) * k, end = this.all.length - Math.round((ago / 1000) * rate);
      this.read(this.all.subarray(end - 8192, end), rate, now - ago);
    }
  }

  private read(all: Float32Array, rate: number, now: number) {
    const tail = all.subarray(8192 - 768);
    let s = 0;
    for (const v of tail) s += v * v;
    const level = Math.sqrt(s / tail.length);
    this.ear.hear(all, rate, now, this.threshold);
    const { attacks, attackAt, fresh, freshChroma, chroma } = this.ear;
    const loud = level > this.threshold * 0.6;
    // A shorter window reacts sooner; low strings need the longer one.
    const quick = loud ? detectPitch(all.subarray(8192 - 2048), rate, 140) : null;
    const pitch = quick && quick.clarity > 0.9 ? quick : loud ? detectPitch(all.subarray(4096), rate) : null;
    const faint = !loud && level > this.threshold * 0.2 ? detectPitch(all.subarray(4096), rate) : null;
    this.frame = { at: now, level, pitch, faint, chroma, fresh, freshChroma, attacks, attackAt };
    this.recent = [...this.recent.slice(-15), this.frame];
    this.listeners.forEach((l) => l(this.frame));
  }

  /** Everything heard after a moment, oldest first. */
  since(at: number) { return this.recent.filter((f) => f.at > at); }

  onFrame(l: (f: MicFrame) => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  get on() { return !!this.stream; }

  stop() {
    cancelAnimationFrame(this.raf);
    this.src?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.src = null; this.node = null;
    this.frame = { ...this.frame, level: 0, pitch: null };
    this.recent = [];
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
