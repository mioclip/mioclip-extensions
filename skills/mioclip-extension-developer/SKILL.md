---
name: mioclip-extension-developer
description: Expert AI skill for designing, developing, debugging, and packaging MioClip (and PopClip-compatible) text-selection extensions, declarative UI Engine panels, Tools Bar commands, custom settings UI, and background event VMs. Uses progressive disclosure: start here, then load only the needed reference file(s) under references/.
---

# MioClip Extension Developer

Design, write, debug, and package native **MioClip** extensions (`.mioclipext` / `.mioclipextz` or `# mioclip` YAML snippets) for Windows and macOS. MioClip renders native vector icons (`appicon:<path>`, `labeled:<icon>`, `iconify:<prefix>:<name>`, 125 built-in Lucide icons, inline `<svg>`), runs an embedded **async QuickJS** engine (`async/await` event loop), and provides a pure-Rust **Declarative UI Engine**—zero WebView2, zero Node.js.

## Default Workflow

1. **Choose the distribution format**:
   - Single-action / quick share / AI reply → emit a single `# mioclip` YAML snippet (users select it on screen to trigger 1-click install).
   - Multi-file icons, localization, JS modules, UI panels, or commands → `.mioclipext/` folder (`Config.yaml` + optional `main.js` / `icon.svg`), zipped as `.mioclipextz`.
2. **Choose the action payload** (prefer cross-platform options first):

