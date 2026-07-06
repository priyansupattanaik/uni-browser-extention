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