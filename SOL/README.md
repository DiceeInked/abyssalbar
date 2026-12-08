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

A command is identified by the spoken trigger **SOL**, followed by one supported command. The command applies to the immediately preceding spoken word. Matching is case-insensitive. Because speech recognition may transcribe the spoken trigger as **SOUL**, that spelling is accepted as an alias too. Punctuation attached to the trigger, or punctuation-only tokens between the trigger and command, do not prevent recognition. For example, `S.O.L.`, `SOL, bold`, and `soul. underline` are accepted. An ordinary use of “soul” is preserved unless it is followed by one of the supported commands.

For example:

```text
I really like puppies. SOL underline.
```

This should produce the equivalent of:

```text
I really like <u>puppies</u>.
```

The first commands are:

| Spoken command | Text result |
| --- | --- |
| `SOL underline` | Underline the preceding word |
| `SOL bold` | Make the preceding word bold |
| `SOL italic` | Italicize the preceding word |

Command rules:

- Commands are one word each. Do not support multi-word instructions such as "underline the last three words."
- The command applies to the previous word, not a range of words.
- The trigger word and command should not appear in the displayed transcript.
- The trigger word and command should not be spoken by the main synthetic narration.
- The command should be interpreted as an instruction, not as part of the user's ordinary spoken message.
- Punctuation immediately before a command should not prevent it from targeting the preceding word.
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

**User recording:** "I really like puppies. SOL underline."

- **Main synthetic voice:** "I really like puppies."
- **Processed secondary voice:** Echoes the spoken words, but at the formatted word it echoes "underline" instead of "puppies."

The trigger word "SOL" is not intended to be spoken in either finished layer.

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
2. **Transcript and commands:** Add word timing, the SOL command parser, and the initial underline, bold, and italic commands.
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


## 12. Current prototype status

The first browser prototype is available at `SOL/index.html`.

Implemented in the current prototype:

- Mobile-first recording interface with microphone permission handling.
- Microphone audio recording through the browser MediaRecorder API.
- Live browser speech recognition when the browser provides it, with manual transcript entry and correction as a fallback.
- Initial spoken command parsing for `SOL underline`, `SOL bold`, and `SOL italic`.
- Live visual preview with the moving black-to-indigo vortex, responding to microphone energy while recording.
- Local device text-to-speech voice selection and playback preview.
- A browser video export path that combines the animated canvas with a processed version of the original recording.

Known prototype limitations:

- Browser speech recognition is not a dependable final transcription engine. A reliable transcription service and true word-level alignment are still needed.
- The transcript's current reveal timing during export is a simple progression, not accurate per-word synchronization.
- Device speech synthesis is available for preview only. It is not yet embedded as the main narration in the exported video.
- The current exported video's audio is a processed version of the original recording used temporarily. It does not yet implement the final two-layer synthetic narration plus quiet processed echo.
- Command-word substitution in the processed echo is not yet implemented.
- Automatic pause shortening is not yet implemented.
- The browser-native voice list depends on the voices installed on the device and does not yet provide a dedicated customizable robotic voice.

The current prototype is an early working foundation, not the completed SOL experience. The next major engineering step is choosing and integrating transcription and text-to-speech services with word-level timing that can feed the same export timeline.


## 13. Current prototype status

SOL is still an early live-transcription prototype, not the completed speech-to-video product.

### Hosting and repository

- GitHub repository: `DiceeInked/abyssalbar`; GitHub is the source of truth.
- The Vercel project `sol-vercel-compatibility-test` is used for preview and compatibility work. It is not a production release.
- The app's Vercel project root is `SOL/`. `SOL/vercel.json` supplies the COOP and COEP response headers used for cross-origin isolation.
- Earlier iPhone tests established that Vercel can serve the required headers and that Safari can use SharedArrayBuffer and shared WebAssembly memory. Those checks were performed on separate compatibility pages, not on the finished SOL workflow.

### Latest iPhone verification

The project owner opened the latest Vercel preview on their iPhone, confirmed that the speech model downloaded completely, and confirmed that the main SOL page accurately transcribed their spoken test. This validates the deployed live-transcription milestone. It does not validate the not-yet-implemented video creation pipeline.

### Current transcription page

- `SOL/index.html` is a single-page live-transcription interface with Start, Stop, and transcript download.
- It imports the locally bundled Moonshine JavaScript package from `./moonshine/index.js` and uses `MicTranscriber` with the English streaming model.
- The repository's bundled Moonshine v0.1.6 build is SIMD-enabled and single-threaded. A separate multithreaded Moonshine compatibility test succeeded on the user's iPhone, but that build has not yet replaced the app's bundled package.
- A separate word-timing compatibility test also succeeded on the user's iPhone and returned word start/end times. The current recording page does not yet retain those word-timing records.

### Transcript processing

- `SOL/transcript-processor.mjs` is a pure processing module for timed words.
- Its tested command grammar supports case-insensitive SOL/SOUL trigger spellings, dotted or punctuated trigger text, punctuation-only tokens between trigger and command, and the three one-word formatting commands.
- The parser preserves original timing references and records the command-word source for later echo substitution.
- This module is not yet connected to `SOL/index.html` or to a live Moonshine timestamp session.
- GitHub Actions runs syntax checks and the deterministic Node.js transcript tests when SOL files change.

### Not implemented yet

The current app does not yet capture and preserve the original audio in a shared PCM pipeline, apply spoken formatting to the live transcript, perform pause trimming, generate the final synthetic narration, create the processed echo layer, render the animated background/text, or export the final video. Its current download is a plain-text transcript.

The next implementation step is to connect Moonshine's real `TranscriptLine.words` timing records to the recorder and the tested processor, while preserving the existing Start/Stop behavior. That integration must be tested on an actual iPhone before it is marked complete.
