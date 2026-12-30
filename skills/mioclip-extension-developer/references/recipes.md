# Production Extension Recipes

## Recipe 1: DeepSeek / OpenAI AI Polish (`secret` + `multiple` + `fetch`)

```yaml
# mioclip
name: AI Text Polisher
icon: sparkles
description: Polish selected text with DeepSeek AI
options:
  - identifier: apiKey
    label: { en: "DeepSeek API Key", zh-CN: "DeepSeek API 密钥" }
    type: secret
    description: "Get your key from https://platform.deepseek.com"
  - identifier: tone
    label: { en: "Tone", zh-CN: "润色风格" }
    type: multiple
    values:
      - "professional and concise"
      - "casual and engaging"
      - "academic and formal"
    value labels: ["Professional (商务简明)", "Casual (生动活泼)", "Academic (严谨学术)"]
    default value: "professional and concise"
actions:
  - title: { en: "Polish with AI", zh-CN: "AI 润色" }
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
      const data = await res.json();
      return data.choices[0].message.content.trim();
    after: paste-result
```

---

## Recipe 2: Code Case Converter (Multi-Action JS)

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

## Recipe 3: Multi-Engine Search (`multiple` + URL Template)

```yaml
# mioclip
name: Multi-Engine Search
icon: search
description: Search selected text across multiple search engines
options:
  - identifier: engine
    label: { en: "Search Engine", zh-CN: "搜索引擎" }
    type: multiple
    values:
      - "https://www.bing.com/search?q="
      - "https://www.google.com/search?q="
      - "https://www.baidu.com/s?wd="
      - "https://duckduckgo.com/?q="
    value labels: ["Bing", "Google", "Baidu (百度)", "DuckDuckGo"]
    default value: "https://www.bing.com/search?q="
actions:
  - title: Search
    icon: search
    url: "{mioclip option engine}{mioclip text}"
    clean query: true
    requirements: [text]
```

---

## Recipe 4: Git Commit Hash Opener (Anchored `regex` + URL)

Anchor with `^...$` so selecting a paragraph or file list that merely contains hex digits does not trigger the button:

```yaml
# mioclip
name: Git Commit Opener
icon: git-commit
description: Open GitHub commit page when selecting a 7-40 char hexadecimal commit hash
actions:
  - title: View Commit
    icon: external-link
    regex: '^\s*([0-9a-fA-F]{7,40})\s*$'
    url: https://github.com/mioclip/mioclip/commit/***
    requirements: [text]
```

---

## Recipe 5: Local Desktop App CLI Integration (`type: path` + `detect` + `mioclip.spawn`)

Never hardcode user-specific paths or block QuickJS with `mioclip.run` when launching external GUI applications:

```yaml
# mioclip
name: Local Desktop Tool
platforms: [windows]
options:
  - identifier: exe_path
    label: { en: "Executable Path", zh-CN: "可执行文件路径" }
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
  - title: { en: "Send to Tool", zh-CN: "发送到工具" }
    requirements: [text]
    javascript: |
      const exe = (mioclip.options.exe_path || "").trim();
      if (!exe) {
        mioclip.showFailure("Please configure the executable path in extension options.");
        return;
      }
      // Add `{ stdin: mioclip.input.text }` if the app reads UTF-8 from stdin
      const res = mioclip.spawn(exe, ["--text", mioclip.input.text]);
      if (!res.ok) {
        mioclip.showFailure(`Launch failed: ${res.error}`);
      }
```

> **Cross-platform / macOS tip**: Declare `platforms: [windows, macos]` and branch on `mioclip.context.platform === "macos"` (or let users pick `/Applications/MyTool.app` via `mioclip.dialog.openFile`). `mioclip.spawn("/Applications/MyTool.app", ["--text", mioclip.input.text])` automatically wraps `.app` bundles with `open -a <app> --args ...`.

---

## Recipe 6: Dynamic List + Variable Token Picker (`type: list` + `type: icon` + `tokens` + `from option` + `mioclip.item`)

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

## Recipe 7: Toggleable Static Submenu (`submenu` + `submenu option` + `auto unwrap` + `iconify:`)

Supports flat, collapsed, and user-toggleable display modes without duplicating action definitions:

