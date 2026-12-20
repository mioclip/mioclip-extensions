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
mioclip.actionIdentifier    // (string) Identifier of the active action
mioclip.process             // (string) Current foreground process name (e.g. "code.exe")

// 2. Options & Dynamic List Item
mioclip.options.<id>        // (string|boolean|number) User configured options (`list` is a JSON array string)
mioclip.item                // (object|null) For `from option` actions, the clicked item with normalized native boolean/number/string fields

// 3. Clipboard APIs
mioclip.copy(text)          // (text: string) => boolean
mioclip.copyText(text)      // Alias to mioclip.copy
mioclip.readClipboard()     // () => string: Current plain text from clipboard
mioclip.paste(text?)        // (text?: string) => boolean: Uses the foreground app's rule-configured paste shortcut
mioclip.pasteText(text?)    // Alias to mioclip.paste
mioclip.clipboard.read()    // Returns clipboard text
mioclip.clipboard.write(s)  // Writes clipboard text

// 4. UI Feedback
mioclip.showText(msg)       // (msg: string) => string: Floating bubble near toolbar
mioclip.showMenu(items)     // (items: MenuItem[]) => void: Opens dynamic submenu (alias: popclip.showMenu; max 24 items)
mioclip.showSuccess(msg?)   // Shows success notification
mioclip.showFailure(msg?)   // Terminates action and shows failure message

// 5. System, Browser & Timing
mioclip.openUrl(url)        // (url: string) => boolean
mioclip.pressKey(combo)     // (combo: string) => boolean (e.g. "ctrl shift f")
mioclip.sleep(ms)           // (ms: number) => Promise<void>
await sleep(ms)             // Global alias

// 6. Subprocess Execution & Detached App Launch
// opts?: { showWindow?: boolean, hideWindow?: boolean, stdin?: string }
// On Windows, console windows are hidden by default and `stdin` is piped as UTF-8.
const res = mioclip.run("git", ["status", "--short"], { showWindow: false });
// => { stdout: string, stderr: string, code: number }

// Non-blocking detached launch with Windows foreground activation handoff (AllowSetForegroundWindow(ASFW_ANY)).
// Prefer `spawn` over `run` when triggering desktop GUI apps so QuickJS doesn't wait for exit!
const proc = mioclip.spawn(mioclip.options.exePath, ["--translate-stdin"], { stdin: mioclip.input.text });
// => { ok: boolean, pid: number, error: string }

// 7. HTTP Requests (async fetch & mioclip.fetch)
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

// 8. Utilities
btoa(str)                   // Latin1 -> Base64
atob(b64)                   // Base64 -> string
console.log(...args)        // Routed to MioClip tracing log
```

#### Dynamic Submenu (`mioclip.showMenu(items)`)
Each entry in `items` (capped at 24 sanitized items) supports:
- `title`: `string` — button label / tooltip
- `icon?`: `string` — built-in Lucide name, inline `<svg>`, or `text:<label>`
- `value?`: `string` — payload passed to the action (defaults to `title`)
- `action?`: `"copy" | "paste" | "url" | "show"` — behavior on click (defaults to `"copy"`)
- `separator?`: `boolean` — insert a divider before this item

An automatic `← Back` button returns to the parent toolbar.

```javascript
const n = parseInt(mioclip.input.text.trim(), 10);
mioclip.showMenu([
  { title: `DEC ${n}`, icon: `text:${n}`, value: String(n), action: "copy" },
  { title: `HEX 0x${n.toString(16).toUpperCase()}`, icon: `text:0x${n.toString(16).toUpperCase()}`, value: `0x${n.toString(16).toUpperCase()}`, action: "copy" },
  { separator: true, title: "BIN", icon: "text:BIN", value: n.toString(2), action: "copy" }
]);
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
