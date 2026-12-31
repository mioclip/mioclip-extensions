# Action Payloads & JavaScript Runtime API

MioClip embeds a statically compiled **QuickJS** engine (ES2020, async/await, Promises, zero WebView2/Node.js dependency). Both `mioclip.*` and `popclip.*` are exposed as equivalent global aliases.

---

## 1. URL Action (`url`)

Opens a URL in the default browser or triggers an app URI scheme (`obsidian://`, `notion://`, `vscode://`, `mailto:`).

- **Placeholders**:
  - `***`, `{mioclip text}`, `{popclip text}`: Selected text, trimmed and RFC 3986 percent-encoded.
  - `{mioclip option <id>}`: Inserts option value verbatim.
  - `{url}`: Matched URL string.
  - `{query}`: Cleaned search query.
- **Modifiers**:
  - `clean query: true`: Replaces newlines/tabs with spaces and collapses whitespace.
  - `spaces as plus: true`: Encodes spaces as `+` instead of `%20`.

```yaml
actions:
  - title: Search Docs
    icon: search
    url: "{mioclip option engine}{mioclip text}"
    clean query: true
```

---

## 2. JavaScript Action (`javascript` or `script file`)

```javascript
// 1. Text & Context Inputs
mioclip.input.text          // (string) Narrowed selection text (after requirement/regex)
mioclip.input.matchedText   // (string) Alias to matched narrowed text
mioclip.input.fullText      // (string) Raw un-narrowed complete selection
mioclip.input.html          // (string) Captured CF_HTML snippet (requires `capture html: true`)
mioclip.input.markdown      // (string) HTML converted to Markdown incl. GFM tables (requires `capture html: true`)
mioclip.input.data          // (object) Parsed metadata (URLs, emails, paths)
mioclip.context             // (object) { appName, appIdentifier, process, platform, language, theme, appVersion, extensionDir, dataDir, cacheDir, homeDir, desktopDir, downloadsDir, tempDir, canPaste, canCut, hasFormatting }
                            // v0.8.0+: adds reactive `theme` ("light"|"dark") and cached OS directories (`homeDir`, `desktopDir`, `downloadsDir`, `tempDir`).
                            // Note: reading `dataDir` / `cacheDir` lazily creates `<config>/local/{data,cache}/<ext_id>/` (200 MiB quota each).
mioclip.modifiers           // (object) { shift, control, option, command }
mioclip.actionIdentifier    // (string) Identifier of the active action
mioclip.process             // (string) Active foreground process (Windows e.g. "code.exe"; macOS lowercased app name e.g. "code"). Use `mioclip.context.appIdentifier` for macOS Bundle ID.

// 2. Options & Dynamic List Item
mioclip.options.<id>        // (string|boolean|number) User configured options (`list` is a JSON array string)
mioclip.item                // (object|null) For `from option` actions, the clicked item with normalized native boolean/number/string fields

// 3. Clipboard APIs
mioclip.copy(text)          // (text: string) => boolean
mioclip.copyText(text)      // Alias to mioclip.copy
mioclip.readClipboard()     // () => string: Current plain text from clipboard
mioclip.paste(text?)        // (text?: string) => boolean: Uses the source app's rule-configured paste shortcut (after openUrl/spawn to another app, prefer copyText + pressKey("primary v"))
mioclip.pasteText(text?)    // Alias to mioclip.paste
mioclip.clipboard.read()    // Returns clipboard text
mioclip.clipboard.write(s)  // Writes clipboard text
mioclip.clipboard.writeImage(path) // v0.6.0+: (path: string) => boolean (blocks protected secret paths)
mioclip.clipboard.readImage()       // v0.6.0+: () => { path, width, height, bytes } | null (deduped PNG in <cacheDir>/clipboard/)
mioclip.triggerActions(text)        // v0.6.0+: (text: string) => boolean (opens selection action bar on text)

// 4. UI Feedback, Declarative UI Engine & Offline HTML Preview
// Full UI Engine schema (21 primitives, 16 UiOps, ViewStack, Tools Bar commands): see `ui-extensions.md`.
mioclip.showText(msg, opts?) // v0.5.0+/v0.6.0: auto Markdown + scrolling for long output.
                             // opts?: { style?: "large", preview?: boolean, window?: { movable?, resizable?, minWidth?, minHeight?, closeOnBlur?, alwaysOnTop?, rememberPosition?, showCopy?, showPin?, showSettings? } }
                             // (Close `×` is always shown; max 8 concurrent detached/pinned windows.)
mioclip.showDiff(orig, mod, opts?) // v0.9.0+: Native Inline/Split/Result Diff bubble with streaming patchUI updates.
                             // opts?: { title?, icon?, mode?, originalLabel?, modifiedLabel?, showModeSwitch?, mono?, pastable?, width?, maxHeight?, reset?, window? } (omit `mode` to inherit user's remembered Inline/Split).
mioclip.showSuccess(msg?)    // Shows confirmation capsule
mioclip.showFailure(msg?)    // Bare call shows red "Failed" pill; with msg shows error bubble
mioclip.showSettings()       // Opens this extension's settings dialog in the main app
mioclip.showImage(src, opts?) // v0.4.0+/v0.6.0: opts?: { caption?, width?, height?, window? } => boolean
                              // Renders native image/SVG bubble with 1-click copy (preserves GIF animation).
                              // Accepts inline <svg> (<=128 KiB), data:image/... (<=2 MiB), or local file path (<=16 MiB, <=4096x4096).
mioclip.showUI(doc)          // v0.6.0+/v0.9.0: Renders UiDoc with 21 primitives (incl. diff), full BubbleWindowOpts (incl. positionMode/lockPositionMode), contextMenu, on.fileDrop, doc on.paste
mioclip.patchUI(idOrOps, patchOrOpts?) // v0.6.0+: Single-node compat OR atomic batch (<=128 UiOps, mode: "atomic"|"bestEffort")
mioclip.setUIState(value, opts?)       // v0.6.0+: opts?: { merge?: true } (<=256 KiB)
mioclip.toast(msg, tone?, durationMs?) // v0.6.0+/v0.9.0: Non-blocking toast (800..=10000ms, default 1800ms); standalone `toast(msg, "loading")` reuses native floating status pill when no UI card is open
mioclip.pushUI(doc) / mioclip.popUI(doc?) // v0.6.0+: ViewStack (max depth 4); popUI(doc) replaces new top doc
mioclip.closeUI()            // v0.6.0+: Closes active UI window
mioclip.notifyUI(payload)    // v0.6.0+: Dispatches `hostNotify` to all open pinned/detached windows of this extension
mioclip.openHtml(html)       // Writes self-contained HTML (<= 512 KiB, auto-pruned temp dir) and opens in default browser

// 4b. Native Cross-Platform File / Folder Dialogs (v0.6.0+, async Promise)
// Single-flight guard; pauses script deadline up to 30 min; disabled inside populate / populateCommand.
// Note: exact API is `mioclip.dialog.*` (NO `pickFile`/`pickFolder`, NO `scanInstalledApps`).
const file = await mioclip.dialog.openFile({ title?, buttonLabel?, defaultPath?, filters?: ["png"] | [{ name: "Images", extensions: ["png", "jpg"] }], multiple?: false });
const dir  = await mioclip.dialog.openFolder({ title?, buttonLabel?, defaultPath?, multiple?: false });
const save = await mioclip.dialog.saveFile({ title?, buttonLabel?, defaultPath?, defaultName?: "export.json", filters? });

// 5. System, Browser & Timing
mioclip.openUrl(url)        // (url: string) => boolean
mioclip.openPath(path, opts?) // v0.4.0+ opts?: { reveal?: boolean } => boolean
                              // Opens file with default OS app; { reveal: true } opens folder or highlights file in Explorer/Finder.
mioclip.pressKey(combo)     // (combo: string) => boolean (prefer `primary`/`mod`, e.g. "primary shift f")
mioclip.notify(titleOrOpts, body?) // v0.6.0+: ({ title, body } | title, body?) => boolean (alias popclip.notify; non-blocking; max 5/5s; title<=128, body<=512; WinRT Toast / osascript / notify-send)
mioclip.sleep(ms)           // (ms: number) => void (synchronous, cooperatively cancellable; relative to call time fixed in v0.3.0+)
await sleep(ms)             // Global async alias returning Promise<void>

// 6. Subprocess Execution & Detached App Launch
// opts?: { showWindow?: boolean, hideWindow?: boolean, stdin?: string, cwd?: string }
// On Windows, console windows are hidden by default and `stdin` is piped as UTF-8.
const res = mioclip.run("git", ["status", "--short"], { showWindow: false });
// => { stdout: string, stderr: string, code: number }

// Non-blocking detached launch with Windows foreground activation handoff (AllowSetForegroundWindow(ASFW_ANY))
// and macOS auto-wrapping `.app` directory bundles with `open -a <app> [--args ...]`.
// Prefer `spawn` over `run` when triggering desktop GUI apps so QuickJS doesn't wait for exit!
const proc = mioclip.spawn(mioclip.options.exePath, ["--translate-stdin"], { stdin: mioclip.input.text });
// => { ok: boolean, pid: number, error: string }

// 7. HTTP Requests (async fetch, mioclip.fetch, SSE streaming onChunk & XMLHttpRequest shim)
// Clicking the spinning action button on the toolbar cooperatively cancels running scripts & sleep().
const response = await fetch("https://api.example.com/v1/data", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${mioclip.options.apiKey}`
  },
  body: JSON.stringify({ query: mioclip.input.text }),
  timeout: 15000 // ms (default 15s, max 60s)
});
const data = await response.json(); // or await response.text()
// response properties: status (number), statusText (string), ok (boolean)

