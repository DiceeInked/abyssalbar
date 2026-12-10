import test from "node:test";
import assert from "node:assert/strict";

import {
  MOONSHINE_SAMPLE_RATE,
  SharedCaptureSession,
  StreamingLinearResampler,
  createBrowserCaptureGraph
} from "../shared-capture-session.mjs";
import { ModelArch } from "../moonshine/enums.js";
import { downmixToMono, resampleTo16k } from "../moonshine/mic-transcriber.js";

function makeHarness(overrides = {}) {
  const calls = {
    loadedOptions: null,
    audio: [],
    lines: [],
    text: [],
    errors: [],
    trackStopped: 0,
    contextClosed: 0,
    contextResumed: 0,
    graphDisconnected: 0,
    streamStarted: 0,
    streamStopped: 0,
    streamClosed: 0,
    transcriberClosed: 0,
    stats: []
  };

  const line = {
    id: "1",
    text: "Hello Jeff bold",
    words: [
      { text: "Hello", start: 0, end: 0.3, confidence: 0.9 },
      { text: "Jeff", start: 0.31, end: 0.5, confidence: 0.9 },
      { text: "bold", start: 0.51, end: 0.7, confidence: 0.9 }
    ]
  };

  const stream = {
    listener: null,
    addListener(listener) { this.listener = listener; },
    start() { calls.streamStarted += 1; },
    addAudio(audio, sampleRate) {
      calls.audio.push({ audio: new Float32Array(audio), sampleRate });
    },
    transcribe() {},
    stop() {
      calls.streamStopped += 1;
      this.listener?.onLineCompleted?.({ line });
    },
    close() { calls.streamClosed += 1; }
  };

  const transcriber = {
    createStream() { return stream; },
    close() { calls.transcriberClosed += 1; }
  };

  const mediaStream = {
    getTracks() { return [{ stop() { calls.trackStopped += 1; } }]; }
  };

  const audioContext = {
    sampleRate: 48000,
    currentTime: 0,
    state: "running",
    destination: {},
    async resume() { calls.contextResumed += 1; },
    async close() {
      calls.contextClosed += 1;
      this.state = "closed";
    }
  };

  let graphCallback = null;
  const session = new SharedCaptureSession({
    loadTranscriber: async options => {
      calls.loadedOptions = options;
      return transcriber;
    },
    getUserMedia: async () => mediaStream,
    createAudioContext: () => audioContext,
    createCaptureGraph: async ({ onAudioChunk }) => {
      graphCallback = onAudioChunk;
      return {
        mode: "fake-audio-worklet",
        disconnect() { calls.graphDisconnected += 1; }
      };
    },
    onText: value => calls.text.push(value),
    onLine: value => calls.lines.push(value),
    onError: error => calls.errors.push(error),
    onAudioStats: stats => calls.stats.push(stats),
    ...overrides
  });

  return {
    calls,
    session,
    pushAudio(chunk) {
      assert.equal(typeof graphCallback, "function");
      graphCallback(chunk);
    }
  };
}

test("loads Moonshine with word timestamps and Jeff key term", async () => {
  const harness = makeHarness();
  await harness.session.load();

  assert.equal(harness.calls.loadedOptions.language, "en");
  assert.equal(harness.calls.loadedOptions.modelArch, ModelArch.MediumStreaming);
  assert.deepEqual(harness.calls.loadedOptions.transcriberOptions, {
    word_timestamps: "true",
    keyterms: "Jeff"
  });
  assert.equal(typeof harness.calls.loadedOptions.onProgress, "function");
});

test("captures original PCM once and feeds a 16 kHz copy to Moonshine", async () => {
  const harness = makeHarness();
  await harness.session.load();
  await harness.session.start();

  const chunk = new Float32Array(4800);
  for (let i = 0; i < chunk.length; i += 1) chunk[i] = Math.sin(i / 20);
  harness.pushAudio(chunk);

  const stats = harness.session.getStats();
  const recording = harness.session.getRecording();

  assert.equal(stats.sampleRate, 48000);
  assert.equal(stats.sampleCount, 4800);
  assert.equal(stats.durationSeconds, 0.1);
  assert.equal(stats.chunkCount, 1);
  assert.equal(recording.audio.length, 4800);
  assert.equal(harness.calls.audio.length, 1);
  assert.equal(harness.calls.audio[0].sampleRate, MOONSHINE_SAMPLE_RATE);
  assert.equal(harness.calls.audio[0].audio.length, 1600);
  assert.notEqual(recording.audio, chunk);
  assert.notEqual(harness.calls.audio[0].audio, recording.audio);
});

