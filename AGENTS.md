# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex, Cursor, ...) when working with code in this repository.

## Project overview

AI Mail Support is a Thunderbird WebExtension add-on (manifest v3) that integrates LLM capabilities into email workflows. It supports multiple LLM providers (Anthropic Claude, Google Gemini, OpenAI GPT, SpaceXAI Grok, Mistral, DeepSeek, Groq, OpenRouter, Ollama, LM Studio and vLLM), plus a generic "OpenAI API compatible" provider for any other service speaking the OpenAI protocol (llama.cpp, ...), through a provider abstraction layer.

## Build & development commands

```bash
npm install                          # Install dependencies
npm run build                        # Full build (manifest + locales + addon)
npm run build:package                # Create ai-mail-support.xpi for distribution
npm run lint                         # ESLint on all TypeScript files
npm run test                         # Run all provider tests (requires .env with API keys)
npm run test:single "ProviderName"   # Run tests for a single provider (e.g., "AnthropicClaudeProvider")
```

To test in Thunderbird: load the `ai-mail-support/` output folder via Tools → Developer Tools → Debug Add-ons → Load Temporary Add-on.

## Before completing a task

Always run the following checks before considering a task complete:

```bash
npm run lint                         # Must pass with no errors — enforced automatically
npm run build                        # Must compile successfully
```

For Claude Code only, `npm run lint` is enforced by a `Stop` hook in `.claude/settings.json`: the agent cannot end a turn while ESLint reports errors — the hook blocks completion and feeds the errors back for fixing. Inspect or disable it with `/hooks`. Other agents don't read that file, so for them (and for `npm run build` in every case) these remain manual checks.

## Architecture

### Provider pattern (core abstraction)
- **`src/ts/llmProviders/genericProvider.ts`** — Base class declaring all LLM operations (analyzeTextIntent, explainText, summarizeText, rephraseText, suggestReplyFromText, translateText, moderateText, etc.) with the standardized prompt templates and `createAbortSignalWithTimeout()`. Every operation throws by default: a provider "supports" a feature simply by overriding it.
- **`src/ts/llmProviders/openAiApiCompatible.ts`** — Abstract class extending GenericProvider for every service speaking the OpenAI protocol (`{baseUrl}/v1/chat/completions`). It implements the prompt wrappers, `getHeaders()`, `manageMessageContent()`, plus the `fetchModels()` and `extractErrorMessage()` static helpers. Subclasses usually consist of the constructor alone.
- **`src/ts/llmProviders/impl/`** — Concrete providers. Groq, DeepSeek, SpaceXAI, Mistral, OpenRouter, LM Studio, Ollama, vLLM, the generic OpenAI-compatible one (`openAiCompatibleProvider.ts`, key `openaicompatible`, whose endpoint is entirely configured by the user) and OpenAI extend OpenAiApiCompatibleProvider; Anthropic and Google extend GenericProvider directly, since they use their own protocol. OpenAI is a special case: it inherits everything but overrides `manageMessageContent()` for the Responses API (`/v1/responses`) and implements the text to speech through the Realtime API (WebSocket); OpenRouter only overrides `getHeaders()` to add its optional attribution headers.
- **`src/ts/llmProviders/providerFactory.ts`** — Factory that maps provider name strings to implementation classes.

### Capability detection (careful when refactoring)
`background.ts` enables the context-menu entries through the `can*()` methods of GenericProvider, which compare method identity against `GenericProvider.prototype`:

```ts
return this.summarizeText !== GenericProvider.prototype.summarizeText
```

Never move a shared implementation of those operations onto GenericProvider: every `can*()` would return false and the menu entries would silently disappear. Shared code must live in an intermediate class, as OpenAiApiCompatibleProvider does.

### Adding an OpenAI-compatible provider
1. `src/ts/llmProviders/impl/{name}Provider.ts` — extend OpenAiApiCompatibleProvider, passing `serviceLabel`, `baseUrl`, `model` and the optional `apiKey` to `super()`; add a `static getModels()` delegating to `fetchModels()` only if the service exposes `/v1/models`.
2. Register it in `providerFactory.ts`.
3. Add its block to `ConfigType`, the `<option>` in `options.html` and the partial in `src/html/partials/` (the fieldset `id` must equal the factory key).
4. Add the read/restore of its fields in `options.ts`.
5. If it exposes `getModels()`, add a `setupModelList()` call in `optionsModelList.ts`: everything else (button, error and "no model" messages) is derived from the provider key, as long as the partial follows the id/class conventions documented there.
6. Add the host permission in `src/manifest.json`.
7. Add a `describe` block in `test/llmprovider.test.ts`.

### Adding the text to speech to a provider
1. Implement both `getSpeechFromText()` and `getSpeechVoices()` in the provider itself, never in a shared class: `canSpeechFromText()` requires both. The default voice is the first one flagged as `isUserLanguage`, or else the first of the list.
2. Add `text2speech: Text2SpeechConfig` to its block of `ConfigType`.
3. Add `<text2speech-settings id="{name}Text2Speech">` to its partial, with an `<option>` for each audio model (the field is displayed only when there is more than one).
4. Add the read/restore of its `value` in `options.ts`, and its key to the cast reading the speed in `addAudio()` of `outputDisplay.ts`.

