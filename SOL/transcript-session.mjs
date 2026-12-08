/**
 * Adapts completed Moonshine transcript lines into one timed-word sequence.
 *
 * Word timings are only used when they cover the complete visible transcript.
 * On any gap or mismatch, the original transcript is returned untouched so
 * command removal can never silently discard un-timed speech.
 */
import { joinTimedWords, processTimedWords } from "./transcript-processor.mjs";
export { needsSpaceBetweenTimedWords } from "./transcript-processor.mjs";

function comparableText(value) {
  return String(value)
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[^\\p{L}\\p{N}]/gu, "");
}

function normalizeWhitespace(value) {
  return String(value || "").replace(/\\s+/gu, " ").trim();
}

function fallbackResult(rawTranscriptText, reason) {
  return {
    timingsAvailable: false,
    timingIssue: reason,
    rawTranscriptText,
    transcriptText: rawTranscriptText,
    narrationText: rawTranscriptText,
    words: [],
    commands: [],
    removedSourceIndices: []
  };
}

/**
 * Processes completed Moonshine lines as one stream, allowing a SOL command
 * pair to cross a line boundary. fullTranscriptText should be the app's final
 * transcript after Moonshine has flushed the last partial line.
 */
export function processCompletedTranscriptLines(lines, fullTranscriptText = "") {
  if (!Array.isArray(lines)) {
    throw new TypeError("Expected an array of completed transcript lines.");
  }

  const lineText = normalizeWhitespace(lines
    .map(line => typeof line?.text === "string" ? line.text : "")
    .filter(Boolean)
    .join(" "));
  const rawTranscriptText = normalizeWhitespace(fullTranscriptText || lineText);
  const expectedCharacters = comparableText(rawTranscriptText);
  const words = [];
  const seenLineIds = new Set();
  let hasCompleteTiming = lines.length > 0;

  for (const line of lines) {
    if (!line || typeof line.text !== "string") {
      hasCompleteTiming = false;
      continue;
    }

    const id = line.id === undefined || line.id === null ? "" : String(line.id);
    // "0" is the normalizer's fallback for older bindings with no line id.
    if (id && id !== "0" && seenLineIds.has(id)) continue;
    if (id && id !== "0") seenLineIds.add(id);

    const currentText = normalizeWhitespace(line.text);
    if (!currentText) continue;

    if (!Array.isArray(line.words) || line.words.length === 0) {
      if (comparableText(currentText)) hasCompleteTiming = false;
      continue;
    }

    const timedText = comparableText(joinTimedWords(line.words));
    if (timedText !== comparableText(currentText)) {
      hasCompleteTiming = false;
      continue;
    }

    words.push(...line.words);
  }

  // This catches text still left in the live partial callback after stop, as
  // well as any completed phrase that did not deliver its word timings.
  if (!words.length || comparableText(joinTimedWords(words)) !== expectedCharacters) {
    hasCompleteTiming = false;
  }

  if (!hasCompleteTiming) {
    return fallbackResult(rawTranscriptText, "incomplete-word-timings");
  }

  try {
    return {
      ...processTimedWords(words),
      timingsAvailable: true,
      timingIssue: null,
      rawTranscriptText
    };
  } catch (error) {
    return fallbackResult(rawTranscriptText, error?.message || "invalid-word-timings");
  }
}
