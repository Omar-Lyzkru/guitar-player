/** Hands the microphone's sound to the page in blocks, with nothing left out. */
registerProcessor('tape', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.n = 0; }
  process([input]) {
    const x = input[0];
    if (x) for (let i = 0; i < x.length; i++) {
      this.block[this.n++] = x[i];
      if (this.n === this.block.length) { this.port.postMessage({ end: currentTime + (i + 1) / sampleRate, block: this.block.slice() }); this.n = 0; }
    }
    return true;
  }
});
