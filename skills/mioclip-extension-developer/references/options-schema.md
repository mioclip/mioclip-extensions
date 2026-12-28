# Options Schema (9 Supported Types)

Options render automatically as native controls in MioClip's Extensions settings dialog. Every option needs a unique `identifier` and `type`.

> **Namespace isolation, clickable links, sync split & custom Settings UI**: Option storage is strictly isolated per extension at runtime. Option `description` supports clickable Markdown `[label](url)` and bare URLs. On disk, `path` stays machine-local (`local/locals.json`, never backed up); `secret` lives in `local/secrets.json` and runtime `mioclip.storage.secret` lives in `local/secret_storage/` (both OS-encrypted, synced only when *Include extension secrets* is checked); `mioclip.storage.sync` lives in `sync_storage/`; other options sync via `settings.json`. For complex management UIs beyond these 9 types, declare `settings ui: true` and export `settingsUI` / `onSettingsAction` (see [ui-extensions.md](ui-extensions.md)).

## Quick Reference

| `type` (aliases) | UI Control | Value Passed to JS (`mioclip.options.<id>`) |
| :--- | :--- | :--- |
| `secret` | Masked password field with eye toggle | `string` |
| `multiple` | Segmented single-choice selector | `string` |
| `boolean` | Toggle switch | `boolean` (`true` / `false`) |
| `string` | Single-line or `multiline: true` input (optional `tokens` picker) | `string` |
| `number` / `integer` | Compact `[ − \| value \| + ]` stepper with optional `unit` | `number` |
| `range` (`slider`) | Slider + editable compact inspector input with optional `unit` | `number` |
| `list` | Reorderable item cards with add/remove & per-item `enabled` toggle | JSON array `string` (expanded via `from option` -> native object in `mioclip.item`) |
| `path` (`file`) | Path input + native browse button + cross-platform env/`~` expansion (plus Windows `detect`) | `string` |
| `heading` | Non-interactive visual section separator | — |

---

## Complete YAML Examples

```yaml
options:
  # 1. Secret / Password Input (API Keys / Tokens)
  - identifier: apiKey
    label: { en: "API Key", zh-CN: "API 密钥" }
    type: secret
    description: { en: "Your DeepSeek API Key", zh-CN: "前往 platform.deepseek.com 获取" }

  # 2. Segmented Single Choice
  - identifier: engine
    label: { en: "Search Engine", zh-CN: "搜索引擎" }
    type: multiple
    values:
      - "https://www.bing.com/search?q="
      - "https://www.google.com/search?q="
      - "https://www.baidu.com/s?wd="
    value labels: ["Bing", "Google", "Baidu (百度)"]
    default value: "https://www.bing.com/search?q="

  # 3. Boolean Switch
  - identifier: autoPaste
    label: { en: "Auto Paste", zh-CN: "自动粘贴" }
    type: boolean
    default value: true

  # 4. Text Input (single-line or multiline with internal vertical scroll)
  # Max height caps: 200px (top-level multiline), 160px (list sub-field multiline)
  # Optional `tokens` renders an Apple-style "+ Insert variable" popover at the caret
  - identifier: promptTemplate
    label: { en: "Custom Prompt", zh-CN: "自定义 Prompt" }
    type: string
    multiline: true
    default value: "Improve the following text:"
    tokens:
      - token: "{{date}}"
        label: { en: "Current Date", zh-CN: "当前日期" }
        hint: "YYYY-MM-DD"
        group: { en: "Date & Time", zh-CN: "日期与时间" }

  # 5. Numeric Stepper (`number` / `integer`)
  # Infers integer mode automatically when min/max/step are whole numbers
  - identifier: port
    label: { en: "Local Port", zh-CN: "本地端口" }
    type: integer
    min: 1024
    max: 65535
    step: 1
    unit: ""
    default value: 30020

  # 6. Range Slider (`range` / `slider`)
  # Slider + right-side editable numeric box synced both ways; clamps to [min, max] on blur/submit
  - identifier: delayMs
    label: { en: "Debounce Delay", zh-CN: "防抖延迟" }
    type: range
    min: 100
    max: 2000
    step: 50
    integer: true
    unit: ms
    default value: 500

  # 7. Schema-Driven Dynamic List (`list`)
  # Built-in per-item `enabled` toggle: items with `enabled: false` or failing `required` are skipped by `from option`
  # Supported sub-field types in `fields`:
  #   string (with multiline & tokens), number/integer, range/slider, multiple, boolean, path, icon
  - identifier: snippets
    label: { en: "Snippets", zh-CN: "常用片段" }
    type: list
    item label: { en: "Snippet", zh-CN: "片段" }
    add label: { en: "Add Snippet", zh-CN: "添加片段" }
    fields:
      - identifier: icon
        label: { en: "Icon", zh-CN: "外观" }
        type: icon
        fallback field: content       # Empty icon auto-derives caption from `content`
      - identifier: content
        label: { en: "Content", zh-CN: "内容" }
        placeholder: { en: "e.g. [{{date}}] {{clipboard:trim}}", zh-CN: "例如：[{{date}}] {{clipboard:trim}}" }
        type: string
        multiline: true
        required: true
        tokens:
          - token: "{{date}}"
            label: { en: "Current Date", zh-CN: "当前日期" }
            hint: "YYYY-MM-DD"
            group: { en: "Date & Time", zh-CN: "日期与时间" }
          - "{{clipboard:trim}}"      # String shorthand is also valid
    default value:
      - icon: clock
        content: "{{datetime}}"
      - icon: ""
        content: "收到，谢谢！"

  # 8. File / Executable Path Picker (`path` / `file`)
  # Supports ~ / $HOME / %ENV% expansion and optional `filters` ("All Files (*.*)" is always selectable).
  # On macOS, paths may point to `/Applications/MyTool.app` (`mioclip.spawn` auto-wraps `.app` via `open -a`).
  # On Windows, `detect` runs in this order:
  - identifier: exePath
    label: { en: "Tool Executable", zh-CN: "程序可执行文件路径" }
    type: path
    filters: [exe]
    default value: "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
    detect:
      env: [MYTOOL_EXE]                           # 1. Environment variables
      app names: [com.example.MyTool, MyTool]     # 2. Registry App Paths & Uninstall (InstallLocation / DisplayIcon)
      executable: MyTool.exe                      #    Joined to InstallLocation when present
      candidates:                                 # 3. %ENV%-expanded candidate paths checked on disk
        - "%LOCALAPPDATA%\\Programs\\MyTool\\MyTool.exe"
        - "%PROGRAMFILES%\\MyTool\\MyTool.exe"

  # 9. Section Heading
  - identifier: advancedSection
    label: { en: "Advanced Settings", zh-CN: "高级设置" }
    type: heading
```

## Pairing `list` with `from option`

```yaml
actions:
  - from option: snippets
    icon field: icon
    title field: content
    requirements: [paste]
    after: paste-result
    restore pasteboard: true
    javascript: |
      const tpl = String((mioclip.item && mioclip.item.content) || "");
      return tpl;
```
