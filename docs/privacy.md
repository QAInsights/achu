# Privacy Policy — achu

Canonical URL: https://www.achu.app/privacy  
App Name: achu  
Publisher: QAInsights (NaveenKumar Namachivayam)  
Contact: catch.nkn@gmail.com  
Effective Date: June 7, 2026  
Last Updated: December 4, 2026

## Overview

achu is a local-first desktop screenshot beautification utility for Windows, macOS, and Linux. Core functionality runs locally on your machine. achu sends anonymous daily usage statistics to QAInsights by default, which you can disable in Settings. Optional third-party AI and GitHub integrations send data only when you configure and explicitly use them.

## What We Do Not Collect

Except for anonymous usage statistics and transient IP processing for rate limiting, the desktop app does not persist or share:

- Screenshots or images you load into the application
- Text extracted by the local OCR feature
- Personally identifiable information (PII) or sensitive data detected by Smart Privacy Guard
- Crash reports
- Device identifiers or hardware fingerprints
- IP addresses (used transiently for rate limiting, never stored)

## Data Stored Locally on Your Device

- **AI provider API keys (OpenAI, Gemini, Claude)**: Encrypted at rest via OS native storage (`safeStorage`), used only to authenticate optional AI Issue Agent features.
- **GitHub personal access token**: Encrypted at rest via OS native storage (`safeStorage`), used only to push user-approved issue reports.
- **App preferences and gallery files**: Stored locally in your app data directory and chosen gallery folder (`~/achu-screenshots` by default).

## Anonymous Usage Statistics

Once per day, achu sends an anonymous ping to `telemetry.achu.app` (Cloudflare Workers + D1, operated by QAInsights) containing a random install ID, app version, Electron version, OS, CPU architecture, distribution channel, UI locale, first-run flag, and aggregate feature counts. Telemetry never includes screenshots, OCR text, AI prompts, file paths, gallery names, API keys, GitHub tokens, or repository names.

**Opt out anytime:** Toggle **Share Anonymous Usage Stats** off in **Settings -> General**, or set `DO_NOT_TRACK=1` or `ACHU_TELEMETRY=0`.

## Optional Third-Party Integrations & Website Analytics

- **AI Vision Providers & GitHub**: Opt-in only using your own credentials. Supported providers: OpenAI, Google Gemini, Anthropic Claude, GitHub, and Ollama (fully offline).
- **Website (`www.achu.app`)**: Uses Google Analytics (`gtag.js`) for aggregate traffic insights; blocking it does not affect downloads or app usage.

## Local Processing, Children's Privacy & Contact

Smart Privacy Guard, OCR Text Grabber (Tesseract WASM), canvas beautification, and annotations execute exclusively on-device. achu is not directed at children under 13.

For privacy inquiries, contact **NaveenKumar Namachivayam** at `catch.nkn@gmail.com` or visit https://www.achu.app/contact. Source policy: https://github.com/QAInsights/achu/blob/main/PRIVACY.md.
