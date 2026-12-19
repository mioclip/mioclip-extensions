---
name: mioclip-extension-developer
description: Comprehensive expert AI skill for designing, developing, debugging, and packaging MioClip (and PopClip-compatible) text selection extensions. Contains the complete API catalog, manifest schema, options system, action types, matching rules, and production examples.
---

# MioClip Extension Developer Skill & Reference Manual

You are an expert **MioClip Extension Engineer**. Your mission is to assist users in designing, writing, optimizing, debugging, and converting powerful text-selection extensions for **MioClip** (the modern, high-performance clipboard & text-action toolbar for Windows, 100% compatible with PopClip extensions).

---

## 1. Extension Distribution Formats

MioClip supports two primary extension distribution formats:

### Format A: Single-File Code Snippet (Recommended for Quick Sharing & AI Outputs)
A lightweight YAML snippet starting with `# mioclip` (or `# popclip`).
* **Installation mechanism**: When a user copies this YAML block to the clipboard and selects the text on screen, MioClip automatically detects the `# mioclip` signature and displays an **"Install Extension"** floating button. Clicking it instantly installs and activates the extension without restarting.

```yaml
# mioclip
name: GitHub Repository Search
icon: 🐙
description: Search GitHub repositories with selected text
actions:
  - title: GitHub
    url: https://github.com/search?q=***&type=repositories
    clean query: true
    requirements: [text]
```

### Format B: Directory Package (`.mioclipext` / `.mioclipextz`)
For multi-file extensions with custom SVG/PNG icons, external JavaScript scripts, localized text, and configuration options.
```
MyExtension.mioclipext/
├── Config.yaml          # Primary manifest file (or Config.json)
├── icon.svg             # Custom SVG or PNG icon (optional)
└── script.js            # Standalone JavaScript ES6+ script (optional)
```
* **Packaging**: Compress the `MyExtension.mioclipext` folder into a `.zip` archive and rename its extension to `.mioclipextz` for a 1-click double-click installer package.
* **Storage Location**:
  * Windows: `%LOCALAPPDATA%\com.unifan.mioclip\extensions\` (e.g. `C:\Users\<Username>\AppData\Local\com.unifan.mioclip\extensions\`)

---

## 2. Complete Manifest Specification (`Config.yaml` / `Config.json`)

### 2.1 Top-Level Properties

| Field | Type | Required | Description & Syntax |
| :--- | :--- | :---: | :--- |
| `name` | `string \| object` | ✅ | Extension display name. Supports localization: `name: { en: "Translate", zh: "翻译" }` |
| `identifier` | `string` | Recommended | Unique reverse-DNS identifier: `com.mioclip.extension.<name>` |
| `description` | `string \| object` | ❌ | Functional description displayed in Settings |
| `icon` | `string` | ❌ | Inline `<svg>` (`<= 4 KB`, `<= 128` primitives), built-in Lucide icon name (90+ icons, offline `iconify:` alias fallback), or `text` / `text:<label>` |
| `version` | `string \| number` | ❌ | Semantic version number (e.g. `"1.2.0"`) |
| `platforms` | `list<string>` | ❌ | Target OS filter: `[windows]`, `[macos]`. Defaults to all platforms |
| `options` | `list<Option>` | ❌ | Interactive settings controls in the UI (API keys, dropdowns, switches) |
| `actions` | `list<Action>` | ✅ | Array of one or more action objects (or a single root action) |

### 2.2 Icon Specification (`icon`)

MioClip renders toolbar icons purely offline via its native vector canvas (zero network icon fetching):

1. **Inline `<svg>` (Best for custom brand glyphs)**:
   * Embed `<svg viewBox="0 0 24 24" ...>...</svg>` directly as a string in `icon`.
   * **Hard limits**: **≤ 4 KB (4096 UTF-8 bytes)** and **≤ 128 primitives** (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`, `<g>` style inheritance). `<script>` and remote `<image>`/`use` references are stripped.
   * Prefer `currentColor` for strokes/fills so the glyph adapts seamlessly to Light and Dark themes.
