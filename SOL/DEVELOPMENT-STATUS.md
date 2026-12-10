# SOL development status

**Product specification:** `README.md`  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`  
**Technical plan:** `TECHNICAL-FOUNDATION.md`  
**Transcript implementation notes:** `TRANSCRIPT-PROCESSING.md`  
**Active branch:** `sol/transcript-processing`

## Latest code state

- Transcript logic commit: `c3464f4ffa0187e5fdfe240fe778c77472d3828e`. Current branch head at the latest audit: `b998d51e3ba46b380e801a5d9d2d06ffab4fc2ca`.
- The app remains a minimal iPhone-first live-transcription prototype.
- It uses the locally bundled Moonshine v0.1.6 SIMD-enabled single-threaded WASM package.
- The app enables `word_timestamps: "true"` and biases speech recognition toward `Jeff`.
- The package build now requests the streaming attention decoder through the patched manifest.
- The transcript adapter does token-level alignment rather than rejecting the whole recording when one word differs.
- Exact recognized/timed word matches keep timestamps. Unmatched recognized words remain text-only, with no fabricated timing.
- Formatting commands are interpreted from the recognized transcript even when an unrelated word is untimed.
- The result screen shows diagnostics for mismatched recognized and timed tokens.
- A partial-timing transcript is not considered a complete video timeline.
- A fully timed but non-chronological word sequence is also marked not ready for video synchronization.

## Latest user-device finding

The latest iPhone test reported that none of the Jeff commands were applied. Its status message said the timed words did not match the recognized text, so the previous implementation preserved the entire raw transcript and skipped formatting.

The new code specifically addresses that all-or-nothing failure mode. It token-aligns each recognized line against its timed word list and only assigns timestamps to exact matches. It still preserves the original recognized words when alignment fails, and it allows commands to be processed from the recognized text.

**Important:** the new token-reconciliation behavior has passed automated tests but has not yet been retested by the project owner on iPhone. Do not describe this issue as resolved on-device until that test succeeds.

## Verified infrastructure and WASM checks

- Website source control and CI use GitHub. Static hosting/deployments use Vercel. These are the only website platform tools currently in scope; there is no Supabase or separate application backend.
- Vercel preview deployments use the repository's `SOL/` root directory and `SOL/vercel.json` cross-origin isolation headers.
- The Moonshine v0.1.6 single-threaded package rebuild passed its dedicated GitHub Actions build workflow.
- CI loads the actual compiled WASM module and confirms that the timestamp-enabled English MediumStreaming manifest includes `decoder_kv_with_attention.ort`.
- CI confirms option forwarding through `MicTranscriber.options()` and into native construction.
- CI confirms the compiled WASM exposes TTS and G2P APIs.
- CI confirms the English Kokoro voice catalog and an English voice asset manifest are available.
- These checks do not prove that the latest iPhone model download, runtime inference, TTS synthesis, or playback works.

## Latest transcript regression run

GitHub Actions run #34 passed **37 tests**, including the repeated-phrase regression, stable diagnostic labels, and a test that rejects fully matched but out-of-order timestamps.

## Current preview and device-test instruction

The development preview for the current code branch is:

[Open the latest SOL development preview](https://sol-vercel-compatibility-test-7wpgnfz4c-dicee-inked.vercel.app)

This is a preview deployment, not production. Its verified Vercel state is `READY`, source is branch `sol/transcript-processing`, commit is `b998d51`, and target is `null` (preview). Open it on iPhone Safari and test the phrases in `README.md` under “Verification still required on iPhone”.

When an alignment mismatch occurs, open the **Timing diagnostics** disclosure. It shows:
- The recognized line text.
- The joined timed-word text.
- Recognized tokens without exact timing matches.
- Timed tokens that did not match recognized text.

This detail is needed to identify whether the remaining problem is a recognition mismatch, word segmentation, or an actual timing-model issue.

## Remaining work

- Real-device validation of the new token-reconciliation and Jeff command flow.
- Complete word timing coverage, with no text-only tokens, before building a video timeline.
- Preserve the original PCM recording using a shared capture pipeline.
- Pause processing and shared timeline.
- Actual TTS asset download, synthesis, and iPhone playback.
- Processed echo and command-word substitution.
- Animated vortex/text rendering.
- Final video encoding and playback verification.

SOL is not release-ready. The remaining gates are described in `TECHNICAL-FOUNDATION.md`.
