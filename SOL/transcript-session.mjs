/**
 * Reconciles Moonshine's recognized line text with its aligned word timings.
 *
 * The recognized line text is authoritative for spelling and display. Exact
 * token matches inherit timestamps. Unmatched text remains visible and may
 * still participate in Jeff command parsing, but receives no fabricated time.
 * This allows one bad word alignment to stop timeline readiness without
 * disabling otherwise valid formatting commands in the same recording.
 */
import {
  joinTimedWords,
  processTranscriptWords
} from "./transcript-processor.mjs";
export { needsSpaceBetweenTimedWords } from "./transcript-processor.mjs";

function normalizeWhitespace(value) {
  return String(value || "").replace(/\s+/gu, " ").trim();
}

function splitTokens(value) {
  const normalized = normalizeWhitespace(value);
  return normalized ? normalized.split(" ") : [];
}

function tokenKey(value) {
  const normalized = String(value)
    .normalize("NFKD")
    .toLocaleLowerCase("en-US")
    .replace(/\p{M}/gu, "");
  const lexical = normalized.replace(/[^\p{L}\p{N}]/gu, "");
  return lexical ? "word:" + lexical : "punct:" + normalized;
}

function isValidTiming(word) {
  return Number.isFinite(word?.start) &&
    Number.isFinite(word?.end) &&
    word.start >= 0 &&
    word.end >= word.start &&
    (word.confidence === undefined ||
      (Number.isFinite(word.confidence) && word.confidence >= 0 && word.confidence <= 1));
}

/**
 * Longest-common-subsequence alignment. Only exact normalized token matches
 * receive timing. Unmatched tokens on either side are reported, not guessed.
 */