2. **Built-in Offline Lucide Library (90+ icons)**:
   * Specify a canonical name like `translate`, `search`, `sparkles`, `copy`, `paste`, `scissors`, `link`, `globe`, `mail`, `code`, `terminal`, `braces`, `calculator`, `bookOpen`, `fileText`, `mapPin`, `camera`, `cloud`, `package`, `palette`, etc.
   * Legacy `iconify:<set>:<name>` declarations are mapped offline to the closest built-in icon.
3. **Plain Text & Custom Short Captions**:
   * `text` or `none`: force-displays the action `title` in the toolbar pill.
   * `text:<label>` (e.g. `text:AI`, `text:译`): displays a custom short caption (up to 16 chars) instead of the full title.
4. **End-User Customization**: Users can override any extension's icon (via the standalone Appearance dialog in Extensions) to pick a built-in icon, custom text, or inline SVG, and reset to the extension default anytime.

---

## 3. Options System (User Settings Schema)

Options appear as interactive controls in MioClip's Settings dialog. Each option must specify an `identifier` and `type`. **Option namespaces are strictly isolated per extension** at runtime, so multiple extensions using common identifiers like `action`, `exe_path`, or `port` never collide.

```yaml
options:
  # 1. Secret / Password Input (Masked text with Eye toggle, for API Keys / Tokens)
  - identifier: apiKey
    label: { en: "API Key", zh: "API 密钥" }
    type: secret
    description: { en: "Your DeepSeek API Key", zh: "前往 platform.deepseek.com 获取" }

  # 2. Choice / Segmented Selector (Single choice from predefined list)
  - identifier: engine
    label: { en: "Search Engine", zh: "搜索引擎" }
    type: multiple
    values:
      - "https://www.bing.com/search?q="
      - "https://www.google.com/search?q="
      - "https://www.baidu.com/s?wd="
      - "https://duckduckgo.com/?q="
    value labels:
      - "Bing"
      - "Google"
      - "Baidu (百度)"
      - "DuckDuckGo"
    default value: "https://www.bing.com/search?q="

  # 3. Boolean Switch (Toggle control)
  - identifier: autoPaste
    label: { en: "Auto Paste", zh: "自动粘贴" }
    type: boolean
    default value: true

  # 4. Text Input (Single-line or multi-line string, optional `tokens` variable picker)
  - identifier: promptTemplate
    label: { en: "Custom Prompt", zh: "自定义 Prompt" }
    type: string
    multiline: true
    default value: "You are a professional editor. Improve the following text:"
    tokens:
      - token: "{{date}}"
        label: { en: "Current Date", zh: "当前日期" }
        hint: "YYYY-MM-DD"
        group: { en: "Date & Time", zh: "日期与时间" }

  # 5. Numeric Stepper (`number` / `integer`) and Slider (`range` / `slider`), with optional `min`, `max`, `step`, `unit`; received as JS number
  - identifier: port
    label: { en: "Local Port", zh: "本地端口" }
    type: integer
    min: 1024
    max: 65535
    step: 1
    default value: 30020

  - identifier: delayMs
    label: { en: "Debounce Delay", zh: "防抖延迟" }
    type: range                                 # Alias: "slider"; also supported inside `list` `fields`
    min: 100
    max: 2000
    step: 50
    unit: ms
    default value: 500

  # 6. Schema-driven List Option (renders add/remove/reorder/enable toggle item cards; JSON array in mioclip.options.<id>)
  # Supported sub-field types in `fields`: string (multiline, tokens), number/integer, range/slider, multiple, boolean, path, secret, icon
  - identifier: snippets
    label: { en: "Snippets", zh: "常用片段" }
    type: list
    item label: { en: "Snippet", zh: "片段" }
    add label: { en: "Add Snippet", zh: "添加片段" }
    fields:
      - identifier: icon
        label: { en: "Icon", zh: "外观" }
        type: icon                  # Click opens IconPicker; empty auto-falls back via fallback field
        fallback field: content
      - identifier: content
        label: { en: "Content", zh: "内容" }
        type: string
        multiline: true
        required: true              # Items failing `required` or toggled off (`enabled: false`) are skipped by `from option`
        tokens:                     # Optional: renders an "+ Insert variable" popover above string/multiline fields
          - token: "{{date}}"
            label: { en: "Current Date", zh: "当前日期" }
            hint: "YYYY-MM-DD"
            group: { en: "Date & Time", zh: "日期与时间" }
    default value:
      - icon: clock
        content: "{{datetime}}"

  # 7. File / Executable Path Picker (Renders input + native browse button; supports %ENV% expansion & auto-detection)
  - identifier: exePath
    label: { en: "Tool Executable", zh: "程序可执行文件路径" }
    type: path                                  # Alias: "file"
    filters: [exe]                              # Optional; omit for any file ("All Files (*.*)" is always selectable)
    default value: "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
    detect:                                     # Optional auto-detection order on Windows:
      env: [MYTOOL_EXE]                         # 1. Environment variables
      app names: [com.example.MyTool, MyTool]   # 2. Windows Registry App Paths & Uninstall (InstallLocation/DisplayIcon)
      executable: MyTool.exe                    #    Executable joined to InstallLocation if present
      candidates:                               # 3. %ENV%-expanded candidate paths checked on disk
        - "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
        - "%PROGRAMFILES%\\MyTool\\MyTool.exe"

  # 8. Heading (Visual section separator)
  - identifier: advancedSection
    label: { en: "Advanced Settings", zh: "高级设置" }
    type: heading
```

