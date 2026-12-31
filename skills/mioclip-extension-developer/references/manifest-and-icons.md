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
- **Storage Location**:
  - **Windows**: `%LOCALAPPDATA%\com.unifan.mioclip\extensions\`
  - **macOS**: `~/Library/Application Support/com.unifan.mioclip/extensions/`
  - **Linux**: `~/.local/share/com.unifan.mioclip/extensions/`

---

## 2. Top-Level Properties (`Config.yaml` / `Config.json`)

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | `string \| object` | Yes | Display name. Supports i18n map: `{ en: "Translate", zh-CN: "翻译" }` |
| `identifier` | `string` | Recommended | Unique reverse-DNS ID: `com.mioclip.extension.<name>` |
| `description` | `string \| object` | No | Functional description displayed in Extensions settings |
| `icon` | `string` | No | Supports `labeled:<icon>`, `appicon:<path>` (bars & UI cards), `iconify:<prefix>:<name>`, inline `<svg>` (`<= 4 KiB`, `<= 128` primitives), 125 built-in Lucide names, or `text` / `text:<label>` |
| `author` | `string \| object` | No | Community contributor attribution on the official Extensions Store: `{ name: "YourName", url: "https://github.com/YourName" }` (or shorthand URL/name string) |
| `version` | `string \| number` | No | Semantic version string (e.g. `"1.2.0"`) |
| `mioclip version` | `string \| number` | No | Minimum required MioClip app SemVer (`"0.2.0"`–`"0.7.0"` for earlier features; `"0.8.0"` for `image.{info, process, scanCodes}`, `fs.{mkdir, rename, trash}` & recursive `readDir`, streaming multi-algo `crypto.hashFile` `8 GiB`/`60s`, `text.pinyinFilter`, `context.{theme, homeDir, desktopDir, downloadsDir, tempDir}`, `legacyOptions`, `populate` read-only `storage`, `ui.slider`, `contextMenu`, `on.fileDrop`, doc `on.paste`, and command `defaultEnabled`; `"0.9.0"` for `showDiff`, `ui.diff`, auto-grow multiline `input` with `Enter` submit, and standalone loading pill toast). (`popclip version` is intentionally ignored.) |
| `platforms` | `list<string>` | No | Target OS filter: `[windows]`, `[macos]`, `[linux]`. Defaults to all |
| `entitlements` | `list<string>` | No | Required capabilities (e.g. `[clipboard]` when subscribing to `clipboard.change`, `[network]` for HTTP/WS) |
| `events` | `list<string>` | No | Background event subscriptions (`[clipboard.change]`, `[timer.minute]`, `[extension.installed]`; exports `onStart`/`onEvent`/`onStop`) |
| `provides` | `list<string>` | No | Standardized cross-extension capabilities (lowercase dot-notation, e.g. `[ocr.image]`, `[translate.text]`, `[text.edit]`, `[ai.ask]`, `[tts.speak]`, `[image.upload]`). Each declared name maps 1:1 to `exports.services[name]` in JS modules (or auto-maps `payload.text` for classic YAML `actions:` extensions). Safely ignored by MioClip v0.6.0. |
| `commands` | `list<Command>` | No | Zero-selection **Tools Bar** commands: `{ id, title?, mode?: "panel" \| "silent", icon?, defaultEnabled?: boolean }` (`defaultEnabled: false` keeps the command disabled by default until user opt-in; exporting `populateCommand` enables dynamic submenus automatically; no YAML `dynamic submenu` key) |
| `settings ui` | `boolean` | No | Set `true` to render custom Settings UI via `exports.settingsUI` / `exports.onSettingsAction` |
| `position mode` | `string` | No | Default popup position mode: `"cursor"` / `"remember"` / `"perScreen"` |
| `lock position mode` | `boolean` | No | Locks `position mode` against user override |
| `capture html` | `boolean` | No | Captures rich `CF_HTML` content into `mioclip.input.html` / `mioclip.input.markdown` |
| `options` | `list<Option>` | No | User-configurable controls rendered in Settings (see `options-schema.md`) |
| `actions` | `list<Action>` | Conditional | Array of action objects (optional when the extension only exposes `commands`) |
| `submenu` | `list<Action>` | No | Declares a top-level static submenu inheriting the extension `name`/`icon` (cascading horizontal hover dropdowns up to 4 levels deep; supports `{ separator: true }`) |
| `submenu option` | `string` | No | Boolean option ID toggling between collapsed submenu (`true`) and flat toolbar buttons (`false`) |
| `auto unwrap` | `boolean` | `true` | When a submenu matches exactly 1 item, unwraps it into a direct button unless set to `false` |

### Multilingual Localization (i18n)
Use language-keyed maps for `name`, `description`, `title`, `commands[].title`, option `label`/`description`/`placeholder`, token `label`/`group`, and dynamic JS `exports.actions` `title` objects.
- **Built-in MioClip v0.6.0+ locales**: `en`, `zh-CN`, `zh-TW`, `de`, `ja` (plus user external JSON packs under `<config_dir>/languages/*.json`).
- **Resolution & fallback order**: exact match → base language prefix (e.g. `zh-TW`/`zh-HK` → `zh-TW` or `zh`, `de-AT` → `de`) → `en` → first available entry.
- Always include `en` as the canonical fallback key so non-Chinese users never fall back to Chinese text.
- For localizing strings inside `mioclip.showUI(...)` panels and `onUIAction` callbacks via `mioclip.context.language`, see `references/ui-extensions.md` (§9).

---

## 3. Icon Specification (`icon`)

MioClip renders toolbar icons via its native vector canvas, supporting both Iconify online icons (v0.3.0+, cached locally on disk) and fully offline icons:

1. **Labeled Prefix (`labeled:<icon>`, v0.6.0+)**:
   - Renders Icon + Title side-by-side in floating bar / submenu pills (width clamped up to `168 * scale` DIP).
   - Composes cleanly with colons inside `iconify:`, `appicon:`, and inline `<svg>`. `DynamicCommandItem.showTitle: true` normalizes to `labeled:`.
2. **Native App Icons (`appicon:<path>`, v0.6.0+)**:
   - Extracts native icons asynchronously in the background (256-entry LRU cache): Windows `.lnk`/`.exe` (no shortcut arrow overlay, rejects UNC/remote drives, 32×32 PNG), macOS `.app` bundle (48×48 PNG), Linux `.desktop` / hicolor / pixmaps PNG.
   - Enabled on Action Bar / Tools Bar and inside UI Engine cards; disabled in the Extensions management list.
3. **Iconify Online Icons (`iconify:<prefix>:<name>`, v0.3.0+, Recommended)**:
   - Use any icon from Iconify (e.g. `iconify:lucide:sparkles`, `iconify:simple-icons:deepl`, `iconify:solar:translate-bold`). Supported in bars and UI cards.
   - MioClip fetches the SVG on demand with multi-mirror fallback and caches it in `local/icon-cache/`.
4. **Inline `<svg>` & Modifiers (Custom brand glyphs)**:
   - Embed `<svg viewBox="0 0 24 24" ...>...</svg>` directly in `icon` (or prefix with `svg:` / `preserve-color svg:` to keep explicit brand colors).
   - **Local SVG file**: `file:<rel>.svg` (<= 4 KiB, no `..` traversal).
   - **Geometric text shapes**: `square [filled] <1..6 chars>`, `circle [filled] <1..6 chars>`, `monospaced <1..6 chars>`.
   - **Hard limits**: **<= 4 KiB (4096 UTF-8 bytes)** and **<= 128 primitives** (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`). Prefer `currentColor` for Light/Dark adaptation.
5. **Built-in Offline Lucide Library (125 icons)**:
   - Canonical `camelCase` / `kebab-case` names plus common aliases (`translate`, `search`, `sparkles`, `copy`, `paste`, `scissors`, `link`, `globe`, `rocket`, `folderPlus`, etc.).
6. **Plain Text & Short Captions**:
   - `text` or `none`: shows the action `title` in the toolbar pill.
   - `text:<label>`: displays a short caption (up to 16 chars).
7. **4-Level Fallback for `type: icon` inside `type: list`**:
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
