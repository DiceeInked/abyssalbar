# SOL development status

**Product specification:** `README.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Current work branch:** `sol/transcript-processing`

## Confirmed hosting and browser compatibility

The project owner tested the following on an actual iPhone using separate Vercel compatibility pages:

- The Vercel origin returned the expected COOP/COEP headers.
- Safari reported `crossOriginIsolated` and `SharedArrayBuffer` as available and created shared WebAssembly memory.
- A separate multithreaded Moonshine v0.1.6 browser test loaded and transcribed microphone speech accurately.
- A separate timestamp test returned words with individual start and end positions.

These were separate compatibility tests. They do not prove that the main app has switched to the multithreaded package or preserves a separate original-audio recording.

## Vercel project

The Vercel project is named `sol-vercel-compatibility-test` and is associated with `DiceeInked/abyssalbar`. It is a preview/compatibility project, not a production release.

The project Root Directory is `SOL`, and `SOL/vercel.json` configures the cross-origin isolation headers. The preview for commit `64f7073` reached `READY`. Preview URL: `https://sol-vercel-compatibility-test-k5ntvljy4-dicee-inked.vercel.app/`. It is a branch preview, not a production deployment.

## Verified and failed milestones

- **Live transcription:** passed the user's iPhone test. The model downloaded and accurately transcribed a live microphone test.
- **Standalone word timestamps:** passed a separate iPhone compatibility test, returning individual word start/end positions.
- **Previous integrated command attempt:** failed the user's iPhone test. The recognized SOL/SOUL trigger and command remained in the transcript, and no formatting appeared. This was not a successful milestone.
- **Current Jeff command implementation:** updated in code, covered by automated tests, and deployed to a preview. It has **not yet been retested on the user's iPhone**.
- **Video generation:** not implemented or tested.

## Current application state

- `SOL/index.html` provides the minimal Start/Stop recording flow, live transcript display, and plain-text transcript download.
- It imports the locally bundled `./moonshine/index.js` package and uses `MicTranscriber` with `ModelArch.MediumStreaming`.
- The bundled Moonshine package remains SIMD-enabled and single-threaded.
- The app retains completed `TranscriptLine` objects from Moonshine's `onLine` callback, including their `words` arrays and word-level timestamps.
- `transcript-session.mjs` combines the completed-line words, checks line-level text/timing agreement and complete final-transcript coverage, and preserves the original transcript if the check fails.
- `transcript-processor.mjs` reserves only `Jeff` followed by `bold`, `italic`, or `underline`. It removes the trigger and command from processed transcript text, applies formatting to the immediately preceding word, and retains the command word's timing reference for future echo substitution.
- The app calls Moonshine's key-term feature with `Jeff` to encourage that spelling. This bias does not guarantee speech-recognition accuracy.
- The result screen distinguishes missing or mismatched timing data from a case where timings are available but no Jeff command was recognized.
- GitHub Actions run #17 for commit `64f7073` passed JavaScript syntax checks, Vercel configuration validation, and all 23 SOL unit tests.

## Current verification step

Test the preview on the user's iPhone with these cases:

1. Say: `The word apple. Jeff bold.` Expected: "apple" is bold, and "Jeff bold" is removed.
2. Say: `This is interesting. Jeff italic.` Expected: "interesting" is italic, and "Jeff italic" is removed.
3. Say: `Look at this. Jeff underline.` Expected: "this" is underlined, and "Jeff underline" is removed.
4. Say: `My friend Jeff likes Google Slides.` Expected: unchanged ordinary speech.
5. Include a phrase where Moonshine splits the trigger and command across separate transcript lines.

The result screen should make it clear whether processing was skipped because word timings were missing/mismatched or because no Jeff command was detected. Do not mark the command-processing milestone iPhone-verified until these tests pass on the actual device.

## Not implemented yet

- A shared microphone capture pipeline that preserves the original PCM recording as a second audio source.
- Pause shortening.
- Synthetic narration generation and verified word alignment.
- Processed echo audio and command-word substitution.
- The animated background and synchronized text renderer.
- Final video encoding, download, and playback verification.
