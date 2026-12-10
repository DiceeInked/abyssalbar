# SOL development status

**Product specification:** `README.md`  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Transcript implementation notes:** `TRANSCRIPT-PROCESSING.md`  
**Active branch:** `sol/transcript-processing`

## Current code state

- Branch head: `c1a84cbd06be84c133f47d15291e0816eb322332`.
- The main app, `SOL/index.html`, remains the compact iPhone-first live-transcription UI and still uses Moonshine `MicTranscriber`.
- Moonshine is pinned to v0.1.6, SIMD-enabled and single-threaded, using `ModelArch.MediumStreaming`.
- The main page requests `word_timestamps: "true"` and `keyterms: "Jeff"`.
- Transcript processing performs token-level alignment. Exact recognized/timed word matches keep timing; unmatched recognized words remain visible without fabricated times.
- Jeff formatting can still apply when an unrelated word is untimed. Partial and out-of-order timestamps are not considered ready for a video timeline.
- A separate experimental shared-capture path now exists in `SOL/shared-capture-session.mjs` and `SOL/capture-test.html`. It uses one microphone stream, retains browser-provided mono PCM in memory, and feeds a resampled copy to Moonshine's lower-level stream API.
- The shared-capture module prefers AudioWorklet and falls back to ScriptProcessorNode. Its streaming resampler preserves its fractional position across audio chunks.
- The experimental capture page can render Jeff formatting and download the captured audio as WAV. It does not alter the main page.

## Verified

- The pinned Moonshine build was rebuilt by GitHub Actions with the version-specific word-timestamp patch.
- CI confirms the compiled WASM timestamp-enabled English MediumStreaming manifest includes `decoder_kv_with_attention.ort`.
- CI confirms options forwarding, TTS/G2P exports, and an English Kokoro voice manifest. Actual TTS synthesis is still unverified.
- Transcript regression tests cover alignment mismatches, Jeff formatting, punctuation transfer, trailing partial text, chronological timestamp validation, and the repeated command phrase.
- Shared-capture tests cover one-stream capture orchestration, original PCM retention, 16 kHz transcription copies, chunk-continuous resampling, AudioWorklet setup, ScriptProcessor fallback, final flush, and cleanup.
- GitHub Actions run #42 passed all **50 tests**.
- The latest Vercel preview for commit `c1a84cb` reached `READY`: https://sol-vercel-compatibility-test-4aribcpqh-dicee-inked.vercel.app/

These automated tests do not prove that iPhone Safari successfully captures microphone audio, downloads the WAV, or returns accurate word timings. Both the token-reconciliation path and the experimental shared-capture path still need real iPhone verification.

## Next iPhone verification

Open the experimental page:

[Shared-capture test page](https://sol-vercel-compatibility-test-4aribcpqh-dicee-inked.vercel.app/capture-test.html)

Make a short recording containing normal speech and one or more Jeff commands. After Stop, verify that:
- The transcript appears and the formatting commands are removed/applied.
- Duration, original sample rate, captured sample count, and chunk count are non-zero.
- The capture method reports AudioWorklet or the ScriptProcessor fallback.
- The timing coverage and any alignment diagnostics are displayed.
- The downloaded `sol-original-capture.wav` contains the recorded speech when played back.

Then test the main page separately for:
1. `The word Apple. Jeff bold.`
2. `This is interesting. Jeff italic.`
3. `Look at this. Jeff underline.`
4. `My friend Jeff likes Google Slides.`
5. The repeated three-command phrase recorded in `README.md`.

The main-page migration to shared capture should wait until the experimental test succeeds on iPhone.

## Remaining work

1. Verify the shared-capture prototype and current Jeff formatting on iPhone.
2. Integrate the verified shared-capture module into the main Start/Stop flow.
3. Build and verify real Moonshine TTS asset loading, PCM synthesis, and playback.
4. Determine how to align generated narration words with the shared timeline.
5. Build the processed echo and formatted-word command substitution.
6. Add conservative pause processing and the shared project timeline.
7. Build the dark vortex/text renderer and test iPhone video export.

SOL remains a development preview, not a release. Keep `main` untouched until the owner explicitly asks to release.
