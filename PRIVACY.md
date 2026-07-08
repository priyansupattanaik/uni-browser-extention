# Uni Privacy Policy

## What data is processed

Uni processes only what you explicitly select on a webpage, plus settings and prompts you configure. Prompts are used internally for requests and are not displayed in the floating answer panel.

## Agent Processing

Uni runs a local agent plan before each request. The plan may include intent, response style, answer length, whether selected text is enough, and whether numbers/dates should be preserved. The plan is used internally to build the request and validate the answer. It is not shown in the live answer panel.

ASCII animation text is UI-only and is not sent to Groq or your proxy unless the user explicitly selected that same text on the webpage.

## Glyph UI And Local Effects

The Glyph theme, visual accents, motion effects, and ASCII expressions are local browser UI. They run inside Uni's Shadow DOM and do not add page content, collect page data, or send extra data to Groq or your proxy. Glyph accent text and ASCII expression text are not copied with answers. They are sent only if the user explicitly selects matching text from the webpage itself.

## What is sent to Groq or your proxy

Sent **only when you click the Uni bubble** (or use the keyboard shortcut to open Uni):

| Data | Included |
|---|---|
| Selected text | Always |
| System prompt | Always (from settings) |
| Developer groundedness instruction | Always (built into extension) |
| User task / response instructions | Always (from settings/defaults) |
| Agent plan metadata | Always (intent/style/validation guidance, no extra page content) |
| Model, temperature, max tokens | Always |
| Page URL | Only if **Include page URL** is enabled (off by default) |

Destination:

- **Direct mode:** `https://api.groq.com/openai/v1/chat/completions`
- **Proxy mode:** your configured proxy, which forwards to Groq

## What is stored locally

| Item | Storage | Synced |
|---|---|---|
| Settings (prompts, model, temperature, etc.) | `chrome.storage.sync` | Yes (Chrome profile sync) |
| Groq API key (direct mode) | `chrome.storage.local` | No (device only) |
| Selected text | Not stored | - |
| API answers | Not stored after panel closes | - |

## What is not collected

- Browsing history
- Full page HTML or content outside your selection
- Keystroke logging
- Analytics or telemetry to third parties
- Production logging of selected text, prompts, request bodies, API keys, or raw model JSON (`src/lib/logger.js` has `DEBUG = false`)

## Third-party handling

After data reaches Groq (directly or via your proxy), Groq's privacy policy and terms apply: [Groq Privacy Policy](https://groq.com/privacy-policy/).

## How to remove stored settings

1. Open Uni settings -> **Reset to defaults**, or
2. Remove the extension in `chrome://extensions`, or
3. Clear extension data in Chrome settings for Uni

Reset removes synced settings and deletes the locally stored API key.

## Your controls

- Disable Uni in settings
- Keep page URLs out of requests (default)
- Use proxy mode to avoid storing the Groq key in the browser
- Edit or reset prompts at any time from settings; live answers do not expose those prompts
## Local Answer Rendering

Formatted answers are rendered locally in the extension. Uni may send the selected text to Groq or to the configured Groq-compatible proxy to generate an answer, but Markdown, math fallback rendering, tables, and code formatting are processed locally after the response is received.

Model output is treated as untrusted content. The answer renderer builds safe DOM nodes and does not execute raw HTML, event handlers, scripts, iframes, SVG payloads, or `javascript:` links. Copying an answer copies the answer text only and does not include toolbar labels, Glyph UI decorations, hidden prompts, request bodies, selected-text metadata, or API keys.

API key handling and the optional page URL setting are unchanged. Production code must not log selected text, prompts, raw request bodies, full messages, or API keys.

## Selection Sources

Uni can detect selected text from regular page content, supported text inputs, textareas, contenteditable regions, open Shadow DOM selections, and frames where the extension content script is allowed to run. The privacy behavior is unchanged: selected text is sent only when you activate Uni for an answer, and diagnostics/tests must not log the selected text content, prompts, API keys, raw request bodies, or model messages.

## Structured extraction privacy note

Uni structurally extracts selected content locally in the browser before sending the selected content to Groq or the configured proxy. This extraction may preserve math, table, code, and list structure, but extraction metadata is internal and selected content is not logged by production code.