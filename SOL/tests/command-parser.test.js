import test from "node:test";
import assert from "node:assert/strict";
import { parseSolCommands } from "../src/transcript/command-parser.js";

const word = (text, start, end) => ({ text, start, end, confidence: 0.99 });

test("recognizes SOL commands without case sensitivity", () => {
  for (const trigger of ["SOL", "sol", "Sol"]) {
    const result = parseSolCommands([
      word("puppies.", 0, 0.4),
      word(trigger, 0.5, 0.7),
      word("underline.", 0.71, 1.0),
    ]);
    assert.equal(result.words[0].formatting, "underline");
    assert.equal(result.words.some((item) => item.text === trigger), false);
  }
});

test("accepts SOUL as the speech-recognition variant", () => {
  const result = parseSolCommands([
    word("puppies.", 0, 0.4),
    word("SOUL,", 0.5, 0.7),
    word("Underline.", 0.71, 1),
  ]);
  assert.equal(result.words[0].formatting, "underline");
  assert.equal(result.commands[0].triggerText, "SOUL,");
});

test("accepts punctuation between trigger and command", () => {
  const result = parseSolCommands([
    word("hello", 0, 0.3),
    word("SOL.", 0.4, 0.6),
    word(",", 0.61, 0.62),
    word("bold!", 0.63, 0.9),
  ]);
  assert.equal(result.words[0].formatting, "bold");
  assert.equal(result.words.some((item) => item.text === "SOL."), false);
  assert.equal(result.words.some((item) => item.text === ","), false);
});

test("accepts punctuation inside dotted trigger spelling", () => {
  const result = parseSolCommands([
    word("word", 0, 0.2),
    word("S.O.L.", 0.3, 0.6),
    word("italic", 0.61, 0.9),
  ]);
  assert.equal(result.words[0].formatting, "italic");
});

test("does not remove ordinary soul when no supported command follows", () => {
  const result = parseSolCommands([
    word("The", 0, 0.1),
    word("soul", 0.11, 0.3),
    word("matters.", 0.31, 0.6),
  ]);
  assert.deepEqual(result.words.map((item) => item.text), ["The", "soul", "matters."]);
  assert.equal(result.commands.length, 0);
});

test("preserves original timed words and command timing for audio processing", () => {
  const input = [
    word("puppies.", 0, 0.4),
    word("soul", 0.5, 0.7),
    word("underline", 0.71, 1),
  ];
  const result = parseSolCommands(input);
  assert.equal(result.originalWords.length, 3);
  assert.equal(result.commands[0].triggerStart, 0.5);
  assert.equal(result.commands[0].commandEnd, 1);
  assert.equal(result.words[0].text, "puppies.");
  assert.equal(result.words[0].formatting, "underline");
});

test("supports all three formatting commands", () => {
  const result = parseSolCommands([
    word("one", 0, 0.2), word("SOL", 0.21, 0.3), word("bold", 0.31, 0.4),
    word("two", 0.5, 0.7), word("SOL", 0.71, 0.8), word("italic", 0.81, 0.9),
    word("three", 1, 1.2), word("SOL", 1.21, 1.3), word("underline", 1.31, 1.5),
  ]);
  assert.deepEqual(result.words.map((item) => item.formatting), ["bold", "italic", "underline"]);
  assert.equal(result.commands.length, 3);
});

test("rejects non-array input", () => {
  assert.throws(() => parseSolCommands(null), TypeError);
});