---

## 4. Action Types & Execution Engine

Each entry in `actions` defines one interactive button on MioClip's floating Action Bar:

### 4.1 Action Common Properties

| Field | Type | Default | Description |
| :--- | :--- | :---: | :--- |
| `title` | `string \| object` | Required | Button tooltip title (`title: { en: "Copy", zh: "复制" }`) |
| `icon` | `string` | Optional | Inline `<svg>` (`<= 4 KB`), built-in Lucide icon name, or `text` / `text:<label>` |
| `identifier` | `string` | Optional | Action unique sub-identifier |
| `requirements` | `list<string>` | `[text]` | Trigger condition gating (see Section 5) |
| `regex` | `string` | Optional | Regular expression pattern for narrowing selection text |
| `required apps` | `list<string>` | Optional | Only show in listed processes (e.g. `["code.exe", "msedge.exe"]`) |
| `excluded apps` | `list<string>` | Optional | Hide action in listed processes |
| `before` | `string` | Optional | Pre-execution action: `"copy-selection"` or `"cut-selection"` |
| `after` | `string` | Optional | Post-execution pipeline (see Section 6): `paste-result`, `copy-result`, `show-result`, `preview-result` |
| `stay visible` | `boolean` | `false` | If `true`, keeps the MioClip toolbar open after execution |
| `restore pasteboard` | `boolean` | `false` | Restores prior clipboard state after pasting |
| `from option` | `string` | Optional | Expands a `type: list` option into one toolbar button per valid item, injecting `mioclip.item` at runtime (optional: `icon field`, `title field`) |

---

### 4.2 Action Kind 1: URL Action (`url`)
Opens a URL in the user's default browser or triggers an app URL Scheme (`obsidian://`, `notion://`, `vscode://`, `mailto:`).

* **Template Placeholders**:
  * `***` or `{mioclip text}` / `{popclip text}`: Selected text, automatically trimmed and RFC 3986 percent-encoded.
  * `{mioclip option <identifier>}`: Inserts option value verbatim.
  * `{url}`: Matched URL string.
  * `{query}`: Cleaned search query.
* **URL Modifiers**:
  * `clean query: true`: Replaces newlines and tabs with spaces and collapses whitespace.
  * `spaces as plus: true`: Encodes spaces as `+` rather than `%20` (useful for Amazon/eBay/Baidu).

