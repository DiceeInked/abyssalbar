# SOL development status

**Product specification:** `README.md`  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Transcript implementation notes:** `TRANSCRIPT-PROCESSING.md`  
**Active branch:** `sol/transcript-processing`

## Current code state

- The main page, `SOL/index.html`, now uses `SharedCaptureSession` for its Start/Stop recording flow.
- The capture session opens one microphone stream and one AudioContext.
- Browser-provided mono PCM is retained in memory at the AudioContext sample rate. A separate statefully resampled 16 kHz copy is sent to Moonshine.
- On Stop, Moonshine is flushed and the original PCM recording snapshot is retained in the main page's memory for future echo processing. It is not uploaded or persisted.
- The app still uses the pinned, SIMD-enabled, single-threaded Moonshine v0.1.6 bundle and `ModelArch.MediumStreaming`.
- The main page requests `word_timestamps: "true"` and `keyterms: "Jeff"`.
- `SOL/transcript-session.mjs` aligns recognized words to timed words individually. Unmatched recognized words remain visible without fabricated timestamps.
- Jeff formatting is applied to the rendered result. The transcript download is deliberately plain text: it contains the cleaned words, not visual styling.
- The UI remains a minimal iPhone-first Start/Stop interface. TTS, echo processing, animation, and video export are not implemented.

## iPhone verification

The owner tested the separate `SOL/capture-test.html` harness on iPhone and confirmed:

- Spoken words appeared in the transcript.
- “Puppies” was underlined and the spoken `Jeff underline` command disappeared.
- Capture duration, original sample rate, original PCM sample count, audio chunk count, and Moonshine input count were non-zero; a capture method was reported.
- The WAV downloaded and played back with the recorded speech.
- The text transcript downloaded with the spoken command removed. Its lack of underline is expected for a plain-text file.

This confirms that the shared-capture path and the tested underline command work in the harness on the owner's iPhone. The reported result did not include the timing-coverage diagnostic, so full word-level timeline readiness is not yet confirmed.

After that harness test, the same shared-capture module was integrated into `SOL/index.html`. The integrated main page still needs a separate iPhone test.

## Automated verification

- GitHub Actions run [#48653856389](https://github.com/DiceeInked/abyssalbar/actions/runs/48653856389) passed for the integrated main-page revision.
- The workflow's JavaScript syntax and Vercel configuration checks succeeded.
- **50 tests passed, 0 failed.**
- Automated tests validate deterministic session behavior with mocked capture dependencies. They do not replace the main-page iPhone test.

## Next iPhone test

Open the latest `READY` Vercel preview for `sol/transcript-processing` and test the main SOL page:

1. Record a short phrase with ordinary speech followed by `Jeff underline`.
2. Confirm the target word is underlined and the command is removed.
3. Stop and confirm the final words are included.
4. Use Record Again and confirm a fresh recording can start.
5. Test `Jeff bold`, `Jeff italic`, an ordinary mention of Jeff, and the repeated three-command phrase.
6. Open Timing diagnostics and check whether all output words have valid timestamps in chronological order.

Do not treat a partial timing result as ready for a synchronized video timeline.

## Remaining work

1. Verify the integrated main page on iPhone and confirm timing coverage.
2. Prove real Moonshine TTS asset loading, PCM synthesis, and playback on iPhone.
3. Determine reliable word alignment for generated narration.
4. Build the shared timeline and conservative pause processing.
5. Build the quiet processed echo and the command-word substitution effect.
6. Build the dark vortex renderer and synchronized kinetic text.
7. Test a real video export and playback on iPhone.

SOL remains a development preview, not a release. Keep `main` untouched until the owner explicitly asks for release.
