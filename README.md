# Uni

Chrome Manifest V3 extension. Select text on an `http://` or `https://` page, click the **Uni** bubble (or press `Ctrl+Shift+U` / `Cmd+Shift+U`), and get a grounded answer from the Groq Chat Completions API.

## What Uni does

- Detects text selection and shows a floating **Uni** bubble
- Sends your selection to Groq (direct) or your proxy with strict groundedness prompts
- Renders the answer in a Shadow DOM overlay that adapts to the page's computed styles
- Never collects browsing history; optional page URL is off by default

## Project layout

```
manifest.json
src/
  background/service-worker.js
  content/content.js
  content/overlay.js
  lib/groqClient.js
  lib/promptBuilder.js
  lib/styleSampler.js
  lib/storage.js
  styles/uni.css
  options/options.html
icons/
proxy/                 # optional Node.js proxy
fixtures/smoke-test.html
PRIVACY.md
```

## Setup

### 1. Load the extension (unpacked)

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this project folder (`uni`)

### 2. Configure Groq

**Direct mode (API key in browser)**

1. Open Uni settings (extension toolbar icon)
2. Set **API mode** -> *Direct*
3. Enter your Groq API key ([Groq Console](https://console.groq.com/))
4. Set **Model name** (default: `llama-3.3-70b-versatile` - see [Groq production models](https://console.groq.com/docs/models))
5. Save

The API key is stored in `chrome.storage.local` (device only, not synced).

**Proxy mode (API key on server)**

```bash
cd proxy
set GROQ_API_KEY=your_key_here    # Windows CMD
npm start
```

In Uni settings: **API mode** -> *Proxy*, URL `http://localhost:3847`.

### 3. Edit prompts

In settings:

- **System prompt** - default accuracy rules (editable)
- **Extra response instructions** - default user task sent with each selection
- The floating answer panel never displays the system prompt, request body, selected text payload, API key, model JSON, or debug details

Default temperature is **0.1** (low, for factual answers).

## Usage

1. Visit any `http://` or `https://` page
2. Select at least 2 non-space characters
3. Click the **Uni** bubble or press `Ctrl+Shift+U` / `Cmd+Shift+U`
4. Use **Copy**, **Regenerate Regenerate**, **Settings Settings**, or **Close Close**
5. Press `Escape` to dismiss

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+U` / `Cmd+Shift+U` | Open Uni on selection / close panel |
| `Escape` | Close bubble and panel |

## Permissions

| Permission | Why |
|---|---|
| `storage` | Save settings (`chrome.storage.sync`) and API key (`chrome.storage.local`) |
| `https://api.groq.com/*` | Direct Groq Chat Completions requests from the service worker |
| `http://localhost/*`, `http://127.0.0.1/*` | Default local proxy |
| `optional_host_permissions` (`http://*/*`, `https://*/*`) | Requested only when you save a custom proxy URL |

`activeTab` is **not** used. Content scripts run on `http://` and `https://` pages via manifest `matches`.

## Agent Pipeline

Uni now runs a lightweight internal agent flow before rendering an answer:

1. Observe selected text and basic shape signals.
2. Classify intent with local rules.
3. Plan response style, length, sufficiency, bullets, code formatting, and number/date preservation.
4. Build hidden Groq messages from settings, groundedness rules, personality, plan, selected text, and user instructions.
5. Generate through the existing direct/proxy Groq-compatible path.
6. Validate the answer locally for empty output, prompt leakage, raw JSON, fake citations, unsupported current facts, and number/date drift.
7. Render only the validated user-facing answer.

The agent does not autonomously browse, click, collect page content outside the selection, or make extra API calls.

## Personality And Expressions

Settings include personality enabled, quirk level, ASCII animations, response style, and answer length. The default character is compact, precise, lightly quirky, and grounded. Personality affects planning and microcopy, but must not override accuracy or user instructions.

ASCII expressions are centralized in `src/ui/expressionRegistry.js` and `src/ui/expressionRegistry-module.js`. States include idle, selection_detected, reading, planning, thinking, calling_api, validating, answer_ready, copied, regenerating, insufficient_context, missing_key, rate_limited, network_error, error, and closing. Disable ASCII animations in settings to hide them.

## Glyph Theme

Uni uses a Nothing-inspired Glyph theme by default. It is an original monochrome interface built around frosted glass, fine borders, dot-matrix texture, short glyph line accents, compact controls, and fast hardware-like motion. It does not copy Nothing logos, assets, or product UI.

Settings include:

- Theme: Glyph or Adaptive
- Motion intensity: off, low, medium
- Visual glyph accents: enabled or disabled
- ASCII animations: enabled or disabled

Glyph accents and ASCII expressions are local UI only. They are not sent to Groq, not included in copied answers, and not rendered from model output. Reduced-motion preferences and the motion setting reduce or disable animation.

### Customizing Theme And Expressions

Theme tokens live in `src/ui/themeRegistry.js` and `src/ui/themeRegistry-module.js`; overlay styling lives in `src/styles/uni.css`. ASCII expression states remain centralized in `src/ui/expressionRegistry.js` and `src/ui/expressionRegistry-module.js`.

## Answer-first UI

The live overlay is intentionally minimal: answer content appears before controls, and the compact toolbar sits below the answer. Copy copies only the rendered answer text. Prompt editors, model controls, token settings, API key fields, and privacy details live in the settings page, not in the answer panel.

System prompts and groundedness instructions are used internally for Groq requests and are never rendered in the answer panel, copied with the answer, or logged by Uni.

## Privacy

See [PRIVACY.md](PRIVACY.md).

## Local smoke-test fixtures

Open `fixtures/smoke-test.html` in the browser (file:// pages are excluded by design; serve over HTTP):

```bash
npx --yes serve fixtures -p 5500
```

Then visit `http://localhost:5500/smoke-test.html` with the extension loaded.

## Verification commands

```bash
npm run verify          # file structure + manifest wiring
npm run lint            # in-process JS syntax check for this sandbox-friendly repo
npm run check:security  # no eval, no hardcoded keys
npm test                # all automated tests
```

Individual tests: `node scripts/test-prompt-builder.js`, `node scripts/test-errors.js`, etc.

### What automated tests cover

- Manifest and architecture file presence
- JS syntax validity
- Error classification and settings validation
- Glyph theme, motion, and visual accent settings
- Prompt builder message structure (system + groundedness + user)
- Output sanitization

### What requires manual browser verification

- Extension loads without manifest errors
- Options save/reload
- Bubble, loading, answer-first layout, copy-only-answer, regenerate, close, Escape
- Groq live API response (needs your API key or proxy)
- Cross-site style blending on light, dark, colored, article, narrow, and scrolling pages

## Troubleshooting

| Issue | Fix |
|---|---|
| No bubble appears | Select >=2 non-space chars on `http://`/`https://` page; check Uni is enabled |
| Missing API key error | Add key in settings (direct) or start proxy with `GROQ_API_KEY` |
| Proxy connection failed | Start proxy, confirm URL, grant host permission when prompted |
| Rate limit | Wait and retry |
| Context invalidated | Refresh the page after reloading the extension |

## UI animations and expressions

Uni uses lightweight CSS animations and ASCII micro-expressions inside Shadow DOM overlays. Expressions are UI-only and are never sent to Groq.

### Expression states

| State | Example | When |
|---|---|---|
| `idle` | `._.` | Settled / ready |
| `selection_detected` | `<.>` / `.>.` | Text selected, bubble visible |
| `reading` | `...` | Selection is being prepared |
| `planning` | `o_o` / `o.O` | Agent is classifying and planning |
| `calling_api` | `::` | Groq or proxy request is in flight |
| `validating` | `?.?` | Local answer checks are running |
| `answer_ready` | `ok` / `._.` | Validated answer is shown |
| `copied` | `ok` | Answer copied |
| `regenerating` | `r>` | Regenerate clicked |
| `insufficient_context` | `._.` | Selection is not enough to answer |
| `missing_key` | `?_?` | API key or config is missing |
| `rate_limited` | `x_x` | Provider rate limit |
| `network_error` | `x_x` | Network/proxy failure |
| `error` | `x_x` | Other API or validation errors |
| `closing` | `-_-` | Panel closing |

### Customize expressions

Edit the central registry in `src/ui/expressionRegistry.js` and `src/ui/expressionRegistry-module.js`. Each state supports a sequence, animation class, ARIA label, status text, reduced-motion text, and a maximum loop duration. State transitions are handled by `src/lib/animationState.js` and cleared when overlays close.

### Reduced motion

When `prefers-reduced-motion: reduce` is set, expression cycling and bounce animations are disabled. Turning off ASCII animations in settings hides the expression face entirely while preserving status text.
