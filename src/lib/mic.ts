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

/** Makes sense of the last 8192 samples. Also used to play a saved clip back through the same ears. */
export function frameOf(ear: Ear, all: Float32Array, rate: number, now: number, threshold: number): MicFrame {
  const tail = all.subarray(8192 - 768);
  let s = 0;
  for (const v of tail) s += v * v;
  const level = Math.sqrt(s / tail.length);
  ear.hear(all, rate, now, threshold);
  const { attacks, attackAt, fresh, freshChroma, chroma } = ear, loud = level > threshold * 0.6;
  // A shorter window reacts sooner; low strings need the longer one.
  const quick = loud ? detectPitch(all.subarray(8192 - 2048), rate, 140) : null;
  const pitch = quick && quick.clarity > 0.9 ? quick : loud ? detectPitch(all.subarray(4096), rate) : null;
  const faint = !loud && level > threshold * 0.2 ? detectPitch(all.subarray(4096), rate) : null;
  return { at: now, level, pitch, faint, chroma, fresh, freshChroma, attacks, attackAt };
}

/** The last stretch of sound, kept in memory only and written over as it goes. */
export class Tape {
  private ring: Float32Array;
  /** Samples written so far, and the sound clock at the last one */
  private n = 0; private end = 0;
  readonly rate: number;
  constructor(rate: number, seconds = 24) { this.rate = rate; this.ring = new Float32Array(Math.round(rate * seconds)); }
  add(block: Float32Array, end: number) {
    for (let i = 0; i < block.length; i++) this.ring[(this.n + i) % this.ring.length] = block[i];
    this.n += block.length; this.end = end;
  }
  /** Sound between two moments on the sound clock, as far as it's still there. */
  cut(from: number, to: number): Float32Array<ArrayBuffer> {
    const last = this.n - Math.max(0, Math.round((this.end - to) * this.rate)), first = Math.max(0, this.n - this.ring.length, last - Math.round((to - from) * this.rate));
    const out = new Float32Array(Math.max(0, last - first));
    for (let i = 0; i < out.length; i++) out[i] = this.ring[(first + i) % this.ring.length];
    return out;
  }
}
/** A take being recorded. stop() gives nothing back if there was no sound to keep. */
export type Recording = { started: () => number; stop: () => Promise<Blob | null> };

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
  private tape: Tape | null = null;
  private tapeNode: AudioWorkletNode | null = null;

  static devices = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');

  private starting: Promise<void> | null = null;
  /** Goes up on every stop, so a permission given too late doesn't switch the mic on after you've left. */
  private turn = 0;
  /** Called when the microphone goes away by itself, like when it's unplugged. */
  private lost = new Set<() => void>();
  onLost(l: () => void) { this.lost.add(l); return () => { this.lost.delete(l); }; }

  start(deviceId?: string): Promise<void> {
    if (this.stream) return Promise.resolve();
    const job = (this.starting ??= this.open(deviceId).finally(() => { if (this.starting === job) this.starting = null; }));
    return job;
  }
  private async open(deviceId?: string) {
    const turn = this.turn;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use a microphone here. Open the app at http://localhost, not from a file.');
    // Speech clean-up features treat a ringing guitar as noise, so turn them off.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { ideal: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    if (turn !== this.turn) { stream.getTracks().forEach((t) => t.stop()); throw new DOMException('', 'AbortError'); }
    this.stream = stream;
    for (const t of stream.getTracks()) t.onended = () => { if (this.stream === stream) { this.stop(); this.lost.forEach((l) => l()); } };
    const c = audio();
    this.src = c.createMediaStreamSource(stream);
    this.node = c.createAnalyser();
    this.node.fftSize = 16384;
    this.src.connect(this.node);
    const loop = () => { this.tick(c.sampleRate); this.raf = requestAnimationFrame(loop); };
    loop();
    void this.roll(c).catch(() => {}); // listening works without it
  }

  private async roll(c: AudioContext) {
    if (!c.audioWorklet) return;
    await (worklet ??= c.audioWorklet.addModule('./tape.js'));
    if (!this.src) return;
    const node = (this.tapeNode = new AudioWorkletNode(c, 'tape')), tape = (this.tape = new Tape(c.sampleRate));
    node.port.onmessage = (e) => tape.add(e.data.block, e.data.end);
    // It never makes a sound. Being connected is what keeps it running.
    this.src.connect(node).connect(c.destination);
  }
  /** What was heard between two moments (performance.now). */
  clip(from: number, to: number): { rate: number; data: Float32Array<ArrayBuffer> } | null {
    if (!this.tape) return null;
    const c = audio(), at = (t: number) => c.currentTime - (performance.now() - t) / 1000, data = this.tape.cut(at(from), at(to));
    return data.length > this.tape.rate / 2 ? { rate: this.tape.rate, data } : null;
  }
  /** Records everything from now until stop. */
  record(): Recording | null {
    if (!this.stream || typeof MediaRecorder === 'undefined') return null;
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)), parts: Blob[] = [];
    const rec = new MediaRecorder(this.stream, { mimeType: type, audioBitsPerSecond: 128000 });
    let t0 = performance.now();
    const done = new Promise<Blob | null>((ok) => { rec.onstop = () => ok(parts.length ? new Blob(parts, { type: rec.mimeType || type }) : null); rec.onerror = () => ok(null); });
    rec.onstart = () => { t0 = performance.now(); };
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.start();
    return { started: () => t0, stop: () => { if (rec.state !== 'inactive') rec.stop(); return done; } };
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
    this.frame = frameOf(this.ear, all, rate, now, this.threshold);
    this.recent = [...this.recent.slice(-15), this.frame];
    this.listeners.forEach((l) => l(this.frame));
  }

  /** Everything heard after a moment, oldest first. */
  since(at: number) { return this.recent.filter((f) => f.at > at); }

  onFrame(l: (f: MicFrame) => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  get on() { return !!this.stream; }

  stop() {
    this.turn++; this.starting = null;
    cancelAnimationFrame(this.raf);
    this.src?.disconnect();
    this.tapeNode?.disconnect(); this.tapeNode = null; this.tape = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.src = null; this.node = null;
    this.frame = { ...this.frame, level: 0, pitch: null };
    this.recent = [];
  }
}

let worklet: Promise<void> | null = null;
export const mic = new Mic();
export const MIC_LOST = 'The microphone stopped. Plug it back in and turn it on again.';
export function micError(e: unknown): string {
  const n = (e as Error)?.name;
  if (n === 'NotAllowedError') return 'The browser blocked the microphone. Click the icon next to the address bar, allow the microphone, and try again.';
  if (n === 'NotFoundError') return 'No microphone found. Plug one in and try again.';
  if (n === 'NotReadableError') return 'Another app is using the microphone. Close it and try again.';
  return (e as Error)?.message ?? 'The microphone didn’t start.';
}
