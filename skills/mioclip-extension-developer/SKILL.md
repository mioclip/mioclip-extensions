---
name: mioclip-extension-developer
description: Expert AI skill for designing, developing, debugging, and packaging MioClip (and PopClip-compatible) text-selection extensions. Uses progressive disclosure: start here, then load only the needed reference file(s) under references/.
---

# MioClip Extension Developer

Design, write, debug, and package native **MioClip** extensions (`.mioclipext` / `.mioclipextz` or `# mioclip` YAML snippets). MioClip renders native vector icons (`iconify:<prefix>:<name>` online with local disk cache & multi-mirror fallback in v0.3.0+, 90+ built-in offline Lucide icons, and inline `<svg>`) and runs an embedded QuickJS ES2020 engine—zero WebView2, zero Node.js.

## Default Workflow

1. **Choose the distribution format**:
   - Single-action / quick share / AI reply → emit a single `# mioclip` YAML snippet (users select it on screen to trigger 1-click install).
   - Multi-file icons, localization, or scripts → `.mioclipext/` folder (`Config.yaml` + optional `icon.svg` / `script.js`), zipped as `.mioclipextz`.
2. **Choose the action payload** (prefer cross-platform options first):

| Goal | Use |
| :--- | :--- |
| Web search / browser / URI scheme | `url` action (`***` or `{mioclip text}`) |
| Text transform, HTTP API, CLI, dynamic list | `javascript` action (QuickJS ES2020) |
| Standard shortcut | `key combo` |
| Windows-only .NET / OS fallback | `shell script` (last resort) |
| Launch external desktop GUI app | `mioclip.spawn(exe, args, { stdin? })` (never block on `mioclip.run`) |
| Capture CLI stdout/stderr | `mioclip.run(cmd, args, { showWindow?, stdin? })` |
| User-editable dynamic toolbar items (snippets, prompts) | `type: list` + `from option` + `mioclip.item` |
| Grouped sub-actions or dynamic multi-choice menu | Static `submenu:` in YAML (`submenu option` + `auto unwrap`) or JS module (`module: main.js`) returning dynamic `submenu: (input, options) => [...]` |
| Rich offline interactive viewer (JSON tree, complex HTML UI) | `mioclip.openHtml(html)` (self-contained HTML, <= 512 KB, pruned temp preview) |
| Native image / SVG preview bubble (QR, charts, local image) | `mioclip.showImage(src, { caption?, width?, height?, detach?, alwaysOnTop?, pinned?, showCopy?, showPin? })` (v0.4.0+ / v0.5.0; inline `<svg>`, `data:image/...`, local file path up to 4096×4096, 1-click copy preserving GIF animation) |
| Rich Markdown bubble / detached pinned window | `mioclip.showText(md, { preview?, detach?, alwaysOnTop?, pinned?, showCopy?, showPin? })` (v0.5.0+; auto Markdown + scrolling) |
| Open or reveal local file / directory | `requirements: [path|file|folder]` + `mioclip.openPath(p, { reveal? })` (v0.4.0+) |
| Local UTF-8 text files & per-extension KV cache | `mioclip.fs` (`exists`/`readText`/`writeText`/`appendText`, ≤ 2 MiB) & `mioclip.storage` (`get`/`set` with `ttl`/`remove`/`clear`, ≤ 256 keys / 256 KiB) (v0.4.0+) |
| Streaming AI / SSE output | `mioclip.fetch(url, { timeout?, idleTimeout?, onChunk })` + `mioclip.showText(acc, { preview: true })` (v0.4.0+ / v0.5.0; default `timeout` 15s, `idleTimeout` 10s) |

3. **Design options properly**:
   - API keys / tokens → `type: secret`.
   - Fixed choices → `type: multiple`.
   - Bounded numbers / delays / ports → `type: integer` / `number` or `type: range` (`slider`) with optional `unit`.
   - Templates accepting placeholders → `type: string` (`multiline: true`) with grouped `tokens` (`+ Insert variable` popover).
   - Executable paths → `type: path` with `detect` (`env`, `app names`, `executable`, `candidates`)—never hardcode `C:\Users\...`.
   - Dynamic item lists → `type: list` with `type: icon` (`fallback field`) and built-in per-item `enabled` toggle.
4. **Pick the right `after` pipeline**: `paste-result` for transforms/inserts, `copy-result` for copy-only, `show-result` for short readouts, `preview-result` for long text.
5. **Handle errors cleanly**: Check missing API keys/paths and call `mioclip.showText(...)` or `mioclip.showFailure(...)`.

## Guardrails