```yaml
actions:
  - title: Search Docs
    icon: search
    url: "{mioclip option engine}{mioclip text}"
    clean query: true
```

---

### 4.3 Action Kind 2: JavaScript Action (`javascript` or `script file`)
Runs in MioClip's sub-millisecond QuickJS engine (ES6+, async/await, Promise support).

#### Complete JavaScript Host APIs (`mioclip.*` & `popclip.*`):

```javascript
// 1. Text & Selection Inputs
mioclip.input.text          // (string) Narrowed selection text (after requirement/regex)
mioclip.input.matchedText   // (string) Alias to matched narrowed text
mioclip.input.fullText      // (string) Raw un-narrowed complete selection
mioclip.actionIdentifier    // (string) Identifier of the active action
mioclip.process             // (string) Current foreground process name (e.g. "code.exe")

// 2. Options & Dynamic List Item Access
mioclip.options.<id>        // (string|boolean|number) User configured options (`list` is a JSON array string)
mioclip.options.apiKey      // e.g. "sk-..."
mioclip.item                // (object|null) For `from option` actions, the clicked list item with normalized native boolean/number/string fields

// 3. Clipboard APIs
mioclip.copy(text)          // (text: string) => boolean: Writes text to system clipboard
mioclip.copyText(text)      // Alias to mioclip.copy
mioclip.readClipboard()     // () => string: Reads current plain text from clipboard
mioclip.paste(text?)        // (text?: string) => boolean: Simulates the foreground app's rule-configured paste shortcut (Ctrl+V by default, or Shift+Insert / Ctrl+Shift+V in terminals; pastes text if provided)
mioclip.pasteText(text?)    // Alias to mioclip.paste
mioclip.clipboard.read()    // Returns clipboard text
mioclip.clipboard.write(s)  // Writes clipboard text

// 4. UI Feedback & Notifications
mioclip.showText(msg)       // (msg: string) => string: Displays a floating tooltip bubble near toolbar
mioclip.showSuccess(msg?)   // Shows success notification
mioclip.showFailure(msg?)   // Terminates action and displays failure error message

// 5. System & Browser Integration
mioclip.openUrl(url)        // (url: string) => boolean: Opens URL with default browser
mioclip.pressKey(combo)     // (combo: string) => boolean: Simulates key combo (e.g. "ctrl shift f")
mioclip.sleep(ms)           // (ms: number) => Promise<void>: Non-blocking sleep delay
await sleep(ms)             // Global alias: await sleep(500);

// 6. Subprocess Execution & App Launching
// mioclip.run(cmd, args?, opts?) — Synchronously runs command with piped stdio and waits for exit
// opts?: { showWindow?: boolean, hideWindow?: boolean, stdin?: string } (UTF-8 stdin piping; Windows hides console windows by default)
const res = mioclip.run("git", ["status", "--short"], { showWindow: false });
// Returns: { stdout: string, stderr: string, code: number }

// mioclip.spawn(cmd, args?, opts?) — Launches detached GUI/CLI process without blocking
// Supports { showWindow?: boolean, hideWindow?: boolean, stdin?: string } for UTF-8 stdin piping
// Automatically grants Windows foreground activation handoff (AllowSetForegroundWindow(ASFW_ANY))
// so single-instance desktop apps pop up reliably on the very first click.
// Prefer `spawn` over `run` when triggering desktop apps so QuickJS doesn't wait for exit!
const proc = mioclip.spawn(mioclip.options.exePath, ["--action", "selection-text", mioclip.input.text]);
// Returns: { ok: boolean, pid: number, error: string }

// 7. Network HTTP Requests (Standard async fetch & mioclip.fetch)
const response = await fetch("https://api.example.com/v1/data", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${mioclip.options.apiKey}`
  },
  body: JSON.stringify({ query: mioclip.input.text }),
  timeout: 10000 // ms timeout (default 10s)
});

const data = await response.json(); // or await response.text();
// response properties: status (number), statusText (string), ok (boolean)

