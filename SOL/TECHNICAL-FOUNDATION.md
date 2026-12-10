# SOL Technical Foundation

**Status:** Architecture proposal with a verified transcript-processing foundation  
**Project:** SOL, the original speech-to-video creator  
**Hosting:** Vercel static deployment with cross-origin isolation headers  
**Primary device:** iPhone Safari  
**Source of truth:** `README.md` remains the product specification. This document defines a proposed technical implementation and its verification gates.

## 1. Product goal

SOL is a browser-based, iPhone-first tool that turns one microphone recording into a finished talking-text video.

The intended output contains:
- The user's spoken message, transcribed and cleaned only according to explicit editing rules.
- Short spoken formatting commands such as `Jeff bold`, `Jeff italic`, and `Jeff underline`, removed from the displayed transcript and main narration.
- A clearly synthetic main narration voice.
- A quieter, processed layer made from the user's original recording.
- A dark black-to-indigo animated background with a subtle audio-reactive vortex.
- White synchronized text with the requested formatting.
- A real downloadable video file.

The current live-transcription-only page is a prototype milestone, not the product endpoint.

## 2. Hosting and deployment constraints

SOL is deployed as a static browser application on Vercel. GitHub remains the source of truth. The Vercel project used for this milestone is a preview/compatibility project, not a production release.

The Vercel project Root Directory must be `SOL`. The file `SOL/vercel.json` configures these response headers for the application:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

Together, these headers enable cross-origin isolation for browser features such as SharedArrayBuffer and shared WebAssembly memory. The project settings and the file must remain consistent: the Vercel Root Directory is `SOL`, so the configuration file is read from that directory. A change to project settings takes effect on a subsequent deployment.

Technical and release constraints:

- All recording, transcription, synthesis, audio processing, rendering, and export should run in the browser for the initial on-device design.
- No private API keys may be placed in the repository or shipped to browser JavaScript.
- User recordings and transcripts should remain on the device by default.
- The static deployment does not require a database, private API, or serverless application backend for the current design.
- Model assets may be downloaded from their provider and cached locally. Under `COEP: require-corp`, every cross-origin asset must provide appropriate CORS or Cross-Origin-Resource-Policy permission; verify actual model loading from the deployed origin.
- Keep local JavaScript/WASM package files version-pinned.
- The app's current bundled Moonshine v0.1.6 package is a SIMD-enabled **single-threaded** build. A separate multithreaded Moonshine compatibility test succeeded on iPhone after the Vercel header test, but the app bundle has not yet been switched to that tested build.
- The user's earlier successful header, shared-memory, multithreaded transcription, and word-timing checks were performed on dedicated compatibility pages. They do not prove that the main app is already using those capabilities.

The static hosting layer is not a runtime backend. GitHub Actions is used for automated syntax and unit tests, not for processing user recordings.

## 3. Proposed runtime architecture

### 3.1 One microphone capture pipeline

Use one `getUserMedia({ audio: true })` stream per recording session.

A browser audio-capture layer should:
1. Request microphone permission only after the user taps Record.
2. Capture mono PCM audio with a stable sample-rate conversion path.
3. Feed PCM chunks to Moonshine transcription.
4. Preserve the same source audio for the processed echo track.
5. Track elapsed audio time independently of UI timers.
6. Release every microphone, audio-context, worklet, and stream resource on stop, cancel, page exit, or error.

Do not independently open the microphone once for transcription and again for recording. A single source avoids competing capture sessions and gives transcription and the original audio the same clock.

Moonshine's lower-level `Transcriber` / `Stream` API accepts PCM chunks through `addAudio()`. That is a better architectural fit for a shared capture pipeline than using `MicTranscriber` (which opens its own microphone internally) alongside a separate recorder.

Preferred capture path: AudioWorklet. Provide a tested ScriptProcessorNode fallback only if the target browser requires it. The capture layer must be tested on iPhone Safari before it is considered complete.

### 3.2 Speech transcription and word timing

Use Moonshine WASM for on-device speech-to-text.

The current package declarations expose:
- Streaming transcript lines.
- Word timing objects with start, end, and confidence values.
- Transcript event listeners.
- A lower-level stream that accepts externally captured PCM.

The implementation must retain word timestamps rather than only storing the final plain-text transcript. These timestamps are needed for pause analysis, command location, and text timing.

