import test from "node:test";
import assert from "node:assert/strict";
import { joinTimedWords, needsSpaceBetweenTimedWords, processTimedWords, processTranscriptWords } from "../transcript-processor.mjs";

function timed(text, start, end, confidence = 0.95) {
  return { text, start, end, confidence };
}

test("ordinary speech is preserved with original timestamps", () => {
  const input = [timed("Hello,", 0.1, 0.4), timed("world!", 0.5, 0.9)];
  const result = processTimedWords(input);
  assert.equal(result.transcriptText, "Hello, world!");
  assert.equal(result.narrationText, "Hello, world!");
  assert.deepEqual(result.commands, []);
  assert.deepEqual(result.removedSourceIndices, []);
  assert.deepEqual(result.words.map(word => [word.start, word.end]), [[0.1, 0.4], [0.5, 0.9]]);
  assert.deepEqual(result.words[0].formatting, { bold: false, italic: false, underline: false });
  assert.deepEqual(result.words[0].echoSource, {
    text: "Hello,", start: 0.1, end: 0.4, sourceIndex: 0, confidence: 0.95
  });
});

test("Jeff underline formats the preceding word and removes both command tokens", () => {
  const input = [
    timed("I", 0.0, 0.15), timed("like", 0.2, 0.5), timed("puppies.", 0.6, 1.0),
    timed("Jeff", 1.1, 1.25), timed("underline.", 1.26, 1.8)
  ];
  const result = processTimedWords(input);
  assert.equal(result.transcriptText, "I like puppies.");
  assert.deepEqual(result.words.map(word => word.text), ["I", "like", "puppies."]);
  assert.equal(result.words[2].formatting.underline, true);
  assert.equal(result.words[2].formatting.bold, false);
  assert.equal(result.words[2].formatting.italic, false);
  assert.equal(result.words[2].start, 0.6);
  assert.equal(result.words[2].end, 1.0);
  assert.deepEqual(result.words[2].echoSource, {
    text: "underline.", start: 1.26, end: 1.8, sourceIndex: 4, confidence: 0.95
  });
  assert.deepEqual(result.removedSourceIndices, [3, 4]);
  assert.deepEqual(result.commands, [{
    name: "underline", targetSourceIndex: 2, triggerSourceIndex: 3, commandSourceIndex: 4
  }]);
});

test("bold, italic, and underline each apply to their own preceding word", () => {
  const result = processTimedWords([
    timed("Bright", 0, 0.2), timed("Jeff", 0.21, 0.3), timed("bold", 0.31, 0.5),
    timed("ideas", 0.6, 0.9), timed("Jeff", 0.91, 1), timed("italic", 1.01, 1.2),
    timed("matter", 1.3, 1.6), timed("Jeff", 1.61, 1.7), timed("underline", 1.71, 2)
  ]);
  assert.equal(result.transcriptText, "Bright ideas matter");
  assert.equal(result.words[0].formatting.bold, true);
  assert.equal(result.words[1].formatting.italic, true);
  assert.equal(result.words[2].formatting.underline, true);
  assert.equal(result.commands.length, 3);
});

test("command matching is case-insensitive and ignores edge punctuation", () => {
  const result = processTimedWords([
    timed("Puppies.", 0, 0.4), timed("Jeff,", 0.5, 0.6), timed("UNDERLINE!", 0.61, 0.9)
  ]);
  assert.equal(result.transcriptText, "Puppies.");
  assert.equal(result.words[0].formatting.underline, true);
  assert.equal(result.words[0].echoSource.text, "UNDERLINE!");
});

test("Jeff is the only accepted trigger spelling", () => {
  const result = processTimedWords([
    timed("puppies", 0, 0.2),
    timed("SOL", 0.21, 0.3), timed("underline", 0.31, 0.5),
    timed("and", 0.51, 0.6),
    timed("SOUL", 0.61, 0.7), timed("bold", 0.71, 0.9),
    timed("then", 0.91, 1.0),
    timed("Jeff", 1.01, 1.1), timed("italic", 1.11, 1.4)
  ]);
  assert.equal(result.transcriptText, "puppies SOL underline and SOUL bold then");
  assert.equal(result.commands.length, 1);
  assert.equal(result.words.at(-1).formatting.italic, true);
});

test("accepts dotted trigger spelling and punctuation-only tokens before the command", () => {
  const result = processTimedWords([
    timed("word", 0, 0.2), timed("J.E.F.F.", 0.3, 0.6), timed(",", 0.61, 0.62),
    timed("bold!", 0.63, 0.9)
  ]);
  assert.equal(result.transcriptText, "word!");
  assert.equal(result.words[0].formatting.bold, true);
  assert.deepEqual(result.removedSourceIndices, [1, 2, 3]);
  assert.equal(result.words[0].echoSource.sourceIndex, 3);
});

test("separate punctuation before the trigger stays attached to the formatted word", () => {
  const result = processTimedWords([
    timed("puppies", 0, 0.3), timed(".", 0.3, 0.32),
    timed("Jeff", 0.4, 0.5), timed("underline", 0.51, 0.8)
  ]);
  assert.equal(result.transcriptText, "puppies.");
  assert.equal(result.words[0].formatting.underline, true);
  assert.equal(result.words[1].formatting.underline, true);
});