// Streaming SSE (v0.4.0+ / v0.5.0): pass `onChunk(chunk)` to `mioclip.fetch` (return `false` to abort early).
// `idleTimeout` caps per-chunk silence (default 10000ms, max 45000ms); total wall-clock cap is 180s.
let sseBuf = "";
let acc = "";
await mioclip.fetch(`${baseUrl}/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
  body: JSON.stringify({ model, stream: true, messages }),
  timeout: 60000,
  idleTimeout: 10000,
  onChunk: (chunk) => {
    sseBuf += chunk;
    const lines = sseBuf.split(/\r?\n/);
    sseBuf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      const delta = JSON.parse(payload)?.choices?.[0]?.delta?.content;
      if (delta) {
        acc += delta;
        mioclip.showText(acc, { preview: true });
      }
    }
  }
});

// Disk-streamed uploads (v0.6.0+, max 20 MiB, blocks protected secret paths, zero large JS buffers):
const img = mioclip.clipboard.readImage();
if (img) {
  await mioclip.fetch("https://api.example.com/upload", {
    method: "POST",
    multipart: [
      { name: "source", value: "mioclip" },
      { name: "file", filePath: img.path, filename: "clip.png", contentType: "image/png" }
    ]
  });
  await mioclip.fetch("https://api.example.com/raw", {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    bodyFile: img.path
  });
}

// 8. Parallel HTTP, Binary Downloads, Local Files & 3-Tier KV Storage
// Parallel HTTP threads (sync call, max 16 requests, 2 MiB body cap per request):
mioclip.fetchAll([{ url, method?, headers?, body?, timeout? }], (idx, res) => { ... });

// Async binary download (Promise, http/https only, v0.7.0+: 64 MiB cap, mirror failover, Range threads 1..=8, throttled onProgress):
const dl = await mioclip.download(url, mioclip.context.cacheDir + "/a.png", {
  overwrite: false,
  maxBytes?,
  timeout?,
  headers?,
  useMirror?: true,        // v0.7.0+: try host download mirrors first
  threads?: 4,             // v0.7.0+: concurrent HTTP Range segments (1..=8)
  onProgress?: (ev) => {}  // v0.7.0+: { loaded, total, percent } (~150ms throttled)
});
// => { ok, status, statusText, path, bytes, contentType, cached }
mioclip.downloadAll([{ url, path }], (idx, res) => { ... }, { concurrency: 4, overwrite: false }); // max 32 tasks, 1..=8 concurrency

// Binary fetch response (v0.7.0+, max 16 MiB) — useful for HTTP TTS / audio / image APIs:
const audioResp = await mioclip.fetch(url, { method: "POST", responseType: "base64", headers, body });
if (audioResp.ok) mioclip.audio.playBase64(audioResp.text(), "mp3");

// Filesystem (UTF-8 text <= 4 MiB, Base64 binary <= 8 MiB, expands ~ and %ENV%/${ENV}, blocks protected secret paths):
mioclip.fs.exists(path)                  // => boolean
mioclip.fs.readText(path)                // => string
mioclip.fs.writeText(path, content)      // Atomic write, creates parents
mioclip.fs.appendText(path, content)     // Appends UTF-8 text
mioclip.fs.readBase64(path)              // v0.6.0+: => string (<= 8 MiB)
mioclip.fs.writeBase64(path, b64)        // v0.6.0+: => number bytes (strips optional data:*;base64, prefix & whitespace; atomic; 200 MiB quota)
mioclip.fs.remove(path)                  // v0.6.0+: strictly confined to active extension's dataDir or cacheDir
mioclip.fs.stat(path)                    // v0.7.0+: => { exists, isFile, isDir, size, modifiedMs }
mioclip.fs.readDir(dirPath, opts?)       // v0.7.0+: => [{ name, path, relativePath, isFile, isDir, size, modifiedMs }]
                                         // v0.8.0+ opts?: { recursive?, maxDepth?, maxEntries?, extensions?, includeDirs? }
mioclip.fs.copyFile(src, dst, { overwrite? }) // v0.7.0+: copy file with secret-path guard & quota
mioclip.fs.mkdir(dirPath)                // v0.8.0+: recursive directory creation (blocks secret paths)
mioclip.fs.rename(src, dst, { overwrite? }) // v0.8.0+: rename/move file or directory
mioclip.fs.trash(path)                   // v0.8.0+: move file/folder to OS Recycle Bin / Trash (safety guarded)

// Local Image Processing & Offline QR/Barcode Scanning (v0.8.0+):
mioclip.image.info(path)                 // => { width, height, format, bytes }
mioclip.image.process(src, dst, opts?)   // opts?: { format?, quality?, width?, height?, maxWidth?, maxHeight?, upscale?, crop?, rotate?, flip?, grayscale?, overwrite? }
mioclip.image.scanCodes(path, opts?)     // opts?: { formats?, tryHarder?, multiple? } => [{ text, format, points }]
                                         // Pure-Rust offline QR_CODE, CODE_128, EAN_13, EAN_8, UPC_A, CODE_39 (alpha-on-white, inverted, 90° rot)

// Legacy YAML Options Migration (v0.8.0+):
mioclip.legacyOptions.get(key?)          // Read undeclared legacy YAML option values for this extension
mioclip.legacyOptions.clear(keys?)       // Clear migrated legacy keys (returns count removed)

// ZIP Archives (v0.7.0+, Zip-Slip protected, secret-path guarded):
mioclip.archive.zip(sources, destZipPath, { level?, overwrite? }) // sources: string | { path, name? }
mioclip.archive.unzip(zipPath, destDir, { overwrite? })           // => { entries, files }
mioclip.archive.list(zipPath)                                     // => [{ name, size, isDir }]

// Crypto & Hashing (v0.7.0+, algo: "md5"|"sha1"|"sha256"|"sha512"):
mioclip.crypto.hash(algo, data, encoding?)                        // encoding: "hex" (default) | "base64"
mioclip.crypto.hashFile(algoOrAlgos, path, encoding?)             // v0.8.0+: streaming 256 KiB RAM (<= 8 GiB, 60s cap, cancel-aware); pass array e.g. ["sha256", "md5"] for single-pass { sha256, md5 }
mioclip.crypto.hmac(algo, key, data, encodingOrOpts?, keyEncoding?) // keyEncoding: "utf8"|"hex"|"base64"
mioclip.crypto.uuid()                                             // => UUID v4 string
mioclip.crypto.randomBytes(len, encoding?)                        // => hex/base64 string

// Clipboard file lists (v0.7.0+, Windows CF_HDROP / macOS public.file-url):
mioclip.clipboard.readFiles()            // => string[]
mioclip.clipboard.writeFiles(paths)      // => boolean

// OS-Native Text Segmentation (v0.7.0+) & Pinyin Filter (v0.8.0+):
mioclip.text.segment(text, { lang?, granularity?, detailed?, keepPunctuation? })
// granularity: "word" (default) | "sentence" | "grapheme"
// detailed: true returns [{ text, start, end, isWordLike }]
mioclip.text.pinyinFilter(items, query)  // v0.8.0+: Simplified/Traditional pinyin & initials filter => number[] indices

// Region Capture & Native OS OCR (v0.7.0+, async Promise):
const cap = await mioclip.screen.captureRegion();                 // => { path, width, height, bytes } | null
if (cap) {
  const ocr = await mioclip.ocr.recognize(cap.path, { language: "zh-CN" }); // => { text, lines, language }
}

// Audio Playback & OS TTS (v0.7.0+, max 16 MiB, never deletes caller-owned files):
mioclip.audio.play(pathOrUrl)            // local audio file or http(s) URL
mioclip.audio.playBase64(b64, format?)   // supports data:<mime>;base64, prefix
mioclip.audio.speak(text, { lang? })     // native OS TTS (Windows SAPI / macOS say / Linux espeak)
mioclip.audio.stop()                     // => boolean
mioclip.audio.isPlaying()                // => boolean

// Mirror Resolution & Native WebSocket Client (v0.7.0+, max 8 conns, 16 MiB/msg):
mioclip.net.resolveMirrorUrls(url)       // => string[] (configured mirrors first + original fallback)
const ws = await mioclip.net.wsConnect("wss://example.com/ws", { headers?, timeout? });
await ws.send("hello");                  // text frame
await ws.sendBase64("AQID");             // binary frame
const msg = await ws.recv(15000);        // => { type: "text"|"binary"|"close", data, code? } (auto Ping/Pong)
await ws.close();                        // auto-closed on script exit; check ws.closed

// Cross-Extension Discovery & Invocation (v0.7.0+):
const exts = mioclip.extensions.list({ provides: "translate.text" }); // [{ id, name, version, icon, hasActions, provides, commands }]
mioclip.extensions.invoke(extId, { service: "translate.text", payload: { text } }); // fire-and-forget UI/bubble
const out = await mioclip.extensions.call(extId, { service: "ocr.image", payload: { imagePath }, timeout: 30000 });
// => Promise resolving to { ok, data?, reason?, error? } (never rejects on target error)

// 3-Tier KV Storage (all share: get(key?), set(k, v, opts?) | set(obj, opts?), remove(k), clear(), keys(); max 256 keys / 256 KiB):
mioclip.storage.get(key?)                // Machine-local (`local/storage/`), supports `{ ttl }` seconds
mioclip.storage.sync.get(key?)           // v0.6.0+: Cloud-synced (`sync_storage/`), NO TTL
mioclip.storage.secret.get(key?)         // v0.6.0+: OS-encrypted (`local/secret_storage/`), NO TTL, synced only with `include_secrets`

// 9. Utilities & Diagnostic Logging (v0.5.0+)
btoa(str)                                // Latin1 -> Base64
atob(b64)                                // Base64 -> string
console.log(...args)                     // Also info/warn/error/debug -> local/mioclip.log (scope `ext:<id>`, 50 entries / 16 KiB per run)
```

#### JS Module Hooks (`module: main.js`)
Supports CommonJS (`module.exports` / `exports.*`), `defineExtension(def)`, and lightweight ESM exports:
- `actions(input, options, context)` — Dynamic selection-bar actions & submenus (`50ms` / `16 MiB` / max `24` items / depth `4`, LRU-cached; v0.8.0+: read-only `mioclip.storage` / `storage.sync` exposed).
- `onUIAction(ev, options, context)` — Handles interactive events from `showUI`.
- `commands` / `onCommand(cmdId, options, context, itemId?)` — Tools Bar command handlers (returning a `UiDoc` auto-calls `showUI`).
- `populateCommand(cmdId, options, context)` — Tools Bar dynamic submenu items `{ id, title, icon?, showTitle?, separator?, children? }` (`200ms` / `16 MiB`, read-only `storage`/`storage.sync`).
- `settingsUI(options, context)` / `onSettingsAction(ev, options, context)` — Custom settings modal when `settings ui: true`.
- `onStart(options, context)` / `onEvent(ev, options, context)` / `onStop(options, context)` — Stateful background event VM (`events: [clipboard.change]` requires `entitlements: [clipboard]`; `events: [timer.minute]` requires no entitlement and dispatches `{ type: "timer.minute", timestamp, epochSec }` with 0% idle CPU when 0 subscribers; `events: [extension.installed]` dispatches `{ type: "extension.installed", isUpdate, previousVersion?, version }`; NOT `onLoad`/`onUnload`).
- `services` / `onService(name, payload, options, context)` (v0.7.0+) — Cross-extension service entries matching manifest `provides` (`context.callerExtensionId`, `context.serviceMode`: `"invoke" | "call"`). Return JSON-serializable values in `"call"` mode.

See [ui-extensions.md](ui-extensions.md) for full schemas and examples.
Following PopClip's standard API, return an action object with a `submenu` array or function from `exports.actions(input, options)` (or `defineExtension({ actions })`). MioClip populates pure local submenus at popup time (with a 50ms deadline and no network/side effects) so hovering opens the submenu immediately with zero click required:

```javascript
exports.actions = function (input, options) {
  const n = parseInt(String(input.text || "").trim(), 10);
  if (!Number.isFinite(n)) return [];
  return [
    {
      title: "Base Converter",
      icon: "text:0x",
      submenu: [
        { title: `DEC ${n}`, icon: `text:${n}`, code: () => mioclip.copyText(String(n)) },
        { title: `HEX 0x${n.toString(16).toUpperCase()}`, icon: `text:0x${n.toString(16).toUpperCase()}`, code: () => mioclip.copyText(`0x${n.toString(16).toUpperCase()}`) },
        { separator: true, title: `BIN ${n.toString(2)}`, icon: "text:BIN", code: () => mioclip.copyText(n.toString(2)) }
      ]
    }
  ];
};
```

---

## 3. Key Combo Action (`key combo` / `key combos`)

- **Modifiers**:
  - `primary`, `mod`, `command`, `cmd` (**recommended for cross-platform**): maps to `⌘ Command` on macOS and `Ctrl` on Windows/Linux.
  - `ctrl`, `control`: literal Control (`⌃ Control` on macOS, `Ctrl` on Windows/Linux).
  - `alt`, `option`, `opt`: `⌥ Option` on macOS, `Alt` on Windows/Linux.
  - `shift`: Shift.
  - `win`, `super`, `meta`: `⌘ Command` on macOS, Windows/Super key on Windows/Linux.
- **Keys**: `a`-`z`, `0`-`9`, `f1`-`f12`, `enter`, `esc`, `tab`, `space`, `backspace`, `delete`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`, `pagedown`

```yaml
actions:
  - title: Format Document
    icon: code
    key combo: primary shift f
```

---

## 4. Shell Script Action (`shell script`)

Runs PowerShell (Windows) or POSIX `/bin/sh` scripts (macOS/Linux). Use only when JavaScript/URL cannot access required OS APIs.

- **Injected Env Vars**:
  - `MIOCLIP_TEXT` / `POPCLIP_TEXT`
  - `MIOCLIP_FULL_TEXT` / `POPCLIP_FULL_TEXT`
  - `MIOCLIP_OPTION_<IDENTIFIER>` (uppercase)
  - `MIOCLIP_PROCESS_NAME`

```yaml
actions:
  - title: PowerShell Timestamp
    platforms: [windows]
    shell script: |
      Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    after: paste-result
  - title: POSIX Timestamp
    platforms: [macos, linux]
    shell script: |
      date "+%Y-%m-%d %H:%M:%S"
    after: paste-result
```