function alignTokens(textTokens, timingTokens) {
  const textKeys = textTokens.map(tokenKey);
  const timingKeys = timingTokens.map(word => tokenKey(word.text));
  const rows = textKeys.length + 1;
  const cols = timingKeys.length + 1;
  const dp = Array.from({ length: rows }, () => new Uint16Array(cols));

  for (let i = textKeys.length - 1; i >= 0; i -= 1) {
    for (let j = timingKeys.length - 1; j >= 0; j -= 1) {
      dp[i][j] = textKeys[i] === timingKeys[j]
        ? 1 + dp[i + 1][j + 1]
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const matches = new Map();
  const matchedTiming = new Set();
  let i = 0;
  let j = 0;
  while (i < textKeys.length && j < timingKeys.length) {
    if (textKeys[i] === timingKeys[j]) {
      matches.set(i, j);
      matchedTiming.add(j);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  return {
    matches,
    unmatchedTextTokens: textTokens.filter((_, index) => !matches.has(index)),
    unmatchedTimingTokens: timingTokens.filter((_, index) => !matchedTiming.has(index))
  };
}

function safeTimingWord(word) {
  const safe = { text: word.text };
  if (isValidTiming(word)) {
    safe.start = word.start;
    safe.end = word.end;
    if (word.confidence !== undefined) safe.confidence = word.confidence;
  }
  return safe;
}

function normalizeLineWords(line) {
  const textTokens = splitTokens(line.text);
  const timingTokens = Array.isArray(line.words)
    ? line.words
        .filter(word => word && typeof word.text === "string" && word.text.trim())
        .map(safeTimingWord)
    : [];
  const alignment = alignTokens(textTokens, timingTokens);
  const output = textTokens.map((text, index) => {
    const timingIndex = alignment.matches.get(index);
    if (timingIndex === undefined) return { text };
    const timed = timingTokens[timingIndex];
    return Number.isFinite(timed.start) && Number.isFinite(timed.end)
      ? { ...timed, text }
      : { text };
  });

  const allTextMatched = alignment.unmatchedTextTokens.length === 0;
  const allTimingMatched = alignment.unmatchedTimingTokens.length === 0;
  const allTimingValid = output.every(word =>
    Number.isFinite(word.start) && Number.isFinite(word.end)
  );

  return {
    words: output,
    aligned: allTextMatched && allTimingMatched && allTimingValid,
    diagnostic: {
      lineId: line.id === undefined || line.id === null ? null : String(line.id),
      recognizedText: line.text,
      timedWordText: joinTimedWords(timingTokens),
      recognizedTokenCount: textTokens.length,
      timedTokenCount: timingTokens.length,
      unmatchedRecognizedTokens: alignment.unmatchedTextTokens,
      unmatchedTimedTokens: alignment.unmatchedTimingTokens.map(word => word.text),
      invalidTimingTokens: timingTokens.filter(word =>
        !Number.isFinite(word.start) || !Number.isFinite(word.end)
      ).map(word => word.text),
      reason: "token-alignment-mismatch"
    }
  };
}

function prefixMatches(prefix, whole) {
  if (prefix.length > whole.length) return false;
  return prefix.every((token, index) => tokenKey(token) === tokenKey(whole[index]));
}

/**
 * Processes completed lines as one ordered token stream. A Jeff command may
 * cross line boundaries. Extra final partial text is retained without times.
 */
export function processCompletedTranscriptLines(lines, fullTranscriptText = "") {
  if (!Array.isArray(lines)) {
    throw new TypeError("Expected an array of completed transcript lines.");
  }

  const seenLineIds = new Set();
  const uniqueLines = [];
  for (const line of lines) {
    if (!line || typeof line.text !== "string") continue;
    const id = line.id === undefined || line.id === null ? "" : String(line.id);
    if (id && id !== "0" && seenLineIds.has(id)) continue;
    if (id && id !== "0") seenLineIds.add(id);
    uniqueLines.push(line);
  }

  const lineTokens = [];
  const words = [];
  const diagnostics = [];
  let lineCountWithMismatches = 0;

  for (const line of uniqueLines) {
    const result = normalizeLineWords(line);
    lineTokens.push(...splitTokens(line.text));
    words.push(...result.words);
    if (!result.aligned) {
      lineCountWithMismatches += 1;
      diagnostics.push(result.diagnostic);
    }
  }

  const rawTranscriptText = normalizeWhitespace(fullTranscriptText) ||
    normalizeWhitespace(uniqueLines.map(line => line.text).join(" "));
  const rawTokens = splitTokens(rawTranscriptText);
  let finalWords = words;

  // MicTranscriber can leave a final in-progress line in onText when Stop is
  // pressed. If the completed lines form an exact prefix, retain that suffix
  // as visible text without inventing word timings.
  if (rawTokens.length > lineTokens.length && prefixMatches(lineTokens, rawTokens)) {
    const suffix = rawTokens.slice(lineTokens.length);
    finalWords = [...words, ...suffix.map(text => ({ text }))];
    diagnostics.push({
      lineId: null,
      recognizedText: suffix.join(" "),
      timedWordText: "",
      recognizedTokenCount: suffix.length,
      timedTokenCount: 0,
      unmatchedRecognizedTokens: suffix,
      unmatchedTimedTokens: [],
      invalidTimingTokens: [],
      reason: "final-partial-text"
    });
  } else if (lineTokens.length === 0 && rawTokens.length > 0) {
    finalWords = rawTokens.map(text => ({ text }));
    diagnostics.push({
      lineId: null,
      recognizedText: rawTranscriptText,
      timedWordText: "",
      recognizedTokenCount: rawTokens.length,
      timedTokenCount: 0,
      unmatchedRecognizedTokens: rawTokens,
      unmatchedTimedTokens: [],
      invalidTimingTokens: [],
      reason: "no-completed-lines"
    });
  }

  const alignedWordCount = finalWords.filter(word =>
    Number.isFinite(word.start) && Number.isFinite(word.end)
  ).length;

  let lastTimedStart = -Infinity;
  const outOfOrderWords = [];
  for (const word of finalWords) {
    if (!Number.isFinite(word.start) || !Number.isFinite(word.end)) continue;
    if (word.start < lastTimedStart - 0.001) outOfOrderWords.push(word.text);
    lastTimedStart = word.start;
  }

  const timingsComplete = finalWords.length > 0 && alignedWordCount === finalWords.length;
  const timestampsChronological = outOfOrderWords.length === 0;
  const timingsAvailable = timingsComplete && timestampsChronological;
  const processing = processTranscriptWords(finalWords);

  let timingIssue = null;
  if (!timingsComplete) {
    timingIssue = alignedWordCount === 0
      ? (uniqueLines.length ? "no-usable-word-timings" : "no-completed-lines")
      : "partial-word-alignment";
  } else if (!timestampsChronological) {
    timingIssue = "non-monotonic-word-timings";
    diagnostics.push({
      lineId: null,
      recognizedText: rawTranscriptText,
      timedWordText: joinTimedWords(finalWords.filter(word =>
        Number.isFinite(word.start) && Number.isFinite(word.end)
      )),
      recognizedTokenCount: finalWords.length,
      timedTokenCount: alignedWordCount,
      unmatchedRecognizedTokens: [],
      unmatchedTimedTokens: [],
      invalidTimingTokens: outOfOrderWords,
      reason: "non-monotonic-word-timings"
    });
  }

  return {
    ...processing,
    timingsAvailable,
    timingIssue,
    rawTranscriptText,
    diagnostics,
    lineCountWithMismatches,
    alignedWordCount,
    totalWordCount: finalWords.length,
    timingCoverage: finalWords.length ? alignedWordCount / finalWords.length : 0
  };
}
