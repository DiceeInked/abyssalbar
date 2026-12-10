# SOL Technical Foundation

**Product:** SOL, the iPhone-first spoken speech-to-video creator  
**Product specification:** `README.md`  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`  
**Current branch:** `sol/transcript-processing`  
**Deployment:** Vercel static preview, with the project root set to `SOL/`  
**Primary target:** iPhone Safari

This document separates the current implementation from the planned final architecture. A source file existing in the repository is not proof that its behavior works in a browser.

## 1. Product objective

A user records one spoken message. SOL transcribes it, interprets short spoken formatting commands, prepares a synthetic narration, adds a quiet processed echo of the original recording, renders synchronized text against an animated background, and exports a real video file.

The primary product requirements remain in `README.md`. This document describes the technical path toward those requirements.

## 2. Current hosting and runtime constraints

- The app is a static browser application hosted on Vercel.
- Vercel's Root Directory is `SOL/`.
- `SOL/vercel.json` supplies `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- The bundled Moonshine package is v0.1.6, SIMD-enabled and single-threaded.
- The package is rebuilt from the pinned upstream v0.1.6 source by `.github/workflows/build-sol-single-threaded.yml`, with the version-pinned patch in `SOL/moonshine-patches/enable-word-timestamps.py`.
- The app uses the single-threaded package. A separate multithreaded compatibility test has been performed, but that does not mean the main app uses the multithreaded build.
- Do not place private API keys in the browser bundle.
- User recordings and transcripts should remain on-device by default. Model assets may be downloaded from their published source and cached locally.
- Verify cross-origin model asset loading on the actual deployed origin. `COEP: require-corp` requires appropriate cross-origin permission for remote resources.

## 3. Current app flow

`SOL/index.html` is currently a compact single-page Start/Stop transcription interface. It:

1. Dynamically imports `SOL/shared-capture-session.mjs` and the transcript-session adapter.
2. Creates a `SharedCaptureSession`, which loads Moonshine's `Transcriber` with `ModelArch.MediumStreaming`.
3. Requests `word_timestamps: "true"` and `keyterms: "Jeff"` during model loading.
4. Receives partial text through `onText`.
5. Retains completed transcript lines through `onLine`, including defensive copies of their word-timing arrays.
6. Uses one microphone stream and one AudioContext. The shared capture session retains original-rate mono PCM while sending a separate resampled 16 kHz copy to Moonshine.
7. On Stop, flushes Moonshine's final completed line, releases capture resources, and returns the original PCM recording snapshot.
8. Keeps that recording snapshot in memory for later echo processing, processes the completed transcript plus trailing partial text, and allows the user to download the cleaned text.

The capture architecture was first tested in `SOL/capture-test.html` on iPhone. After that test succeeded, the same `SharedCaptureSession` was integrated into the main page. The integrated main page still needs its own iPhone acceptance test.

## 4. Word-timestamp model loading

Moonshine's `word_timestamps` option is disabled by default and requires the streaming attention decoder asset.

The current package patch connects the option through the real WASM loading path:

- The legacy `MicTranscriber.options()` API stores and forwards its requested native options.
- The shared-capture path passes native options directly through `Transcriber.load({ options })`.
- The patched `Transcriber.load()` passes the timestamp flag to the native dependency-manifest function.
- The native manifest includes `decoder_kv_with_attention.ort` for the English medium-streaming model when timestamps are requested.
- The option list is forwarded into native transcriber construction.

CI loads the actual compiled WASM module and verifies that the timestamp-enabled manifest includes `decoder_kv_with_attention.ort`, while the non-timestamp manifest does not. It also verifies the option-forwarding path. This verifies package configuration and manifest generation, not that every iPhone recording will produce perfect word alignment.