The main page retains completed `TranscriptLine` objects from `onLine`, including each line's `words` array. It now configures Moonshine with `word_timestamps: true` and `keyterms: Jeff`. The bundled v0.1.6 WASM binding was patched to pass the timestamp option into native manifest lookup and include the streaming attention decoder asset. The built module's actual manifest was exercised in CI and confirmed to include `decoder_kv_with_attention.ort` when timestamps are enabled. SOL still validates line text against timed words and checks complete final-transcript coverage before processing. The earlier SOL/SOUL iPhone attempt failed because word timings were missing. The new timestamp-enabled path is deployed, but has not yet passed an iPhone recording test.

### 3.3 Transcript processing

Build a deterministic transcript-processing layer that does not depend on an AI rewriting the user's message.

Initial rules:
- Preserve the user's wording.
- Recognize only the explicitly reserved `Jeff` formatting commands.
- Apply each formatting command to the immediately preceding word, including when punctuation comes before the command.
- Remove the trigger and command from the main narration and displayed transcript.
- Preserve command audio for the special processed-echo substitution described in the product README.
- Do not automatically delete filler words, repeated words, or sentences.
- Keep a mapping from every displayed word to its source timing and formatting metadata.

Pause trimming must be conservative and rule-based. The exact threshold and minimum retained pause are product decisions that must be recorded and tested. Do not silently remove meaningful pauses.

### 3.4 Shared edit timeline

Create one serializable project timeline as the source of truth for the finished composition.

It should contain:
- Original audio source offsets.
- Edited timeline offsets.
- Transcript words and their source timings.
- Formatting spans.
- Pause-trim decisions.
- Synthetic narration clip offsets and durations.
- Processed-echo clip offsets and durations.
- Visual text start/end times.
- Total composition duration.

Every renderer must consume this timeline. Do not let the visual renderer, synthetic narration player, and echo processor independently invent their own timing.

Open technical question: Moonshine's public TTS result exposes PCM and sample rate, but the inspected type declaration does not expose per-word TTS timestamps. The team must verify whether transcribing the generated TTS audio can provide reliable word timing, or whether a dedicated forced-alignment step is needed. Do not claim precise word-synchronized text until this is solved and tested.

### 3.5 Synthetic narration

Evaluate the bundled Moonshine `TextToSpeech` implementation first.

The package declarations describe:
- Kokoro and Piper catalog voices.
- ZipVoice voice cloning.
- Raw PCM synthesis through `synthesize()`.
- Browser worker support for speech generation.

For SOL's intended default, use a catalog synthetic voice, not voice cloning. The user's own recording is the quiet processed secondary layer. Voice cloning is not necessary to meet the original specification.

The actual generated single-threaded WASM module has now been loaded in CI and confirmed to expose its TTS constructor, voice-listing function, TTS dependency-manifest function, and grapheme-to-phoneme APIs. CI also confirms that an English Kokoro voice catalog query returns entries and that its TTS asset manifest is non-empty. The remaining TTS gate is to download the selected voice assets, synthesize a short known sentence into non-empty PCM, and test that synthesis on iPhone. The presence of TypeScript wrappers alone would not have proved these exports; the current checks exercise the compiled WASM module.

If the current build omits TTS, adjust the build configuration or choose a separately verified browser-compatible TTS implementation before building the rest of the pipeline around it.

### 3.6 Processed original voice

Process the preserved original PCM locally.

Initial processing can use deterministic DSP implemented in JavaScript:
- Bit-depth reduction / bitcrushing.
- Sample-rate reduction.
- Filters and gain control.
- A quiet mix level beneath the synthetic narration.

The echo layer should use the same edit decisions as the transcript and timeline. For a formatted word, the special command-word substitution must be represented explicitly in the timeline rather than implemented as a fragile text replacement at export time.

### 3.7 Visual renderer

Render the composition to an offscreen or hidden canvas at a fixed output resolution.

The renderer should:
- Draw the black-to-dark-indigo background.
- Render a subtle continuous vortex.
- Drive brightness changes from the mixed narration energy envelope.
- Draw white text and formatting using the shared timeline.
- Use a fixed frame clock during export rather than relying on unpredictable UI animation timing.

Keep the default design restrained. Visual effects must not make text difficult to read.

### 3.8 Video and audio export

Preferred first export path:
1. Render the canvas at a fixed frame rate.
2. Capture the canvas with `HTMLCanvasElement.captureStream()`.
3. Route the final mixed audio through Web Audio's `MediaStreamAudioDestinationNode`.
4. Combine the canvas video track and mixed audio track into one MediaStream.
5. Encode with `MediaRecorder`.
6. Collect the resulting Blob, verify it is non-empty, preview it, and offer a download.

