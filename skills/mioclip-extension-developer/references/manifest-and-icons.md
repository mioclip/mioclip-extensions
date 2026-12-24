# Manifest, Icons, Requirements & Pipeline

## 1. Distribution Formats

### Format A: Single-File Code Snippet (Best for Quick Sharing & AI Output)
A lightweight YAML snippet starting with `# mioclip` (or `# popclip`). When a user selects this YAML block on screen, MioClip detects `# mioclip` and displays an **"Install Extension"** floating button for instant activation without restarting.

```yaml
# mioclip
name: GitHub Repository Search
icon: search
description: Search GitHub repositories with selected text
actions:
  - title: GitHub
    url: https://github.com/search?q=***&type=repositories
    clean query: true
    requirements: [text]
```

### Format B: Directory Package (`.mioclipext` / `.mioclipextz`)
For multi-file extensions with custom icons, external scripts, localization, or options:

```text
MyExtension.mioclipext/
├── Config.yaml          # Primary manifest file (or Config.json)
├── icon.svg             # Optional custom SVG or PNG icon
└── script.js            # Optional standalone ES2020 JavaScript script
```

- **Packaging**: Zip the `MyExtension.mioclipext` folder and rename the archive to `.mioclipextz` for 1-click installation.
- **Storage Location (Windows)**: `%LOCALAPPDATA%\com.unifan.mioclip\extensions\`

---

## 2. Top-Level Properties (`Config.yaml` / `Config.json`)

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | `string \| object` | Yes | Display name. Supports i18n map: `{ en: "Translate", zh-CN: "翻译" }` |
| `identifier` | `string` | Recommended | Unique reverse-DNS ID: `com.mioclip.extension.<name>` |
| `description` | `string \| object` | No | Functional description displayed in Extensions settings |
| `icon` | `string` | No | Recommended: `iconify:<prefix>:<name>` (v0.3.0+, cached locally). Also supports 90+ built-in Lucide names, inline `<svg>` (`<= 4 KB`, `<= 128` primitives), or `text` / `text:<label>` |
| `author` | `string \| object` | No | Community contributor attribution on the official Extensions Store: `{ name: "YourName", url: "https://github.com/YourName" }` (or shorthand URL/name string) |
| `version` | `string \| number` | No | Semantic version string (e.g. `"1.2.0"`) |
| `mioclip version` | `string \| number` | No | Minimum required MioClip app SemVer (`"0.2.0"` for `submenu` / JS modules / `openHtml` / `capture html`; `"0.3.0"` for `iconify:<prefix>:<name>` online icons or fixed relative `mioclip.sleep()`; `"0.4.0"` for `file`/`folder` requirements, `mioclip.openPath`, `mioclip.showImage`, `mioclip.fs`, `mioclip.storage`, or streaming `fetch` `onChunk`; `"0.5.0"` for Markdown + detach/pin bubble window options, streaming `idleTimeout`, or `console.*` diagnostic log routing). Blocks install/update and flags incompatible synced extensions. (`popclip version` is intentionally ignored.) |
| `platforms` | `list<string>` | No | Target OS filter: `[windows]`, `[macos]`, `[linux]`. Defaults to all |
| `options` | `list<Option>` | No | User-configurable controls rendered in Settings (see `options-schema.md`) |
| `actions` | `list<Action>` | Yes | Array of action objects (or a single root action) |
| `submenu` | `list<Action>` | No | Declares a top-level static submenu inheriting the extension `name`/`icon` (cascading horizontal hover dropdowns up to 4 levels deep; supports `{ separator: true }`) |
| `submenu option` | `string` | No | Boolean option ID toggling between collapsed submenu (`true`) and flat toolbar buttons (`false`) |
| `auto unwrap` | `boolean` | `true` | When a submenu matches exactly 1 item, unwraps it into a direct button unless set to `false` |

### Multilingual Localization (i18n)
Use language-keyed maps for `name`, `description`, `title`, option `label`/`description`/`placeholder`, and token `label`/`group`. MioClip selects the best match for the user's app/system language and falls back to `en`.

---

## 3. Icon Specification (`icon`)

MioClip renders toolbar icons via its native vector canvas, supporting both Iconify online icons (v0.3.0+, cached locally on disk) and fully offline icons:

1. **Iconify Online Icons (`iconify:<prefix>:<name>`, v0.3.0+, Recommended)**:
   - Use any icon from Iconify (e.g. `iconify:lucide:sparkles`, `iconify:simple-icons:deepl`, `iconify:solar:translate-bold`).
   - MioClip fetches the SVG on demand with multi-mirror fallback and caches it in `%LOCALAPPDATA%\com.unifan.mioclip\local\icon-cache\`. Older clients fall back offline to the closest built-in icon.
   - Prefer setting `mioclip version: "0.3.0"` when relying on online Iconify glyphs.
2. **Inline `<svg>` & Modifiers (Custom brand glyphs)**:
   - Embed `<svg viewBox="0 0 24 24" ...>...</svg>` directly in `icon` (or prefix with `svg:` / `preserve-color svg:` to keep explicit `#`/`rgb()` brand or swatch colors).
   - **Local SVG file**: `file:<rel>.svg` (optional `preserve-color ` prefix) resolved safely inside the bundle directory (<= 4 KB, no `..` traversal).
   - **Geometric text shapes**: `square <text>`, `square filled <text>`, `circle <text>`, `circle filled <text>`, `monospaced <text>`.
   - **Hard limits**: **<= 4 KB (4096 UTF-8 bytes)** and **<= 128 primitives** (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`, `<g>` style inheritance). `<script>` and remote `<image>`/`use` references are stripped.
   - Prefer `currentColor` for strokes/fills so glyphs adapt automatically to Light and Dark themes.
3. **Built-in Offline Lucide Library (90+ icons)**:
   - Canonical names such as `translate`, `search`, `sparkles`, `copy`, `paste`, `scissors`, `link`, `globe`, `mail`, `code`, `terminal`, `braces`, `calculator`, `bookOpen`, `fileText`, `mapPin`, `camera`, `cloud`, `package`, `palette`, `clock`, `clipboard`, etc.
4. **Plain Text & Short Captions**:
   - `text` or `none`: shows the action `title` in the toolbar pill.
   - `text:<label>` (e.g. `text:AI`, `text:译`): displays a short caption (up to 16 chars).
5. **4-Level Fallback for `type: icon` inside `type: list`**:
   - (1) Explicit icon value on the item (`iconify:<prefix>:<name>`, built-in name, `text:<label>`, or inline `<svg>`)
   - (2) Auto-derived short caption from `fallback field` (if declared and non-empty)
   - (3) First non-empty `string` field on the item (if no `fallback field` is declared)
   - (4) Action/extension default icon when no text is available.
6. **User Customization**: Users can override any extension's icon in Extensions settings (online Iconify search picker, built-in icon library, short custom text, or inline SVG) and reset to default anytime.

---

## 4. Action Common Properties (`actions[]`)

| Field | Type | Default | Description |
| :--- | :--- | :---: | :--- |
| `title` | `string \| object` | Required | Button tooltip / label (supports i18n map) |
| `icon` | `string` | Optional | `iconify:<prefix>:<name>` (v0.3.0+), built-in Lucide icon name, inline `<svg>` (`<= 4 KB`), or `text` / `text:<label>` |
| `identifier` | `string` | Optional | Unique sub-identifier for the action |
| `requirements` | `list<string>` | `[text]` | Trigger condition gating and text narrowing |
| `regex` | `string` | Optional | Substring regex filter by default; narrows `mioclip.input.text` to group 1 or full match. Anchor with `^...$` (e.g. `^\s*...\s*$`) for whole-selection matching |
| `required apps` | `list<string>` | Optional | Show only in listed processes (e.g. `["code.exe", "msedge.exe"]`) |
| `excluded apps` | `list<string>` | Optional | Hide in listed processes |
| `before` | `string` | Optional | Pre-execution step: `"copy-selection"` or `"cut-selection"` |
| `after` | `string` | Optional | Post-execution pipeline: `paste-result`, `copy-result`, `show-result`, `preview-result` |
| `stay visible` | `boolean` | `false` | Keeps the toolbar visible after execution |
| `restore pasteboard` | `boolean` | `false` | Restores prior clipboard state after pasting |
| `from option` | `string` | Optional | Expands a `type: list` option into one button per enabled valid item, injecting `mioclip.item` |
| `icon field` | `string` | Optional | Sub-field ID on each list item used for the expanded button icon |
| `title field` | `string` | Optional | Sub-field ID on each list item used for the expanded button title/tooltip |
| `module` | `string` | Optional | JS Module path (e.g. `main.js`) exporting `actions(input, options)` or `defineExtension(...)` for dynamic submenus (50ms populate cap, secrets stripped during populate) |
| `capture html` | `boolean` | `false` | Captures rich `CF_HTML` clipboard content and populates `mioclip.input.html` and `mioclip.input.markdown` (incl. GFM tables) |
| `submenu` | `list<Action>` | Optional | Opens cascading horizontal hover dropdowns (max depth 4; empty submenus auto-hide; supports `{ separator: true }`; stays open over blank space) |

### Static Submenus (`submenu`) & Display Modes (0.2.0+)
Extensions can declare **all 3 display modes** cleanly with zero duplicate action definitions:
1. **Always expanded (flat)**: define actions directly under top-level `actions:`.
2. **Collapsed into submenu**: define items under `submenu:` (inherits extension `name`/`icon`, max depth 4, supports `{ separator: true }` and `from option:` dynamic list expansion). When 0 match, the button is hidden; when **1** matches, it **auto-unwraps** into a direct button by default; set `auto unwrap: false` to keep even a single item inside the submenu.
3. **User-toggleable collapse / expand**: add a boolean option (e.g. `use_submenu`) and set `submenu option: use_submenu` on the action or top level. When the option is `true`, items collapse into the submenu (with single-item auto-unwrap); when `false`, all matched items flatten directly onto the toolbar.

(All 3 modes apply consistently to the live toolbar — including deferred capture — and the Overview preview. In v0.3.0+, pure submenu containers without explicit `requirements` also appear in empty editable inputs whenever any child matches, e.g. `paste` snippets. If an action has both a payload and a `submenu`, left-clicking executes the primary action and right-clicking opens the submenu. For dynamic submenus generated at popup time, use `module: main.js` — see `js-api.md` and `recipes.md`.)

```yaml
name: Snippets
icon: clipboard
options:
  - identifier: use_submenu
    label: Collapse into submenu
    type: boolean
    default value: true
  - identifier: snippets
    type: list
    fields:
      - identifier: label
        type: string
      - identifier: content
        type: string
        required: true
submenu option: use_submenu
submenu:
  - from option: snippets
    title field: label
    javascript: return mioclip.item.content;
    after: paste-result
```

---

## 5. Requirements & Regex Narrowing (`requirements`)

| Requirement | Trigger Condition |
| :--- | :--- |
| `text` (default) | Any non-empty text is selected (hidden on empty selection / hold) |
| `url` / `urls` / `httpurl` | Selection contains one or more valid URLs (auto-narrowed) |
| `isurl` | Entire selection is strictly a valid URL |
| `email` | Selection contains a valid email address (auto-narrowed) |
| `path` | Selection matches an existing local file or folder path (supports `~` home expansion; narrowed to expanded path) |
| `file` | **v0.4.0+** — Selection matches an existing local regular file only (narrowed to expanded path) |
| `folder` | **v0.4.0+** — Selection matches an existing local directory only (narrowed to expanded path) |
| `cut` | Text is selected and the target app supports cutting (editable field) |
| `html` | Selection carries rich HTML / Markdown content (pair with `capture html: true`) |
| `paste` | Empty selection / caret focus / long-press hold when clipboard is pasteable |
| `option <id>` / `option-<id>=<val>` | Matches only when option `<id>` is truthy or equals `<val>` |
| `!<requirement>` | Negates the requirement (e.g. `!url`, `!option <id>`) |

### Regex Narrowing & Anchoring
By default, `regex` performs a **substring search** against the working text and narrows `mioclip.input.text` to capture group 1 (if present) or the full match. If you leave it unanchored (e.g. `\b[0-9a-f]{7,40}\b`), selecting a whole paragraph or directory listing containing a matching token will still trigger the action.

Anchor with `^...$` whenever the action should appear **only** for a standalone match:

```yaml
actions:
  - title: Open GitHub Issue
    regex: '^\s*#(\d+)\s*$'
    url: https://github.com/mioclip/mioclip/issues/***
```

---

## 6. Post-Execution Pipeline (`after`)

| `after` Mode | Behavior |
| :--- | :--- |
| `paste-result` | Pastes the returned string at the cursor, replacing the selection |
| `copy-result` | Copies the returned string to the system clipboard |
| `show-result` | Displays the returned string in a floating result bubble |
| `preview-result` | Opens a floating preview dialog for longer or formatted text |
| `none` (default) | Leaves post-action handling to the script |

> **Tip for external app launchers**: When invoking `mioclip.spawn(...)` or `mioclip.openUrl(...)`, leave `after` unset and omit `stay visible: true`. Pairing `after: show-result` with `return ""` flashes an empty result bubble and overwrites the clipboard—call `mioclip.showFailure(...)` only on errors.
