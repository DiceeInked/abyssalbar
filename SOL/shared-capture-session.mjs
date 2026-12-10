/**
 * SOL shared microphone capture.
 *
 * Opens one microphone stream and one AudioContext. The captured mono PCM is
 * copied into an in-memory recording buffer and a resampled copy is sent to
 * Moonshine's lower-level Transcriber + Stream APIs.
 *
 * No audio is uploaded or persisted by this module.
 */
import { Transcriber, ModelArch } from "./moonshine/index.js";
import { downmixToMono } from "./moonshine/mic-transcriber.js";

export const MOONSHINE_SAMPLE_RATE = 16000;

/**
 * Stateful linear resampler. Unlike resampling each AudioWorklet block at
 * position zero, this carries the fractional input position across blocks so
 * each block boundary does not restart the sample clock.
 */
export class StreamingLinearResampler {
  constructor(inputRate, outputRate = MOONSHINE_SAMPLE_RATE) {
    if (!Number.isFinite(inputRate) || inputRate <= 0 ||
        !Number.isFinite(outputRate) || outputRate <= 0) {
      throw new RangeError("Sample rates must be positive finite numbers.");
    }
    this.inputRate = inputRate;
    this.outputRate = outputRate;
    this.ratio = inputRate / outputRate;
    this.inputSamplesSeen = 0;
    this.nextOutputPosition = 0;
    this.previousSample = null;
    this.closed = false;
  }

  process(input) {
    if (this.closed) throw new Error("The resampler has been flushed.");
    if (!(input instanceof Float32Array)) {
      throw new TypeError("Resampler input must be a Float32Array.");
    }
    if (input.length === 0) return new Float32Array(0);
    if (this.inputRate === this.outputRate) {
      this.inputSamplesSeen += input.length;
      this.previousSample = input[input.length - 1];
      this.nextOutputPosition = this.inputSamplesSeen;
      return new Float32Array(input);
    }

    const oldInputCount = this.inputSamplesSeen;
    const newInputCount = oldInputCount + input.length;
    const output = [];
    while (this.nextOutputPosition + 1 < newInputCount) {
      const leftIndex = Math.floor(this.nextOutputPosition);
      const fraction = this.nextOutputPosition - leftIndex;
      let left;
      let right;

      if (leftIndex < oldInputCount) {
        if (leftIndex !== oldInputCount - 1 || this.previousSample === null) {
          throw new Error("Resampler lost its previous-sample boundary state.");
        }
        left = this.previousSample;
        right = input[0];
      } else {
        const localIndex = leftIndex - oldInputCount;
        left = input[localIndex];
        right = input[localIndex + 1];
      }

      output.push(left + (right - left) * fraction);
      this.nextOutputPosition += this.ratio;
    }

    this.inputSamplesSeen = newInputCount;
    this.previousSample = input[input.length - 1];
    return Float32Array.from(output);
  }

  flush() {
    if (this.closed) return new Float32Array(0);
    this.closed = true;

    if (this.inputRate === this.outputRate ||
        this.previousSample === null ||
        this.nextOutputPosition > this.inputSamplesSeen - 1) {
      return new Float32Array(0);
    }

    // The final source sample is an available endpoint. Hold it for the final
    // fractional output position rather than dropping the recording's tail.
    const output = new Float32Array([this.previousSample]);
    this.nextOutputPosition += this.ratio;
    return output;
  }
}

function defaultGetUserMedia(constraints) {
  if (!globalThis.navigator?.mediaDevices?.getUserMedia) {
    throw new Error("This browser does not provide microphone capture.");
  }
  return globalThis.navigator.mediaDevices.getUserMedia(constraints);
}

function defaultCreateAudioContext() {
  const AudioContextConstructor =
    globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextConstructor) {
    throw new Error("This browser does not support the Web Audio API.");
  }
  return new AudioContextConstructor();
}

async function defaultLoadTranscriber(options) {
  return Transcriber.load({
    language: options.language,
    modelArch: options.modelArch,
    options: options.transcriberOptions,
    onProgress: options.onProgress
  });
}

function makeWorkletSource() {
  return `
${downmixToMono.toString()}

class SOLSharedCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const channels = inputs[0];
    if (channels && channels.length && channels[0]) {
      const mono = downmixToMono(channels);
      this.port.postMessage(mono, [mono.buffer]);
    }
    return true;
  }
}

registerProcessor("sol-shared-capture", SOLSharedCaptureProcessor);
`;
}

/**
 * Connects a single MediaStream source to an audio callback.
 * AudioWorklet is preferred; ScriptProcessorNode is a compatibility fallback.
 */