Use `MediaRecorder.isTypeSupported()` to select a supported container/codec combination. Do not hardcode WebM as the only output: Safari's supported formats differ from Chromium browsers. Safari supports MP4 with H.264 video and AAC audio, and WebKit explicitly recommends feature-detecting MediaRecorder and its supported formats.

The browser may report a format as supported but still fail under memory or encoder pressure. Export must handle runtime errors and preserve the project data so the user can retry.

Do not make FFmpeg/WASM the default iPhone export path. It would add a large binary and significant CPU/memory pressure. Only consider it if browser-native export fails a documented requirement and a real-device performance test justifies the cost.

A true fallback encoder is an open decision. If the browser cannot encode a supported format, SOL should explain the limitation rather than produce a fake or audio-only video.

## 4. Data and privacy

- Keep active project state in memory during editing.
- Use IndexedDB for recoverable project data and audio chunks if persistence is needed.
- Use Cache Storage for downloaded Moonshine model assets; the Moonshine package documents its own browser cache.
- Never store recordings in localStorage or encode large audio buffers as base64.
- Provide explicit discard and clear-project controls.
- Do not upload recordings, transcripts, or voice samples by default.
- Disclose that model files are downloaded from the model provider and that speech processing occurs locally.
- Do not retain more data than the user expects.

## 5. Compatibility requirements

Primary target: current iPhone Safari, with a documented minimum iOS version.

Required runtime checks:
- Secure context / HTTPS.
- Microphone permission and `getUserMedia`.
- WebAssembly and the exact SIMD feature required by the bundled build.
- AudioContext and the selected PCM capture path.
- Worker support for model inference and TTS.
- Cache Storage availability and model-download success.
- Canvas capture.
- MediaRecorder availability and supported MIME types.
- Successful audio/video muxing and playback of the exported file.

The current SIMD build's minimum compatibility baseline is iOS 16.4 Safari or newer. If support for older iOS versions is required, build and test a non-SIMD fallback instead of assuming the SIMD module will load.

## 6. Automated testing strategy

The dependency-free Node.js test runner and SOL GitHub Actions workflow cover the transcript processor, completed-line timing adapter, the compiled Moonshine timestamp-manifest/option pipeline, and TTS/G2P exports plus the English Kokoro voice manifest. These tests load the actual generated WASM module. They do not yet prove real iPhone word timings or actual TTS audio synthesis, original-audio capture, audio mixing, browser video rendering, or export.

### Unit tests
- Command parser: punctuation, capitalization policy, unknown commands, missing preceding word, and command removal.
- Pause processor: short pauses, long pauses, silence boundaries, and preservation of meaningful pauses.
- Timeline: no negative times, no overlapping clips where prohibited, monotonic ordering, and correct source-to-output mapping.
- DSP: bounded output, no NaN/Infinity samples, and expected processing changes.
- Text layout: wrapping, formatting, and visibility within vertical output bounds.

### Integration tests
- Known PCM fixture produces a non-empty transcript.
- Word timestamps are present and ordered.
- TTS synthesizes a known sentence into non-empty PCM.
- Processed echo has the expected duration and non-empty output.
- Timeline renders the expected words at the expected test timestamps.
- Canvas capture plus audio destination produces a non-empty media recording.
- The exported file can be loaded and played by a browser video element.

### Browser tests
Use automated browser tests in GitHub Actions for UI states, permission-denial handling, recording lifecycle, transcript processing, and export flow. Mock microphone input with deterministic audio fixtures in CI.

### Real-device acceptance tests
CI on a desktop runner cannot prove iPhone microphone, memory, audio-session, and encoder behavior. Maintain a short repeatable iPhone Safari acceptance checklist. A feature is not marked iPhone-verified until it has passed on a real iPhone.

## 7. Proposed project structure

Keep the deployed application static and keep each subsystem independently testable.

```text
SOL/
  README.md
  TECHNICAL-FOUNDATION.md
  index.html
  assets/
  moonshine/
  src/
    app/
    audio/
    transcription/
    transcript/
    timeline/
    speech/
    visuals/
    export/
    storage/
    compatibility/
  tests/
    fixtures/
    unit/
    integration/
    browser/
```

