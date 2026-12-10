# SOL

**Project specification and implementation notes**  
**Status:** Minimal live-transcription prototype under development  
**Project location:** `SOL/` in the Abyssal Bar repository  
**Name:** SOL is a working name.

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

| Part | Possible technology or approach |
| --- | --- |
| Microphone recording | Browser microphone access and MediaRecorder |
| Transcription | A reliable speech-to-text service |
| Word timestamps | Transcription with word-level timing, or a separate alignment step |
| Command interpretation | A small parser that recognizes the reserved SOL trigger and one-word commands |
| Synthetic narration | A configurable text-to-speech service |
| Voice processing | Web Audio API filters, bitcrushing, and mixing |
| Animated background | Canvas or WebGL, driven by audio intensity |
| Text animation | Canvas or another renderable text layer |
| Video export | Combine rendered visuals and mixed audio into a video file |

### Timing and audio alignment

Timing is one of the most important engineering problems.

The system needs to align the synthetic narration with the processed original recording even though the two voices have different sound characteristics and may have different natural durations.

A likely approach is to use timestamped transcript segments as the source timeline, generate narration in short segments, and explicitly schedule the original processed audio against those segments. Formatting-command substitution needs special handling so the processed echo uses the command recording at the correct point while the synthetic narration still speaks the formatted word.

The final renderer should use one shared timeline for text, background animation, and both audio layers.

### iPhone browser compatibility

The application must feature-detect browser capabilities rather than assume every API or codec is available. Recording, audio processing, speech recognition, and video encoding should each have a tested fallback or a clear compatibility message.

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

- Which transcription service provides the best accuracy and word-level timing for the cost and privacy trade-offs.
- Which text-to-speech provider or voices can deliver the intentionally robotic sound and useful customization.
- How the user customizes the synthetic voice.
- How aggressively long pauses should be shortened and how intentional pauses are preserved.
- Whether filler words or repeated words are ever removed.
- Which additional one-word commands, if any, should be supported after the initial three.
- Which export aspect ratios and resolutions should be offered.
- Whether users can edit transcription mistakes before generating the final video.
- What additional themes should be available beyond the default animated black-to-indigo theme.

---

**This document is the current source of truth for SOL's intended behavior.** New implementation decisions should preserve the requirements above unless the project owner explicitly changes them.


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
