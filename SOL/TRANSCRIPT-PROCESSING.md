# SOL transcript processing

**Current implementation:** token-level alignment with partial timing support  
**Source modules:** `transcript-processor.mjs`, `transcript-session.mjs`

## Why this adapter changed

The previous adapter compared the concatenated word-timing text with the recognized line text as one all-or-nothing string. If any word was different, the whole recording fell back to the unformatted transcript. The latest iPhone test reached this path and skipped bold, italic, and underline.

The current adapter treats recognized text and timing data as two related but separate outputs:
- The recognized line text is authoritative for what SOL displays.
- A timing token is attached only when its normalized text exactly matches a recognized token in sequence.
- An unmatched recognized token stays visible but has no timing.
- An unmatched timing token is reported in diagnostics and is not substituted for recognized speech.
- Jeff commands are parsed from the recognized text, so an unrelated timing mismatch does not disable formatting.

This design allows a transcript to display formatting while still marking the timeline incomplete. It never invents timestamps.

## Moonshine input

The app uses `Transcriber` and `Stream` from the locally bundled Moonshine v0.1.6 WASM package through `SharedCaptureSession`.

Before loading the model, SOL requests:

- `word_timestamps: "true"`
- `keyterms: "Jeff"`

The completed-line callback yields a `TranscriptLine` with a `text` string and `words` array. The public `WordTiming` fields are `text`, `start`, `end`, and `confidence`. Start and end are absolute seconds from the beginning of the stream.

The build patch enables `MicTranscriber.options()` in the pinned WASM wrapper and passes the word-timestamp setting into native manifest resolution. The English MediumStreaming manifest then includes `decoder_kv_with_attention.ort`.

## Token alignment algorithm

For each completed line:

1. Split the recognized `line.text` into whitespace-separated display tokens.
2. Normalize each token for matching using Unicode normalization, lowercasing, and punctuation-insensitive lexical comparison.
3. Split/normalize the timed-word tokens in the same way.
4. Find an ordered longest-common-subsequence alignment between the recognized and timed tokens.
5. Copy `start`, `end`, and `confidence` only for exact normalized sequence matches.
6. Keep unmatched recognized tokens as text-only tokens.
7. Record the recognized and timed tokens that did not match.
8. Combine all lines in order before command parsing so a Jeff command can cross a Moonshine line boundary.
9. Preserve any trailing partial text reported by the live text callback, but leave it untimed.

The adapter never sorts timings or guesses positions. A line with one mismatch does not erase otherwise valid matches or block text-level command parsing.

## Output readiness flags

`processCompletedTranscriptLines(lines, fullTranscriptText)` returns:

- `words`: recognized tokens with formatting metadata and source references. Tokens with a safe timing match also contain `start`, `end`, and possibly `confidence`.
- `commands`: the formatting commands that were parsed.
- `removedSourceIndices`: trigger and command token indices removed from the displayed/main narration text.
- `transcriptText` / `narrationText`: recognized text with supported command pairs removed.
- `formattingAvailable`: true when text tokens were available to process.
- `timingsAvailable`: true only when every output word has valid matched timestamps.
- `timingIssue`: the reason the complete-timing gate is not satisfied.
- `timingCoverage`, `alignedWordCount`, `totalWordCount`: timing coverage counts.
- `diagnostics`: per-line recognized text, timed-word text, unmatched recognized/timed tokens, and invalid timing tokens.

The distinction matters:
- When `formattingAvailable` is true but `timingsAvailable` is false, the transcript may display bold/italic/underline, but it is **not ready for synchronized video generation**.
- When `timingsAvailable` is true, every output word has an aligned timing source.

## Jeff command grammar

The reserved trigger is `Jeff`, followed by exactly one of:

- `bold`
- `italic`
- `underline`

Rules:
- Matching is case-insensitive.
- An ordinary mention of Jeff is preserved unless it is followed immediately by a supported command.
- Punctuation attached to the trigger is ignored for matching.
- Punctuation-only tokens between trigger and command may be skipped and removed with the command.
- The command applies to the immediately preceding recognized spoken word.
- The trigger and command are removed from the displayed transcript and main narration text.
- If the removed command token carries sentence-ending punctuation, that punctuation is transferred to the formatted word unless punctuation is already attached to the target.
- The formatted word's `echoSource` points to the spoken command word, preserving its original timestamp when available. This will support the planned processed-echo substitution.
- Unknown commands and commands without a preceding word remain ordinary speech.
- A second command cannot reuse a word already consumed by the previous command pair.

## Tests

From the repository root:

```sh
node --check SOL/transcript-processor.mjs
node --check SOL/transcript-session.mjs
node --test SOL/tests/*.test.mjs
```

The SOL GitHub Actions workflow performs these checks on relevant pushes and pull requests.

The latest SOL test suite (run #42) contains 50 tests, including:
- Strict timed-word parsing and partial untimed word parsing.
- The actual compiled WASM timestamp manifest and option forwarding.
- Jeff bold, italic, and underline.
- Punctuation transfer and no-duplicate punctuation.
- Exact line alignment.
- A mismatch in an unrelated word while Jeff formatting still applies.
- Commands split across multiple completed lines.
- Trailing partial text.
- The repeated three-command phrase from the latest iPhone test, simulated with one timing mismatch in each line.
- Rejection of fully matched but out-of-order timestamp sequences.
- Stable diagnostic labels for token mismatches.
- Shared microphone capture with a single retained PCM source and a resampled Moonshine copy.
- Stateful resampling across small audio chunks.
- AudioWorklet graph setup and ScriptProcessor fallback.
- Stop/flush behavior and resource cleanup.

Automated test coverage is not a substitute for an iPhone recording test. The owner has validated the shared-capture test harness on iPhone, including a Jeff underline command and playable WAV export. The integrated main-page capture flow still needs a separate real-device test, and complete word-timing coverage has not yet been confirmed from the reported diagnostics.

## Explicit non-goals for this stage

This module does not:
- remove pauses or modify audio;
- delete filler words or repetitions;
- autocorrect or rewrite recognized speech;
- preserve the original microphone PCM separately;
- synthesize narration;
- process or mix the echo track;
- render the animated background;
- export a video.

Those are separate milestones in the technical foundation.