```yaml
# mioclip
name: { en: "Text Wrappers", zh-CN: "文本包裹" }
identifier: com.mioclip.extension.text-wrappers
version: "1.0.0"
mioclip version: "0.3.0"
icon: iconify:lucide:wrap-text
options:
  - identifier: collapse_menu
    label: { en: "Collapse into Submenu", zh-CN: "折叠为子菜单" }
    type: boolean
    default value: true
submenu option: collapse_menu
auto unwrap: true
submenu:
  - title: { en: "Bold", zh-CN: "加粗" }
    icon: iconify:lucide:bold
    requirements: [text]
    javascript: return `**${mioclip.input.text}**`;
    after: paste-result
  - title: { en: "Inline Code", zh-CN: "行内代码" }
    icon: iconify:lucide:code
    requirements: [text]
    javascript: return `\`${mioclip.input.text}\``;
    after: paste-result
  - separator: true
  - title: { en: "Quote", zh-CN: "引用" }
    icon: iconify:lucide:quote
    requirements: [text]
    javascript: return mioclip.input.text.split(/\r?\n/).map(l => `> ${l}`).join("\n");
    after: paste-result
```

---

## Recipe 8: Dynamic Submenu via JS Module (`module: main.js`)

Populates submenu items dynamically at popup time (50ms pure-local populate cap; secrets are stripped during populate and re-injected when a submenu item is clicked).

**`Config.yaml`:**
```yaml
name: { en: "Base Converter", zh-CN: "进制转换" }
identifier: com.mioclip.extension.base-convert-demo
version: "1.0.0"
mioclip version: "0.2.0"
icon: text:0x
module: main.js
```

**`main.js`:**
```javascript
exports.actions = function (input, options) {
  const raw = String(input.text || "").trim();
  if (!/^-?\d+$/.test(raw)) return [];
  const n = parseInt(raw, 10);
  if (!Number.isSafeInteger(n)) return [];
  const hex = `0x${n.toString(16).toUpperCase()}`;
  const bin = n.toString(2);
  return [
    {
      title: "Base Converter",
      icon: "text:0x",
      submenu: [
        { title: `HEX ${hex}`, icon: `text:${hex}`, code: () => mioclip.copyText(hex) },
        { separator: true, title: `BIN ${bin}`, icon: "text:BIN", code: () => mioclip.copyText(bin) }
      ]
    }
  ];
};
```

---

## Recipe 9: Local Paths (`file` / `folder` + `openPath`), Native Image Bubble (`showImage`) & SSE Streaming (`onChunk`) (v0.4.0+)

```yaml
# mioclip
name: { en: "Path & Media Showcase", zh-CN: "本地路径与图片气泡示例" }
identifier: com.mioclip.extension.v040-demo
version: "1.0.0"
mioclip version: "0.4.0"
icon: iconify:lucide:folder-open
actions:
  - identifier: open-folder
    title: { en: "Open Folder", zh-CN: "打开目录" }
    icon: iconify:lucide:folder-open
    requirements: [folder]
    javascript: |
      if (!mioclip.openPath(mioclip.input.text, { reveal: true })) {
        mioclip.showFailure("Failed to open folder");
      }

  - identifier: reveal-file
    title: { en: "Reveal File", zh-CN: "定位文件" }
    icon: iconify:lucide:folder-search
    requirements: [file]
    javascript: |
      mioclip.openPath(mioclip.input.text, { reveal: true });

  - identifier: preview-local-image
    title: { en: "Preview Image", zh-CN: "预览图片" }
    icon: iconify:lucide:image
    requirements: [file]
    regex: '\.(?:png|jpe?g|webp|gif|svg)$'
    javascript: |
      if (!mioclip.showImage(mioclip.input.text, { caption: mioclip.input.text })) {
        mioclip.showFailure("Unsupported image format or > 4096×4096");
      }
```

---

## Recipe 10: Interactive Declarative UI Panel (`showUI` + `patchUI` + `window.resizable`, v0.6.0+)

**`Config.yaml`:**
```yaml
name: { en: "Quick Notes Panel", zh-CN: "快速便签面板" }
identifier: com.mioclip.extension.quick-notes-demo
version: "1.0.0"
mioclip version: "0.6.0"
icon: iconify:lucide:sticky-note
actions:
  - title: { en: "Open Notes", zh-CN: "打开便签" }
    icon: iconify:lucide:sticky-note
    module: main.js
```

**`main.js`:**
```javascript
const ui = mioclip.ui;

function buildDoc(items) {
  return {
    title: "Quick Notes",
    icon: "sticky-note",
    help: "Filter locally with zero JS. Press Enter or click Add.",
    width: 460,
    maxHeight: 520,
    window: { movable: true, resizable: true, minWidth: 380, minHeight: 300, rememberPosition: "notes-demo" },
    header: ui.row([
      ui.input("q", "", { placeholder: "Search or type note…", style: { flex: 1 }, on: { submit: { action: "add" } } }),
      ui.button({ label: "Add", variant: "primary", on: { press: { action: "add" } } })
    ], { gap: "xs" }),
    blocks: [
      ui.scroll(
        items.map((it) => ui.listItem({
          id: `note-${it.id}`,
          title: it.text,
          copy: it.text,
          on: { rightClick: { action: "delete", payload: it.id } }
        })),
        { id: "list", filterBy: "q", keyboardNav: true, style: { flex: 1 } }
      )
    ]
  };
}

