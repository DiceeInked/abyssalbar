import test from "node:test";
import assert from "node:assert/strict";

import { loadMoonshineModule } from "../moonshine/module.js";
import { MicTranscriber } from "../moonshine/mic-transcriber.js";
import { ModelArch } from "../moonshine/enums.js";
import { Transcriber } from "../moonshine/transcriber.js";

function manifestFiles(manifest) {
  return (manifest.groups || []).flatMap(group =>
    (group.files || []).map(file => file.name)
  );
}

test("built WASM manifest includes the streaming attention decoder when timestamps are enabled", async () => {
  const module = await loadMoonshineModule();

  const withoutTimestamps = JSON.parse(
    module.sttDependencies("en", String(ModelArch.MediumStreaming), false, false)
  );
  const withTimestamps = JSON.parse(
    module.sttDependencies("en", String(ModelArch.MediumStreaming), false, true)
  );

  assert.ok(
    manifestFiles(withTimestamps).includes("decoder_kv_with_attention.ort"),
    "timestamp-enabled English medium-streaming manifest must include its attention decoder"
  );
  assert.ok(
    !manifestFiles(withoutTimestamps).includes("decoder_kv_with_attention.ort"),
    "normal manifest should not download the extra attention decoder"
  );
});

test("MicTranscriber forwards word timestamp and Jeff options into the model loader", async () => {
  const originalLoad = Transcriber.load;
  let capturedOptions;

  Transcriber.load = async options => {
    capturedOptions = options;
    return { close() {} };
  };

  const mic = new MicTranscriber()
    .modelArch(ModelArch.MediumStreaming)
    .options({
      word_timestamps: "true",
      keyterms: "Jeff"
    });

  try {
    await mic.load();
    assert.equal(capturedOptions.modelArch, ModelArch.MediumStreaming);
    assert.deepEqual(capturedOptions.options, {
      word_timestamps: "true",
      keyterms: "Jeff"
    });
  } finally {
    mic.close();
    Transcriber.load = originalLoad;
  }
});

test("Transcriber forwards the timestamp option into both manifest lookup and native construction", async () => {
  let manifestArguments;
  let nativeConstruction;
  const fakeModule = {
    sttDependencies(...args) {
      manifestArguments = args;
      return JSON.stringify({ groups: [{ files: [{ name: "decoder_kv_with_attention.ort" }] }] });
    },
    Transcriber: class {
      constructor(keys, buffers, arch, optionNames, optionValues) {
        nativeConstruction = { keys, buffers, arch, optionNames, optionValues };
      }
      close() {}
    }
  };
  const downloader = {
    async downloadManifest(manifest) {
      assert.ok(manifest.includes("decoder_kv_with_attention.ort"));
      return new Map([["decoder_kv_with_attention.ort", new Uint8Array([1, 2, 3])]]);
    }
  };

  const transcriber = await Transcriber.load({
    language: "en",
    modelArch: ModelArch.MediumStreaming,
    module: fakeModule,
    downloader,
    options: {
      word_timestamps: "true",
      keyterms: "Jeff"
    }
  });

  try {
    assert.deepEqual(manifestArguments, ["en", "5", false, true]);
    assert.equal(nativeConstruction.arch, ModelArch.MediumStreaming);
    assert.deepEqual(nativeConstruction.optionNames, ["word_timestamps", "keyterms"]);
    assert.deepEqual(nativeConstruction.optionValues, ["true", "Jeff"]);
    assert.deepEqual(nativeConstruction.keys, ["decoder_kv_with_attention.ort"]);
  } finally {
    transcriber.close();
  }
});


test("compiled single-threaded WASM exposes its TTS and G2P APIs", async () => {
  const module = await loadMoonshineModule();

  assert.equal(typeof module.TextToSpeech, "function");
  assert.equal(typeof module.ttsDependencies, "function");
  assert.equal(typeof module.ttsVoices, "function");
  assert.equal(typeof module.GraphemeToPhonemizer, "function");
  assert.equal(typeof module.g2pDependencies, "function");
});
