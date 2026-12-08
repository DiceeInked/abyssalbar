# SOL transcript processing

**Status:** First tested pure-processing module. Not yet connected to the live recording page.

## Input contract

\`processTimedWords(words)\` accepts an ordered array of Moonshine \`WordTiming\` values:

- \`text\`: recognized word or punctuation token.
- \`start\`: absolute start time in seconds from the beginning of the audio stream.
- \`end\`: absolute end time in seconds.
- \`confidence\`: optional numeric confidence value from 0 to 1.

The current Moonshine type declaration for this structure is in \`moonshine/types.d.ts\`.

The module validates the input and does not sort it. It preserves source order and original timestamps.

## Command behavior

The first supported commands are:

- \`SOL bold\`
- \`SOL italic\`
- \`SOL underline\`

The trigger accepts `SOL` and the speech-recognition variant `SOUL`, without case sensitivity. Punctuation attached to the trigger is ignored, including dotted spelling such as `S.O.L.`. Punctuation-only tokens between the trigger and command are also skipped and removed with a recognized pair. The three commands are matched without case sensitivity. A recognized pair applies its format to the immediately preceding spoken word. Both command tokens, plus punctuation-only separator tokens between them, are removed from the displayed transcript and main narration text. An ordinary use of `soul` is preserved unless it is followed by a supported command.

If the command is unknown, or there is no preceding word to format, the words remain ordinary speech. Punctuation immediately attached to the target word is preserved. Punctuation reported as its own token is also preserved and receives the same formatting.

A second command cannot reuse a word that was already targeted by the immediately preceding command pair. A new spoken word is required before another formatting command can be applied.

## Output contract

The result contains:

- \`words\`: the words to display and read in the main narration. Each retains its original source timing, has a \`formatting\` object, and carries an \`echoSource\` reference.
- \`commands\`: metadata identifying each command and its target/source indices.
- \`removedSourceIndices\`: indices of the trigger and command tokens removed from the main transcript.
- \`transcriptText\` and \`narrationText\`: the resulting text with recognized commands removed.

For ordinary words, \`echoSource\` points to that same recorded word. For a formatted word, \`echoSource\` points to the recorded command word instead. This is only an alignment instruction for the future audio stage; this module does not process or move audio.

## Explicit non-goals

This stage does not:

- remove pauses or alter timing;
- remove filler words or repeated words;
- rewrite or autocorrect recognized speech;
- generate synthetic narration;
- edit, resample, or mix recorded audio;
- render video or change the existing SOL interface.

Those behaviors require separate specifications and tests. The original recording and timestamps remain untouched by this module.

## Tests

Run the dependency-free Node.js test suite from the repository root:

\`\`\`sh
node --check SOL/transcript-processor.mjs
node --test SOL/tests/*.test.mjs
\`\`\`

The GitHub Actions workflow \`.github/workflows/sol-tests.yml\` runs these checks when SOL files change.
