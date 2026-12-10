#!/usr/bin/env python3
"""Patch the pinned Moonshine WASM 0.1.6 binding for optional word timestamps.

The native C API already supports word_timestamps and its dependency manifest.
The upstream 0.1.6 Embind helper omits the manifest option, and MicTranscriber
does not forward transcriber options. This patch connects those existing pieces.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path


def replace_once(path: Path, old: str, new: str) -> None:
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path}: expected exactly one patch anchor, found {count}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: enable-word-timestamps.py MOONSHINE_REPO")
    root = Path(sys.argv[1])
    package_file = root / "language-bindings/wasm/package.json"
    package = json.loads(package_file.read_text(encoding="utf-8"))
    if package.get("version") != "0.1.6":
        raise SystemExit(
            "This patch is pinned to Moonshine WASM 0.1.6; "
            f"found {package.get('version')!r}"
        )

    embind = root / "language-bindings/wasm/moonshine-embind.cpp"
    replace_once(
        embind,
        """std::string stt_dependencies(const std::string &language,
                             const std::string &model_arch,
                             bool include_spelling) {""",
        """std::string stt_dependencies(const std::string &language,
                             const std::string &model_arch,
                             bool include_spelling,
                             bool include_word_timestamps) {""",
    )
    replace_once(
        embind,
        """  if (include_spelling) {
    options.push_back(moonshine_option_t{"include_spelling", "true"});
  }
  char *json = nullptr;""",
        """  if (include_spelling) {
    options.push_back(moonshine_option_t{"include_spelling", "true"});
  }
  if (include_word_timestamps) {
    options.push_back(moonshine_option_t{"word_timestamps", "true"});
  }
  char *json = nullptr;""",
    )

    module_ts = root / "language-bindings/wasm/src/module.ts"
    replace_once(
        module_ts,
        """    includeSpelling: boolean,
  ): string;""",
        """    includeSpelling: boolean,
    includeWordTimestamps: boolean,
  ): string;""",
    )

    transcriber_ts = root / "language-bindings/wasm/src/transcriber.ts"
    replace_once(
        transcriber_ts,
        """    const manifest = module.sttDependencies(
      options.language,
      String(arch),
      options.includeSpelling ?? false,
    );""",
        """    const wordTimestampsOption = options.options?.word_timestamps?.trim().toLowerCase();
    const includeWordTimestamps =
      wordTimestampsOption === 'true' || wordTimestampsOption === '1';
    const manifest = module.sttDependencies(
      options.language,
      String(arch),
      options.includeSpelling ?? false,
      includeWordTimestamps,
    );""",
    )

    mic_ts = root / "language-bindings/wasm/src/mic-transcriber.ts"
    replace_once(
        mic_ts,
        """  private modelSource?: string | Record<string, string>;
  private constraints: MediaTrackConstraints | boolean = true;""",
        """  private modelSource?: string | Record<string, string>;
  private transcriberOptions: Record<string, string> = {};
  private constraints: MediaTrackConstraints | boolean = true;""",
    )
    replace_once(
        mic_ts,
        """  modelArch(arch: ModelArch): this {
    this.arch = arch;
    return this;
  }

  /**""",
        """  modelArch(arch: ModelArch): this {
    this.arch = arch;
    return this;
  }

  /** Sets native transcriber options before the model is loaded. */
  options(options: Record<string, string>): this {
    this.transcriberOptions = { ...options };
    return this;
  }

  /**""",
    )
    replace_once(
        mic_ts,
        """      this.transcriber = await Transcriber.loadFromUrls(this.modelSource, {
        modelArch: this.arch,
        onProgress,
      });""",
        """      this.transcriber = await Transcriber.loadFromUrls(this.modelSource, {
        modelArch: this.arch,
        options: this.transcriberOptions,
        onProgress,
      });""",
    )
    replace_once(
        mic_ts,
        """      downloader: this.modelSource
        ? new AssetDownloader({ onProgress, baseUrl: this.modelSource })
        : undefined,
      onProgress,""",
        """      downloader: this.modelSource
        ? new AssetDownloader({ onProgress, baseUrl: this.modelSource })
        : undefined,
      options: this.transcriberOptions,
      onProgress,""",
    )

    print("Patched Moonshine 0.1.6: word-timestamp manifest + MicTranscriber options.")


if __name__ == "__main__":
    main()