### Entry points (defined in `src/manifest.json`)
- **`src/ts/background.ts`** — Background script (MV3 event page, loaded as an ES module): creates context menus, handles message routing, delegates to LLM providers. This is the main orchestration hub.
- **`src/ts/outputDisplay.ts`** — Popup that displays AI-generated responses and handles text-to-speech.
- **`src/ts/promptDisplay.ts`** — Popup for custom prompt input.

These two scripts run inside the email page, which cannot load `moz-extension://` URLs (the load fails with a security error). Their shadow-DOM stylesheet and icon are therefore inlined at build time through Parcel's `bundle-text:` / `data-url:` imports (typed in `src/ts/types/parcel.d.ts`): never reference add-on files from them via `runtime.getURL()`.

The background is non-persistent: the script runs again at every wake-up. Menus are rebuilt by `setupMenus()` (removeAll + create) and the content scripts are registered only if missing, otherwise duplicate IDs make the calls fail. Module-level state such as `pendingRequests` is lost on suspension.

Thunderbird suspends the background after 30 seconds without extension API calls, and neither a pending `fetch` nor `tabs.sendMessage()` counts as activity: a slower request (e.g. a reasoning model) dies without any error, leaving the panel on the "thinking" message. Every call to an LLM provider made by `background.ts` must therefore go through `runTextOperation()` or be wrapped in `keepAlive()`. When testing this, don't open "Inspect" on the add-on, since attached developer tools can prevent the suspension: read the logs from the Error Console instead.

- **`src/html/options.html`** — Settings page, uses `posthtml-include` to compose provider-specific partials from `src/html/partials/`.
- **`src/ts/options/`** — Settings page logic: `options.ts` is the main module and `optionsModelList.ts` populates the model `<select>` of every provider exposing a `static getModels()` (Groq, LM Studio, Ollama, OpenAI API compatible, OpenRouter, vLLM). Both are loaded as `<script type="module">` from `options.html`.

### Helpers
- **`src/ts/helpers/configType.ts`** — TypeScript interface for all configuration (provider keys, models, general settings).
- **`src/ts/helpers/utils.ts`** — Storage access (`getConfig`/`getConfigs`), message content retrieval, localization, PII masking, debug logging.
- **`src/ts/helpers/audioUtils.ts`** — Conversion of the audio returned by the text-to-speech services (base64 decoding, PCM to WAV).
- **`src/ts/helpers/chartUtils.ts`** — `ChartUtils.createBarChart()`, used to render the score bars for intent analysis and moderation results.

### UI components
- **`src/ts/components/`** — Custom web components (LanguageSelector, MultipleLanguageSelector, PasswordToggle, Text2SpeechSettings).

## Build system

Uses **Parcel** as bundler. Build output goes to `ai-mail-support/` directory. Individual component builds are available (`build:background`, `build:outputDisplay`, `build:options`, etc.). Stylesheets in `src/sass/` have their own Parcel targets (`build:outputDisplay:sass`, `build:promptDisplay:sass`). Locales are built by minifying JSON from `src/locales/`.

## Testing

Tests live in `test/llmprovider.test.ts`, configured by `jest.config.mjs`. Requires a `.env` file with API keys (`anthropic_api_key`, `openai_api_key`, `google_api_key`, etc.). Local LLM tests require running Ollama or LM Studio instances at their default ports. The Jest timeout comes from the `servicesTimeout` value of the dummy config declared inside the test file (30s), not from the add-on settings.

## Localization

Two locales: English (`src/locales/en-messages.json`) and Italian (`src/locales/it-messages.json`). Uses Thunderbird's i18n API (`messenger.i18n.getMessage()`). To add a language: create a new `{code}-messages.json`, add a `build:locales-{code}` script in `package.json`, and chain it from `build:locales`. No manifest change is needed — it only declares `default_locale`, and Thunderbird picks up the `_locales/` subfolders automatically.

## Key globals

The codebase uses `messenger` and `browser` as global objects (Thunderbird WebExtension APIs). ESLint is configured to recognize these.  
TypeScript types come from `@types/thunderbird-webext-browser` (latest release 127.0.0, no maintained alternative exists), which does not match the APIs the add-on targets: it lacks `messenger.scripting` and types `messageDisplay.getDisplayedMessages()` as an array instead of a `MessageList`. A wrong signature compiles fine and only fails at runtime: check every new call against https://webextension-api.thunderbird.net/en/mv3/.

## Dependencies of note

- **`@yellowsakura/js-pii-mask`** — PII masking before sending text to LLM services.
- **`marked`** — Renders the markdown of LLM responses to HTML in the output popup (`src/ts/outputDisplay.ts`).
- **`posthtml-include`** — HTML partial includes for the options page.
