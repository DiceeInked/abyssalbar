class SolPcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunkSize = Math.max(160, Math.round(sampleRate * 0.1));
    this.chunk = new Int16Array(this.chunkSize);
    this.offset = 0;

    this.port.onmessage = event => {
      if (event.data && event.data.type === "flush") {
        this.flush();
        this.port.postMessage({ type: "flushed" });
      }
    };
  }

  sendChunk() {
    if (!this.offset) return;
    const output = this.chunk.slice(0, this.offset);
    this.port.postMessage({ type: "audio", buffer: output.buffer }, [output.buffer]);
    this.chunk = new Int16Array(this.chunkSize);
    this.offset = 0;
  }

  flush() {
    this.sendChunk();
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;

    for (let i = 0; i < input.length; i++) {
      const sample = Math.max(-1, Math.min(1, input[i]));
      this.chunk[this.offset++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;

      if (this.offset >= this.chunkSize) {
        this.sendChunk();
      }
    }

    return true;
  }
}

registerProcessor("sol-pcm-capture", SolPcmCapture);
