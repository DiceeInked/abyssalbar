/**
 * Parse SOL spoken formatting commands from Moonshine word-timing records.
 *
 * Input records use Moonshine's { text, start, end, confidence } shape.
 * Output preserves source records and timing; command records are separated
 * so later audio processing can substitute the spoken command in the echo layer.
 */

const COMMANDS = new Set(["underline", "bold", "italic"]);
const IGNORED_SEPARATORS = /^[\s.,!?;:()[\]{}"'“”‘’…—-]*$/u;

function normalizedToken(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[\s.,!?;:()[\]{}"'“”‘’…—-]/gu, "");
}

function isSeparator(record) {
  const text = String(record?.text ?? "");
  return text.length === 0 || IGNORED_SEPARATORS.test(text);
}

/**
 * @param {Array<{text:string,start:number,end:number,confidence?:number}>} timedWords
 * @returns {{words:Array, commands:Array, originalWords:Array}}
 */
export function parseSolCommands(timedWords) {
  if (!Array.isArray(timedWords)) {
    throw new TypeError("timedWords must be an array");
  }

  const originalWords = timedWords.map((word) => ({ ...word }));
  const words = timedWords.map((word) => ({ ...word, formatting: null }));
  const removed = new Set();
  const commands = [];

  for (let i = 0; i < words.length; i += 1) {
    const trigger = normalizedToken(words[i].text);
    if (trigger !== "sol" && trigger !== "soul") continue;

    // Punctuation-only records may appear between the trigger and command.
    let commandIndex = i + 1;
    const separatorIndexes = [];
    while (commandIndex < words.length && isSeparator(words[commandIndex])) {
      separatorIndexes.push(commandIndex);
      commandIndex += 1;
    }
    if (commandIndex >= words.length) continue;

    const commandName = normalizedToken(words[commandIndex].text);
    if (!COMMANDS.has(commandName)) continue;

    // Find the immediately preceding spoken word, skipping punctuation-only
    // records. A trigger without a preceding word is not a valid command.
    let targetIndex = i - 1;
    while (targetIndex >= 0 && isSeparator(words[targetIndex])) {
      targetIndex -= 1;
    }
    if (targetIndex < 0 || removed.has(targetIndex)) continue;

    words[targetIndex].formatting = commandName;
    removed.add(i);
    removed.add(commandIndex);
    for (const separatorIndex of separatorIndexes) {
      removed.add(separatorIndex);
    }

    commands.push({
      type: commandName,
      triggerText: words[i].text,
      commandText: words[commandIndex].text,
      triggerStart: words[i].start,
      triggerEnd: words[i].end,
      commandStart: words[commandIndex].start,
      commandEnd: words[commandIndex].end,
      targetIndex,
      targetText: words[targetIndex].text,
    });
    i = commandIndex;
  }

  return {
    words: words.filter((_, index) => !removed.has(index)),
    commands,
    originalWords,
  };
}