exports.actions = () => [{
  title: "Open Notes",
  code: () => mioclip.showUI(buildDoc(mioclip.storage.sync.get("items") || []))
}];

exports.onUIAction = (ev) => {
  const items = mioclip.storage.sync.get("items") || [];
  if (ev.action === "add") {
    const text = String((ev.values && ev.values.q) || "").trim();
    if (!text) return;
    items.unshift({ id: String(Date.now()), text });
    mioclip.storage.sync.set("items", items.slice(0, 100));
    mioclip.patchUI([
      { op: "prependChildren", id: "list", children: [ui.listItem({ id: `note-${items[0].id}`, title: text, copy: text })] },
      { op: "toast", message: "Saved", tone: "success" }
    ]);
  } else if (ev.action === "delete") {
    const next = items.filter((it) => it.id !== ev.payload);
    mioclip.storage.sync.set("items", next);
    mioclip.patchUI([{ op: "removeNode", id: `note-${ev.payload}` }]);
  }
};
```

---

## Recipe 11: Tools Bar Command + `populateCommand` + `appicon:`/`labeled:` + `dialog` (v0.6.0+)

**`Config.yaml`:**
```yaml
name: { en: "Quick Launcher", zh-CN: "快捷启动" }
identifier: com.mioclip.extension.quick-launcher-demo
version: "1.0.0"
mioclip version: "0.6.0"
icon: rocket
commands:
  - id: open
    title: { en: "Quick Launcher", zh-CN: "快捷启动" }
    mode: panel
    icon: rocket
actions: []
```

**`main.js`:**
```javascript
const ui = mioclip.ui;

exports.populateCommand = (cmdId) => {
  if (cmdId !== "open") return [];
  const items = mioclip.storage.get("items") || [];
  const out = items.map((it) => ({
    id: it.id,
    title: it.title,
    icon: it.kind === "app" ? `appicon:${it.target}` : "folder",
    showTitle: it.kind === "folder" // normalizes to `labeled:folder`
  }));
  out.push({ separator: true });
  out.push({ id: "__manage__", title: "Manage…", icon: "settings-2" });
  return out;
};

exports.commands = {
  open(options, context, itemId) {
    if (itemId && itemId !== "__manage__") {
      const hit = (mioclip.storage.get("items") || []).find((it) => it.id === itemId);
      if (hit) mioclip.openPath(hit.target);
      return;
    }
    return {
      title: "Quick Launcher",
      window: { movable: true, resizable: true, minWidth: 400, minHeight: 300 },
      blocks: [
        ui.row([
          ui.button({ label: "Add App…", variant: "primary", on: { press: { action: "pickApp" } } }),
          ui.button({ label: "Add Folder…", variant: "secondary", on: { press: { action: "pickFolder" } } })
        ], { gap: "xs" })
      ]
    };
  }
};

exports.onUIAction = async (ev) => {
  const items = mioclip.storage.get("items") || [];
  if (ev.action === "pickApp") {
    const target = await mioclip.dialog.openFile({ title: "Select App" });
    if (target) {
      items.push({ id: String(Date.now()), kind: "app", title: target.split(/[\\/]/).pop(), target });
      mioclip.storage.set("items", items);
      mioclip.toast("App added", "success");
    }
  } else if (ev.action === "pickFolder") {
    const target = await mioclip.dialog.openFolder({ title: "Select Folder" });
    if (target) {
      items.push({ id: String(Date.now()), kind: "folder", title: target.split(/[\\/]/).pop(), target });
      mioclip.storage.set("items", items);
      mioclip.toast("Folder added", "success");
    }
  }
};
```

---

## Recipe 12: Custom Settings UI + Background Clipboard Event + `notifyUI` (v0.6.0+)

**`Config.yaml`:**
```yaml
name: { en: "Clipboard Watcher", zh-CN: "剪贴板监听" }
identifier: com.mioclip.extension.clipboard-watcher-demo
version: "1.0.0"
mioclip version: "0.6.0"
icon: clipboard
entitlements: [clipboard]
events: [clipboard.change]
settings ui: true
commands:
  - id: open
    title: History
    mode: panel
    icon: clipboard
```

**`main.js`:**
```javascript
const ui = mioclip.ui;

exports.onStart = () => {};
exports.onEvent = (ev) => {
  if (ev.type !== "clipboard.change" || ev.kind !== "text") return;
  const maxItems = Number(mioclip.storage.sync.get("maxItems")) || 50;
  const list = mioclip.storage.get("history") || [];
  list.unshift({ id: ev.hash, text: ev.text, ts: ev.timestamp });
  mioclip.storage.set("history", list.slice(0, maxItems));
  mioclip.notifyUI({ type: "refresh" });
};
exports.onStop = () => {};

