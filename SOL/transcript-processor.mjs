/**
 * Deterministic transcript processing for SOL.
 *
 * Input words use Moonshine's WordTiming shape: text, start, end, and optionally
 * confidence. This module deliberately does not edit timestamps or audio.
 * It only interprets the first three spoken SOL formatting commands.
 */

const COMMAND_NAMES = new Set(["bold", "italic", "underline"]);
const HAS_WORD_CHARACTER = /[\p{L}\p{N}]/u;
const EDGE_NON_WORD_CHARACTERS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const CLOSING_PUNCTUATION = /^[,.;:!?%…،؛؟)\]}»”’"']/u;
const OPENING_PUNCTUATION = /[(\[{"'«“‘]$/u;

function normalizeCommandToken(text) {
  return text.replace(EDGE_NON_WORD_CHARACTERS, "").toLocaleLowerCase("en-US");
}

function hasSpokenWord(text) {
  return HAS_WORD_CHARACTER.test(text);
}

function validateTimedWords(words) {
  if (!Array.isArray(words)) {
    throw new TypeError("Expected an array of timed words.");
  }

  words.forEach((word, index) => {
    if (!word || typeof word !== "object") {
      throw new TypeError("Word " + index + " must be an object.");
    }
    if (typeof word.text !== "string" || word.text.trim() === "") {
      throw new TypeError("Word " + index + " must have non-empty text.");
    }
    if (!Number.isFinite(word.start) || !Number.isFinite(word.end)) {
      throw new TypeError("Word " + index + " must have finite start and end timestamps.");
    }
    if (word.start < 0 || word.end < word.start) {
      throw new RangeError("Word " + index + " has an invalid time range.");
    }
    if (word.confidence !== undefined &&
        (!Number.isFinite(word.confidence) || word.confidence < 0 || word.confidence > 1)) {
      throw new RangeError("Word " + index + " has an invalid confidence value.");
    }
  });
}

function makeSourceReference(word, sourceIndex) {
  const reference = {
    text: word.text,
    start: word.start,
    end: word.end,
    sourceIndex
  };
  if (word.confidence !== undefined) reference.confidence = word.confidence;
  return reference;
}

function makeFormatting() {
  return { bold: false, italic: false, underline: false };
}

/** Join recognized word tokens without inserting spaces before closing punctuation. */
export function joinTimedWords(words) {
  let text = "";
  let previous = "";

  for (const word of words) {
    const current = word.text;
    if (!text) {
      text = current;
    } else if (CLOSING_PUNCTUATION.test(current) || OPENING_PUNCTUATION.test(previous)) {
      text += current;
    } else {
      text += " " + current;
    }
    previous = current;
  }

  return text.trim();
}

/**
 * Interpret SOL formatting commands in an ordered list of timed words.
 *
 * A recognized pair is SOL bold, SOL italic, or SOL underline. It formats
 * the immediately preceding spoken content word. Both command tokens are
 * removed from the displayed/main narration word list. The formatted word's
 * echoSource points to the recorded command word, so a later audio stage can
 * substitute that clip without changing the main narration text.
 *
 * Unrecognized or targetless SOL phrases are preserved as ordinary speech.
 * Original source timestamps are never modified.
 */
export function processTimedWords(inputWords) {
  validateTimedWords(inputWords);

  const words = [];
  const commands = [];
  const removedSourceIndices = [];
  let previousSpokenWord = null;

  for (let sourceIndex = 0; sourceIndex < inputWords.length; sourceIndex += 1) {
    const sourceWord = inputWords[sourceIndex];
    const isTrigger = normalizeCommandToken(sourceWord.text) === "sol";

    if (isTrigger && sourceIndex + 1 < inputWords.length) {
      const commandWord = inputWords[sourceIndex + 1];
      const commandName = normalizeCommandToken(commandWord.text);

      if (previousSpokenWord && COMMAND_NAMES.has(commandName)) {
        previousSpokenWord.formatting[commandName] = true;
        previousSpokenWord.echoSource = makeSourceReference(commandWord, sourceIndex + 1);

        // If punctuation was emitted as its own token, keep it visually attached
        // to the formatted word.
        for (let i = previousSpokenWord.outputIndex + 1; i < words.length; i += 1) {
          if (hasSpokenWord(words[i].text)) break;
          words[i].formatting[commandName] = true;
        }

        commands.push({
          name: commandName,
          targetSourceIndex: previousSpokenWord.sourceIndex,
          triggerSourceIndex: sourceIndex,
          commandSourceIndex: sourceIndex + 1
        });
        removedSourceIndices.push(sourceIndex, sourceIndex + 1);
        sourceIndex += 1;
        // A second command must have a new immediately preceding spoken word.
        previousSpokenWord = null;
        continue;
      }
    }

    const processedWord = {
      ...sourceWord,
      sourceIndex,
      outputIndex: words.length,
      formatting: makeFormatting(),
      echoSource: makeSourceReference(sourceWord, sourceIndex)
    };
    words.push(processedWord);

    if (hasSpokenWord(sourceWord.text)) {
      previousSpokenWord = processedWord;
    }
  }

  const publicWords = words.map(({ outputIndex, ...word }) => word);
  const transcriptText = joinTimedWords(publicWords);
  return {
    words: publicWords,
    commands,
    removedSourceIndices,
    transcriptText,
    narrationText: transcriptText
  };
}