export async function createBrowserCaptureGraph({
  audioContext,
  mediaStream,
  onAudioChunk,
  platform = globalThis
}) {
  const sourceNode = audioContext.createMediaStreamSource(mediaStream);
  const silentGain = audioContext.createGain();
  silentGain.gain.value = 0;
  silentGain.connect(audioContext.destination);

  let captureNode = null;
  let mode = "audio-worklet";
  let fallbackReason = null;

  if (audioContext.audioWorklet &&
      typeof platform.AudioWorkletNode === "function" &&
      typeof platform.Blob === "function" &&
      platform.URL?.createObjectURL) {
    let objectUrl = null;
    try {
      const blob = new platform.Blob([makeWorkletSource()], {
        type: "application/javascript"
      });
      objectUrl = platform.URL.createObjectURL(blob);
      await audioContext.audioWorklet.addModule(objectUrl);
      captureNode = new platform.AudioWorkletNode(
        audioContext,
        "sol-shared-capture",
        {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1]
        }
      );
      captureNode.port.onmessage = event => {
        if (event.data instanceof Float32Array) {
          onAudioChunk(event.data);
        } else if (event.data?.buffer instanceof ArrayBuffer) {
          onAudioChunk(new Float32Array(event.data.buffer));
        }
      };
      sourceNode.connect(captureNode);
      captureNode.connect(silentGain);
    } catch (error) {
      fallbackReason = error?.message || String(error);
      try { captureNode?.disconnect(); } catch (_) {}
      captureNode = null;
    } finally {
      if (objectUrl) platform.URL.revokeObjectURL(objectUrl);
    }
  } else {
    fallbackReason = "AudioWorklet is unavailable in this browser.";
  }

  if (!captureNode) {
    if (typeof audioContext.createScriptProcessor !== "function") {
      try { sourceNode.disconnect(); } catch (_) {}
      try { silentGain.disconnect(); } catch (_) {}
      throw new Error(
        "Neither AudioWorklet nor ScriptProcessorNode is available for audio capture."
      );
    }

    mode = "script-processor-fallback";
    captureNode = audioContext.createScriptProcessor(4096, 1, 1);
    captureNode.onaudioprocess = event => {
      const input = event.inputBuffer.getChannelData(0);
      onAudioChunk(new Float32Array(input));
    };
    sourceNode.connect(captureNode);
    captureNode.connect(silentGain);
  }

  return {
    mode,
    fallbackReason,
    disconnect() {
      if (captureNode) {
        captureNode.port && (captureNode.port.onmessage = null);
        captureNode.onaudioprocess = null;
        try { captureNode.disconnect(); } catch (_) {}
      }
      try { sourceNode.disconnect(); } catch (_) {}
      try { silentGain.disconnect(); } catch (_) {}
    }
  };
}

function copyLine(line) {
  return {
    ...line,
    words: Array.isArray(line.words)
      ? line.words.map(word => ({ ...word }))
      : [],
    speakerSpans: Array.isArray(line.speakerSpans)
      ? line.speakerSpans.map(span => ({ ...span }))
      : []
  };
}

export class SharedCaptureSession {
  constructor({
    getUserMedia = defaultGetUserMedia,
    createAudioContext = defaultCreateAudioContext,
    loadTranscriber = defaultLoadTranscriber,
    createCaptureGraph = createBrowserCaptureGraph,
    onProgress = () => {},
    onText = () => {},
    onLine = () => {},
    onError = () => {},
    onAudioStats = () => {},
    onAudioChunk = null
  } = {}) {
    this.getUserMedia = getUserMedia;
    this.createAudioContext = createAudioContext;
    this.loadTranscriber = loadTranscriber;
    this.createCaptureGraph = createCaptureGraph;
    this.callbacks = {
      onProgress,
      onText,
      onLine,
      onError,
      onAudioStats,
      onAudioChunk
    };

    this.transcriber = null;
    this.stream = null;
    this.mediaStream = null;
    this.audioContext = null;
    this.captureGraph = null;
    this.originalChunks = [];
    this.originalSampleCount = 0;
    this.resampledSampleCount = 0;
    this.captureSampleRate = null;
    this.captureChunkCount = 0;
    this.lastStatsSampleCount = 0;
    this.resampler = null;
    this.running = false;
    this.closed = false;
    this.startedAtContextTime = null;
    this.captureMode = null;
    this.fallbackReason = null;
    this.lastError = null;
  }

  async load() {
    if (this.closed) throw new Error("This capture session has already been closed.");
    if (this.transcriber) return this;

    this.transcriber = await this.loadTranscriber({
      language: "en",
      modelArch: ModelArch.MediumStreaming,
      transcriberOptions: {
        word_timestamps: "true",
        keyterms: "Jeff"
      },
      onProgress: (loaded, total, file) => {
        const fraction = total > 0 ? Math.min(1, loaded / total) : 0;
        this.callbacks.onProgress(fraction, file, { loaded, total });
      }
    });

    return this;
  }

