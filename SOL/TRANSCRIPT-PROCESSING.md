# SOL transcript processing

**Status:** Connected to the main recording page; iPhone verification of command processing is pending.

## Input and recording flow

The main page uses Moonshine v0.1.6 `MicTranscriber`. Its completed-line callback receives a `TranscriptLine` object, including the `words` array with absolute `start`, `end`, and `confidence` values. SOL retains those completed line objects until recording stops.

`transcript-session.mjs` combines the words from all completed lines before running `processTimedWords`. This matters because a target word, the `SOL` trigger, and its command can be split across Moonshine line boundaries.

Before removing any words, the adapter checks that the timed tokens cover the complete final transcript. It compares the spoken letter/number sequence in each completed line and in the full transcript with the timed-word sequence. If any line lacks timings, if the text does not match, or if a trailing partial line remains, SOL keeps the original transcript unchanged and does not remove possible commands.

The input contract for `processTimedWords(words)` is:

- `text`: recognized word or punctuation token.
- `start`: absolute start time in seconds from the beginning of the audio stream.
- `end`: absolute end time in seconds.
- `confidence`: optional numeric confidence value from 0 to 1.

The current Moonshine type declaration is in `moonshine/types.d.ts`.

## Command behavior

The supported commands are:

- `SOL bold`
- `SOL italic`
- `SOL underline`

The trigger accepts `SOL` and the speech-recognition variant `SOUL`, case-insensitively. Punctuation attached to the trigger is ignored, including dotted spelling such as `S.O.L.`. Punctuation-only tokens between the trigger and command are also skipped and removed with a recognized pair. The three commands are matched without case sensitivity.

A recognized pair applies its format to the immediately preceding spoken word. Both command tokens, plus punctuation-only separator tokens between them, are removed from the displayed transcript and main narration text. An ordinary use of `soul` is preserved unless it is followed by a supported command.

If the command is unknown, or there is no preceding word to format, the words remain ordinary speech. Punctuation immediately attached to the target word is preserved. Punctuation reported as its own token is also preserved and receives the same formatting.

A second command cannot reuse a word that was already targeted by the immediately preceding command pair. A new spoken word is required before another formatting command can be applied.

## Current app behavior

During recording, the live view continues to show Moonshine's unprocessed live text. After Stop, SOL processes the retained completed-line word timings and displays the resulting transcript with bold, italic, and underline styling. The downloadable text file contains the processed transcript text.

If complete word timing coverage is unavailable, SOL deliberately displays and downloads the original transcript unchanged. This prevents command handling from accidentally deleting speech when timing data is incomplete.

The processed word objects remain in memory after Stop, including original source timings, formatting metadata, and the `echoSource` reference for each word. The current app does not yet use these objects to process the recorded audio.

## Output contract

The processor result contains:

- `words`: the words to display and read in the main narration. Each retains its original source timing, has a `formatting` object, and carries an `echoSource` reference.
- `commands`: metadata identifying each command and its target/source indices.
- `removedSourceIndices`: indices of the trigger and command tokens removed from the main transcript.
- `transcriptText` and `narrationText`: the resulting text with recognized commands removed.

For ordinary words, `echoSource` points to that same recorded word. For a formatted word, `echoSource` points to the recorded command word instead. This is only an alignment instruction for the future audio stage; this module does not process or move audio.

## Explicit non-goals

This stage does not:

- remove pauses or alter timing;
- remove filler words or repeated words;
- rewrite or autocorrect recognized speech;
- preserve a separate original audio recording;
- generate synthetic narration;
- edit, resample, or mix recorded audio;
- render video or export a video file.

Those behaviors require separate specifications and tests. The original recording and timestamps remain untouched by this module.

## Tests

Run the dependency-free Node.js test suite from the repository root:

```sh
node --check SOL/transcript-processor.mjs
node --check SOL/transcript-session.mjs
node --test SOL/tests/*.test.mjs
```

The GitHub Actions workflow `.github/workflows/sol-tests.yml` runs these checks when SOL files change. The tests cover command parsing, punctuation, timing preservation, completed-line integration, commands that cross line boundaries, and safe fallback when timing coverage is incomplete.

Real-device acceptance still requires the project owner to test the command flow on iPhone Safari.