// 8. Base64 & Utilities
btoa(str)                   // Encodes Latin1 string to Base64
atob(b64)                   // Decodes Base64 to string
console.log(...args)        // Output routed to MioClip tracing log
```

---

### 4.4 Action Kind 3: Key Combo Action (`key combo` / `key combos`)
Simulates physical hardware keystrokes and keyboard shortcuts:
* **Modifiers**: `ctrl`, `alt`, `shift`, `super` (Windows key)
* **Keys**: `a`-`z`, `0`-`9`, `f1`-`f12`, `enter`, `esc`, `tab`, `space`, `backspace`, `delete`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`, `pagedown`

```yaml
actions:
  - title: Format Document
    icon: code
    key combo: shift alt f
```

---

### 4.5 Action Kind 4: Shell Script Action (`shell script`)
Executes PowerShell (Windows) or POSIX shell scripts directly:
* **Environment Variables Injected**:
  * `MIOCLIP_TEXT` / `POPCLIP_TEXT`: Selected text
  * `MIOCLIP_FULL_TEXT` / `POPCLIP_FULL_TEXT`: Raw selection text
  * `MIOCLIP_OPTION_<IDENTIFIER>`: Configured options in uppercase
  * `MIOCLIP_PROCESS_NAME`: Frontmost active application executable

```yaml
actions:
  - title: PowerShell Timestamp
    platforms: [windows]
    shell script: |
      Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    after: paste-result
```

---

## 5. Requirements & Matching Rules (`requirements`)

Control precisely when an action button is visible on MioClip's Action Bar:

| Requirement Filter | Condition to Display Action |
| :--- | :--- |
| `text` (default) | Appears whenever any non-empty text is selected |
| `url` | Appears **only** when a valid URL (http/https/ftp/custom schemes) is selected |
| `urls` | Appears when one or more URLs are found in selection |
| `email` | Appears **only** when a valid email address is selected |
| `path` | Appears **only** when selection matches an existing local file or folder path |
| `paste` | Appears on empty selection / caret position (or long-press hold) |
| `option <id>` | Appears only when option `<id>` is enabled (truthy / non-empty) |
| `!option <id>` | Appears only when option `<id>` is disabled (falsy / empty) |

### 5.1 Regex Narrowing
When `regex` is provided, MioClip matches against the selected text and narrows `mioclip.input.text` to the matched portion (or capturing group 1):

```yaml
actions:
  - title: Open GitHub Issue
    regex: '#(\d+)'  # Captures issue number
    url: https://github.com/mioclip/mioclip/issues/***
```

---

## 6. Post-Execution Pipeline (`after`)

Specifies what MioClip does with the string value returned by a script action:

| `after` Mode | Behavior |
| :--- | :--- |
| `paste-result` | Automatically types/pastes the returned string at current cursor position, replacing the original selection |
| `copy-result` | Copies the returned string directly to the system clipboard |
| `show-result` | Displays the returned string inside a floating result tooltip |
| `preview-result` | Renders the returned string in a Markdown floating preview window |

---

## 7. Production-Grade Extension Recipes & Templates

### Recipe 1: DeepSeek / OpenAI AI Polish & Translation (with API Key & Model Options)

```yaml
# mioclip
name: AI Text Polisher
icon: sparkles
description: Polish selected text with DeepSeek AI
options:
  - identifier: apiKey
    label: { en: "DeepSeek API Key", zh: "DeepSeek API 密钥" }
    type: secret
    description: "Get your key from https://platform.deepseek.com"
  - identifier: tone
    label: { en: "Tone", zh: "润色风格" }
    type: multiple
    values:
      - "professional and concise"
      - "casual and engaging"
      - "academic and formal"
    value labels:
      - "Professional (商务简明)"
      - "Casual (生动活泼)"
      - "Academic (严谨学术)"
    default value: "professional and concise"
actions:
  - title: { en: "Polish with AI", zh: "AI 润色" }
    icon: sparkles
    requirements: [text]
    javascript: |
      const apiKey = mioclip.options.apiKey;
      if (!apiKey) {
        mioclip.showText("Please set DeepSeek API Key in MioClip Settings");
        return null;
      }
      
      mioclip.showText("Polishing text...");
      const tone = mioclip.options.tone || "professional and concise";
      
      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: [
            {
              role: "system",
              content: `You are an expert writing editor. Rewrite the user's text to make it ${tone}. Return ONLY the revised text without explanations, quotes, or markdown tags.`
            },
            { role: "user", content: mioclip.input.text }
          ],
          temperature: 0.3
        })
      });
      
      if (!res.ok) {
        mioclip.showFailure(`API Error ${res.status}`);
        return null;
      }
      
      const data = res.json();
      return data.choices[0].message.content.trim();
    after: paste-result
