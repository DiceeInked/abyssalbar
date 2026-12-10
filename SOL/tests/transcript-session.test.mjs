import test from "node:test";
import assert from "node:assert/strict";
import { processCompletedTranscriptLines } from "../transcript-session.mjs";

function timed(text, start, end, confidence = 0.95) {
  return { text, start, end, confidence };
}

function line(id, text, words) {
  return { id: String(id), text, words };
}

test("processes fully aligned completed Moonshine lines", () => {
  const lines = [
    line(1, "I like puppies.", [
      timed("I", 0, 0.1), timed("like", 0.11, 0.3), timed("puppies.", 0.31, 0.7)
    ]),
    line(2, "Jeff underline.", [
      timed("Jeff", 0.71, 0.9), timed("underline.", 0.91, 1.3)
    ])
  ];

  const result = processCompletedTranscriptLines(lines, "I like puppies. Jeff underline.");
  assert.equal(result.timingsAvailable, true);
  assert.equal(result.formattingAvailable, true);
  assert.equal(result.transcriptText, "I like puppies.");
  assert.equal(result.words[2].formatting.underline, true);
  assert.equal(result.words[2].echoSource.text, "underline.");
  assert.equal(result.words[2].start, 0.31);
  assert.equal(result.words[2].end, 0.7);
  assert.equal(result.timingCoverage, 1);
});

test("reconciles a mismatched word without blocking Jeff formatting", () => {
  const lines = [
    line(1, "The word Apple Jeff bold.", [
      timed("The", 0, 0.1),
      timed("word", 0.11, 0.3),
      timed("Apples", 0.31, 0.6),
      timed("Jeff", 0.61, 0.8),
      timed("bold.", 0.81, 1.0)
    ])
  ];

  const result = processCompletedTranscriptLines(lines, "The word Apple Jeff bold.");
  assert.equal(result.formattingAvailable, true);
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.transcriptText, "The word Apple.");
  assert.equal(result.words[2].formatting.bold, true);
  assert.equal(result.words[2].text, "Apple");
  assert.equal("start" in result.words[2], false);
  assert.equal(result.commands.length, 1);
  assert.equal(result.timingIssue, "partial-word-alignment");
  assert.deepEqual(result.diagnostics[0].unmatchedRecognizedTokens, ["Apple"]);
  assert.deepEqual(result.diagnostics[0].unmatchedTimedTokens, ["Apples"]);
});

test("applies italic and underline when an unrelated aligned word is mismatched", () => {
  const lines = [
    line(1, "This is interesting Jeff italic.", [
      timed("This", 0, 0.2),
      timed("is", 0.21, 0.3),
      timed("interests", 0.31, 0.7),
      timed("Jeff", 0.71, 0.8),
      timed("italic.", 0.81, 1.1)
    ]),
    line(2, "Look at this Jeff underline.", [
      timed("Look", 1.2, 1.4),
      timed("at", 1.41, 1.5),
      timed("these", 1.51, 1.8),
      timed("Jeff", 1.81, 1.9),
      timed("underline.", 1.91, 2.2)
    ])
  ];

  const result = processCompletedTranscriptLines(lines,
    "This is interesting Jeff italic. Look at this Jeff underline.");
  assert.equal(result.commands.length, 2);
  assert.equal(result.words[2].formatting.italic, true);
  assert.equal(result.words[5].formatting.underline, true);
  assert.equal(result.transcriptText, "This is interesting. Look at this.");
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.lineCountWithMismatches, 2);
});

test("recognizes a command split across completed transcript lines", () => {
  const lines = [
    line(1, "Make this bold", [
      timed("Make", 0, 0.2), timed("this", 0.21, 0.4), timed("bold", 0.41, 0.7)
    ]),
    line(2, "Jeff", [timed("Jeff", 0.71, 0.9)]),
    line(3, "bold.", [timed("bold.", 0.91, 1.2)])
  ];

  const result = processCompletedTranscriptLines(lines, "Make this bold Jeff bold.");
  assert.equal(result.timingsAvailable, true);
  assert.equal(result.transcriptText, "Make this bold");
  assert.equal(result.words[2].formatting.bold, true);
  assert.equal(result.words[2].echoSource.text, "bold.");
});

test("retains trailing partial text without inventing timestamps", () => {
  const lines = [
    line(1, "Hello there", [timed("Hello", 0, 0.2), timed("there", 0.21, 0.5)])
  ];
  const result = processCompletedTranscriptLines(lines, "Hello there and goodbye Jeff bold");
  assert.equal(result.transcriptText, "Hello there and goodbye");
  assert.equal(result.words[3].start, undefined);
  assert.equal(result.words[3].text, "goodbye");
  assert.equal(result.words[3].formatting.bold, false);
  assert.equal(result.commands.length, 1);
  assert.equal(result.commands[0].name, "bold");
  assert.equal(result.words[3].echoSource.text, "goodbye");
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.timingIssue, "partial-word-alignment");
});

test("deduplicates a completed line by its stable Moonshine line id", () => {
  const first = line(7, "Hello there", [timed("Hello", 0, 0.2), timed("there", 0.21, 0.5)]);
  const result = processCompletedTranscriptLines([first, first], "Hello there");
  assert.equal(result.timingsAvailable, true);
  assert.equal(result.transcriptText, "Hello there");
  assert.equal(result.words.length, 2);
});

test("a line with no word timings still permits text-level command formatting", () => {
  const lines = [line(1, "Keep this Jeff bold", [])];
  const result = processCompletedTranscriptLines(lines, "Keep this Jeff bold");
  assert.equal(result.formattingAvailable, true);
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.transcriptText, "Keep this");
  assert.equal(result.words[1].formatting.bold, true);
  assert.equal(result.timingIssue, "no-usable-word-timings");
});

test("reports and preserves ordinary text if it has no completed line", () => {
  const result = processCompletedTranscriptLines([], "My friend Jeff likes Google Slides.");
  assert.equal(result.formattingAvailable, true);
  assert.equal(result.transcriptText, "My friend Jeff likes Google Slides.");
  assert.equal(result.timingsAvailable, false);
  assert.deepEqual(result.commands, []);
  assert.equal(result.timingIssue, "no-completed-lines");
});

test("rejects a malformed lines argument", () => {
  assert.throws(() => processCompletedTranscriptLines(null), TypeError);
});
