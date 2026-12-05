# About achu

Canonical URL: https://www.achu.app/about

**achu** (அச்சு, meaning "print" or "mold" in Tamil) is a free, MIT-licensed desktop application for Windows, macOS, and Linux that turns raw screenshots and code snippets into clean, share-ready visual assets while keeping your files local by default.

## Why we built achu

Developers, QA engineers, and technical writers share screenshots every day in bug reports, documentation, release notes, and social announcements. Most polished screenshot beautifiers are paid, closed-source, or restricted to macOS.

achu was created to give Windows, macOS, and Linux users a fast, open-source alternative with no subscription wall and no forced cloud uploads. Every core workflow—canvas framing, mesh gradients, annotations, local gallery management, Tesseract WASM OCR, and on-device secret redaction—runs locally on your machine.

## Who builds and maintains achu

achu is created and maintained by **NaveenKumar Namachivayam** under **QAInsights** (https://qainsights.com), an independent software engineering and performance testing community and toolmaker.

The complete source code, issue tracker, release artifacts, and build history are publicly auditable on GitHub at https://github.com/QAInsights/achu under the MIT License.

## Core design principles

- **Local-first privacy**: Screenshots, OCR text extraction, and Smart Privacy Guard redaction execute in-process on your device. External AI APIs (OpenAI, Gemini, Claude) and GitHub are only contacted when you supply your own credentials and explicitly trigger the Issue Agent; local Ollama models work fully offline.
- **Cross-platform parity**: Packaged for Windows (portable EXE and AppX), macOS (universal DMG/zip), and Linux (AppImage and .deb).
- **Transparent telemetry**: Optional anonymous daily usage counts help prioritize features and can be disabled at any time in Settings or via `DO_NOT_TRACK=1`. See https://www.achu.app/privacy for exact details.
- **Honest capabilities**: achu focuses on beautification, privacy redaction, Code Studio, platform burst packs, and AI bug reports.

## Links

- Homepage: https://www.achu.app/
- Contact: https://www.achu.app/contact
- Privacy Policy: https://www.achu.app/privacy
- GitHub Repository: https://github.com/QAInsights/achu
- Publisher: https://qainsights.com