```

---

### Recipe 2: Developer Code Identifier / Case Converter (Multiple Actions in One Extension)

```yaml
# mioclip
name: Code Case Converter
icon: code
description: Convert selected identifiers between camelCase, snake_case, and kebab-case
actions:
  - title: camelCase
    icon: text
    requirements: [text]
    javascript: |
      return mioclip.input.text.trim()
        .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ""))
        .replace(/^(.)/, c => c.toLowerCase());
    after: paste-result

  - title: snake_case
    icon: text
    requirements: [text]
    javascript: |
      return mioclip.input.text.trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[-\s]+/g, "_")
        .toLowerCase();
    after: paste-result

  - title: kebab-case
    icon: text
    requirements: [text]
    javascript: |
      return mioclip.input.text.trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/[_\s]+/g, "-")
        .toLowerCase();
    after: paste-result
```

---

### Recipe 3: Multi-Engine Search with Options

```yaml
# mioclip
name: Multi-Engine Search
icon: search
description: Search selected text across multiple search engines
options:
  - identifier: engine
    label: { en: "Search Engine", zh: "搜索引擎" }
    type: multiple
    values:
      - "https://www.bing.com/search?q="
      - "https://www.google.com/search?q="
      - "https://www.baidu.com/s?wd="
      - "https://duckduckgo.com/?q="
    value labels:
      - "Bing"
      - "Google"
      - "Baidu (百度)"
      - "DuckDuckGo"
    default value: "https://www.bing.com/search?q="
actions:
  - title: Search
    icon: search
    url: "{mioclip option engine}{mioclip text}"
    clean query: true
    requirements: [text]
```

---

### Recipe 4: Git Commit Hash Opener (Regex Trigger)

```yaml
# mioclip
name: Git Commit Opener
icon: git-commit
description: Open GitHub commit page when selecting a 7-40 char hexadecimal commit hash
actions:
  - title: View Commit
    icon: external-link
    regex: '\b[0-9a-fA-F]{7,40}\b'
    url: https://github.com/mioclip/mioclip/commit/***
    requirements: [text]
```

---

### Recipe 5: Local Desktop App CLI Integration (Path Auto-Detection + `mioclip.spawn`)

Use `type: path` with declarative `detect` (instead of hardcoding `C:\Users\...`) and `mioclip.spawn` (instead of `mioclip.run`) so MioClip finds installed executables across user profiles/registries, never blocks the thread, and hands off Windows foreground focus cleanly:

```yaml
# mioclip
name: Local Desktop Tool
platforms: [windows]
options:
  - identifier: exe_path
    label: { en: "Executable Path", zh: "可执行文件路径" }
    type: path
    filters: [exe]
    default value: "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
    detect:
      env: [MYTOOL_EXE]
      app names: [com.example.MyTool, MyTool]
      executable: MyTool.exe
      candidates:
        - "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
actions:
  - title: { en: "Send to Tool", zh: "发送到工具" }
    requirements: [text]
    javascript: |
      const exe = (mioclip.options.exe_path || "").trim();
      if (!exe) {
        mioclip.showFailure("Please configure the executable path in extension options.");
        return;
      }
      const res = mioclip.spawn(exe, ["--text", mioclip.input.text]);
      if (!res.ok) {
        mioclip.showFailure(`Launch failed: ${res.error}`);
      }
