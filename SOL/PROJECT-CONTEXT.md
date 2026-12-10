# SOL Project Context and Decisions

**Purpose:** durable project memory for future SOL development sessions.  
**Product specification:** `README.md`  
**Technical foundation:** `TECHNICAL-FOUNDATION.md`  
**Transcript processing:** `TRANSCRIPT-PROCESSING.md`  
**Active branch:** `sol/transcript-processing`

This document records owner decisions, tested history, constraints, and the recommended continuation order. If a later owner instruction conflicts with this document, the later instruction takes priority. Do not silently invent answers for items marked undecided.

## 1. What SOL is

SOL is a working name for an iPhone-first speech-to-video creator by DiceeInked. The user should be able to speak naturally, use a few short spoken formatting instructions, finish recording, and receive a polished video. SOL is not intended to become a general-purpose desktop video editor.

The final output is intended to combine:
- The user's spoken message, transcribed without rewriting it by default.
- A main synthetic narration voice that intentionally sounds computer-generated/robotic.
- A much quieter, processed echo of the user's original voice.
- White, kinetic text synchronized to the main narration.
- A black-at-the-top to dark-indigo animated vortex background whose brightness responds subtly to vocal intensity.
- A real video file that can be previewed and downloaded on iPhone.

The product specification in `README.md` remains the detailed source of truth.

## 2. Hard platform and tool boundary

The only website platform tools currently in use are:

- **GitHub:** source repository, branches, commits, issues/PRs when needed, and GitHub Actions tests/builds.
- **Vercel:** static website hosting and preview deployments.

**Do not introduce Supabase.** The earlier mention of Supabase was explicitly corrected by the owner to Vercel. Do not add a database-as-a-service, a hosted backend, another hosting platform, or an external processing service without an explicit owner decision.

The current intended architecture is a static client-side website hosted by Vercel. Speech inference, audio processing, rendering, and export should run locally in the browser. The app may download publicly published model/voice assets when needed, but user microphone recordings, transcripts, and voice samples should not be uploaded by default.

Bundled browser libraries such as Moonshine WASM and browser-native APIs such as Web Audio, IndexedDB, Canvas, and MediaRecorder/WebCodecs are implementation components, not additional website hosting platforms.

## 3. Git and deployment rules

- Repository: `DiceeInked/abyssalbar`.
- SOL source folder: `SOL/`.
- Active work branch: `sol/transcript-processing`.
- Keep `main` untouched unless the owner explicitly asks for a merge or production release.
- Use branch-head compare-and-swap updates when committing through GitHub.
- Vercel project: `sol-vercel-compatibility-test`.
- Vercel project Root Directory is configured as `SOL`.
- `SOL/vercel.json` sets COOP `same-origin` and COEP `require-corp`.
- The initial architecture audit used branch head `b998d51e3ba46b380e801a5d9d2d06ffab4fc2ca`. The branch has since gained the project-context note, browser export research, and timestamp diagnostic/order guardrails. At the initial audit, the feature branch was 35 commits ahead of `main` and 0 behind.
- The active branch is `sol/transcript-processing`; check GitHub for its current head SHA before making further edits.
- Vercel branch commits create preview deployments. Confirm the latest deployment URL and `READY` status against the current commit before sharing it. Preview deployments are not production.
- GitHub Actions run #43 passed all 50 tests before the main-page shared-capture integration. The integration commit must pass its own workflow run.

## 4. Reserved spoken formatting commands

The agreed trigger is the English name **Jeff**, chosen because it is a recognizable ordinary English name and less likely to occur accidentally than a word such as “format”.

Supported commands:
- `Jeff bold`
- `Jeff italic`
- `Jeff underline`

Each command applies only to the immediately preceding spoken word. Do not introduce ranges or multi-word formatting commands yet.

Rules:
- Matching is case-insensitive.
- Punctuation attached to Jeff does not prevent matching.
- Punctuation-only tokens between Jeff and the command may be ignored.
- A normal mention of Jeff remains normal speech unless immediately followed by one of the three supported commands.
- Jeff and the command are removed from the displayed text and main synthetic narration.
- The target word remains in the main synthetic narration and receives the chosen formatting.
- Punctuation attached to a removed terminal command is preserved on the formatted word when appropriate.
- The processed echo has a special rule: at the formatted target position, the echo uses the spoken command word (for example, "underline") instead of echoing the original target word. The trigger itself is not heard in either finished voice layer.
- Moonshine is given `keyterms: "Jeff"` to encourage recognition, but keyterm bias is not a guarantee.

