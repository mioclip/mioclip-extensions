# UI Extensions, Tools Bar Commands & Event VMs (v0.6.0+)

MioClip **v0.6.0** introduces **Declarative UI Engine**, an independent **Tools Bar** for zero-selection extension commands, **Custom Settings UI**, and **stateful background event VMs**. Build native, resizable, keyboard-navigable desktop panels using pure JSON (or `mioclip.ui.*` builders) and lightweight QuickJS modules—zero Electron, zero WebView2, zero Node.js build step.

Always declare `mioclip version: "0.6.0"` in `Config.yaml` when using these features.

---

## 1. Choosing the Right Entry Point

| Use Case | Mechanism |
| :--- | :--- |
| One-shot text/Markdown bubble | `mioclip.showText(text, { preview?, window? })` |
| One-shot SVG/image preview | `mioclip.showImage(src, { caption?, width?, height?, window? })` |
| Interactive panel (tabs, search, forms, menus, reorderable list) | `mioclip.showUI(doc)` + `exports.onUIAction(ev, opts, ctx)` |
| Zero-selection launcher / tool panel in the **Tools Bar** | Manifest `commands:` + `exports.commands` / `onCommand` (+ optional `populateCommand`) |
| Complex extension settings beyond the 9 option types | Manifest `settings ui: true` + `exports.settingsUI` + `exports.onSettingsAction` |
| Persistent listener (e.g. clipboard history) pushing live updates | Manifest `events:` + `entitlements:` + `onStart`/`onEvent`/`onStop` + `mioclip.notifyUI(payload)` |

---

## 2. `UiDoc` Top-Level Schema & Budgets

```typescript
interface UiDoc {
  title?: string;            // Header title (hidden when frameless: true)
  icon?: string;             // IconName, iconify:, appicon:, or inline <svg>
  help?: string;             // Renders `?` tooltip button in the header
  source?: string;           // Optional subtitle shown above the scroll area
  width?: number;            // Default 420, clamped 220..=720
  maxHeight?: number;        // Default 500, clamped 160..=640 (no top-level `height`)
  frameless?: boolean;       // Hide default chrome; resizable frameless windows get edge grips
  window?: BubbleWindowOpts; // Window behavior & header controls
  styles?: Record<string, NodeStyle>;
  actions?: Record<string, UiActionSpec>;
  shortcuts?: Record<string, string | UiActionSpec>; // "escape" is reserved for pop/close
  on?: { fileDrop?: UiActionSpec; paste?: UiActionSpec }; // v0.8.0+: doc-level file/folder drop (pair with closeOnBlur: false) and Ctrl/Cmd+V paste (ignored while editing inputs)
  timers?: Array<{ id: string; intervalMs: number; action?: string; payload?: any; enabled?: boolean }>; // <=8/view, 250..=3600000ms, payload<=16KiB; auto-paused on pushUI & cancelled on close
  state?: any;               // Arbitrary JSON state (<= 256 KiB), returned in ev.state
  header?: UiNode;           // Pinned above body scroll
  blocks: UiNode[];          // Scrollable body
  footer?: UiNode;           // Pinned below body scroll
  copyText?: string;         // Text copied by host Copy button
}
```

### `BubbleWindowOpts` (`window: { ... }`)

| Field | Type | Default / Behavior |
| :--- | :--- | :--- |
| `movable` | `boolean` | Implicitly `true` if `resizable`, `rememberPosition`, `!closeOnBlur`, or `alwaysOnTop`. |
| `resizable` | `boolean` | Default `false`; `true` implies `movable: true`. |
| `minWidth` / `minHeight` | `number` | Clamped `220..=1000` / `160..=800`. |
| `closeOnBlur` | `boolean` | Defaults to `!alwaysOnTop`. `false` creates a standalone taskbar window. |
| `alwaysOnTop` | `boolean` | Default `false`. |
| `rememberPosition` | `boolean \| string` | Persists `(x, y, w, h)` to `local/window_positions.json` (string key isolates multiple panels). |
| `positionMode` | `"cursor" \| "remember" \| "perScreen"` | Priority: window lock > manifest lock > user override > window default > manifest default > `rememberPosition` fallback > `cursor`. |
| `lockPositionMode` | `boolean` | Prevents user override of `positionMode`. |
| `showCopy` | `boolean` | Header Copy button visibility. |
| `showPin` | `boolean` | Default `false` on lightweight bubbles, `true` on panel/detached windows. |
| `showSettings` | `boolean` | Default `false`. Host Close (`×`) is **always** shown. |

