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

These results prove the tested browser/hosting combinations. They do **not** mean that the main `SOL/index.html` page has already switched to the multithreaded package, preserved word timings, or integrated the transcript processor.

## Vercel project

The Vercel project is named `sol-vercel-compatibility-test` and is associated with the `DiceeInked/abyssalbar` repository. It is a preview/compatibility project, not a production release.

The project Root Directory has been set to `SOL`, and `SOL/vercel.json` holds the required cross-origin isolation headers. The latest preview deployment, for commit `9623e64`, reached Vercel's `READY` state. Its build logs show `Build Completed` and `Deployment completed`. The project owner subsequently opened that preview on iPhone, confirmed the speech model downloaded successfully, and confirmed accurate transcription from the main page. This is a branch preview (`target: null`), not a production deployment. Preview URL: `https://sol-vercel-compatibility-test-o5qga03o2-dicee-inked.vercel.app`.

## Latest real-device verification

The project owner tested the latest Vercel preview on their iPhone after the Root Directory was corrected. The main SOL page loaded its speech model completely and accurately transcribed the owner's spoken test. This confirms that the deployed page, its model download, microphone transcription, and the tested iPhone browser combination work together for the current live-transcription milestone.

This does not yet verify retention of word-level timings, integration of the separate transcript processor, preservation of an original audio track, TTS, audio mixing, or final video export.

## Current application state

- `SOL/index.html` is still the minimal live-transcription page with Start, Stop, and plain-text transcript download.
- It imports the locally bundled `./moonshine/index.js` package and uses `MicTranscriber` with `ModelArch.MediumStreaming`.
- The repository's bundled Moonshine package remains SIMD-enabled and single-threaded.
- The main page does not yet retain the Moonshine word-timing records or preserve the original recording as a separate audio source.
- `SOL/transcript-processor.mjs` is a separate, deterministic module. It is not yet connected to the recording page.

## Transcript processor and automated checks

The processor supports the initial `bold`, `italic`, and `underline` commands. It recognizes `SOL` and the speech-recognition variant `SOUL`, case-insensitively, and tolerates dotted trigger spelling and punctuation-only tokens between trigger and command. It preserves original source timing references and the command-word reference needed for the later echo substitution.

The GitHub Actions workflow `.github/workflows/sol-tests.yml` checks the transcript processor's syntax, parses the inline JavaScript in `SOL/index.html`, validates `SOL/vercel.json`, and runs the deterministic Node.js tests. Run #10 passed all steps for commit `671a0f5`, including the 15 transcript tests. It does not establish that the main page integrates the processor or works end-to-end on iPhone.

## Not implemented yet

- Shared microphone capture that feeds transcription while preserving the original audio.
- Live retention and processing of `TranscriptLine.words` / word-level timestamps in the main app.
- Integration of spoken commands into the app's transcript flow.
- Pause shortening.
- Synthetic narration generation and verified word alignment.
- Processed echo audio and command-word substitution.
- The animated background and synchronized text renderer.
- Final video encoding, download, and playback verification.

## Next step

Integrate the live Moonshine timed words and the tested transcript processor into SOL's recording flow without breaking the now-verified model download and live transcription behavior. Then verify the processed transcript on the user's iPhone.
