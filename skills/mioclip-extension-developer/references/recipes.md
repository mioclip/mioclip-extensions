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
      const data = res.json();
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