- **Icons**: Recommend `iconify:<prefix>:<name>` (v0.3.0+, e.g. `iconify:lucide:sparkles`, `iconify:simple-icons:deepl`, cached locally in `local/icon-cache/` with multi-mirror fallback). Also supports 90+ built-in offline Lucide names, inline `<svg>` (**<= 4 KB / 4096 bytes**, **<= 128 primitives**, prefer `currentColor` for Light/Dark adaptation), PopClip modifiers (`preserve-color`, `svg:`, `file:<rel>.svg`, `square [filled]`, `circle [filled]`, `monospaced`), and `text:<label>`.
- **Submenus (`submenu` & `module: main.js`)**: Static YAML supports all 3 display modes with zero duplicated actions: flat (`actions:`), collapsed (`submenu:` with single-match `auto unwrap`, set `auto unwrap: false` to keep 1 item nested), and user-toggleable (`submenu option: <bool_id>`). Supports max depth 4, `{ separator: true }`, `from option:` inside `submenu`, and primary-action + right-click submenu (pure submenu containers without explicit `requirements` still match empty editable fields in v0.3.0+ when children match). Dynamic submenus use `module: main.js` (50ms pure-local populate cap, secrets stripped during populate).
- **External app launchers (`spawn` / `openUrl`)**: Omit `after: show-result` and `stay visible: true` when launching external GUI apps—returning `""` with `after: show-result` flashes an empty result bubble and overwrites the clipboard. Report errors via `mioclip.showFailure(...)`.
- **PopClip HTML/XHR & Cooperative Cancel (0.2.0+)**: Set `capture html: true` to receive `mioclip.input.html` and `mioclip.input.markdown` (with GFM table conversion). `XMLHttpRequest` is shimmed over `fetch`; clicking the spinning action button cancels running scripts cooperatively.
- **Regex anchoring (`regex`)**: `regex` performs **substring matching** by default and narrows `mioclip.input.text` to capture group 1 (or the full match). Whenever an action should appear **only** if the entire selection matches (e.g. a commit hash, repo slug, or color code), anchor with `^...$` (e.g. `^\s*([0-9a-fA-F]{7,40})\s*$`) to avoid false triggers on long paragraphs or file lists.
- **Option links, author attribution & version gating**: Markdown `[label](url)` and bare URLs in option `description` render as clickable links. Set `author: { name, url }` for community attribution on the official Extensions Store. Set `mioclip version: "0.2.0"` for `submenu`, JS modules, `openHtml`, or `capture html`; `"0.3.0"` for `iconify:<prefix>:<name>` online icons or fixed relative `mioclip.sleep()`; `"0.4.0"` for `file`/`folder` requirements, `mioclip.openPath`, `mioclip.showImage`, `mioclip.fs`, `mioclip.storage`, or streaming `fetch` (`onChunk`); `"0.5.0"` for Markdown + detach/pin bubble window options, streaming `idleTimeout`, or `console.*` diagnostic log routing.
- **Diagnostics & slow actions (v0.5.0+)**: Slow actions automatically collapse into a cancellable loading pill (`fetch` default `timeout` 15s / max 60s; streaming `idleTimeout` default 10s / max 45s; total wall-clock cap 180s). `console.log`/`info`/`warn`/`error`/`debug` route into the bounded `5 MiB` diagnostic log (`ext:<id>`, 50 entries / 16 KiB per run), viewable in **Settings → About → Diagnostic Log**.
- **Namespace isolation**: `options` are isolated per extension; common IDs (`port`, `exe_path`, `action`) never collide.
- **Sync & storage split**: `type: path` options stay machine-local (`local/locals.json`, never synced); `type: secret` options live in `local/secrets.json` (synced only when the user enables *Include extension secrets*); all other options sync via `settings.json`.
- **Multilingual manifests**: Prefer `{ en: "...", zh-CN: "..." }` maps for `name`, `description`, `title`, option labels, and token labels/groups.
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

## Progressive Disclosure References

Load **only** the file(s) relevant to the current task:

| Reference | When to read |
| :--- | :--- |
| [references/manifest-and-icons.md](references/manifest-and-icons.md) | Package layout, `Config.yaml` fields, i18n, icon limits & 4-level `type: icon` fallback, `requirements`, `regex`, `after` |
| [references/options-schema.md](references/options-schema.md) | Declaring any of the 9 option types (`secret`, `multiple`, `boolean`, `string`+`tokens`, `number`/`integer`, `range`/`slider`, `list`, `path`+`detect`, `heading`) and `from option` |
| [references/js-api.md](references/js-api.md) | URL placeholders, QuickJS `mioclip.*` / `popclip.*` APIs, `mioclip.item`, `run`/`spawn` + `stdin`, `fetch`, `key combo`, `shell script` |
| [references/recipes.md](references/recipes.md) | Complete copy-paste templates (AI polish, case converter, multi-search, regex opener, desktop CLI, dynamic `list` snippets, static & dynamic `submenu`) |

## Capture Rules (`mioclip.rules/v1`)

For app/website capture rules, gesture suppression, shortcuts, or borderless titlebar insets, use the dedicated rules skill instead:

```text
npx skills add mioclip/mioclip-rules
```