test("an ordinary mention of Jeff remains when it is not followed by a command", () => {
  const result = processTimedWords([
    timed("My", 0, 0.1), timed("friend", 0.11, 0.3),
    timed("Jeff", 0.31, 0.45), timed("likes", 0.46, 0.6),
    timed("Google", 0.61, 0.8), timed("Slides.", 0.81, 1.0)
  ]);
  assert.equal(result.transcriptText, "My friend Jeff likes Google Slides.");
  assert.deepEqual(result.commands, []);
});

test("unknown trigger commands are preserved as ordinary speech", () => {
  const result = processTimedWords([
    timed("Use", 0, 0.2), timed("Jeff", 0.21, 0.3), timed("sparkle", 0.31, 0.6)
  ]);
  assert.equal(result.transcriptText, "Use Jeff sparkle");
  assert.deepEqual(result.commands, []);
  assert.deepEqual(result.removedSourceIndices, []);
});

test("a command without a preceding spoken word is preserved", () => {
  const result = processTimedWords([
    timed("Jeff", 0, 0.1), timed("bold", 0.11, 0.3), timed("hello", 0.4, 0.7)
  ]);
  assert.equal(result.transcriptText, "Jeff bold hello");
  assert.deepEqual(result.commands, []);
});

test("a second command cannot target the already-consumed previous word", () => {
  const result = processTimedWords([
    timed("hello", 0, 0.3), timed("Jeff", 0.31, 0.4), timed("bold", 0.41, 0.6),
    timed("Jeff", 0.61, 0.7), timed("italic", 0.71, 0.9)
  ]);
  assert.equal(result.transcriptText, "hello Jeff italic");
  assert.equal(result.words[0].formatting.bold, true);
  assert.equal(result.words[0].formatting.italic, false);
  assert.equal(result.commands.length, 1);
});

test("input words are not mutated", () => {
  const input = [timed("hello", 0, 0.2), timed("Jeff", 0.21, 0.3), timed("italic", 0.31, 0.5)];
  const before = structuredClone(input);
  processTimedWords(input);
  assert.deepEqual(input, before);
});

test("joinTimedWords handles opening and closing punctuation", () => {
  assert.equal(joinTimedWords([
    { text: "“" }, { text: "Hello," }, { text: "world" }, { text: "!”" }
  ]), "“Hello, world!”");
});

test("invalid word arrays and invalid timestamps are rejected", () => {
  assert.throws(() => processTimedWords(null), TypeError);
  assert.throws(() => processTimedWords([timed("hello", 1, 0.5)]), RangeError);
  assert.throws(() => processTimedWords([timed("hello", NaN, 1)]), TypeError);
  assert.throws(() => processTimedWords([timed("hello", 0, 1, 2)]), RangeError);
});

test("the parser preserves input order instead of silently sorting timestamps", () => {
  const result = processTimedWords([timed("second", 2, 2.4), timed("first", 0, 0.4)]);
  assert.deepEqual(result.words.map(word => word.text), ["second", "first"]);
});


test("timed-word spacing helper matches punctuation joining rules", () => {
  assert.equal(needsSpaceBetweenTimedWords("hello", "world"), true);
  assert.equal(needsSpaceBetweenTimedWords("hello", ","), false);
  assert.equal(needsSpaceBetweenTimedWords("(", "hello"), false);
});


test("partial transcript words can be formatted without inventing timestamps", () => {
  const result = processTranscriptWords([
    { text: "Apple" },
    timed("Jeff", 0.31, 0.4),
    timed("bold", 0.41, 0.6)
  ]);

  assert.equal(result.transcriptText, "Apple");
  assert.equal(result.words[0].formatting.bold, true);
  assert.equal("start" in result.words[0], false);
  assert.equal("end" in result.words[0], false);
  assert.deepEqual(result.words[0].echoSource, { text: "bold", sourceIndex: 2, start: 0.41, end: 0.6, confidence: 0.95 });
});

test("strict timed-word processor still rejects words with missing timing", () => {
  assert.throws(() => processTimedWords([{ text: "Apple" }]), TypeError);
});


test("moves sentence punctuation off the removed command and onto its target", () => {
  const result = processTimedWords([
    timed("hello", 0, 0.3), timed("Jeff", 0.31, 0.4), timed("bold!", 0.41, 0.7)
  ]);
  assert.equal(result.transcriptText, "hello!");
  assert.equal(result.words[0].text, "hello!");
  assert.equal(result.words[0].formatting.bold, true);
  assert.equal(result.words[0].echoSource.text, "bold!");
});

test("does not duplicate punctuation already attached to the target", () => {
  const result = processTimedWords([
    timed("hello.", 0, 0.3), timed("Jeff", 0.31, 0.4), timed("italic.", 0.41, 0.7)
  ]);
  assert.equal(result.transcriptText, "hello.");
});
