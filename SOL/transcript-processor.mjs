/**
 * Deterministic transcript processing for SOL.
 *
 * Input words use Moonshine's WordTiming shape: text, start, end, and optionally
 * confidence. This module deliberately does not edit timestamps or audio.
 * It interprets the initial three spoken SOL formatting commands.
 */

const COMMAND_NAMES = new Set(["bold", "italic", "underline"]);
const HAS_WORD_CHARACTER = /[\p{L}\p{N}]/u;
const EDGE_NON_WORD_CHARACTERS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const CLOSING_PUNCTUATION = new Set(Array.from(",.;:!?%…،؛؟)]}»”’\"'"));
const OPENING_PUNCTUATION = new Set(Array.from("([{\\\"'«“‘"));

function normalizeCommandToken(text) {
  return text.replace(EDGE_NON_WORD_CHARACTERS, "").toLocaleLowerCase("en-US");
}

function normalizeTriggerToken(text) {
  const ignoredCharacters = new Set(Array.from(".,!?;:()[]{}\\\"'“”‘’…—-"));
  return Array.from(text.normalize("NFKC").toLocaleLowerCase("en-US"))
    .filter(character => !/\s/u.test(character) && !ignoredCharacters.has(character))
    .join("");
}

function isTriggerToken(text) {
  const normalized = normalizeTriggerToken(text);
  return normalized === "sol" || normalized === "soul";
}

function isPunctuationOnlyToken(text) {
  return Array.from(text).every(character => /\s/u.test(character) || /\p{P}/u.test(character));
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
/** Whether two tokens need a visible space between them. */
export function needsSpaceBetweenTimedWords(previousText, currentText) {
  if (!previousText || !currentText) return false;
  return !(CLOSING_PUNCTUATION.has(Array.from(currentText)[0]) ||
           OPENING_PUNCTUATION.has(Array.from(previousText).at(-1)));
}

/** Join recognized word tokens without inserting spaces before closing punctuation. */
export function joinTimedWords(words) {
  let text = "";
  let previous = "";

  for (const word of words) {
    const current = word.text;
    if (!text) {
      text = current;
    } else if (needsSpaceBetweenTimedWords(previous, current)) {
      text += " " + current;
    } else {
      text += current;
    }
    previous = current;
  }

  return text.trim();
}

/**
 * Interpret SOL formatting commands in an ordered list of timed words.
 *
 * A recognized pair is SOL/SOUL bold, SOL/SOUL italic, or SOL/SOUL underline.
 * Trigger and command matching are case-insensitive. Punctuation in the
 * trigger spelling and punctuation-only tokens between trigger and command
 * are ignored for matching and removed with the command pair.
 *
 * A valid command formats the immediately preceding spoken content word. Both
 * command tokens are removed from displayed/main narration text. The formatted
 * word's echoSource points to the recorded command word for later substitution.
 *
 * Unrecognized or targetless trigger phrases are preserved as ordinary speech.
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

    if (isTriggerToken(sourceWord.text)) {
      let commandIndex = sourceIndex + 1;
      const separatorIndices = [];

      while (commandIndex < inputWords.length &&
             isPunctuationOnlyToken(inputWords[commandIndex].text)) {
        separatorIndices.push(commandIndex);
        commandIndex += 1;
      }

      if (commandIndex < inputWords.length) {
        const commandWord = inputWords[commandIndex];
        const commandName = normalizeCommandToken(commandWord.text);

        if (previousSpokenWord && COMMAND_NAMES.has(commandName)) {
          previousSpokenWord.formatting[commandName] = true;
          previousSpokenWord.echoSource = makeSourceReference(commandWord, commandIndex);

          // Keep separately tokenized punctuation visually attached to the target.
          for (let i = previousSpokenWord.outputIndex + 1; i < words.length; i += 1) {
            if (hasSpokenWord(words[i].text)) break;
            words[i].formatting[commandName] = true;
          }

          commands.push({
            name: commandName,
            targetSourceIndex: previousSpokenWord.sourceIndex,
            triggerSourceIndex: sourceIndex,
            commandSourceIndex: commandIndex
          });
          removedSourceIndices.push(sourceIndex, ...separatorIndices, commandIndex);
          sourceIndex = commandIndex;
          // A second command must have a new immediately preceding spoken word.
          previousSpokenWord = null;
          continue;
        }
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