This is a proposed structure, not a mandate to reorganize the repository in one pass. Move or delete files only after checking references, build inputs, and tests.

## 8. Current repository findings

Verified from the repository and the recent compatibility tests:

- `SOL/index.html` remains a single-page live-transcription prototype. It imports the local `./moonshine/index.js` package, creates a `MicTranscriber`, uses `ModelArch.MediumStreaming`, and retains live text/completed-line callbacks. It enables word timestamps and biases the streaming decoder toward Jeff when loading the model.
- `SOL/moonshine/BUILD-INFO.txt` identifies the bundled package as Moonshine v0.1.6, SIMD-enabled and single-threaded, with the SOL word-timestamp patch applied. v0.1.6 was the latest published upstream release checked on December 10, 2026.
- The main page retains completed Moonshine `TranscriptLine` records and their word-level `WordTiming` values, but does not yet preserve a separate original-audio recording/PCM stream.
- The app now calls the deterministic Jeff transcript processor after validating timing coverage. The compiled WASM exposes TTS/G2P APIs and an English Kokoro voice catalog, but real PCM synthesis and iPhone playback have not yet been tested. Command-substituted processed echo, pause processing, animated rendering, and video export remain unimplemented.
- `SOL/transcript-processor.mjs` is the deterministic Jeff command processor. `SOL/transcript-session.mjs` adapts completed Moonshine lines into one timed-word sequence and reports specific fallback reasons when timing coverage is incomplete. Tests cover command parsing, ordinary mentions of Jeff, prior-trigger rejection, line-boundary commands, timing preservation, and fallback behavior.
- `.github/workflows/sol-tests.yml` runs JavaScript syntax checks and the SOL Node.js suite on relevant pushes and pull requests. The latest successful run (#22, commit `ce645c9`) passed all 28 tests, including compiled WASM timestamp-manifest, option-forwarding, TTS/G2P export, and English TTS catalog checks.
- `.github/workflows/build-sol-single-threaded.yml` rebuilds the pinned patched package and commits generated browser files to the same branch. The latest build workflow completed successfully. The app remains single-threaded; it has not switched to multithreaded WASM.
- Separate Vercel compatibility pages have been tested successfully by the project owner on iPhone for response headers/shared WebAssembly memory, multithreaded Moonshine transcription, and word-level timestamps. Those results remain separate from the main page's implementation.
- The Vercel compatibility project's Root Directory has been set to `SOL/`.
- The owner previously tested the main SOL preview on iPhone: the model downloaded and live microphone transcription worked. That earlier test predates the latest timestamp-enabled bundle. The latest preview for commit `32f5209` reached `READY`, but the timestamp-enabled path still needs a new real-device acceptance test.

## 9. Implementation gates

Do not move to the next gate until the current gate has repeatable evidence.

1. **Foundation gate:** compatibility checks, test runner, deterministic fixtures, and a working single-microphone PCM capture pipeline.
2. **Speech gate:** real transcription with word timings from a known audio fixture and on iPhone.
3. **Transcript gate:** command parsing and conservative pause processing pass unit tests.
4. **TTS gate:** actual bundled WASM TTS synthesis succeeds and produces playable PCM on iPhone.
5. **Timeline gate:** narration, echo, and visual timing are represented by one tested timeline.
6. **Audio gate:** processed echo, command substitution, and mixed audio pass waveform and listening checks.
7. **Visual gate:** deterministic canvas frames match expected timeline positions.
8. **Export gate:** iPhone Safari produces a valid, playable video with both audio layers.
9. **Release gate:** full end-to-end tests, error recovery, privacy review, and iPhone acceptance checklist pass.

## 10. Unresolved decisions (must not be silently guessed)

- Whether a selected TTS voice's assets load and synthesize a short, non-empty PCM sample successfully on iPhone.
- Which Moonshine voice engine and catalog voice best match the intentionally synthetic main voice.
- Whether Moonshine's transcription can reliably align its generated narration at word level, or whether a separate forced aligner is required.
- Pause-trimming threshold and minimum pause duration.
- The exact behavior for command-word substitution in the processed echo when the source command occurs after punctuation.
- Supported export aspect ratios, resolution, and frame rate.
- Maximum recording duration and acceptable memory budget on the target iPhone.
- Whether a second export path is necessary for browsers without a suitable MediaRecorder format.

**Completion rule:** A code change is not proof of a working feature. Each gate needs passing automated tests where possible and real-device evidence wherever browser or hardware behavior is involved.