### Hard Budgets

- `MAX_NODES = 8,192`, `MAX_DEPTH = 8`, `MAX_VIEW_STACK = 4`
- `MAX_TEXT_CHARS = 32,000`, `MAX_VIEW_TEXT_BYTES = 2 MiB`, `state <= 256 KiB`
- `patchUI` batch: `<= 128` ops; raw JSON pre-parse: `<= 2 MiB`, depth `<= 40`
- Max `8` concurrent detached/pinned windows per host (oldest evicted)

---

## 3. All 21 `UiNode` Primitives (`mioclip.ui.*`)

Every node accepts common fields:
- `id?: string`
- `hidden?: boolean | "collapse" | "keepSpace"` (`true`/`"collapse"` = `Display::None`, `"keepSpace"` = `Visibility::Hidden`)
- `rect?: { x?, y?, w?, h?, right?, bottom? }` (inside `canvas`, pos `-200..=1200`, size `0..=1200`)
- `style?: string | NodeStyle` (`fontSize` 10..48, `fontWeight`, `mono`, `align`, `wrap`, `maxLines` 1..200, `color`, `bg`, `hoverBg`, `borderColor`, `padding`, `radius` 0..24, `borderWidth` 0..2, `width`/`height`/`minWidth`/`maxWidth`/`minHeight`/`maxHeight` 0..1200, `flex` 0..12, `opacity` 0..1)

Colors accept semantic tokens (`primary`/`accent`, `muted`, `danger`/`error`, `success`/`ok`, `warning`/`warn`, `surface`, `default`/`foreground`), `{ light, dark }`, or `#RGB`/`#RRGGBB`/`#RRGGBBAA`.

### Containers (6)
- `row` — `ui.row(children, opts?)`: `gap` (`none|xs|sm|md|lg`), `align`, `wrap`, `drag`, `contextMenu` (v0.8.0+), `on: { press?, rightClick?, fileDrop? }`, `children`
- `col` — `ui.col(children, opts?)`: `gap`, `align`, `drag`, `filterBy`, `keyboardNav`, `reorderable`, `contextMenu` (v0.8.0+), `on: { reorder?, fileDrop? }`, `children`
- `canvas` — `ui.canvas(children, opts?)`: `width` (40..1200), `height` (24..1200), `drag`, `children`
- `scroll` — `ui.scroll(children, opts?)`: `direction` (`vertical|horizontal`), `height`/`maxHeight` (24..640), `gap`, `align`, `scrollbar` (`auto|hidden`), `filterBy`, `keyboardNav`, `reorderable`, `virtualized`, `estimatedItemHeight` (16..600), `autoScrollBottom`, `on: { reorder? }`, `children`
- `group` — `ui.group(id, title, optsOrChildren, children?)`: `title`, `icon`, `collapsible`, `collapsed`, `status` (`ok|loading|error`), `on: { toggle? }`, `children`
- `tabs` — `ui.tabs(id, value, tabs, opts?)`: `value`, `variant` (`"underline"` or segmented), `tabs: [{ id, label, icon?, disabled?, children }]`, `on: { change?, rightClick? }`