Do not switch the trigger back to SOL, SOUL, or “format” unless the owner explicitly changes the decision.

## 5. Speech, pause, and content rules

- Preserve the user's recognized wording by default.
- Do not silently delete filler words, repetitions, or disfluencies. Their removal rules have not been decided.
- Pause shortening should be conservative and keep meaningful pauses natural.
- The synthetic narration should be continuous where long thinking pauses are shortened.
- The processed original voice is an echo-like secondary layer, not a competing narration.
- Voice processing is intended to include bitcrushing and additional filters, with subtle gain.
- The exact voice controls, pause threshold, and export dimensions/frame rate remain undecided.

## 6. Visual and interface decisions

- iPhone is the primary target.
- Keep the initial experience minimal, with recording and finishing as the main actions. Avoid a complex desktop-style editing interface.
- The default visual is bright white sans-serif text over a vertical pure/near-black to very dark indigo gradient.
- The indigo contains a subtle moving vortex.
- Vortex brightness should react to vocal intensity/audio energy, not arbitrary text movement.
- Text is synchronized to the synthetic narration and uses formatting only where commands request it.
- Additional themes may be possible later, but the animated black-to-indigo vortex is the default.

## 7. Confirmed history, separated by test type

These are separate tests and should never be conflated:

1. The owner tested cross-origin isolation/shared WebAssembly memory on iPhone.
2. A separate multithreaded Moonshine compatibility experiment worked on iPhone. The main SOL app nevertheless uses the single-threaded WASM build; do not replace it with the multithreaded build casually.
3. A separate word-timestamp test displayed recognized speech with start/end timing for each spoken word on the owner's iPhone.
4. The earlier main live-transcription preview downloaded its model and transcribed speech accurately on iPhone.
5. The first integrated formatting attempt failed because completed lines lacked word-level timings.
6. A later timestamp-enabled integrated attempt returned timing data, but the adapter reported that timed words did not match recognized text. It preserved the raw transcript and skipped formatting. The owner tested bold, italic, and underline and reported all three did not work.
7. The current token-reconciliation adapter is intended to fix that all-or-nothing failure. It aligns recognized and timed tokens individually, keeps unmatched recognized words without fabricated timing, and parses Jeff commands from recognized text. It has passed automated regressions, including a simulation of the owner's repeated three-command test.
8. The owner tested the shared-capture harness on iPhone with a phrase containing `Jeff underline`. Speech appeared, “puppies” was underlined, the command disappeared, capture counters were non-zero, and the WAV downloaded and played back. The plain-text transcript also downloaded with the command removed; it is intentionally unformatted.
9. This device test validates the command-formatting path in the harness, but the owner did not report the timing-coverage diagnostic. Complete word-level timeline readiness remains unconfirmed.
10. After the harness test succeeded, the same `SharedCaptureSession` was integrated into `SOL/index.html`. The integrated main page still needs its own iPhone test.
11. CI has confirmed the compiled Moonshine WASM exposes TTS/G2P APIs and an English Kokoro voice manifest. This does not prove that TTS assets download or that actual synthesis returns playable PCM.
12. The processed echo, renderer, and video export have not been built.

## 8. Current technical baseline

- Moonshine is pinned to v0.1.6 for the browser bundle.
- The browser bundle is SIMD-enabled and single-threaded.
- The timestamp patch modifies the pinned WASM binding so `MicTranscriber.options()` forwards options into native model setup and timestamp-enabled manifests include `decoder_kv_with_attention.ort`.
- The app uses `ModelArch.MediumStreaming`.
- `SOL/transcript-session.mjs` performs token-level alignment; only safe matches inherit timestamps.
- Partial transcript words stay visible but untimed.
- Word start timestamps must also remain chronological across the transcript; if they run backwards, timeline readiness is false.
- `timingsAvailable` must be true before any complete word-synchronized video timeline is considered ready.
- `SOL/index.html` remains a minimal Start/Stop transcription page with a cleaned plain-text download. It now uses `SharedCaptureSession` instead of `MicTranscriber`.
- `SOL/shared-capture-session.mjs` owns one microphone stream, captures browser-provided mono PCM at the AudioContext sample rate, and feeds a separate statefully resampled 16 kHz copy to Moonshine.
- On Stop, the main page keeps the returned original PCM recording snapshot in memory for future echo processing. It is not persisted and is not uploaded.
- `SOL/capture-test.html` remains a separate test harness with capture metrics, timing diagnostics, formatted transcript display, and optional WAV export. Its capture and formatting path passed the owner's iPhone test.
- The new shared-capture integration in the main page has not yet been separately tested on iPhone.
- No persistent PCM archive, pause processor, real TTS synthesis, processed echo, animated renderer, or video exporter exists yet.

