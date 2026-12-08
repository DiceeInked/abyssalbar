# SOL development status

**Project specification:** \`README.md\`  
**Technical plan:** \`TECHNICAL-FOUNDATION.md\`

## User-tested compatibility milestones

The project owner reported successful testing on an iPhone using separate Vercel compatibility pages:

- Vercel returned the cross-origin isolation headers required for the tested shared-memory features.
- Safari reported \`crossOriginIsolated\` and \`SharedArrayBuffer\` as available, and successfully created shared WebAssembly memory.
- The multithreaded Moonshine v0.1.6 test loaded and transcribed speech.
- The corrected word-timing test returned recognized words with individual start and end positions.

These were separate compatibility tests. They do **not** yet mean the main SOL page has been migrated to Vercel or integrated with the multithreaded, timestamp-enabled model.

## Repository state inspected for this milestone

- The default branch is \`main\`.
- \`SOL/index.html\` remains the minimal live-transcription interface.
- The current page imports \`./moonshine/index.js\` and uses the high-level \`MicTranscriber\` interface.
- \`SOL/moonshine/BUILD-INFO.txt\` identifies the bundled repository copy as a SIMD-enabled single-threaded Moonshine v0.1.6 build.
- The current \`index.html\` transcript callbacks keep text, but do not yet store the word timing objects.
- The repository did not previously contain a SOL-specific unit-test workflow.

## Current implementation milestone

The \`transcript-processor.mjs\` module is a pure function over an ordered array of Moonshine-style timed words. It implements the initial three formatting commands and produces metadata for the later echo-audio substitution.

Its unit tests pass locally. The GitHub Actions workflow is being added so the same tests can run automatically on repository changes.

The processor is not yet connected to \`index.html\`, and its output has not yet been exercised against a live Moonshine timestamp session. That integration and an iPhone retest remain outstanding.

## Next step

Integrate the finalized \`TranscriptLine.words\` data into SOL's recording flow without breaking the existing start/stop behavior. Then run the automated tests and verify a real recording on iPhone before marking the integration complete.