| Goal | Use |
| :--- | :--- |
| Web search / browser / URI scheme | `url` action (`***` or `{mioclip text}`) |
| Text transform, HTTP API, CLI, dynamic list | `javascript` action (async QuickJS) |
| Standard shortcut | `key combo` (use `primary` / `mod` for cross-platform `Ctrl` on Win/Linux and `⌘` on macOS) |
| OS-specific PowerShell / POSIX `sh` fallback | `shell script` (last resort) |
| Launch external desktop GUI app | `mioclip.spawn(exe, args, { stdin? })` (macOS auto-wraps `.app` with `open -a`) |
| Capture CLI stdout/stderr | `mioclip.run(cmd, args, { showWindow?, stdin?, cwd? })` (`4 MiB`/pipe cap) |
| User-editable dynamic toolbar items (snippets) | `type: list` + `from option` + `mioclip.item` |
| Static or dynamic selection-bar submenu | Static `submenu:` (`submenu option` + `auto unwrap`) or JS module (`module: main.js`) returning `submenu:` |
| **Interactive native UI panel / launcher / viewer (v0.6.0+)** | `mioclip.showUI(doc)` + `exports.onUIAction` (21 primitives incl. `diff`, `slider`, `contextMenu`, `on.fileDrop`, doc `on.paste`, atomic `patchUI(ops[])`, `ViewStack`, resizable windows) — read `references/ui-extensions.md` |
| **Zero-selection Tools Bar command & dynamic submenu (v0.6.0+)** | Manifest `commands:` + `exports.commands` / `onCommand` + optional `exports.populateCommand` (`appicon:` / `labeled:`) |
| **Custom settings UI beyond 9 option types (v0.6.0+)** | Manifest `settings ui: true` + `exports.settingsUI` + `exports.onSettingsAction` |
| **Background clipboard / minute timer listener (v0.6.0+)** | Manifest `events: [clipboard.change]` (`entitlements: [clipboard]`) or `events: [timer.minute]` (no entitlement) + `onStart`/`onEvent`/`onStop` + `mioclip.notifyUI(payload)` |
| **Hosted view timers (v0.6.0+)** | `UiDoc.timers` / `patchUI([{ op: "setMeta", timers: [...] \| null }])` (max `8`/view, `250ms–1h`, auto-paused on `pushUI`, auto-cancelled on close) |
| **Cross-platform OS notifications (v0.6.0+)** | `mioclip.notify(titleOrOpts, body?)` (also `popclip.notify`; WinRT Toast / macOS `osascript` / Linux `notify-send`; max 5/5s burst limit) |
| **Clipboard image, Base64 FS & disk upload (v0.6.0+)** | `mioclip.clipboard.readImage()`, `mioclip.fs.readBase64`/`writeBase64` (`<= 8 MiB`), `await mioclip.fetch(url, { bodyFile \| multipart })` (`<= 20 MiB`) |
| **Cross-extension capability protocol (v0.7.0+)** | Manifest `provides: [...]` + `exports.services` / `onService` + `mioclip.extensions.list({ provides? })` / `invoke` / `await call` |
| **Region capture & native OS OCR (v0.7.0+)** | `await mioclip.screen.captureRegion(opts?)` + `await mioclip.ocr.recognize(imagePath, opts?)` (WinRT OCR / macOS 13+ Apple Vision) |
| **Audio playback, TTS, binary fetch & WebSocket (v0.7.0+)** | `mioclip.audio.{play, playBase64, speak, stop, isPlaying}`, `fetch({ responseType: "base64" })` (`<= 16 MiB`), `await mioclip.net.wsConnect(url, opts?)` (`ws://`/`wss://`) |
| **ZIP archives, crypto, file lists & segmentation (v0.7.0+)** | `mioclip.archive.{zip, unzip, list}`, `mioclip.fs.{stat, readDir, copyFile}`, `mioclip.crypto.{hash, hmac, uuid, randomBytes}`, `mioclip.clipboard.{readFiles, writeFiles}`, `mioclip.text.segment` |
| **Searchable combobox & install onboarding (v0.7.0+)** | `ui.combobox` (`searchable`, `clearable`, `emptyText`, groups, keywords) + `events: [extension.installed]` |
| **Offline QR/barcode scan & local image processing (v0.8.0+)** | `mioclip.image.scanCodes(path, opts?)` (`QR_CODE`/`CODE_128`/`EAN_13`/`EAN_8`/`UPC_A`/`CODE_39`) + `mioclip.image.{info, process}` |
| **Drag-drop files/folders, trash & streaming hash (v0.8.0+)** | `on.fileDrop` (set `window.closeOnBlur: false`), doc `on.paste`, `mioclip.fs.{mkdir, rename, trash}` & recursive `readDir`, single-pass multi-algo `mioclip.crypto.hashFile` (`8 GiB` / `60s`) |
| **Pinyin search, Slider, theme & OS dirs (v0.8.0+)** | `mioclip.text.pinyinFilter(items, query)`, `ui.slider`, `contextMenu`, `mioclip.context.{theme, homeDir, desktopDir, downloadsDir, tempDir}`, `mioclip.legacyOptions` |
| **Inline/Split Diff, loading pill & auto-grow multiline input (v0.9.0+)** | `mioclip.showDiff(original, modified, opts?)` (omit `mode` to inherit user's remembered Inline/Split), `ui.diff`, standalone `mioclip.toast(msg, "loading")` pill, auto-grow `input` (`multiline: true`, `style.maxHeight` without fixed `height`, `Enter` submit when `on.submit` set) |
| **Native file / folder / save picker (v0.6.0+)** | `await mioclip.dialog.openFile/openFolder/saveFile(opts?)` (NOT `pickFile`/`pickFolder`; NO `scanInstalledApps`) |
| Native image / SVG or Markdown bubble | `mioclip.showImage(src, { caption?, width?, height?, window? })` / `mioclip.showText(md, { preview?, window? })` |
| Open or reveal local file / directory | `requirements: [path|file|folder]` + `mioclip.openPath(p, { reveal? })` |
| Rich offline interactive HTML page | `mioclip.openHtml(html)` (`<= 512 KiB`, temp preview opened in browser) |
| Files, downloads & 3-tier KV storage | `mioclip.fs` (`<= 4 MiB`, `remove` confined to `dataDir`/`cacheDir`), `download`/`downloadAll`, `storage` (local+TTL), `storage.sync` (synced), `storage.secret` (OS-encrypted) |
| Streaming AI / SSE or parallel HTTP | `await mioclip.fetch(url, { timeout?, idleTimeout?, onChunk })` or `mioclip.fetchAll(reqs, onEach?)` (`<= 16`) |

3. **Design options properly**:
   - API keys / tokens → `type: secret` (or runtime `mioclip.storage.secret`).
   - Fixed choices → `type: multiple`; bounded numbers → `integer`/`number` or `range` (`slider`) with `unit`.
   - Templates → `type: string` (`multiline: true`) with grouped `tokens` (`+ Insert variable` popover).
   - Executable paths → `type: path` with `detect` (`env`, `app names`, `executable`, `candidates`)—never hardcode `C:\Users\...`.
   - Dynamic item lists → `type: list` with `type: icon` (`fallback field`) and built-in per-item `enabled` toggle.
   - Complex management UIs → `settings ui: true` + `exports.settingsUI` / `onSettingsAction`.
4. **Pick the right `after` pipeline**: `paste-result`, `copy-result`, `show-result`, `preview-result`, or omit for `spawn`/`openUrl`/`showUI`.
5. **Handle errors cleanly**: Check missing keys/paths and call `mioclip.showText(...)`, `mioclip.toast(...)`, or `mioclip.showFailure(...)`.

## Guardrails

- **Unified `window: { ... }` (v0.5.0+/v0.6.0)**: For `showText`, `showImage`, and `showUI`, prefer `window: { movable, resizable, minWidth, minHeight, closeOnBlur, alwaysOnTop, rememberPosition, positionMode, lockPositionMode, showCopy, showPin, showSettings }`. Max `8` detached windows; Close (`×`) is always forced visible.
- **Exact API names (no hallucinations)**:
  - Dialogs are `mioclip.dialog.openFile` / `openFolder` / `saveFile` (async Promise, single-flight, disabled in `populate`/`populateCommand`).
  - KV stores are `mioclip.storage`, `mioclip.storage.sync`, `mioclip.storage.secret` (all have `get(k?)`, `set`, `remove`, `clear`, `keys`).
  - Event VM hooks are `onStart` / `onEvent` / `onStop` (NOT `onLoad`/`onUnload`).
  - Dynamic Tools Bar submenus activate automatically when exporting `populateCommand` (NO `dynamic submenu` key in YAML; `showTitle: true` normalizes to `labeled:`).
  - Tools Bar commands accept optional `defaultEnabled: false` (defaults to `true`; when `false`, the command stays hidden until the user enables it in Settings).
  - No `scanInstalledApps` API exists in `mioclip-exec`.
- **Icons**: Supports `labeled:<icon>` (Icon + Title pill on Action/Tools Bar), `appicon:<path>` (cross-platform native app icon on bars & UI cards; disabled in Extensions list), `iconify:<prefix>:<name>` (cached in `local/icon-cache/`), 125 built-in Lucide names, inline `<svg>` (`<= 4 KiB`, `<= 128` primitives, prefer `currentColor`), PopClip modifiers (`preserve-color`, `svg:`, `file:<rel>.svg`, `square`/`circle`/`monospaced`), and `text:<label>`.
- **Cross-platform shortcuts (`key combo` & `mioclip.pressKey`)**: Always use `primary` or `mod` (e.g. `primary a`, `pressKey("primary v")`) instead of hardcoded `ctrl` for standard editing/app shortcuts so macOS sends `⌘ Command` while Windows/Linux send `Ctrl`.
- **External app launchers (`spawn` / `openUrl`)**: Omit `after: show-result` and `stay visible: true`; report errors via `mioclip.showFailure(...)`.
- **Regex anchoring**: `regex` performs substring matching by default. Anchor with `^...$` when the whole selection must match.
- **Version gating (`mioclip version`)**: `"0.2.0"` (`submenu`, JS modules, `openHtml`, `capture html`), `"0.3.0"` (`iconify:`, relative `sleep`), `"0.4.0"` (`file`/`folder`, `openPath`, `showImage`, `fs`, `storage`, `onChunk`), `"0.5.0"` (Markdown/window bubbles, `idleTimeout`, `console.*` diagnostic log), `"0.6.0"` (`showUI`, `UiDoc.timers`, `menu`/`progress`, `commands`/`populateCommand`, `settings ui`, `events`/`timer.minute`/`entitlements`, `dialog.*`, `download`/`downloadAll`, `storage.sync`/`secret`, `appicon:`/`labeled:`, `notify`, `notifyUI`, `triggerActions`, `clipboard.readImage`/`writeImage`, `fs.readBase64`/`writeBase64`, `fetch({ bodyFile | multipart })`), `"0.7.0"` (`provides`/`services`, `extensions.{list, invoke, call}`, `screen.captureRegion`, `ocr.recognize`, `audio.*`, `fetch({ responseType: "base64" })`, `net.{resolveMirrorUrls, wsConnect}`, `download` `64 MiB`/`useMirror`/`threads`/`onProgress`, `archive.*`, `fs.{stat, readDir, copyFile}`, `crypto.*`, `clipboard.{readFiles, writeFiles}`, `text.segment`, `ui.combobox`, `extension.installed`), `"0.8.0"` (`image.{info, process, scanCodes}`, `fs.{mkdir, rename, trash}` & recursive `readDir`, streaming multi-algo `crypto.hashFile` `8 GiB`/`60s`, `text.pinyinFilter`, `context.{theme, homeDir, desktopDir, downloadsDir, tempDir}`, `legacyOptions`, `populate` read-only `storage`, `ui.slider`, `contextMenu`, `on.fileDrop`, doc `on.paste`, command `defaultEnabled`), `"0.9.0"` (`showDiff`, `ui.diff`, standalone loading pill toast, auto-grow multiline `input` with `Enter` submit).
- **Never call `api.github.com`**: Extensions must never call GitHub's rate-limited REST API; use static release asset URLs (with `useMirror: true` on `mioclip.download`) or static manifests.
- **Always validate** local repo extensions with `pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/validate.ps1`.

## Minimal Quickstart Snippet

```yaml
# mioclip
name: { en: "Uppercase", zh-CN: "转为大写" }
icon: text:AA
actions:
  - title: { en: "UPPERCASE", zh-CN: "大写" }
    requirements: [text]
    javascript: return mioclip.input.text.toUpperCase();
    after: paste-result
```

## Publishing to the Official Store

- **Inclusion guidelines**: The official store curates **general-purpose, everyday-useful** extensions (e.g., batch rename, image compression/conversion, translation, text formatting, popular notes/todo integrations, developer utilities). Personal/company-internal workflows, overly niche one-off scripts, low-differentiation duplicates, and promotional packages should use a **self-hosted Custom Store Source** (`index.json`) or direct `.mioclipextz` sharing instead.
- **Recommended metadata (`Config.yaml`)**: Provide bilingual `name` & `description` (`en` / `zh-CN`), a unique lowercase reverse-domain `identifier` (must **not** start with `com.mioclip.extension.`), SemVer `version`, and `author: { name, url }` so the website and in-app store display a clickable author name and profile link.
- **External Repository Auto-PR Workflow (Recommended)**: Keep source code & releases in the author's own GitHub repo and wire up a release workflow that packages `<Name>.mioclipext/` as `<Name>.mioclipextz`, publishes a version-tagged GitHub Release (never floating `/releases/latest/download/` or `main`/`master` URLs), and calls the official reusable Action:
  ```yaml
  - uses: mioclip/mioclip-extensions/actions/submit-registry-pr@main
    with:
      identifier: com.example.my-ext
      category: developer # translation | search_ai | text_tools | developer | shopping
      asset: MyExt.mioclipextz
      token: ${{ secrets.MIOCLIP_REGISTRY_TOKEN }}
  ```
  It computes SHA-256 and opens or updates `registry/<identifier>.yaml` in `mioclip/mioclip-extensions` automatically on every Release (remind the user their only one-time manual step is creating a `public_repo` GitHub PAT and saving it as `MIOCLIP_REGISTRY_TOKEN`).
- **Direct Source PR**: Lightweight single-YAML or small JS extensions may also be submitted directly under `extensions/<Name>.mioclipext/` in `mioclip/mioclip-extensions`.
- **Full guide & template**: `https://mioclip.github.io/dev/submit/` (`/zh/dev/submit/`), `registry/README.md`, `registry/_template.yaml`.

## Progressive Disclosure References

Load **only** the file(s) relevant to the current task:

| Reference | When to read |
| :--- | :--- |
| [references/ui-extensions.md](references/ui-extensions.md) | **Declarative UI Engine (21 primitives)**, `diff`, `slider`, `contextMenu`, `on.fileDrop`/`on.paste`, `UiDoc`/`window`, atomic `patchUI` (16 ops), `ViewStack`, Tools Bar `commands`/`populateCommand`, `settings ui`, event VMs & `notifyUI` |
| [references/manifest-and-icons.md](references/manifest-and-icons.md) | Package layout, `Config.yaml` fields, i18n, 6 icon modes (`labeled:`, `appicon:`, `iconify:`, SVG, 125 built-ins), `requirements`, `regex`, `after` |
| [references/options-schema.md](references/options-schema.md) | Declaring any of the 9 option types, `from option`, storage split & `settings ui: true` escape hatch |
| [references/js-api.md](references/js-api.md) | URL placeholders, async QuickJS APIs (`fetch`/`fetchAll`/`download`/`dialog`/`fs`/`storage`/`clipboard`/`spawn`/`run`), module hooks, `key combo`, `shell script` |
| [references/recipes.md](references/recipes.md) | Complete copy-paste templates (Recipes 1–12 incl. UI panel, Tools Bar command + `populateCommand` + `dialog`, custom settings + background event VM) |

## Capture Rules (`mioclip.rules/v1`)

For app/website/Tools Bar capture rules, gesture suppression, shortcuts, or borderless titlebar insets:

```text
npx skills add mioclip/mioclip-rules
```
