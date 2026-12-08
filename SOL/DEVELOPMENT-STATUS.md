# SOL development status

**Product specification:** `README.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Current work branch:** `sol/transcript-processing`

## Confirmed hosting and browser compatibility

The project owner successfully tested the following on an actual iPhone using separate Vercel compatibility pages:

- The Vercel origin returned the expected COOP/COEP headers.
- Safari reported `crossOriginIsolated` and `SharedArrayBuffer` as available and created shared WebAssembly memory.
- A separate multithreaded Moonshine v0.1.6 browser test loaded and transcribed microphone speech accurately.
- A separate timestamp test returned words with individual start and end positions.

These results prove the tested browser/hosting combinations. They do **not** mean that the main app has switched to the multithreaded package or that it preserves a separate original audio recording.

## Vercel project

The Vercel project is named `sol-vercel-compatibility-test` and is associated with `DiceeInked/abyssalbar`. It is a preview/compatibility project, not a production release.

The project Root Directory is `SOL`, and `SOL/vercel.json` configures the required cross-origin isolation headers. The project owner previously tested the main preview on iPhone: the speech model downloaded successfully and the page accurately transcribed live microphone speech. The preview for the current transcript-integration code reached `READY` and its Vercel commit status is successful. Preview URL: `https://sol-vercel-compatibility-test-67co9mhvu-dicee-inked.vercel.app/`. This is a branch preview (`target: null`), not a production deployment.

## Latest completed milestone

The project owner tested the main SOL preview on iPhone. The model downloaded completely and live transcription accurately captured the spoken test. The pre-integration automated test run (#12, commit `4acc638`) passed. The new transcript-integration commit (`ed6f21c`) also passed GitHub Actions run #14, including JavaScript syntax checks, Vercel configuration validation, and the full SOL Node.js test suite.

This confirms the live-transcription milestone only. It does not verify final video generation or playback.

## Current application state

- `SOL/index.html` retains the minimal Start/Stop recording flow and plain-text transcript download.
- It imports the locally bundled `./moonshine/index.js` package and uses `MicTranscriber` with `ModelArch.MediumStreaming`.
- The bundled Moonshine package remains SIMD-enabled and single-threaded.
- The app now retains completed `TranscriptLine` objects from Moonshine's `onLine` callback, including the `words` array and word-level timestamps.
- After Stop, `transcript-session.mjs` validates complete timing coverage, combines words across completed lines, and passes them to `transcript-processor.mjs`.
- Recognized `SOL` / `SOUL` formatting commands are removed only when complete timing coverage is available. Otherwise, the app keeps the original transcript unchanged.
- The result screen renders bold, italic, and underline formatting. The processed word objects, original timings, command metadata, and echo-source references remain in memory after Stop.

The transcript integration has passed automated verification and the matching Vercel preview build. An iPhone retest of the new command-processing behavior is still pending.

## Not implemented yet

- A shared microphone capture pipeline that preserves the original PCM recording as a second audio source.
- Pause shortening.
- Synthetic narration generation and verified word alignment.
- Processed echo audio and command-word substitution.
- The animated background and synchronized text renderer.
- Final video encoding, download, and playback verification.

## Next verification steps

1. Confirm the new GitHub Actions test run passes.
2. Confirm the updated Vercel preview is ready.
3. Test ordinary speech and each of the three SOL formatting commands on iPhone, including a phrase that Moonshine splits into multiple transcript lines.
4. Only then mark the transcript integration as iPhone-verified.
