# SOL

**Project specification and implementation notes**  
**Status:** Minimal live-transcription prototype under development  
**Project location:** `SOL/` in the Abyssal Bar repository  
**Name:** SOL is a working name.  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`

SOL is a minimal, iPhone-first speech-to-video creation tool. The user speaks, SOL transcribes the recording, interprets short spoken formatting commands, and creates a finished video with kinetic text, synthetic narration, and a quiet processed version of the user's voice.

The goal is not to make a general-purpose video editor. The goal is to let someone create a polished talking-text video by speaking naturally and giving a few simple spoken instructions.

---

## 1. Core workflow

1. The user opens SOL and taps **Record**.
2. SOL records the user's microphone audio.
3. Speech is transcribed into text with timing information, ideally at word level. The timing should also preserve the locations and lengths of pauses.
4. SOL recognizes reserved spoken formatting commands and converts them into formatting instructions instead of ordinary transcript text.
5. The user taps **Finish** when they are done.
6. SOL prepares the narration, aligns the original voice as a processed secondary audio layer, builds the animated text video, and combines everything.
7. The user previews and downloads the finished video.

The interface should keep this process straightforward. Recording and finishing should be the primary actions, not a complicated editing timeline.

## 2. Transcription and timing

- SOL should transcribe what the user says and retain timing information for words or short phrases.
- Word-level timestamps are strongly preferred because they allow text, synthetic speech, the processed voice, formatting commands, and visual effects to stay synchronized.
- The timing data should capture pauses, including longer gaps where the speaker is thinking.
- SOL should use the timing information to shorten unnecessary dead air while keeping the narration natural.
- Pause removal should adjust the timing of the generated narration, rather than making abrupt cuts in the main synthetic voice.
- Meaningful pauses should still be possible. Not every pause should automatically disappear.
- Preserve the user's spoken wording by default. Pause trimming should not silently rewrite what the user said.
- The exact rules for removing filler words, repeated words, or other speech disfluencies have not been decided. They should not be removed automatically without a defined rule or user control.

The synthetic voice is the main narration. Because it reads the prepared transcript, it can sound continuous even when the original recording contains long thinking pauses.

## 3. Spoken formatting commands

SOL uses a deliberately small command grammar.

A command is identified by the spoken trigger **Jeff**, followed by one supported command. The command applies to the immediately preceding spoken word. Matching is case-insensitive. Punctuation attached to the trigger, or punctuation-only tokens between the trigger and command, do not prevent recognition. An ordinary mention of “Jeff” is preserved unless it is followed immediately by one of the supported commands. The app also gives “Jeff” to Moonshine as a key term to encourage that spelling, but this does not guarantee perfect recognition. The parser does not accept the previous SOL/SOUL trigger.

For example:

```text
I really like puppies. Jeff underline.
```

This should produce the equivalent of:

```text
I really like <u>puppies</u>.
```

The first commands are:

| Spoken command | Text result |
| --- | --- |
| `Jeff underline` | Underline the preceding word |
| `Jeff bold` | Make the preceding word bold |
| `Jeff italic` | Italicize the preceding word |

Command rules:

- Commands are one word each. Do not support multi-word instructions such as "underline the last three words."
- The command applies to the previous word, not a range of words.
- The trigger word and command should not appear in the processed displayed transcript.
- The trigger word and command should not be spoken by the main synthetic narration.
- The command should be interpreted as an instruction, not as part of the user's ordinary spoken message.
- Punctuation immediately before a command should not prevent it from targeting the preceding word.
- Punctuation attached to the command token at the end of a spoken phrase is carried back to the formatted word, so removing the instruction does not accidentally remove the sentence-ending punctuation.
- A normal use of the name Jeff remains ordinary speech unless it is immediately followed by one of the three supported commands.
- The command list can be expanded later, but the initial implementation should stay simple and reliable.

## 4. Audio design

The final video has two synchronized audio layers.

### Main voice: synthetic narration

- A text-to-speech voice reads the prepared transcript.
- This is the primary and clearly audible voice.
- It should sound intentionally synthetic and recognizably computer-generated, rather than trying to sound like a natural human speaker.
- The user should be able to customize the selected synthetic voice. The exact customization controls and available voices are still to be decided.
- It reads the actual spoken message, with formatting commands removed.
- It should preserve the intended speech order and the adjusted timing after unnecessary long pauses are shortened.

### Secondary voice: processed recording

- The user's original recorded voice is synchronized with the synthetic narration.
- It is played quietly underneath the synthetic voice. It is an echo-like secondary layer, not a separate competing narration.
- The original voice is processed with bitcrushing and additional filters so that it resembles the selected synthetic voice more closely.
- The processed layer should remain subtle enough that the main synthetic narration is always easy to understand.
- The processed recording should follow the same adjusted timing as the synthetic narration.

### Formatting-command audio effect

There is one special behavior for formatting commands.

When a command formats a word, the main synthetic voice still says the original word normally. However, the processed secondary voice should say the command word in the echo layer instead of echoing that original word.

Example:

**User recording:** "I really like puppies. Jeff underline."

- **Main synthetic voice:** "I really like puppies."
- **Processed secondary voice:** Echoes the spoken words, but at the formatted word it echoes "underline" instead of "puppies."

The trigger word "Jeff" is not intended to be spoken in either finished layer.

This command substitution is an intentional creative effect and should not change what the main narration says.

## 5. Default visual theme

The default theme is a dark, minimal, cinematic composition.

### Background

- The background is a vertical gradient.
- The top begins at pure or near-pure black.
- It gradually fades downward into a very dark indigo.
- The indigo is not a stationary flat color.
- The lower indigo region should contain a subtle moving vortex.
- The vortex should move continuously and organically, rather than looking like a loud or obvious spinning graphic.
- As the voice speaks, areas of the indigo should become slightly brighter in response to vocal intensity.
- Stronger vocal moments should produce more noticeable local brightness changes. Quieter moments should allow the indigo to become darker again.
- The visual movement should be driven by the audio signal or an audio-energy envelope, not by arbitrary text animation.
- The effect should remain subtle and atmospheric so it does not compete with the words.

### Text

- Text is bright white for high contrast against the background.
- Use a conventional, clean sans-serif font.
- Ordinary text uses the regular font weight.
- Bold, underline, and italic formatting are applied only where spoken commands request them.
- Text should appear in synchronization with the synthetic narration.
- Text presentation should feel intentional and readable, not like a static transcript dumped onto a screen.
- Text effects should support the message rather than overwhelm it.

### Other themes

SOL should be designed so that themes can be selected. The black-to-dark-indigo animated vortex is the default theme. Other theme designs are not specified yet.

## 6. Interface and iPhone requirements

iPhone is the primary target. Small-screen use is a core requirement, not a later mobile adaptation.

- The interface should be minimalistic and uncomplicated.
- Layout and controls must work comfortably on a small iPhone screen.
- Recording and finishing controls should be easy to reach and understand.
- Avoid dense settings panels, desktop-style toolbars, and a traditional video-editing timeline.
- Recording should begin only after a clear user action and microphone permission.
- SOL should handle interruptions and recording errors gracefully.
- The finished video should be previewable and downloadable on iPhone.
- The experience should also remain responsive on larger screens, but desktop design must not compromise the mobile experience.

The exact button layout, typography, recording indicator, and theme-selection interface are not finalized.

## 7. Exported video

- SOL generates a real downloadable video, not just an animated preview.
- The video contains the animated background, synchronized text, main synthetic narration, and processed secondary voice.
- The finished audio and video must remain synchronized throughout the export.
- The result should play correctly after download, outside the SOL page.
- Export should provide clear feedback and handle failures without losing the user's recording or transcript.
- Video dimensions, aspect-ratio choices, frame rate, and output quality still need to be selected. A vertical social-video format is a reasonable candidate for the first default, but it is not a locked requirement.

## 8. Technical direction

The following is a possible implementation approach, not a requirement to use every specific technology.

| Part | Current intended browser-side approach |
| --- | --- |
| Hosting and source control | GitHub repository and GitHub Actions; Vercel static hosting/deployments |
| Microphone recording | One `getUserMedia` stream and one Web Audio capture graph |
| Transcription | Bundled Moonshine WASM running locally in the browser |
| Word timestamps | Moonshine `word_timestamps` with the streaming attention decoder; validate alignment before timeline use |
| Command interpretation | Small local parser for the reserved Jeff trigger and one-word commands |
| Synthetic narration | Bundled Moonshine TTS candidate; verify real PCM synthesis before committing to it |
| Voice processing | Web Audio API / offline audio processing, filters, bitcrushing, and mixing |
| Animated background | Canvas or WebGL, driven by the final audio-energy envelope |
| Text animation | Canvas text rendered from the shared project timeline |
| Video export | Browser-side WebCodecs with a local MP4 muxer when supported; feature-detected MediaRecorder fallback |

### Timing and audio alignment

Timing is one of the most important engineering problems.

The system needs to align the synthetic narration with the processed original recording even though the two voices have different sound characteristics and may have different natural durations.

A likely approach is to use timestamped transcript segments as the source timeline, generate narration in short segments, and explicitly schedule the original processed audio against those segments. Formatting-command substitution needs special handling so the processed echo uses the command recording at the correct point while the synthetic narration still speaks the formatted word.

The final renderer should use one shared timeline for text, background animation, and both audio layers.

### iPhone browser compatibility

The application must feature-detect browser capabilities rather than assume every API or codec is available. Recording, audio processing, speech recognition, and video encoding should each have a tested fallback or a clear compatibility message. WebCodecs is a promising current export path, but it does not create MP4 containers by itself; a browser-side muxer is needed. MediaRecorder remains a candidate fallback, with its actual MIME type checked at runtime.

The built-in browser speech-recognition API should not be the only transcription path. Its availability and behavior vary between browsers, and it is not reliable enough to make it the foundation of SOL's iPhone experience.

### Privacy and recording handling

- Explain when microphone audio is sent to an external transcription or speech service.
- Request microphone access only when needed.
- Use secure connections.
- Do not retain recordings longer than required for the user's project unless the user explicitly chooses to save them.
- Provide a clear way to discard a recording and its associated transcript.
- Do not send recordings to third-party services without making that behavior clear.

## 9. Suggested implementation stages

These are development milestones, not a reduction of the intended final feature set.

1. **Recording foundation:** Build the mobile interface, microphone recording, finish flow, and a reliable transcript.
2. **Transcript and commands:** Add word timing, the Jeff command parser, and the initial underline, bold, and italic commands.
3. **Synthetic narration:** Generate the main synthetic voice and establish a shared timing system.
4. **Processed echo:** Add the synchronized, bitcrushed and filtered original voice, including command-word substitution.
5. **Visual renderer:** Add the white text, black-to-indigo gradient, animated vortex, and audio-reactive brightness.
6. **Video export:** Combine the visuals and both audio layers into a downloadable video and test playback on iPhone.
7. **Polish:** Refine voice customization, theme selection, error handling, performance, and small-screen usability.

The final goal is to implement the complete intended experience, not to stop permanently at an early prototype.

## 10. Design principles

- Speaking is the primary editing method.
- Spoken commands should be short, predictable, and easy to remember.
- The synthetic voice is the main narration; the user's processed voice is its quiet echo.
- The command-word substitution in the echo is intentional and should be preserved.
- The background should be atmospheric and audio-reactive, not distracting.
- The interface should stay minimal and iPhone-first.
- SOL should generate a finished composition rather than expose a complicated editing workspace.
- Avoid adding general-purpose video-editor features that do not support this specific workflow.

## 11. Decisions still open

These details should be decided during development rather than silently assumed:

- Whether the bundled Moonshine transcription and timestamp path is sufficiently accurate and reliable on the target iPhone.
- Whether the bundled Moonshine TTS and an English catalog voice can deliver the intentionally robotic sound and useful customization.
- How the user customizes the synthetic voice.
- How aggressively long pauses should be shortened and how intentional pauses are preserved.
- Whether filler words or repeated words are ever removed.
- Which additional one-word commands, if any, should be supported after the initial three.
- Which export aspect ratios and resolutions should be offered.
- Whether users can edit transcription mistakes before generating the final video.
- What additional themes should be available beyond the default animated black-to-indigo theme.

---

**This document is the current source of truth for SOL's intended behavior.** New implementation decisions should preserve the requirements above unless the project owner explicitly changes them.


# SOL implementation status

**Product specification:** sections 1–11 above  
**Project decisions and continuity:** `PROJECT-CONTEXT.md`  
**Technical architecture:** `TECHNICAL-FOUNDATION.md`  
**Transcript-processing details:** `TRANSCRIPT-PROCESSING.md`  
**Active development branch:** `sol/transcript-processing`

## Current implementation

SOL is currently an iPhone-first live-transcription prototype. The full speech-to-video workflow in the product specification remains the target; it is not yet implemented.

The current page:

- Loads the locally bundled Moonshine v0.1.6 SIMD-enabled single-threaded WebAssembly build.
- Uses the `MediumStreaming` speech model.
- Requests `word_timestamps: "true"` and biases recognition toward the reserved trigger word `Jeff`.
- Keeps completed transcript lines and their word timing objects.
- Reconciles recognized text tokens with timed tokens individually. Only exact normalized token matches inherit timestamps.
- Keeps a recognized word even when its timing cannot be safely matched. It does not invent a timestamp or discard the whole transcript because one token differs.
- Applies the `Jeff bold`, `Jeff italic`, and `Jeff underline` commands from recognized text, including when a command crosses completed-line boundaries.
- Preserves punctuation attached to a removed command by transferring it to the formatted word where appropriate.
- Displays technical timing diagnostics when some words could not be aligned.
- Downloads the processed transcript as a text file.

## Most recent issue and correction

The previous iPhone test showed that Moonshine returned word timings, but the aligned word sequence did not exactly match the recognized line text. The previous adapter rejected the entire recording, so no formatting was shown.

The current adapter uses token-level sequence alignment instead. It assigns timing only to exact token matches, preserves unmatched recognized words without timestamps, and still parses formatting instructions from the recognized text. This avoids losing valid formatting because of one alignment mismatch, while correctly keeping the full video timeline unavailable when timing coverage is incomplete.

The new adapter has passed automated regression tests, including a simulation of the repeated `Jeff bold`, `Jeff italic`, and `Jeff underline` phrase that previously failed. The new adapter has **not yet been retested on the project owner's iPhone**.

## Latest code verification

- Latest transcript-logic commit: `c3464f4ffa0187e5fdfe240fe778c77472d3828e`; current branch head at the latest audit: `b998d51e3ba46b380e801a5d9d2d06ffab4fc2ca`
- GitHub Actions run #34 passed all 37 tests, including the repeated real-world command regression and chronological timestamp validation.
- The tests include the actual compiled Moonshine WASM timestamp manifest, options forwarding, TTS/G2P exports, the English Kokoro voice manifest, transcript parsing, token-level timing reconciliation, partial timing, punctuation preservation, and the repeated real-world command test.
- The latest branch preview reached `READY`: [Open the SOL preview](https://sol-vercel-compatibility-test-7wpgnfz4c-dicee-inked.vercel.app/).
- This is a development preview, not a production release.

Automated tests prove the deterministic code paths. They do not prove that this latest adapter now behaves correctly with real iPhone microphone data.

## Verification still required on iPhone

Record the following phrases separately:

1. `The word Apple. Jeff bold.`
2. `This is interesting. Jeff italic.`
3. `Look at this. Jeff underline.`
4. `My friend Jeff likes Google Slides.`
5. The repeated phrase: `Testing testing one two three Jeff bold. Testing testing one two three Jeff italic. Testing testing one two three Jeff underline.`

Check both the rendered formatting and the result status. If there are still timing mismatches, open **Timing diagnostics** and share the recognized text/timed-word comparison. Formatting may be applied while some words remain untimed; that is expected in this recovery stage. Do not treat the result as ready for video generation until timing coverage is complete.

## Not implemented yet

- A separate preserved PCM copy of the original microphone recording.
- Conservative pause shortening and a shared project timeline.
- Actual TTS asset download, PCM synthesis, and verified word alignment.
- The quiet processed echo layer and command-word substitution.
- The animated black-to-indigo vortex and synchronized kinetic text.
- Final video encoding, export, download, and playback verification.

**Release rule:** do not call SOL complete or merge the feature branch until real-device speech formatting and timing pass, and the later audio, visual, and export milestones have their own verification evidence.