Reference documentation: [Moonshine word-level timestamps](https://github.com/moonshine-ai/moonshine/blob/main/docs/word-level-timestamps.md) and [Moonshine transcriber options](https://github.com/moonshine-ai/moonshine/blob/main/docs/api/options.md).

## 5. Transcript reconciliation and formatting

The previous implementation used an all-or-nothing rule: if the concatenated timed words differed from a completed line's text, the app rejected the entire recording and skipped formatting. The owner's latest iPhone test exposed this weakness: the app reported that timed words did not match the recognized text, and none of the formatting commands appeared.

The replacement design is token-based and conservative:

1. Recognized `TranscriptLine.text` is authoritative for the words displayed to the user.
2. The adapter splits the recognized line text into tokens and compares those tokens with the line's aligned `words` tokens.
3. A longest-common-subsequence alignment maps exact normalized token matches to their original timing objects.
4. A text token with no exact timing match is kept in the transcript but receives no `start` or `end` values.
5. Unmatched timing tokens are recorded in diagnostics; they are never substituted for recognized text.
6. Commands are parsed from the recognized text stream, including words whose timing is missing.
7. A command can therefore still format the correct recognized word when an unrelated token in the same line has a timing mismatch.
8. `timingsAvailable` is true only when every output word has a valid matched timing. Partial formatting is not treated as a complete video timeline.
9. Trailing partial text is retained without fabricated timing.
10. If a command's terminal punctuation would otherwise disappear with the removed command token, that punctuation is transferred to the target word unless punctuation is already present.

The adapter exposes diagnostics by line: recognized text, joined timed-word text, unmatched recognized tokens, unmatched timed tokens, and invalid timing tokens. The result screen includes a **Timing diagnostics** disclosure so a real-device mismatch can be investigated from its actual input rather than guessed.

This design deliberately separates two capabilities:
- **Formatting availability:** recognized text can be safely parsed and formatted.
- **Timeline readiness:** every displayed word has a trustworthy timing match.

Partial formatting is useful for the transcript editor, but it does not unlock video generation. SOL must have complete timing coverage before it treats the transcript as a fully synchronized timeline.

Implementation files:
- `SOL/transcript-processor.mjs`: deterministic Jeff command grammar and output word metadata.
- `SOL/transcript-session.mjs`: Moonshine line normalization, token matching, partial timing support, and diagnostics.
- `SOL/tests/transcript-processor.test.mjs`
- `SOL/tests/transcript-session.test.mjs`

## 6. Spoken command grammar

The reserved trigger is `Jeff`, followed by one of:

- `bold`
- `italic`
- `underline`

The command applies to the immediately preceding recognized spoken word. Matching is case-insensitive. Punctuation around the trigger is ignored for trigger matching. Punctuation-only tokens between trigger and command do not prevent matching. An ordinary use of “Jeff” remains ordinary speech unless immediately followed by a supported command.

The trigger and command are removed from the displayed/main narration text. The original command word's source timing is retained as the formatted word's `echoSource`, to support the later special echo substitution.

Punctuation at the end of a removed command is preserved on the formatted word when appropriate. The parser does not rewrite other speech, remove filler words, or autocorrect recognized language.

## 7. Shared microphone capture: integrated implementation

The final product needs the same microphone audio for transcription and the processed echo track. It must not independently open two microphone sessions.

The reusable capture module and its test harness are:
- `SOL/shared-capture-session.mjs`
- `SOL/capture-test.html`
- `SOL/tests/shared-capture-session.test.mjs`

The capture module:
1. Loads Moonshine's pinned `Transcriber` with `ModelArch.MediumStreaming`, `word_timestamps: "true"`, and `keyterms: "Jeff"`.
2. Requests one `getUserMedia({ audio: true })` stream after the user starts capture.
3. Creates one `AudioContext` and uses its sample rate as the original capture rate.
4. Prefers an `AudioWorkletNode` that downmixes incoming channels to mono and transfers PCM chunks to the main thread.
5. Falls back to `ScriptProcessorNode` if AudioWorklet is unavailable or its module cannot be installed.
6. Retains an owned copy of each browser-provided mono PCM chunk in memory at the original AudioContext sample rate.
7. Feeds a separate copy through `StreamingLinearResampler` into Moonshine's `Stream.addAudio(..., 16000)` and `Stream.transcribe()`.
8. Flushes the streaming transcriber on Stop, then closes the stream, transcriber, media track, graph nodes, and AudioContext.
9. Exposes an in-memory recording snapshot with sample rate, sample count, duration, and mono PCM. The test page can export it to WAV when explicitly requested.

The stateful linear resampler carries its fractional sample position across AudioWorklet chunks. This avoids restarting the resampling position at every small input block. It is still a linear interpolator, not a high-quality band-limited resampler; evaluate audio quality and speech accuracy on the target device before treating this as the final DSP implementation.

The owner tested `SOL/capture-test.html` on iPhone and confirmed that speech appeared, “puppies” was underlined, the spoken `Jeff underline` command was removed, the capture metrics were non-zero, the WAV downloaded and played back, and the text transcript downloaded without the command. Plain text is intentionally unformatted. The owner did not report the timing-coverage diagnostic, so this test does not establish complete word-timeline readiness.

After that successful test, `SOL/index.html` was migrated to `SharedCaptureSession`. The integrated main page has not yet been separately tested on iPhone. CI unit tests with injected microphone, audio-graph, and transcriber fakes cover deterministic capture orchestration, not all Safari behavior.

### Pinned Moonshine API findings

Inspection of the pinned v0.1.6 WASM source confirms:
- `Transcriber.load({ language, modelArch, options })` loads the model and accepts native options.
- `Transcriber.createStream()` creates a streaming session.
- `Stream.addAudio(Float32Array, 16000)` accepts mono float PCM.
- `Stream.transcribe()` emits transcript events.
- `Stream.stop()` flushes the active line before completion.
- The existing `MicTranscriber` uses this same lower-level stream but owns its own microphone and AudioContext.

The main page now uses this shared capture path and keeps the returned original PCM snapshot in memory after Stop. The next device check should test the integrated Start/Stop flow on the main page, not only the separate harness.

References: [Moonshine v0.1.6 Transcriber](https://github.com/moonshine-ai/moonshine/blob/v0.1.6/language-bindings/wasm/src/transcriber.ts), [Stream](https://github.com/moonshine-ai/moonshine/blob/v0.1.6/language-bindings/wasm/src/stream.ts), and [MicTranscriber](https://github.com/moonshine-ai/moonshine/blob/v0.1.6/language-bindings/wasm/src/mic-transcriber.ts).

## 8. Synthetic narration

The compiled single-threaded WASM module has been verified in CI to expose its TTS and G2P APIs. CI also verifies that the English Kokoro voice catalog returns entries and that a selected English voice resolves to a non-empty asset manifest.

Still required:
- Download the selected voice assets from the manifest.
- Load the TTS engine successfully in a browser.
- Synthesize a short known sentence.
- Confirm the result is non-empty, finite mono PCM with a valid sample rate.
- Listen to the result and verify playback on iPhone.
- Decide whether TTS can be aligned reliably by re-transcribing its output, or whether a forced-alignment mechanism is required.

The default should be a catalog synthetic voice, not voice cloning. The original recording is intended for the quieter processed secondary layer.

### TTS API finding

The pinned v0.1.6 `TextToSpeech` API exposes `synthesize(text)`, which returns mono `Float32Array` PCM and a sample rate without playing it. `say(text)` is the playback-oriented method. For final rendering, use `synthesize()` and schedule or mix its returned samples on the shared timeline; do not use a method that plays through the device speakers as the composition engine.

The documented example uses `new TextToSpeech().language('en_us').voice('kokoro_af_heart')`. Treat that voice as a test candidate only, not a locked product choice. A real synthesis gate must call `load()`, synthesize known text, validate finite/non-empty samples and sample rate, and play the result on the target iPhone.

Reference: [Moonshine v0.1.6 TextToSpeech](https://github.com/moonshine-ai/moonshine/blob/v0.1.6/language-bindings/wasm/src/text-to-speech.ts).

## 9. Processed echo and shared timeline

The original PCM should be processed locally using deterministic DSP: bit-depth reduction, sample-rate reduction, filtering, and controlled gain.

For a formatted word:
- Main narration speaks the recognized word.
- Processed echo uses the spoken command word instead of echoing the recognized word.

A serializable project timeline should be the source of truth for:
- Original audio source offsets.
- Edited timeline offsets.
- Transcript words and their source timestamps.
- Formatting spans and command source references.
- Pause-trim decisions.
- Synthetic narration clip offsets and durations.
- Processed echo clip offsets and durations.
- Visual text start/end times.
- Total composition duration.

Do not let the text renderer and audio layers invent separate clocks.

## 10. Visual renderer and export

The default visual target is the black-to-dark-indigo gradient and subtle animated audio-reactive vortex described in the product README.

The eventual renderer should:
- Render high-contrast white text and its bold/italic/underline styling.
- Drive vortex brightness from the audio energy envelope.
- Use a deterministic frame clock during export.
- Render at a fixed output resolution and frame rate.

### Current Safari export research

Two browser-only export paths deserve a small iPhone proof-of-concept before choosing the production renderer:

1. **WebCodecs path:** Safari 26.0 added `AudioEncoder` and `AudioDecoder` support to WebCodecs. Video and audio frames can be encoded separately with explicit timestamps, which suits SOL's shared timeline. However, WebCodecs does not mux a playable MP4 container; a browser-side muxer library is also required. Feature-detect `VideoEncoder`, `AudioEncoder`, and successful `isConfigSupported()` results, and test the exact H.264/AAC configurations on-device.
2. **MediaRecorder fallback:** WebKit documents Safari's MediaRecorder support for MP4 with H.264 video and AAC audio. A canvas video track can be combined with a Web Audio `MediaStreamAudioDestinationNode` track and passed to MediaRecorder. Check `MediaRecorder.isTypeSupported()`, handle runtime recorder errors, and verify the resulting file. A positive MIME support check is not a guarantee that recording will succeed under all resource conditions.

`canvas.captureStream()` and `MediaStreamAudioDestinationNode` are practical ingredients for the fallback. Do not rely on manual `requestFrame()` for deterministic export without checking compatibility because that method is not universally available. If WebCodecs is used, generate frames from an explicit timeline and encode audio/video with matching timestamps.

References:
- [WebKit: Safari 26.0 features](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [MDN: WebCodecs API](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)
- [MDN: WebCodecs video/container/muxing concepts](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Video_processing_concepts)
- [WebKit: MediaRecorder API](https://webkit.org/blog/11353/)
- [MDN: MediaRecorder MIME detection](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)
- [MDN: canvas.captureStream()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream)
- [MDN: MediaStreamAudioDestinationNode](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamAudioDestinationNode)

No real video renderer or export pipeline is implemented yet. These are researched implementation candidates, not verified SOL features.

## 11. Storage and privacy

- Keep active work in memory by default.
- Use IndexedDB for recoverable project data or audio chunks if persistence is needed.
- Use Cache Storage for downloaded speech/TTS models.
- Never store large recordings in `localStorage` or base64 strings.
- Provide explicit discard/clear-project controls before saving projects.
- Do not upload recordings, transcripts, or voice samples by default.
- Explain model downloads and on-device speech processing clearly.

## 12. Test strategy

The SOL GitHub Actions workflow performs JavaScript syntax checks and runs `node --test SOL/tests/*.test.mjs`.

The current suite covers:
- Compiled Moonshine timestamp manifest and loader option forwarding.
- Compiled TTS/G2P exports and English Kokoro voice manifest.
- Jeff command matching, punctuation, command removal, and source references.
- Exact line timing matches.
- Token-level text/timing mismatch reconciliation.
- Formatting when an unrelated word is unmatched.
- Commands split across completed lines.
- Trailing partial text.
- Duplicate line ids and malformed input.
- The repeated `Testing testing one two three Jeff ...` pattern from the latest iPhone test.

Before the main-page migration, GitHub Actions run #43 passed all 50 tests. The main-page integration has triggered a new workflow run; its result must be checked before calling this revision CI-verified. The shared-capture tests cover continuous resampling, AudioWorklet graph setup, ScriptProcessor fallback, Stop/flush, and resource cleanup.

Automated CI does not prove real iPhone microphone behavior. Maintain a repeatable iPhone acceptance checklist and do not mark a feature device-verified without the actual device test.

## 13. Current implementation findings

- `SOL/index.html` remains the compact mobile Start/Stop transcription UI and now uses `SharedCaptureSession`.
- `SOL/shared-capture-session.mjs` owns the single microphone stream, retains original-rate mono PCM, and supplies Moonshine with a separate 16 kHz copy.
- `SOL/index.html` retains the stopped recording snapshot in memory for future echo processing. It is not persisted or uploaded.
- `SOL/capture-test.html` remains a separate test harness for examining capture statistics, timing diagnostics, and WAV export; its shared-capture path has passed the owner's iPhone test.
- Website development/hosting tools are GitHub and Vercel only. There is no Supabase project or separate application backend in the current architecture.
- The app uses the patched local Moonshine v0.1.6 single-threaded WASM bundle and the MediumStreaming model.
- The timestamp-enabled English streaming manifest includes `decoder_kv_with_attention.ort`.
- `MicTranscriber.options()` forwards `word_timestamps` and `keyterms: Jeff`.
- Transcript formatting now remains available even when some recognized tokens cannot be aligned. Unmatched words retain text but no timing.
- A partial timing result is **not** considered ready for video generation.
- A fully populated but non-chronological timing sequence is also rejected as not timeline-ready.
- The main page now preserves browser-provided original-rate mono PCM in memory after Stop. The capture harness passed an iPhone recording and WAV playback test; the main-page integration still needs its own iPhone test.
- TTS synthesis, processed echo audio, pause shortening, animated rendering, and video export remain unimplemented.

## 14. Release gates

1. **Transcription/formatting gate:** the latest timestamp-enabled token-reconciliation path must pass the real iPhone acceptance phrases, including the user's repeated command phrase.
2. **Timing gate:** all output words must have valid, correctly aligned timestamps. A partial result is not timeline-ready.
3. **Capture gate:** one microphone pipeline must preserve PCM while feeding transcription.
4. **TTS gate:** selected voice assets load and a known sentence synthesizes to playable PCM on iPhone.
5. **Timeline gate:** original, synthetic, echo, and visual events share one tested timeline.
6. **Audio gate:** processed echo and command-word substitution pass waveform and listening checks.
7. **Visual gate:** deterministic canvas frames match timeline positions and remain readable.
8. **Export gate:** iPhone Safari creates a valid, playable video with both audio layers.
9. **Release gate:** full end-to-end, privacy, error-recovery, and device-acceptance checks pass.

A successful build or unit test is not an iPhone acceptance test. Do not merge into `main` or label SOL release-ready before these gates have evidence.
