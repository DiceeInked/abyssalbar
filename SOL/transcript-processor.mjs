/**
 * Deterministic transcript processing for SOL.
 *
 * Timed words use Moonshine's WordTiming shape: text, start, end, confidence.
 * Transcript words may be untimed when the recognizer and alignment text do
 * not agree. The recognized transcript text remains authoritative; missing
 * timestamps are never invented.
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
  return normalizeTriggerToken(text) === "jeff";
}

function isPunctuationOnlyToken(text) {
  return Array.from(text).every(character => /\s/u.test(character) || /\p{P}/u.test(character));
}

function hasSpokenWord(text) {
  return HAS_WORD_CHARACTER.test(text);
}

function validateWords(inputWords, { allowUntimed = false } = {}) {
  if (!Array.isArray(inputWords)) {
    throw new TypeError("Expected an array of transcript words.");
  }

  inputWords.forEach((word, index) => {
    if (!word || typeof word !== "object") {
      throw new TypeError("Word " + index + " must be an object.");
    }
    if (typeof word.text !== "string" || word.text.trim() === "") {
      throw new TypeError("Word " + index + " must have non-empty text.");
    }

    const hasStart = Number.isFinite(word.start);
    const hasEnd = Number.isFinite(word.end);
    const noTiming = word.start === undefined && word.end === undefined;

    if (allowUntimed && noTiming) {
      // Text remains usable for command parsing, but it is not video-aligned.
    } else {
      if (!hasStart || !hasEnd) {
        throw new TypeError("Word " + index + " must have both finite timestamps.");
      }
      if (word.start < 0 || word.end < word.start) {
        throw new RangeError("Word " + index + " has an invalid time range.");
      }
    }

    if (word.confidence !== undefined &&
        (!Number.isFinite(word.confidence) || word.confidence < 0 || word.confidence > 1)) {
      throw new RangeError("Word " + index + " has an invalid confidence value.");
    }
  });
}

function makeSourceReference(word, sourceIndex) {
  const reference = { text: word.text, sourceIndex };
  if (Number.isFinite(word.start) && Number.isFinite(word.end)) {
    reference.start = word.start;
    reference.end = word.end;
  }
  if (word.confidence !== undefined) reference.confidence = word.confidence;
  return reference;
}

function makeFormatting() {
  return { bold: false, italic: false, underline: false };
}

function trailingPunctuation(text) {
  const match = String(text).match(/[\\p{P}]+$/u);
  return match ? match[0] : "";
}

function transferCommandPunctuation(targetWord, words, commandWord) {
  const punctuation = trailingPunctuation(commandWord.text);
  if (!punctuation) return;

  // The target may already carry punctuation, or the recognizer may have
  // returned it as a separate token immediately after the target.
  const targetPunctuation = trailingPunctuation(targetWord.text);
  if (targetPunctuation) return;

  for (let i = targetWord.outputIndex + 1; i < words.length; i += 1) {
    if (hasSpokenWord(words[i].text)) break;
    if (trailingPunctuation(words[i].text)) return;
  }

  targetWord.text += punctuation;
}

/** Whether two transcript tokens need a visible space between them. */
export function needsSpaceBetweenTimedWords(previousText, currentText) {
  if (!previousText || !currentText) return false;
  return !(CLOSING_PUNCTUATION.has(Array.from(currentText)[0]) ||
           OPENING_PUNCTUATION.has(Array.from(previousText).at(-1)));
}

/** Join transcript tokens without inserting spaces before closing punctuation. */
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

function processWords(inputWords, { allowUntimed = false } = {}) {
  validateWords(inputWords, { allowUntimed });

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
          transferCommandPunctuation(previousSpokenWord, words, commandWord);

          // Separately tokenized punctuation stays visually attached to its word.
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
    narrationText: transcriptText,
    formattingAvailable: true
  };
}

/**
 * Strict API for fully timed word sequences. Rejects missing or invalid times.
 */
export function processTimedWords(inputWords) {
  return processWords(inputWords, { allowUntimed: false });
}

/**
 * Display/formatting API for recognized text tokens that may be partially
 * untimed. It never manufactures times; words without timing simply omit the
 * start/end fields. Use processTimedWords for a fully timed sequence.
 */
export function processTranscriptWords(inputWords) {
  return processWords(inputWords, { allowUntimed: true });
}
