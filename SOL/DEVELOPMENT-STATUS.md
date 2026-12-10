# SOL development status

**Product specification:** `README.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Current work branch:** `sol/transcript-processing`

## Current implementation

- `SOL/index.html` provides the minimal Start/Stop live-transcription interface and plain-text transcript download.
- It uses the locally bundled Moonshine v0.1.6 SIMD-enabled, single-threaded WASM package with `ModelArch.MediumStreaming`.
- The app configures `word_timestamps: "true"` and `keyterms: "Jeff"` before loading the model.
- The bundled WASM binding has a version-pinned SOL patch. It forwards transcriber options through `MicTranscriber.options()` and includes `decoder_kv_with_attention.ort` in the streaming model manifest when word timestamps are enabled.
- Completed Moonshine lines and their `words` arrays are passed to `transcript-session.mjs`. Timing coverage and text agreement are checked before the command parser can alter anything.
- `transcript-processor.mjs` handles the Jeff bold/italic/underline commands and retains timestamps plus source references for future echo substitution.
- If timings are missing or inconsistent, SOL preserves the original transcript and reports why formatting was skipped.

## Verified

- The earlier separate iPhone tests verified cross-origin headers/shared WebAssembly memory, multithreaded compatibility, and standalone word timestamps. Those are separate test pages, not proof of the integrated app behavior.
- The owner previously tested the main live-transcription page on iPhone and confirmed the model downloaded and recognized speech accurately. This was before the current timestamp-enabled package was deployed.
- The prior integrated command attempt failed on iPhone because completed lines had no word timings. That is the issue the current build addresses.
- The current Moonshine v0.1.6 build was rebuilt successfully by GitHub Actions from the pinned upstream tag after applying the SOL patch.
- The actual compiled WASM module was loaded in Node CI. Its medium-streaming English manifest includes `decoder_kv_with_attention.ort` when the timestamp option is on and does not include that additional asset when the option is off.
- CI verified that `MicTranscriber` forwards both `word_timestamps` and the Jeff key term into model loading, and that `Transcriber` passes the option into native manifest lookup and native model construction.
- GitHub Actions run #19, commit `32f5209`, passed all 26 tests.
- Vercel preview for commit `32f5209` reached `READY`: https://sol-vercel-compatibility-test-3pb95kc2d-dicee-inked.vercel.app/

## Not yet verified

The latest timestamp-enabled preview has **not** yet been tested on the owner's iPhone. Automated tests prove that the compiled module requests the attention decoder and that its TTS catalog is present. They do not prove that the browser downloads and loads those assets successfully on iPhone, that real speech produces populated `words` arrays, or that TTS synthesizes playable PCM.

The command-processing milestone remains open until a real-device recording confirms word timings and Jeff formatting work end to end.

## Next acceptance test

On the latest preview, record each phrase separately:

1. `The word apple. Jeff bold.` Expected: “apple” is bold; the command words disappear.
2. `This is interesting. Jeff italic.` Expected: “interesting” is italic.
3. `Look at this. Jeff underline.` Expected: “this” is underlined.
4. `My friend Jeff likes Google Slides.` Expected: ordinary speech remains unchanged.
5. Try a case where Moonshine splits the trigger and command across completed lines.

A successful result should state that word timings were retained and show the expected formatting. If the result still reports missing timings, capture its exact status text and transcript for the next diagnosis.

## Next engineering milestones

1. Confirm timestamp-enabled real-device transcription and Jeff command processing.
2. Preserve the original PCM recording alongside transcription using one shared microphone capture pipeline.
3. Add conservative pause processing and a shared edit timeline.
4. Verify that the compiled WASM actually includes working TTS and synthesize a known test phrase.
5. Build the processed echo layer and command-word substitution.
6. Build the synchronized text/vortex renderer and real video export.

No TTS, original-PCM archive, echo layer, pause trimming, animated renderer, or video export is implemented yet.