## 9. Next work, in order

1. **Verify the integrated main page on iPhone:** open the current `sol/transcript-processing` Vercel preview (confirm that it is the latest `READY` deployment). Record normal speech and a `Jeff underline` command. Confirm live transcription, cleaned formatting output, Stop/final flush, and Record Again. Then test bold, italic, an ordinary mention of Jeff, and the repeated three-command phrase.
2. **Check word-timing diagnostics:** confirm whether every output word has a trustworthy timestamp and whether the timestamps are chronological. Do not treat a partial result as timeline-ready.
3. **Verify real TTS synthesis:** use Moonshine's `TextToSpeech.synthesize()` to obtain PCM rather than `say()`, which plays audio. Download selected voice assets, synthesize a known phrase, check non-empty finite samples and sample rate, and verify playback on iPhone. Treat `kokoro_af_heart` as a test candidate only, not a final voice decision.
4. **Solve synthetic word alignment:** public TTS synthesis returns PCM and sample rate, not per-word timestamps. Test whether re-transcribing the generated narration with Moonshine word timestamps gives sufficiently accurate timing. If it does not, assess a local forced-alignment approach before building the full timeline.
5. **Build one serializable timeline:** preserve source audio offsets, edited offsets, word timestamps, pauses, format commands, TTS clips, echo clips, and text render times in one shared clock.
6. **Build the processed echo:** bitcrush/filter/gain the original captured voice, keep it quiet, and substitute the spoken command-word audio at the formatted target positions.
7. **Build the renderer:** render the dark vortex and high-contrast text from a deterministic export clock; derive vortex intensity from the audio-energy envelope.
8. **Prove browser export on iPhone:** compare WebCodecs H.264/AAC plus a browser-side MP4 muxer against Canvas + Web Audio + MediaRecorder. Feature-detect actual encoder/MIME support, never assume it. Test a short file first and verify the downloaded video outside SOL.
9. **Release acceptance:** full iPhone end-to-end test, failure recovery, privacy behavior, and a playable video with both audio layers. Keep `main` untouched until explicitly asked to release.

## 10. Research notes for media export

- AudioWorklet is designed for low-latency custom audio processing on a separate Web Audio thread and requires a secure context. Vercel's HTTPS origin satisfies the secure-hosting requirement, subject to real-device testing.
- MediaStreamAudioDestinationNode exposes a MediaStream audio track that can be added to a video recording stream.
- MediaRecorder MIME type support must be checked with `MediaRecorder.isTypeSupported()`; a positive result does not guarantee recording will succeed under all resource conditions.
- WebKit says Safari 26.0 added AudioEncoder and AudioDecoder to WebCodecs. WebCodecs can encode audio/video frames with explicit timestamps, but it does not mux those chunks into MP4; a browser-side muxer is required.
- `canvas.captureStream()` can provide the video track for a MediaRecorder fallback, but do not rely on `requestFrame()` for deterministic output without checking its availability.
- IndexedDB can store structured objects and Blob/file data and is the appropriate browser storage candidate for recoverable media chunks if persistence becomes necessary. Do not store recordings as base64 in localStorage.

Research sources:
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)
- [MDN MediaStreamAudioDestinationNode](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamAudioDestinationNode)
- [MDN MediaRecorder.isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)
- [WebKit Safari 26.0 WebCodecs changes](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [MDN WebCodecs API](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)
- [MDN WebCodecs muxing concepts](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Video_processing_concepts)
- [MDN IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)

## 11. Things not to assume

- Do not assume the latest transcript adapter works on iPhone until tested there.
- Do not assume the selected TTS catalog voice synthesizes correctly just because its manifest exists.
- Do not claim word-level timing coverage is complete if any output word is text-only.
- Do not remove fillers or repetitions without an explicit policy.
- Do not change the reserved trigger or command meanings without owner approval.
- Do not change away from the single-threaded build without a compatibility reason and a real-device test.
- Do not add Supabase, another backend, or extra website platform tools.
- Do not merge or deploy to production without explicit owner approval.