test("supports mono 16 kHz capture without changing its sample count", async () => {
  const harness = makeHarness();
  harness.session.createAudioContext = () => ({
    sampleRate: 16000,
    currentTime: 0,
    state: "running",
    destination: {},
    async close() { this.state = "closed"; }
  });
  await harness.session.load();
  await harness.session.start();

  const chunk = new Float32Array([0.1, 0.2, 0.3, 0.4]);
  harness.pushAudio(chunk);

  assert.equal(harness.session.getRecording().sampleCount, 4);
  assert.deepEqual(Array.from(harness.calls.audio[0].audio), Array.from(chunk));
  assert.equal(harness.calls.audio[0].sampleRate, 16000);
});

test("downmixes stereo to mono and resamples with Moonshine's bundled helper", () => {
  const mono = downmixToMono([
    new Float32Array([1, 0, -1]),
    new Float32Array([-1, 0, 1])
  ]);
  assert.deepEqual(Array.from(mono), [0, 0, 0]);

  const source = new Float32Array(4800).fill(0.25);
  const resampled = resampleTo16k(source, 48000);
  assert.equal(resampled.length, 1600);
  assert.ok(resampled.every(value => value === 0.25));
});

test("stop flushes Moonshine and releases the one microphone and audio graph", async () => {
  const harness = makeHarness();
  await harness.session.load();
  await harness.session.start();
  harness.pushAudio(new Float32Array(4800));

  const recording = await harness.session.stop();
  assert.equal(recording.sampleCount, 4800);
  assert.equal(harness.calls.streamStopped, 1);
  assert.equal(harness.calls.streamClosed, 1);
  assert.equal(harness.calls.transcriberClosed, 1);
  assert.equal(harness.calls.trackStopped, 1);
  assert.equal(harness.calls.graphDisconnected, 1);
  assert.equal(harness.calls.contextClosed, 1);
  assert.equal(harness.session.getStats().running, false);
  assert.equal(harness.calls.lines.length, 1);
});

test("stop is idempotent and does not flush or release resources twice", async () => {
  const harness = makeHarness();
  await harness.session.load();
  await harness.session.start();

  await harness.session.stop();
  await harness.session.stop();

  assert.equal(harness.calls.streamStopped, 1);
  assert.equal(harness.calls.trackStopped, 1);
  assert.equal(harness.calls.contextClosed, 1);
});

test("start failure releases acquired microphone and transcriber resources", async () => {
  const harness = makeHarness({
    createCaptureGraph: async () => {
      throw new Error("AudioWorklet setup failed.");
    }
  });
  await harness.session.load();

  await assert.rejects(() => harness.session.start(), /AudioWorklet setup failed/);
  assert.equal(harness.calls.trackStopped, 1);
  assert.equal(harness.calls.streamStopped, 1);
  assert.equal(harness.calls.transcriberClosed, 1);
  assert.equal(harness.session.getStats().running, false);
});

test("does not accept audio after stop", async () => {
  const harness = makeHarness();
  await harness.session.load();
  await harness.session.start();
  await harness.session.stop();

  harness.pushAudio?.(new Float32Array(4));
  assert.equal(harness.session.getRecording().sampleCount, 0);
});



test("streaming resampler preserves a continuous 48 kHz to 16 kHz sample clock", () => {
  const input = new Float32Array(4800);
  for (let i = 0; i < input.length; i++) input[i] = Math.sin(i * 0.013);
  const whole = new StreamingLinearResampler(48000, 16000).process(input);

  const chunkedResampler = new StreamingLinearResampler(48000, 16000);
  const chunkedParts = [];
  for (let offset = 0; offset < input.length; offset += 128) {
    chunkedParts.push(chunkedResampler.process(input.slice(offset, offset + 128)));
  }
  chunkedParts.push(chunkedResampler.flush());
  const chunkedLength = chunkedParts.reduce((sum, part) => sum + part.length, 0);
  const chunked = new Float32Array(chunkedLength);
  let writeOffset = 0;
  for (const part of chunkedParts) {
    chunked.set(part, writeOffset);
    writeOffset += part.length;
  }

  assert.equal(whole.length, 1600);
  assert.equal(chunked.length, whole.length);
  for (let i = 0; i < whole.length; i++) {
    assert.ok(Math.abs(chunked[i] - whole[i]) < 1e-6);
  }
});

test("streaming resampler rejects invalid rates and use after flush", () => {
  assert.throws(() => new StreamingLinearResampler(0), RangeError);
  const resampler = new StreamingLinearResampler(48000);
  resampler.process(new Float32Array([0, 1, 0]));
  resampler.flush();
  assert.throws(() => resampler.process(new Float32Array([0])), /flushed/);
});


