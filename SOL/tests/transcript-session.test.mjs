import test from "node:test";
import assert from "node:assert/strict";
import { processCompletedTranscriptLines } from "../transcript-session.mjs";

function timed(text, start, end, confidence = 0.95) {
  return { text, start, end, confidence };
}

function line(id, text, words) {
  return { id: String(id), text, words };
}

test("processes timed words from completed Moonshine lines", () => {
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
  assert.equal(result.transcriptText, "I like puppies.");
  assert.equal(result.words[2].formatting.underline, true);
  assert.equal(result.words[2].echoSource.text, "underline.");
  assert.equal(result.words[2].start, 0.31);
  assert.equal(result.words[2].end, 0.7);
});

test("recognizes a command split across two completed transcript lines", () => {
  const lines = [
    line(1, "Make this bold", [timed("Make", 0, 0.2), timed("this", 0.21, 0.4), timed("bold", 0.41, 0.7)]),
    line(2, "Jeff", [timed("Jeff", 0.71, 0.9)]),
    line(3, "bold.", [timed("bold.", 0.91, 1.2)])
  ];

  const result = processCompletedTranscriptLines(lines, "Make this bold Jeff bold.");
  assert.equal(result.timingsAvailable, true);
  assert.equal(result.transcriptText, "Make this bold");
  assert.equal(result.words[2].formatting.bold, true);
  assert.equal(result.words[2].echoSource.text, "bold.");
});

test("falls back to the exact transcript when a line has no word timings", () => {
  const lines = [
    line(1, "Keep this Jeff bold", [timed("Keep", 0, 0.2), timed("this", 0.21, 0.4)]),
    line(2, "Jeff bold", [])
  ];
  const raw = "Keep this Jeff bold Jeff bold";
  const result = processCompletedTranscriptLines(lines, raw);
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.timingIssue, "missing-word-timings");
  assert.equal(result.transcriptText, raw);
  assert.deepEqual(result.commands, []);
});

test("falls back when the completed timings do not cover a trailing partial line", () => {
  const lines = [line(1, "Hello there", [timed("Hello", 0, 0.2), timed("there", 0.21, 0.5)])];
  const result = processCompletedTranscriptLines(lines, "Hello there and goodbye");
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.timingIssue, "final-transcript-coverage-mismatch");
  assert.equal(result.transcriptText, "Hello there and goodbye");
});

test("deduplicates a completed line by its stable Moonshine line id", () => {
  const first = line(7, "Hello there", [timed("Hello", 0, 0.2), timed("there", 0.21, 0.5)]);
  const result = processCompletedTranscriptLines([first, first], "Hello there");
  assert.equal(result.timingsAvailable, true);
  assert.equal(result.transcriptText, "Hello there");
  assert.equal(result.words.length, 2);
});

test("reports a mismatch between a completed line and its timed words", () => {
  const lines = [
    line(1, "Hello there", [timed("Hello", 0, 0.2), timed("their", 0.21, 0.5)])
  ];
  const result = processCompletedTranscriptLines(lines, "Hello there");
  assert.equal(result.timingsAvailable, false);
  assert.equal(result.timingIssue, "line-word-text-mismatch");
  assert.equal(result.transcriptText, "Hello there");
});

test("rejects a malformed lines argument", () => {
  assert.throws(() => processCompletedTranscriptLines(null), TypeError);
});