### Display (9)
- `listItem` — `ui.listItem(titleOrOpts)`: `title`, `subtitle`, `icon`, `trailing`, `searchText`, `selected`, `disabled`, shorthands, `on: { press?, rightClick? }`
- `text` — `ui.text(text, opts?)`: `text`, `tone`, `size` (`xs|sm|md|lg|xl`), `weight`, `mono`
- `markdown` — `ui.markdown(text, opts?)`: `text` (native selectable Markdown)
- `diff` — `ui.diff(original, modified, opts?)` (v0.9.0+): `original`, `modified`, `mode?` (`"inline"|"split"|"result"`; omit to inherit user's remembered Inline/Split), `originalLabel`, `modifiedLabel`, `showModeSwitch`, `mono`; supports `patchNode` `{ original, modified, appendText, mode }`
- `icon` — `ui.icon(name, opts?)`: `name` (`IconName`, `iconify:`, `appicon:`, inline `<svg>`), `size` (10..64), `tone`
- `image` — `ui.image(src, opts?)`: `src` (inline `<svg>` <=128 KiB, data URI, local path <=16 MiB / 4096×4096, `https://`/loopback LRU cache), `width`/`height` (16..640), `fit` (`contain|cover`), `on: { press?, rightClick? }`
- `progress` — `ui.progress(value?, opts?)`: `value` (`0..=1` determinate, `null`/omitted indeterminate), `label`, `tone`
- `divider` — `ui.divider(opts?)`: `vertical`
- `spacer` — `ui.spacer(size?, opts?)`: `size` (0..240) or flexible spring

### Controls (6)
- `button` — `ui.button(opts)`: `label`, `icon`, `tooltip`, `variant` (`ghost|primary|secondary|danger|destructive`), `disabled`, shorthands, `on: { press?, rightClick? }`
- `menu` — `ui.menu(opts)`: `label`, `icon`, `tooltip`, `variant`, `placement` (`auto|top|bottom`), `align` (`start|center|end`), `width` (120..360), `disabled`, `items` (max 32 `UiMenuItem`: `{ id?, divider?, label, shortcut? (<=32 chars), icon?, tone?, disabled?, shorthands, confirm?, on }`)
- `select` — `ui.select(id, value, options, opts?)` / `ui.combobox(id, value, options, opts?)` (v0.7.0+): `value`, `placeholder`, `variant` (`"ghost"` or default), `searchable` (v0.7.0+), `clearable` (v0.7.0+), `emptyText` (v0.7.0+), `options` (max 256; item supports `group`, `keywords`), `disabled`, `on: { change?, rightClick? }`
- `toggle` — `ui.toggle(id, checked, opts?)`: `label`, `checked`, `variant` (`"pill"` or default switch), `disabled`, `on: { toggle?, change?, rightClick? }`
- `slider` — `ui.slider(id, value, opts?)` (v0.8.0+): `min`, `max`, `step`, `value`, `label`, `unit`, `showValue`, `disabled`, `on: { change? }`
- `input` — `ui.input(id, value, opts?)`: `value`, `placeholder`, `variant` (`"ghost"` or default), `inputType` (`text|password|integer|int|number|decimal`), `maxLength` (1..4000), `multiline`, `rows` (2..12), `disabled`, `readOnly`, `autoFocus`, `on: { change?, submit?, blur?, rightClick? }` (v0.9.0+: `multiline: true` + `style.maxHeight` without fixed `height` auto-grows with content; with `on.submit`, `Enter` submits and `Shift+Enter` / `Alt(Option)+Enter` inserts a newline)

---

## 4. Zero-JS Interactions, `UiActionSpec` & Events

### `UiActionSpec` (No `optimistic` field)
- Built-in host actions (support `{{values.<id>}}` and read-only `{{state.<dot.path>}}` up to depth 4):
  `copy`, `paste`, `speak`, `lang`, `audioUrl`, `openUrl`, `toast: { message, tone?, durationMs? }`, `detach`, `pin`, `close`, `pop`, `openSettings`, `focus` (node id), `scrollTo: { id, to: "top"|"bottom"|"nearest"|"start"|"center"|"end" }`, `setValues: Record<string, any>`.
- Gating & callback:
  `confirm: { title, message, confirmLabel?, cancelLabel?, destructive? }`, `action`, `payload`, `debounceMs` (<=5000).

### Zero-JS Host Features
- `filterBy: "<input_id>"` on `col`/`scroll` filters direct `listItem` children locally (space-separated AND terms matching `searchText`, `title`, `subtitle`).
- `keyboardNav: true` enables `↑`/`↓`/`Enter` navigation (separate `activeKey` from business `selected`).
- `reorderable: true` enables drag reordering and emits `event: "reorder"` with `value: { itemId, fromIndex, toIndex, order }`.
- IME composition (`isComposing`) always blocks document `shortcuts`.

### `UiEventPayload`
Received by `exports.onUIAction(ev, options, context)` (or `mioclip.input.uiEvent` in non-module scripts):
```json
{
  "event": "press | rightClick | change | toggle | submit | blur | reorder | shortcut | fileDrop | paste | timer | hostNotify",
  "component": "button | listItem | select | toggle | input | group | tabs | image | row | col | scroll | menu | timer | host",
  "id": "node-id",
  "action": "customAction",
  "payload": {},
  "value": "...",
  "values": {},
  "state": {},
  "text": "",
  "windowPinned": false
}
```

---

## 5. Atomic `patchUI(ops[])`, `ViewStack` & Helpers

- `UiEventPayload.event === "timer"` delivers `payload: { tick, timestamp, data }` with per-timer `timer:<id>` `latest-wins` coalescing to prevent slow-callback pileups.
- **Atomic batch** (`<=128` ops, `mode: "atomic" | "bestEffort"`): `mioclip.patchUI(ops, opts?)`
  - **16 `UiOp` variants** (`op` tag):
    `patchNode`, `appendChildren`, `prependChildren`, `insertChildren`, `removeNode`, `replaceNode`, `replaceChildren`, `setState`, `setMeta` (supports `title`, `source`, `copyText`, `timers`; pass `null` to clear), `toast`, `focus`, `scrollTo`, `pushView`, `popView`, `popAndReplace`, `close`.
  - **`NodePropsPatch`** (`*` accepts `null` to clear): `title`, `status*`, `collapsed`, `text`, `appendText`, `label*`, `variant*`, `disabled`, `src`, `style*`, `value*`, `checked`, `hidden`, `options`, `items`, `subtitle*`, `trailing*`, `selected`, `tone*`, `searchText*`.
  - **Single-node compat**: `mioclip.patchUI(id, patch)` accepts `NodePropsPatch` plus at most one structural key (`children`, `appendChildren`, `prependChildren`, `insertAt: { index, children }`, `remove: true`, `replace`).
- **Helpers**:
  - `mioclip.setUIState(value, { merge?: true })`
  - `mioclip.toast(message, tone?, durationMs?)` (or `{ tone?, durationMs? }`; `800..=10000ms`)
  - `mioclip.pushUI(doc)` / `mioclip.popUI(doc?)` / `mioclip.closeUI()`
  - `mioclip.notifyUI(payload)` (dispatches `hostNotify` to open pinned/detached windows)

---

## 6. Tools Bar `commands`, `populateCommand` & Icons

```yaml
mioclip version: "0.6.0"
commands:
  - id: open
    title: { en: "Quick Launcher", zh-CN: "快捷启动" }
    mode: panel   # panel (default) | silent
    icon: rocket
    # defaultEnabled: false  # optional (default true; starts disabled until user enables it)
```

- **No `dynamic submenu` YAML key exists** — exporting `populateCommand` enables dynamic submenus automatically.
- `exports.commands = { open(options, context, itemId) { ... } }` (or `exports.onCommand(cmdId, options, context, itemId)`). Returning a `UiDoc` object auto-invokes `mioclip.showUI(ret)`.
- `exports.populateCommand(cmdId, options, context) => DynamicCommandItem[]`:
  - Sandbox: `200ms` timeout, `16 MiB` RAM, LRU-cached, max `24` items, max depth `4`.
  - Read-only `mioclip.storage.get/keys` and `mioclip.storage.sync.get/keys` only (no writes, no network, no dialogs, no `storage.secret`).
  - Item shape: `{ id, title, icon?, showTitle?, separator?, children? }`.
  - `showTitle: true` normalizes to `labeled:<icon>` (Icon + Title pill on the bar).
  - Use `icon: "appicon:" + targetPath` for native cross-platform app icons (no Windows `.lnk` shortcut arrow overlay).
  - Note: There is **no** `mioclip.scanInstalledApps` API — let users pick apps/folders with `await mioclip.dialog.openFile(...)` / `openFolder(...)` or run OS-specific discovery via `mioclip.run` if needed.

---

## 7. Custom Settings UI (`settings ui: true`)

```yaml
mioclip version: "0.6.0"
settings ui: true
```
- Export `settingsUI(options, context) => UiDoc | void` and `onSettingsAction(ev, options, context)` (falls back to `onUIAction` if omitted).
- Renders directly inside the extension Settings modal using the Declarative UI Engine.

---

## 8. Stateful Background Event VM (`events` + `entitlements`)

```yaml
mioclip version: "0.6.0"
entitlements: [clipboard]
events: [clipboard.change]
```
- **Exact hook names** (NOT `onLoad`/`onUnload`):
  - `exports.onStart(options, context)` (`2000ms` timeout)
  - `exports.onEvent(ev, options, context)` (`3000ms` timeout; module-level state persists; GC every 16 events)
    - Text payload: `{ type: "clipboard.change", kind: "text", text, hash, charCount, sourceApp, timestamp }`
    - Image payload: `{ type: "clipboard.change", kind: "image", imagePath, thumbPath?, width, height, hash, sourceApp, timestamp }` (saved under `<dataDir>/clipboard/`)
    - Files payload (v0.7.0+): `{ type: "clipboard.change", kind: "files", files: string[], hash, sourceApp, timestamp }`
  - `exports.onStop(options, context)` (`500ms` timeout)
- `events: [extension.installed]` (v0.7.0+) fires after install or upgrade with `{ type: "extension.installed", isUpdate, previousVersion?, version }` — ideal for first-run dependency onboarding wizards.
- `events: [timer.minute]` requires **no `entitlements`**, runs only while at least one enabled extension subscribes (0% idle CPU when 0 subscribers), and delivers `{ type: "timer.minute", timestamp, epochSec }` on minute boundaries.
- Call `mioclip.notifyUI(payload)` inside `onEvent` to live-refresh any open pinned/detached window of the same extension.

---

## 9. Localizing UI Extensions (i18n)

- Read `mioclip.context.language` (lowercased tag synced with MioClip Settings, e.g. `"zh-cn"`, `"zh-tw"`, `"en"`, `"de"`, `"ja"`, or an external pack code).
- Host-provided UI Engine chrome (confirm dialog `Cancel`/`OK` buttons, default `Select` placeholder, etc.) automatically follows MioClip's active language—extensions only need to localize their own titles, labels, placeholders, empty states, and toasts.
- Dynamic `exports.actions` `title` objects accept `{ en, "zh-CN", "zh-TW", de, ja }` maps and resolve exact → base prefix → `en` → first available.

```js
const I18N = {
  en: { title: "Quick Note", search: "Search notes...", save: "Save", saved: "Saved %{n} note(s)" },
  "zh-cn": { title: "快捷笔记", search: "搜索笔记…", save: "保存", saved: "已保存 %{n} 条笔记" },
  "zh-tw": { title: "快捷筆記", search: "搜尋筆記…", save: "儲存", saved: "已儲存 %{n} 則筆記" },
  de: { title: "Schnellnotiz", search: "Notizen suchen…", save: "Speichern", saved: "%{n} Notiz(en) gespeichert" },
  ja: { title: "クイックメモ", search: "メモを検索…", save: "保存", saved: "%{n} 件のメモを保存しました" },
};

function pickDict(lang) {
  const tag = String(lang || "en").toLowerCase().replace(/_/g, "-");
  if (I18N[tag]) return I18N[tag];
  if (tag.startsWith("zh-hant") || tag === "zh-hk" || tag === "zh-mo") return I18N["zh-tw"];
  const base = tag.split("-")[0];
  if (base === "zh") return I18N["zh-cn"];
  return I18N[base] || I18N.en;
}

function t(key, vars) {
  const dict = pickDict(mioclip.context.language);
  let s = dict[key] ?? I18N.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`%{${k}}`, String(v));
  return s;
}

// Pass t(...) into mioclip.showUI(...) and mioclip.toast(...)
// e.g. mioclip.showUI({ title: t("title"), header: mioclip.ui.input("q", "", { placeholder: t("search") }), ... });
// e.g. mioclip.toast(t("saved", { n: 1 }));
```