```

---

### Recipe 6: Schema-Driven Dynamic List + Variable Token Picker (`type: list` + `from option` + `mioclip.item`)

Use `type: list` with `type: icon` (`fallback field`), optional `tokens` (for an Apple-style `+ Insert variable` popover), and `from option` on an action to expand each enabled item into its own toolbar button. Clicking any button injects that item (with normalized native field types) into `mioclip.item`:

```yaml
# mioclip
name: { en: "Quick Snippets", zh-CN: "常用片段" }
identifier: com.mioclip.extension.quick-snippets
icon: fileText
options:
  - identifier: snippets
    label: { en: "Snippets", zh-CN: "常用片段" }
    type: list
    item label: { en: "Snippet", zh-CN: "片段" }
    add label: { en: "Add Snippet", zh-CN: "添加片段" }
    fields:
      - identifier: icon
        label: { en: "Icon", zh-CN: "外观" }
        type: icon
        fallback field: content
      - identifier: content
        label: { en: "Content", zh-CN: "内容" }
        type: string
        multiline: true
        required: true
        tokens:
          - token: "{{date}}"
            label: { en: "Current Date", zh-CN: "当前日期" }
            hint: "YYYY-MM-DD"
            group: { en: "Date & Time", zh-CN: "日期与时间" }
          - token: "{{clipboard:trim}}"
            label: { en: "Clipboard (Trimmed)", zh-CN: "剪贴板（去空白）" }
            hint: "trimmed text"
            group: { en: "Clipboard", zh-CN: "剪贴板" }
    default value:
      - icon: clock
        content: "[{{date}}] "
      - icon: ""
        content: "收到，谢谢！"

actions:
  - from option: snippets
    icon field: icon
    title field: content
    requirements: [paste]
    after: paste-result
    restore pasteboard: true
    javascript: |
      const tpl = String((mioclip.item && mioclip.item.content) || "");
      const now = new Date();
      const date = now.toISOString().slice(0, 10);
      return tpl.replace(/(\\*)(\{\{(date|clipboard:trim)\}\})/g, (_, slashes, token, name) => {
        if (slashes.length % 2 === 1) {
          return slashes.slice(0, (slashes.length - 1) / 2) + token;
        }
        const prefix = slashes.slice(0, slashes.length / 2);
        const val = name === "date" ? date : (mioclip.readClipboard() || "").trim();
        return prefix + val;
      });
```

---

## 8. AI Prompting Instructions & Best Practices

When responding to a user asking to create a MioClip extension:
1. **Always produce a complete, valid single-snippet YAML block starting with `# mioclip`** so the user can directly copy and highlight it for 1-click installation.
2. **Handle errors gracefully**: When calling third-party HTTP APIs, check for API key presence and display clear `mioclip.showText("Please configure API Key in Settings")` messages.
3. **Use the appropriate `after` pipeline**: For text transformations, always use `after: paste-result`. For copy-only tools, use `after: copy-result`.
4. **Leverage options**: When an API key, endpoint, or language selection is needed, add an `options` array with clear `identifier`, `label`, `type`, and `default value`.
5. **Use `type: path` + `detect` + `mioclip.spawn` for local desktop apps**: Never hardcode user-specific paths or block QuickJS with `mioclip.run` when launching external GUI applications; declare `%ENV%`/registry `detect` rules and invoke via `mioclip.spawn(exe, args)` so Windows foreground handoff works reliably on first click.

---

## 9. Authoring Capture Rule Subscriptions (`mioclip.rules/v1`)

Alongside `.mioclipext` extensions, MioClip supports subscribable **`mioclip.rules/v1`** JSON manifests to configure per-app and per-website capture policies, silence unwanted triggers, adapt custom cursors/terminals/browsers, and distribute rule packs online.

> For deep capture rules authoring, you can also load the dedicated **MioClip Rule Developer Skill**:
> `https://raw.githubusercontent.com/mioclip/mioclip-rules/main/SKILL.md`  
> JSON Schema: `https://raw.githubusercontent.com/mioclip/mioclip-rules/main/schema/mioclip.rules.v1.schema.json`  
> Official Rules Docs: `https://mioclip.github.io/dev/rules`