test("AudioWorklet graph transfers mono Float32 PCM and disconnects cleanly", async () => {
  let workletText = "";
  let createdNode = null;
  let sourceDisconnected = false;
  let gainDisconnected = false;
  let callbackAudio = null;
  let revokedUrl = null;

  class FakeBlob {
    constructor(parts) { workletText = parts.join(""); }
  }
  class FakeAudioWorkletNode {
    constructor(context, name, options) {
      this.name = name;
      this.options = options;
      this.port = { onmessage: null };
      createdNode = this;
    }
    connect() {}
    disconnect() {}
  }
  const fakeUrl = {
    createObjectURL() { return "blob:sol-capture-worklet"; },
    revokeObjectURL(value) { revokedUrl = value; }
  };
  const sourceNode = {
    connect() {},
    disconnect() { sourceDisconnected = true; }
  };
  const gainNode = {
    gain: { value: 1 },
    connect() {},
    disconnect() { gainDisconnected = true; }
  };
  const audioContext = {
    destination: {},
    audioWorklet: { async addModule() {} },
    createMediaStreamSource() { return sourceNode; },
    createGain() { return gainNode; }
  };

  const graph = await createBrowserCaptureGraph({
    audioContext,
    mediaStream: {},
    onAudioChunk: chunk => { callbackAudio = chunk; },
    platform: {
      AudioWorkletNode: FakeAudioWorkletNode,
      Blob: FakeBlob,
      URL: fakeUrl
    }
  });

  assert.equal(graph.mode, "audio-worklet");
  assert.equal(gainNode.gain.value, 0);
  assert.ok(workletText.includes("registerProcessor"));
  assert.ok(workletText.includes("downmixToMono"));
  assert.equal(createdNode.name, "sol-shared-capture");
  assert.equal(revokedUrl, "blob:sol-capture-worklet");

  const samples = new Float32Array([0.1, -0.1, 0.5]);
  createdNode.port.onmessage({ data: samples });
  assert.equal(callbackAudio, samples);

  graph.disconnect();
  assert.equal(createdNode.port.onmessage, null);
  assert.equal(sourceDisconnected, true);
  assert.equal(gainDisconnected, true);
});

test("uses ScriptProcessorNode fallback when AudioWorklet is unavailable", async () => {
  let callbackAudio = null;
  let processorOptions = null;
  let disconnected = false;
  const scriptNode = {
    onaudioprocess: null,
    connect() {},
    disconnect() { disconnected = true; }
  };
  const sourceNode = { connect() {}, disconnect() {} };
  const gainNode = { gain: { value: 1 }, connect() {}, disconnect() {} };
  const audioContext = {
    destination: {},
    audioWorklet: null,
    createMediaStreamSource() { return sourceNode; },
    createGain() { return gainNode; },
    createScriptProcessor(...args) {
      processorOptions = args;
      return scriptNode;
    }
  };

  const graph = await createBrowserCaptureGraph({
    audioContext,
    mediaStream: {},
    onAudioChunk: chunk => { callbackAudio = chunk; },
    platform: { AudioWorkletNode: undefined, Blob: undefined, URL: undefined }
  });

  assert.equal(graph.mode, "script-processor-fallback");
  assert.match(graph.fallbackReason, /AudioWorklet is unavailable/);
  assert.deepEqual(processorOptions, [4096, 1, 1]);

  const sourceSamples = new Float32Array([0.2, -0.3]);
  scriptNode.onaudioprocess({
    inputBuffer: { getChannelData: () => sourceSamples }
  });
  assert.deepEqual(Array.from(callbackAudio), Array.from(sourceSamples));
  assert.notEqual(callbackAudio, sourceSamples);

  graph.disconnect();
  assert.equal(disconnected, true);
  assert.equal(scriptNode.onaudioprocess, null);
});

test("falls back to ScriptProcessorNode when worklet module setup fails", async () => {
  const scriptNode = { connect() {}, disconnect() {}, onaudioprocess: null };
  const audioContext = {
    destination: {},
    audioWorklet: { async addModule() { throw new Error("worklet blocked"); } },
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; },
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; },
    createScriptProcessor() { return scriptNode; }
  };
  const graph = await createBrowserCaptureGraph({
    audioContext,
    mediaStream: {},
    onAudioChunk() {},
    platform: {
      AudioWorkletNode: class {},
      Blob: class {},
      URL: {
        createObjectURL() { return "blob:failed"; },
        revokeObjectURL() {}
      }
    }
  });
  assert.equal(graph.mode, "script-processor-fallback");
  assert.match(graph.fallbackReason, /worklet blocked/);
});
