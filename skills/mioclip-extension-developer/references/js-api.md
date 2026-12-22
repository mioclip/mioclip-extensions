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
mioclip.context             // (object) { appName, appIdentifier, canPaste, canCut, canCopy }
mioclip.modifiers           // (object) { shift, control, option, command }
mioclip.actionIdentifier    // (string) Identifier of the active action
mioclip.process             // (string) Current foreground process name (e.g. "code.exe")

// 2. Options & Dynamic List Item
mioclip.options.<id>        // (string|boolean|number) User configured options (`list` is a JSON array string)
mioclip.item                // (object|null) For `from option` actions, the clicked item with normalized native boolean/number/string fields

// 3. Clipboard APIs
mioclip.copy(text)          // (text: string) => boolean
mioclip.copyText(text)      // Alias to mioclip.copy
mioclip.readClipboard()     // () => string: Current plain text from clipboard
mioclip.paste(text?)        // (text?: string) => boolean: Uses the source app's rule-configured paste shortcut (after openUrl/spawn to another app, prefer copyText + pressKey("ctrl v"))
mioclip.pasteText(text?)    // Alias to mioclip.paste
mioclip.clipboard.read()    // Returns clipboard text
mioclip.clipboard.write(s)  // Writes clipboard text

// 4. UI Feedback & Offline HTML Preview
mioclip.showText(msg, opts?) // opts?: { style?: "large", preview?: boolean } — floating bubble, large centered card, or clickable-paste preview
mioclip.showSuccess(msg?)    // Shows confirmation capsule
mioclip.showFailure(msg?)    // Bare call shows red "Failed" pill; with msg shows error bubble
mioclip.showSettings()       // Opens this extension's settings dialog in the main app
mioclip.showImage(src, opts?) // v0.4.0+ opts?: { caption?: string, width?: number, height?: number } => boolean
                              // Renders native image/SVG bubble with 1-click copy (preserves GIF animation).
                              // Accepts inline <svg>, data:image/... (PNG/JPEG/WebP/GIF), or local file path (<= 4096x4096).
mioclip.openHtml(html)       // Writes self-contained HTML (<= 512 KB, auto-pruned temp dir) and opens in default browser

// 5. System, Browser & Timing
mioclip.openUrl(url)        // (url: string) => boolean
mioclip.openPath(path, opts?) // v0.4.0+ opts?: { reveal?: boolean } => boolean
                              // Opens file with default OS app; { reveal: true } opens folder or highlights file in Explorer/Finder.
mioclip.pressKey(combo)     // (combo: string) => boolean (e.g. "ctrl shift f")
mioclip.sleep(ms)           // (ms: number) => void (synchronous, cooperatively cancellable; relative to call time fixed in v0.3.0+)
await sleep(ms)             // Global async alias returning Promise<void>

// 6. Subprocess Execution & Detached App Launch
// opts?: { showWindow?: boolean, hideWindow?: boolean, stdin?: string }
// On Windows, console windows are hidden by default and `stdin` is piped as UTF-8.
const res = mioclip.run("git", ["status", "--short"], { showWindow: false });
// => { stdout: string, stderr: string, code: number }

// Non-blocking detached launch with Windows foreground activation handoff (AllowSetForegroundWindow(ASFW_ANY)).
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
  timeout: 10000 // ms (default 10s)
});
const data = await response.json(); // or await response.text()
// response properties: status (number), statusText (string), ok (boolean)

// Streaming SSE (v0.4.0+): pass `onChunk(chunk)` to `mioclip.fetch` (return `false` to abort early).
let sseBuf = "";
let acc = "";
await mioclip.fetch(`${baseUrl}/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
  body: JSON.stringify({ model, stream: true, messages }),
  timeout: 60000,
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

// 8. Utilities
btoa(str)                   // Latin1 -> Base64
atob(b64)                   // Base64 -> string
console.log(...args)        // Routed to MioClip tracing log
```

#### Dynamic Submenu via JS Module (`module: main.js`)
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

- **Modifiers**: `ctrl`, `alt`, `shift`, `super` (Windows key)
- **Keys**: `a`-`z`, `0`-`9`, `f1`-`f12`, `enter`, `esc`, `tab`, `space`, `backspace`, `delete`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`, `pagedown`

```yaml
actions:
  - title: Format Document
    icon: code
    key combo: shift alt f
```

---

## 4. Shell Script Action (`shell script`)

Runs PowerShell (Windows) or POSIX shell scripts. Use only when JavaScript/URL cannot access required OS APIs.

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
```