### 9.1 Manifest Structure & Subscription URLs
* Host any manifest JSON (`<= 2 MB`) at an `https://` URL or drop a `.json` file into **MioClip → Rules → Subscriptions**.
* One-click subscription deep link:
  `mioclip://subscribe-rules?url=<url_encoded_json_url>`
* **Priority Order**: User local manual rules (**Rules → Apps / Websites**) always take highest priority, followed by subscribed rules sorted descending by `priority` (integer, default `0`).
* **Forward Compatibility**: Setting item-level `apiVersion` (>1) or `minAppVersion` cleanly isolates incompatible items with an upgrade prompt without disabling healthy sibling rules.

### 9.2 Rule Kinds (`website`, `app`, `adapter`)
1. **`website`**: Uses `patterns: [...]` (exact host `figma.com`, wildcard `*.github.com`, path `github.com/*/edit/*`, whitelist `!docs.figma.com`, `regex:...`).
2. **`app`**: Uses `match` + `mode` (`"disabled"`, `"pure_uia"` shown as **Non-invasive**, or `"aggressive"`).
3. **`adapter`**: Uses `match` + fine-grained `adapter: { ... }`:
   * **Matchers (`match`)**: One clause or array of OR-clauses with `process`, `windowClass`, `windowTitle` (requires `>= 1` positive selector) and optional negative exclusions `excludeProcess`, `excludeWindowClass`, `excludeWindowTitle`.
   * **UIA & Editability**: `uia: "default" | "skip"`, `editable: "default" | "always" | "never" | "win32_edit_only" | "client_cursors"`, `editableCursors: ["ibeam", "arrow", "hidden", "custom"]`.
   * **Safe Zones & Triggers**: `clientAreaOnly`, `clientInsets: { top?, right?, bottom?, left? }` (logical 96-DPI px to ignore borderless titlebars), `disableTriggers: ["drag", "double_click", "shift_click", "hold"]`, `suppressNonIbeam`, `cursorExempt`, `preferPlace: "auto" | "below" | "above"`.
   * **Shortcuts & Timing**: `allowCtrlC`, `allowDeferred`, `copyShortcut` (`"ctrl+c" | "ctrl+insert" | "ctrl+shift+c" | "none"`), `pasteShortcut` (`"ctrl+v" | "shift+insert" | "ctrl+shift+v"`), `pasteSettleMs` (`10..2000`), `autoCopyMs`, `stagedWriteMs`.
   * **Browser URL Extraction**: `isBrowser`, `addressBarIds`, `titleSuffixes`.

### 9.3 Example Rule Subscription Manifest
```json
{
  "$schema": "https://raw.githubusercontent.com/mioclip/mioclip-rules/main/schema/mioclip.rules.v1.schema.json",
  "schema": "mioclip.rules/v1",
  "id": "custom-workflow-rules",
  "name": { "zh": "自定义工作流取词规则集", "en": "Custom Workflow Capture Rules" },
  "version": "1.0.0",
  "ttlSec": 43200,
  "rules": [
    {
      "id": "ssh-terminals",
      "name": { "zh": "POSIX 终端快捷方式适配", "en": "POSIX Terminal Shortcuts" },
      "description": { "zh": "使用 Ctrl+Insert / Shift+Insert 并禁用顶部标题栏区误触。", "en": "Use Ctrl+Insert / Shift+Insert and ignore borderless top chrome." },
      "kind": "adapter",
      "priority": 5,
      "match": {
        "process": ["mintty.exe", "xshell.exe"],
        "excludeWindowTitle": ["*Password*"]
      },
      "adapter": {
        "autoCopyMs": 100,
        "copyShortcut": "ctrl+insert",
        "pasteShortcut": "shift+insert",
        "clientInsets": { "top": 40 }
      }
    }
  ]
}
```