exports.settingsUI = () => ({
  title: "Watcher Settings",
  blocks: [
    ui.input("maxItems", String(mioclip.storage.sync.get("maxItems") || 50), { inputType: "integer" }),
    ui.button({ label: "Save", variant: "primary", on: { press: { action: "save" } } })
  ]
});

exports.onSettingsAction = (ev) => {
  if (ev.action === "save") {
    mioclip.storage.sync.set("maxItems", Math.max(10, Number(ev.values.maxItems) || 50));
    mioclip.toast("Saved", "success");
  }
};

exports.commands = {
  open: () => ({
    title: "History",
    window: { movable: true, closeOnBlur: false, alwaysOnTop: true },
    blocks: [ui.col((mioclip.storage.get("history") || []).map((it) => ui.listItem({ title: it.text, copy: it.text })), { id: "hist" })]
  })
};

exports.onUIAction = (ev) => {
  if (ev.event === "hostNotify") {
    const items = (mioclip.storage.get("history") || []).map((it) => ui.listItem({ title: it.text, copy: it.text }));
    mioclip.patchUI([{ op: "replaceChildren", id: "hist", children: items }]);
  }
};
```

---

## Recipe 13: Drag-and-Drop File Tool & Offline QR Scan (v0.8.0+)

Combines `window.closeOnBlur: false`, `on.fileDrop` (files & folders), document-level `on.paste`, recursive `mioclip.fs.readDir`, single-pass multi-algorithm streaming `mioclip.crypto.hashFile` (256 KiB RAM, up to 8 GiB, 60s cap), and offline `mioclip.image.scanCodes`:

```yaml
# Config.yaml
name: { en: "Drop Hash & Scan", zh-CN: "拖入哈希与扫码" }
identifier: com.mioclip.extension.drop-hash-scan-demo
version: "1.0.0"
mioclip version: "0.8.0"
icon: hash
commands:
  - id: open
    title: { en: "Drop Hash & Scan", zh-CN: "拖入哈希与扫码" }
    mode: panel
module: main.js
```

```javascript
// main.js
const ui = mioclip.ui;

function buildDoc() {
  return {
    title: "Drop Hash & Scan",
    width: 520,
    maxHeight: 520,
    window: { closeOnBlur: false, alwaysOnTop: true, resizable: true },
    on: {
      fileDrop: { action: "onDrop" },
      paste: { action: "onPaste" }
    },
    blocks: [
      ui.col([ui.text("Drop files/folders or press Ctrl/Cmd+V")], {
        id: "dropzone",
        on: { fileDrop: { action: "onDrop" } }
      }),
      ui.text("Ready", { id: "output", mono: true, selectable: true })
    ]
  };
}

function handleItems(items) {
  const lines = [];
  for (const it of items) {
    if (it.isDir) {
      const files = mioclip.fs.readDir(it.path, { recursive: true, maxDepth: 4, maxEntries: 50 });
      for (const f of files) {
        if (!f.isFile) continue;
        const h = mioclip.crypto.hashFile(["sha256", "md5"], f.path);
        lines.push(`${f.relativePath}\n  SHA-256: ${h.sha256}\n  MD5: ${h.md5}`);
      }
    } else if (/\.(png|jpe?g|webp|gif)$/i.test(it.name || it.path)) {
      const codes = mioclip.image.scanCodes(it.path, { multiple: true, tryHarder: true });
      lines.push(codes.length ? codes.map((c) => `[${c.format}] ${c.text}`).join("\n") : `${it.name}: no code`);
    } else {
      const h = mioclip.crypto.hashFile(["sha256", "md5"], it.path);
      lines.push(`${it.name}\n  SHA-256: ${h.sha256}\n  MD5: ${h.md5}`);
    }
  }
  mioclip.patchUI("output", { text: lines.join("\n\n") || "No files found" });
}

exports.commands = { open: () => buildDoc() };
exports.onUIAction = (ev) => {
  if (ev.action === "onDrop") handleItems((ev.value && ev.value.items) || []);
  if (ev.action === "onPaste" && ev.value && ev.value.kind === "files") handleItems(ev.value.items || []);
  if (ev.action === "onPaste" && ev.value && ev.value.kind === "image" && ev.value.image) {
    const codes = mioclip.image.scanCodes(ev.value.image.path, { multiple: true, tryHarder: true });
    mioclip.patchUI("output", { text: codes.map((c) => `[${c.format}] ${c.text}`).join("\n") || "No code detected" });
  }
};
```