  async start() {
    if (this.closed) throw new Error("This capture session has already been closed.");
    if (this.running) return this;
    await this.load();

    try {
      this.mediaStream = await this.getUserMedia({ audio: true });
      this.audioContext = this.createAudioContext();

      if (this.audioContext.state === "suspended") {
        await this.audioContext.resume();
      }
      if (this.audioContext.state === "closed") {
        throw new Error("The audio context closed before capture could start.");
      }

      this.captureSampleRate = this.audioContext.sampleRate;
      if (!Number.isFinite(this.captureSampleRate) || this.captureSampleRate <= 0) {
        throw new Error("The browser returned an invalid microphone sample rate.");
      }
      this.resampler = new StreamingLinearResampler(
        this.captureSampleRate,
        MOONSHINE_SAMPLE_RATE
      );

      this.stream = this.transcriber.createStream();
      this.stream.addListener({
        onLineTextChanged: event => {
          this.callbacks.onText(String(event?.line?.text || ""));
        },
        onLineCompleted: event => {
          if (event?.line) this.callbacks.onLine(copyLine(event.line));
        },
        onError: event => this.reportError(event?.error || new Error("Moonshine stream error."))
      });
      this.stream.start();

      this.running = true;
      this.startedAtContextTime = this.audioContext.currentTime;
      this.captureGraph = await this.createCaptureGraph({
        audioContext: this.audioContext,
        mediaStream: this.mediaStream,
        onAudioChunk: chunk => this.acceptAudioChunk(chunk)
      });
      this.captureMode = this.captureGraph.mode;
      this.fallbackReason = this.captureGraph.fallbackReason || null;
      this.emitStats();
      return this;
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  acceptAudioChunk(input) {
    if (!this.running || this.closed || !(input instanceof Float32Array) || input.length === 0) {
      return;
    }

    // Keep an owned copy of the original-rate mono samples for the future echo.
    const original = new Float32Array(input);
    this.originalChunks.push(original);
    this.originalSampleCount += original.length;
    this.captureChunkCount += 1;

    // Only the second copy is resampled for Moonshine. The source recording
    // remains at the AudioContext's actual sample rate.
    try {
      const modelCopy = this.resampler.process(original);
      if (modelCopy.length > 0 && this.stream) {
        this.stream.addAudio(modelCopy, MOONSHINE_SAMPLE_RATE);
        this.stream.transcribe();
        this.resampledSampleCount += modelCopy.length;
      }
    } catch (error) {
      this.reportError(error);
    }

    if (typeof this.callbacks.onAudioChunk === "function") {
      this.callbacks.onAudioChunk(new Float32Array(original));
    }

    // The worklet can deliver hundreds of chunks per second. UI listeners only
    // need periodic meter updates, not a DOM update for every audio quantum.
    if (this.originalSampleCount - this.lastStatsSampleCount >=
        this.captureSampleRate * 0.25) {
      this.lastStatsSampleCount = this.originalSampleCount;
      this.emitStats();
    }
  }

  emitStats() {
    this.callbacks.onAudioStats(this.getStats());
  }

  getStats() {
    return {
      running: this.running,
      captureMode: this.captureMode,
      fallbackReason: this.fallbackReason,
      sampleRate: this.captureSampleRate,
      sampleCount: this.originalSampleCount,
      durationSeconds: this.captureSampleRate
        ? this.originalSampleCount / this.captureSampleRate
        : 0,
      chunkCount: this.captureChunkCount,
      resampledSampleCount: this.resampledSampleCount,
      transcriptionSampleRate: MOONSHINE_SAMPLE_RATE
    };
  }

  getRecording() {
    const audio = new Float32Array(this.originalSampleCount);
    let offset = 0;
    for (const chunk of this.originalChunks) {
      audio.set(chunk, offset);
      offset += chunk.length;
    }

    return {
      audio,
      sampleRate: this.captureSampleRate,
      channels: 1,
      sampleCount: this.originalSampleCount,
      durationSeconds: this.captureSampleRate
        ? this.originalSampleCount / this.captureSampleRate
        : 0,
      chunkCount: this.captureChunkCount
    };
  }

  reportError(error) {
    const normalized = error instanceof Error ? error : new Error(String(error));
    this.lastError = normalized;
    this.callbacks.onError(normalized);
  }

  async stop() {
    if (this.closed) return this.getRecording();
    this.running = false;

    try { this.captureGraph?.disconnect(); } catch (error) { this.reportError(error); }
    this.captureGraph = null;

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        try { track.stop(); } catch (error) { this.reportError(error); }
      }
      this.mediaStream = null;
    }

    if (this.stream) {
      try {
        const finalResampledAudio = this.resampler?.flush();
        if (finalResampledAudio?.length) {
          this.stream.addAudio(finalResampledAudio, MOONSHINE_SAMPLE_RATE);
          this.resampledSampleCount += finalResampledAudio.length;
        }
        // Moonshine Stream.stop() performs the final forced transcription pass.
        this.stream.stop();
      } catch (error) {
        this.reportError(error);
      }
      try { this.stream.close(); } catch (error) { this.reportError(error); }
      this.stream = null;
    }

    if (this.transcriber) {
      try { this.transcriber.close(); } catch (error) { this.reportError(error); }
      this.transcriber = null;
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      try { await this.audioContext.close(); } catch (error) { this.reportError(error); }
    }
    this.audioContext = null;
    this.closed = true;
    this.emitStats();
    return this.getRecording();
  }
}
