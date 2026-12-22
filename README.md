# MioClip Extensions (官方扩展库)

[![MioClip](https://img.shields.io/badge/MioClip-Windows-blue.svg)](https://github.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Extensions](https://img.shields.io/badge/Extensions-156-brightgreen.svg)]()

专为 **MioClip (Windows 平台剪贴板/划词辅助神器)** 打造的原生官方扩展库。

### 💡 设计理念：原生 `.mioclipext` 标准 + 极低迁移成本
- **原生标准**：本仓库所有扩展均采用 MioClip 原生的 **`.mioclipext`**（包目录）与 **`.mioclipextz`**（单文件安装包）格式。
- **一致的心智模型与近乎零的迁移成本**：MioClip 扩展的语法结构与 PopClip 保持高度一致（声明式 YAML、输入/输出流、动作管道、参数选项）。开发者或用户可以将 macOS PopClip 上的优秀扩展思路、URL 规则、正则匹配无缝复刻为 Windows `.mioclipext` 原生扩展，且语法天然兼容！

---

## 🌟 特性亮点

- **🧩 156 款丰富原生扩展**：涵盖翻译查词、搜索引擎、学术论文、AI 智能、文本处理与清洗、开发者全栈工具、云笔记联动、影音与电商。
- **🗂️ v0.2.0 子菜单与 JS Module 生态**：`Snippets`、`Brackets`、`Quotes`、`CaseConverter`、`MarkdownTools` 已升级为可折叠 `submenu`（单选自动平铺，`collapse_menu` 自由切换）；`BaseConvert`、`ChineseAmount`、`VATCalculator`、`PreviewColor`、`JWTDecoder` 采用 PopClip 标准 JS Module 动态子菜单；新增 `AIRewrite`、`CopyAsMarkdown`、`LargeType`、`RunCommand`、`JSONTailor`、`QRCode`、`LatexToMathML`、`KagiTranslate`、`Glosbe` 等高价值扩展。
- **⚙️ 全功能选项支持 (Options)**：
  - **开关 (Toggle / Boolean)**：一键启用或禁用特定功能。
  - **分段/单选组 (Choice / Multiple)**：灵活切换翻译站点、目标语言、搜索分类、正则引擎等。
  - **文本输入与变量菜单 (String / Tokens)**：支持单行/多行输入与分组 `+ 插入变量` 弹出菜单。
  - **数值步进与滑动条 (Number / Range)**：原生步进器与滑动条联动，支持边界校验与单位后缀（`unit`）。
  - **动态列表 (List + Icon 兜底)**：Schema 驱动的可增删/排序/独立启停卡片列表，配合 `from option` 展开为工具条按钮并注入 `mioclip.item`。
  - **文件路径 (Path)**：支持 `%ENV%` 展开、自动检测安装路径与原生文件浏览选择。
  - **密钥凭据 (Secret / Password)**：安全存储 API Key、Token。
- **⚡ Windows 原生执行**：深度集成 PowerShell 7/5.1、系统默认浏览器及 Windows 键盘热键映射。
- **🔄 双向语法别名支持**：原生优先使用 `MIOCLIP_*` 与 `{mioclip text}`，同时完全兼容 PopClip 的 `POPCLIP_*` 与 `{popclip text}` 语法。
- **🤖 官方 AI 开发 Skill**：采用渐进式披露结构（[`skills/mioclip-extension-developer/SKILL.md`](./skills/mioclip-extension-developer/SKILL.md) + `references/`），支持 `npx skills add mioclip/mioclip-extensions` 一键安装到 Cursor、Claude Code、Antigravity 等 AI 工具。

---

## 🤖 让 AI 帮你定制开发扩展 (AI Developer Skill)

本项目提供专为大模型定制的 **MioClip Extension Developer Skill**（位于 [`skills/mioclip-extension-developer/SKILL.md`](./skills/mioclip-extension-developer/SKILL.md)，按需加载 [`references/`](./skills/mioclip-extension-developer/references)）。

### 如何使用 AI Skill 开发扩展？

1. **在 AI 助手 (Cursor / Claude Code / ChatGPT / Antigravity / Windsurf / Cline) 中安装或引用 Skill**：
   * **方式 A（推荐：CLI 一键安装）**：
     ```text
     npx skills add mioclip/mioclip-extensions
     ```
   * **方式 B（在线链接引用）**：向 AI 发送 Skill 入口链接：
     `https://raw.githubusercontent.com/mioclip/mioclip-extensions/main/skills/mioclip-extension-developer/SKILL.md`
2. **给 AI 发送需求 Prompt**：
   * 💬 *"帮我写一个 MioClip 扩展：选中文本后调用 DeepSeek API 进行文案润色，并在设置里支持配置 API Key。"*
   * 💬 *"帮我写一个 MioClip 扩展：选中 Commit Hash（如 7 位以上十六进制）时在浏览器打开 GitHub 提交页。"*
   * 💬 *"帮我将这个 Python 文本清洗脚本转换成 MioClip 的 JavaScript 扩展 Snippet。"*
3. **一秒安装验证**：
   * 复制 AI 生成的 `# mioclip` 开头的 YAML 代码段；
   * 在屏幕上选中该段代码，MioClip 会自动弹出 **「安装扩展」** 提示气泡，点击即可立即生效！

---

## 📂 扩展目录清单 (156 款，部分精选)

### 1. 翻译与语言 (Translation & Language)

| 扩展名称 | 标识符 | 描述 | 配置选项 / 包含动作 |
| :--- | :--- | :--- | :--- |
| **TradSim** | `com.mioclip.extension.traditional-simplified` | 简繁中文智能互转 | 简体转繁体, 繁体转简体 |
| **GoogleTranslate** | `com.mioclip.extension.google-translate` | Google 翻译 | 翻译站点 (全球/国内/香港/日本/英国), 目标语言 (中文/英文/日文/韩文/法文/德文等) |
| **DeepLTranslate** | `com.mioclip.extension.deepl-translate` | DeepL 高质量翻译 | 目标语言 (中文/英文/日文/德文/法文/西班牙文/俄文/韩文) |
| **BaiduTranslate** | `com.mioclip.extension.baidu-translate` | 百度翻译 | 目标语言 (中文/英语/日语/韩语/法语/德语/西班牙语/俄语) |
| **YoudaoTranslate** | `com.mioclip.extension.youdao-dict` | 有道词典查词 | - |
| **PotTranslate** | `com.mioclip.extension.pot-desktop` | Pot 跨平台划词翻译联动 | 翻译模式, OCR 模式, 朗读模式 |
| **STranslate** | `com.mioclip.extension.stranslate` | STranslate 划词翻译联动 | 文本翻译, OCR 识别 |
| **ManggoTranslate** | `com.mioclip.extension.manggo` | Windows Manggo 翻译命令行联动 | 路径自动检测与浏览, 划词/输入/复制/替换/朗读模式 |
| **Wikipedia** | `com.mioclip.extension.wikipedia` | 维基百科搜索 | 语言版本 (中文/英文/日文/德文/法文/西班牙文/俄文) |
| **MDNWebDocs** | `com.mioclip.extension.mdn-web-docs` | MDN Web 开发者文档 | 文档语言 (zh-CN, en-US, ja, fr, es) |
| **UrbanDictionary** | `com.mioclip.extension.urban-dictionary` | Urban 英语俚语词典 | - |

### 2. 搜索、学术与社区 (Search, Academic & Community)

| 扩展名称 | 标识符 | 描述 | 配置选项 / 特性 |
| :--- | :--- | :--- | :--- |
| **GoogleSearch** | `com.mioclip.extension.google-search` | Google 网页搜索 | 搜索域名 (google.com / google.com.hk / google.co.jp 等) |
| **BaiduSearch** | `com.mioclip.extension.baidu-search` | 百度网页搜索 | - |
| **BingSearch** | `com.mioclip.extension.bing-search` | 微软必应搜索 | - |
| **DuckDuckGo** | `com.mioclip.extension.duckduckgo` | DuckDuckGo 隐私搜索 | - |
| **BraveSearch** | `com.mioclip.extension.brave-search` | Brave 独立隐私搜索 | - |
| **KagiSearch** | `com.mioclip.extension.kagi-search` | Kagi 高级无广告搜索 | - |
| **StartPage** | `com.mioclip.extension.startpage-search` | Startpage 匿名隐私搜索 | - |
| **YandexSearch** | `com.mioclip.extension.yandex-search` | Yandex 搜索 | - |
| **GoogleScholar** | `com.mioclip.extension.google-scholar` | Google 学术论文检索 | - |
| **PubMed** | `com.mioclip.extension.pubmed` | PubMed 生物医药文献 | - |
| **Arxiv** | `com.mioclip.extension.arxiv-search` | arXiv 计算机/AI/数学预印本文献 | - |
| **WolframAlpha** | `com.mioclip.extension.wolfram-alpha` | Wolfram|Alpha 计算知识引擎 | - |
| **Xiaohongshu** | `com.mioclip.extension.xiaohongshu` | 小红书经验与好物搜索 | - |
| **TwitterSearch** | `com.mioclip.extension.twitter-search` | X (Twitter) 动态与话题搜索 | - |
| **RedditSearch** | `com.mioclip.extension.reddit-search` | Reddit 全球社区帖子搜索 | - |
| **HackerNews** | `com.mioclip.extension.hackernews-search` | Hacker News 深度技术热点检索 | - |
| **MediumSearch** | `com.mioclip.extension.medium-search` | Medium 博客与技术专栏搜索 | - |
| **V2EXSearch** | `com.mioclip.extension.v2ex-search` | V2EX 程序员创意社区搜索 | - |
| **ZhihuSearch** | `com.mioclip.extension.zhihu-search` | 知乎社区搜索 | - |
| **BilibiliSearch** | `com.mioclip.extension.bilibili-search` | 哔哩哔哩视频搜索 | - |
| **YouTubeSearch** | `com.mioclip.extension.youtube-search` | YouTube 视频搜索 | - |
| **ChatGPT** | `com.mioclip.extension.chatgpt` | ChatGPT 智能问答 | - |
| **Claude** | `com.mioclip.extension.claude` | Anthropic Claude 对话 | - |
| **EverythingSearch** | `com.mioclip.extension.everything-search` | Everything 本地文件搜索（Windows 1.4 / 1.5+） | 路径自动检测与浏览, 打开方式 (新窗口 / 新标签页 / 复用窗口) |
| **ListarySearch** | `com.mioclip.extension.listary-search` | Listary 本地搜索联动（Windows 6.3+ / 7） | 唤起窗口 (启动栏 / 文件搜索), 粘贴延迟, 剪贴板恢复 |
| **LertaroSearch** | `com.mioclip.extension.lertaro-search` | Lertaro 本地文件搜索（Windows，`lertaro://` 协议） | 唤起窗口 (快速搜索窗口 / 完整搜索窗口) |

### 3. 文本处理与清洗 (Text Tools & Cleaning)

| 扩展名称 | 标识符 | 描述 | 包含动作 / 选项 |
| :--- | :--- | :--- | :--- |
| **CaseConverter** | `com.mioclip.extension.case-converter` | 大小写与命名风格转换 | 大写, 小写, 词首大写, 驼峰, 下划线, 连字符 |
| **LinkCleaner** | `com.mioclip.extension.link-cleaner` | 链接参数清洗 | 自动剔除 `utm_*`, `spm`, `ref`, `fbclid` 等追踪参数 |
| **OpenURLs** | `com.mioclip.extension.open-urls` | 批量打开链接 | 正则提取文本中全部网址并在默认浏览器批量打开 |
| **OpenPath** | `com.mioclip.extension.open-path` | 自动识别本机文件/目录路径，支持直接打开或定位（v0.4.0+） | 打开目录, 定位文件, 打开文件 |
| **PreviewImage** | `com.mioclip.extension.preview-image` | 图片 / SVG / Base64 原生气泡预览与一键复制（v0.4.0+） | 本地图片, 内联 SVG, Base64 data:image |
| **PanguSpacing** | `com.mioclip.extension.pangu-spacing` | 盘古之白（中英文与数字自动加空格，保护链接与代码） | 选项: 标点规范化 |
| **MakeLink** | `com.mioclip.extension.make-link` | 结合剪贴板 URL 一键生成 Markdown / HTML 链接 | 选项: Markdown / HTML |
| **QuickGenerators** | `com.mioclip.extension.quick-generators` | 空白输入框长按生成 UUID / NanoID / 随机密码 / 时间戳 | 可折叠子菜单, 密码长度/符号开关 |
| **TableToMarkdown** | `com.mioclip.extension.table-to-markdown` | CSV / TSV 一键转为对齐的 Markdown 表格 | 选项: 左/中/右对齐 |
| **TimezoneConvert** | `com.mioclip.extension.timezone-convert` | 离线时区换算动态子菜单（北京/UTC/东京/伦敦/美东/美西） | 选项: 复制 / 粘贴 |
| **CopyURLs** | `com.mioclip.extension.copy-urls` | 提取所有网址 | 提取全部 URL 并整理为换行清单存入剪贴板 |
| **SumNumbers** | `com.mioclip.extension.sum-numbers` | 数字提取与统计 | 自动提取数字并计算总和、均值、项数与极值 |
| **Slugify** | `com.mioclip.extension.slugify` | URL 别名化 (Slug) | 生成符合 URL 标准的短横线 slug 文本 |
| **CommaList** | `com.mioclip.extension.comma-list` | 逗号列表与换行互转 | 逗号转多行, 多行合并为逗号分隔 |
| **ShuffleLines** | `com.mioclip.extension.shuffle-lines` | 随机打乱多行 | Fisher-Yates 洗牌算法随机排列多行文本 |
| **ReverseLines** | `com.mioclip.extension.reverse-lines` | 多行倒序排列 | 文本自底向上颠倒逆序 |
| **PoorText** | `com.mioclip.extension.poor-text` | 清理 HTML 与空白 | 清除 HTML 标签、解码常见 HTML 实体并压缩多余空白 |
| **Base64** | `com.mioclip.extension.base64` | Base64 编码与解码 | Base64 编码, Base64 解码 | 选项: URL 安全模式 |
| **URLEncode** | `com.mioclip.extension.url-encode` | URL 百分号编码与解码 | URL 编码, URL 解码 |
| **HTMLEncode** | `com.mioclip.extension.html-encode` | HTML 实体转义与反转义 | HTML 转义 (`&lt;`), HTML 反转义 |
| **JSONFormatter** | `com.mioclip.extension.json-formatter` | JSON 格式化与单行压缩 | 格式化 JSON, 压缩 JSON |
| **TextStatistics** | `com.mioclip.extension.text-statistics` | 选中文本字数统计 | 统计字符数、词数、行数、字节大小并在提示条展示 |
| **SortLines** | `com.mioclip.extension.sort-lines` | 多行文本排序与去重 | 升序排序 (A-Z), 降序排序 (Z-A), 唯一去重 (Unique) |
| **JoinLines** | `com.mioclip.extension.join-lines` | 多行合并为单行 | 合并为单行 | 选项: 分隔符自定义 |
| **RemoveSpaces** | `com.mioclip.extension.remove-spaces` | 空格处理 | 压缩连续空格, 消除所有空格 |
| **FullHalfWidth** | `com.mioclip.extension.full-half-width` | 全角半角转换 | 全角转半角, 半角转全角 |
| **TimestampConvert** | `com.mioclip.extension.timestamp-converter` | Unix 时间戳转换 | 10位/13位时间戳转日期, 获取当前时间戳 |
| **ROT13** | `com.mioclip.extension.rot13` | ROT13 密文转换 | 经典字母位移加密/解密 |
| **ShortenLink** | `com.mioclip.extension.shorten-link` | is.gd 短链接生成 | 将长网址缩短为便携短链 |
| **MarkdownTools** | `com.mioclip.extension.markdown-tools` | 常用 Markdown 语法与列表格式化 | 粗体 (`**text**`), 行内代码, 代码块, 引用, 无序/有序/任务列表, 清除列表符号 |

### 4. 开发者与工程工具 (Developer & Engineering)

| 扩展名称 | 标识符 | 描述 | 包含动作 / 选项 |
| :--- | :--- | :--- | :--- |
| **Calculate** | `com.mioclip.extension.calculate` | 表达式数学计算 | 计算选中数学表达式 (如 `128*1024`, `(50+20)/3`) 并即时显示结果 |
| **RegexTest** | `com.mioclip.extension.regex101` | 正则测试 (Regex101 / RegExr) | 选项: 测试站点 (Regex101 / RegExr), 正则引擎分支 |
| **IPLookup** | `com.mioclip.extension.ip-lookup` | IP 地址查询与 WHOIS | 查询 IP 归属地与 ASN 信息 |
| **HashGenerator** | `com.mioclip.extension.hash-generator` | 哈希值计算 | MD5 计算, SHA256 计算 |
| **SearchIcons** | `com.mioclip.extension.iconify-search` | Iconify 矢量图标库搜索 | 搜索超过 200,000 个开源矢量图标 |
| **StackOverflow** | `com.mioclip.extension.stackoverflow` | Stack Overflow 问答搜索 | 检索程序员问答社区 |
| **DevDocs** | `com.mioclip.extension.devdocs` | DevDocs 聚合 API 文档 | 聚合查询各大语言与库文档 |
| **NPM** | `com.mioclip.extension.npm-search` | npm 开源包检索 | 检索 JavaScript / TypeScript npm 包 |
| **PyPI** | `com.mioclip.extension.pypi-search` | PyPI Python 包检索 | 检索 Python 官方包 |
| **CratesIO** | `com.mioclip.extension.crates-io` | Crates.io Rust 包检索 | 检索 Rust 官方 Crates 库 |
| **DockerHub** | `com.mioclip.extension.dockerhub` | Docker Hub 镜像搜索 | 检索官方与社区 Docker 容器镜像 |
| **CanIUse** | `com.mioclip.extension.caniuse` | Can I Use 浏览器兼容性 | 查询 Web API / CSS / HTML 浏览器支持表 |
| **CyberChef** | `com.mioclip.extension.cyberchef` | CyberChef 数据分析工具 | 快速投递到瑞士军刀进行高级编解码 |
| **DOIResolver** | `com.mioclip.extension.doi-resolver` | DOI 文献解析 | 在 doi.org 直达学术出版文献 |
| **PythonDictToJSON** | `com.amadeus.extension.py-dict-to-json` | 把选中的 Python 字典字面量转换为 JSON 字符串（社区贡献：Wufumina） | 缩进（2 空格 / 4 空格 / 紧凑单行）、非 ASCII 转义 |
| **Barcode** | `com.mioclip.extension.barcode` | 离线生成 Code 128 / EAN-13 SVG 条形码气泡预览（v0.4.0+） | 自动识别 / 制式选择, 显示文字开关 |
| **CronExplain** | `com.mioclip.extension.cron-explain` | 离线解析 5 段 Cron 表达式并计算接下来 5 次触发时间 | 支持 `@daily` / `@hourly` 等简写 |
| **SubnetCalc** | `com.mioclip.extension.subnet-calc` | IPv4 CIDR 子网计算动态子菜单 | 网络/广播/掩码/反掩码/可用范围与数量 |
| **JSONConvert** | `com.mioclip.extension.json-convert` | JSON ↔ YAML 与 JSON → TypeScript 接口转换 | 可折叠子菜单, 预览/复制/粘贴, 根接口名 |

### 5. 云笔记、稍后读、影音与生活 (Notes, Media & Shopping)

| 扩展名称 | 标识符 | 描述 | 配置选项 / 包含动作 |
| :--- | :--- | :--- | :--- |
| **ObsidianCapture** | `com.mioclip.extension.obsidian-capture` | Obsidian 快速笔记捕获 | 通过 `obsidian://` 协议将划词保存到 Vault 笔记库 |
| **RaindropBookmark** | `com.mioclip.extension.raindrop-bookmark` | Raindrop.io 云书签保存 | 一键收藏链接至 Raindrop.io |
| **WaybackMachine** | `com.mioclip.extension.wayback-machine` | 网页时光机历史快照 | 查看历史存档或提交即时快照备份 |
| **ArchiveToday** | `com.mioclip.extension.archive-today` | Archive.today 网页快照 | 永久归档并绕过阅读限制 |
| **GoogleMaps** | `com.mioclip.extension.google-maps` | Google 地图搜索 | 检索全球地理位置与路线 |
| **OpenStreetMap** | `com.mioclip.extension.openstreetmap` | OpenStreetMap 开放地图 | 检索开放街道地图 |
| **AmapSearch** | `com.mioclip.extension.amap-search` | 高德地图位置搜索 | 检索国内精准地址与商户 |
| **JD** | `com.mioclip.extension.jd-search` | 京东商品搜索 | - |
| **Taobao** | `com.mioclip.extension.taobao-search` | 淘宝商品搜索 | - |
| **EbaySearch** | `com.mioclip.extension.ebay-search` | eBay 全球商品搜索 | - |
| **Amazon** | `com.mioclip.extension.amazon` | 亚马逊全球商城搜索 | 亚马逊商城站点 (US / 日本 / 英国 / 德国) |
| **Douban** | `com.mioclip.extension.douban-search` | 豆瓣搜索 | 搜索分类 (电影 / 图书 / 音乐) |
| **IMDb** | `com.mioclip.extension.imdb` | IMDb 影视演员搜索 | - |
| **Goodreads** | `com.mioclip.extension.goodreads` | Goodreads 图书与书评搜索 | - |
| **SpotifySearch** | `com.mioclip.extension.spotify-search` | Spotify 音乐与播客搜索 | - |
| **CurrencyConvert** | `com.mioclip.extension.currency-convert` | 精准识别金额与币种并在气泡中展示实时汇率换算 | 目标货币（CNY/USD/EUR/JPY 等）、自定义 API 源 |

---

## 🚀 安装与使用方法

### 方式一：一键快速安装 (PowerShell)

在当前仓库根目录下打开 PowerShell，执行：

```powershell
# 1. 安装全部 95+ 个扩展到 MioClip:
.\scripts\install.ps1

# 2. 或者只安装指定的扩展:
.\scripts\install.ps1 GoogleTranslate, DeepLTranslate, TradSim, LinkCleaner
```

安装脚本会自动将扩展安装至 `%LOCALAPPDATA%\com.unifan.mioclip\extensions\`。

### 方式二：手动复制安装

1. 打开 MioClip 设置窗口，切换到 **「扩展」** 分页，点击底部的 **「打开扩展文件夹」**。
2. 将本仓库 `extensions/` 目录下所需的 `.mioclipext` 文件夹复制到该目录中。
3. 也可以将 `dist/` 目录中的 `.mioclipextz` 压缩包直接拖入该目录，MioClip 启动时会自动解压加载。

---

## 🛠️ 扩展开发指南

每个 MioClip 扩展均为一个以 `.mioclipext` 结尾的文件夹，其核心配置文件为 `Config.yaml`（或 `Config.json` / `Config.plist`）。

### 最小示例 (URL 搜索)

```yaml
name: 百度搜索
identifier: com.mioclip.extension.baidu-search
description: 使用百度搜索选中的关键词
icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.74 3.77c.72 1.46.22 3.12-1.12 3.72-1.34.6-3.01-.1-3.73-1.57-.72-1.46-.22-3.12 1.12-3.72 1.34-.6 3.01.11 3.73 1.57zm12.37 5.38c.67 1.48.11 3.13-1.25 3.68-1.36.55-3.01-.2-3.68-1.68-.67-1.48-.11-3.13 1.25-3.68 1.36-.55 3.01.2 3.68 1.68zm-16.22 3.7c.67 1.48.11 3.13-1.25 3.68-1.36.55-3.01-.2-3.68-1.68-.67-1.48-.11-3.13 1.25-3.68 1.36-.55 3.01.2 3.68 1.68zm12.35-9.08c.72 1.46.22 3.12-1.12 3.72-1.34.6-3.01-.1-3.73-1.57-.72-1.46-.22-3.12 1.12-3.72 1.34-.6 3.01.11 3.73 1.57zM12 9.25c-3.12 0-5.65 2.53-5.65 5.65 0 2.21 1.28 4.12 3.14 5.04-.15.42-.39 1.12-.39 1.56 0 1.38 1.34 2.5 3 2.5s3-1.12 3-2.5c0-.44-.24-1.14-.39-1.56 1.86-.92 3.14-2.83 3.14-5.04 0-3.12-2.53-5.65-5.65-5.65z"/></svg>'
actions:
  - title: 百度
    url: https://www.baidu.com/s?wd=***
    requirements: [text]
```

### 带选项 (Options) 的示例

```yaml
name: Google Translate
identifier: com.mioclip.extension.google-translate
description: Google 翻译选中文本
icon: translate
options:
  - identifier: site
    label: 翻译站点
    type: multiple
    values:
      - translate.google.com
      - translate.google.cn
    value labels:
      - Global (translate.google.com)
      - China (translate.google.cn)
    default value: translate.google.com

actions:
  - title: Google Translate
    url: https://{mioclip option site}/?sl=auto&tl=zh-CN&text={mioclip text}
    requirements: [text]
```

### 选项类型 (Option Types) 说明

| 选项类型 | YAML 声明 | 示例配置 | 说明 |
| :--- | :--- | :--- | :--- |
| **开关 (Toggle)** | `type: boolean` | `default value: false` | 渲染为开/关 Switch 控件 |
| **多选组 (Choice)** | `type: multiple` | `values: [a, b]`<br>`value labels: [选项A, 选项B]` | 渲染为分段按钮 Chips 控件 |
| **文本输入 (Text)** | `type: string` | `multiline: false` (或 `true`) | 渲染为单行或多行文本输入框 |
| **文件路径 (Path)** | `type: path` (或 `file`) | `filters: [exe]`<br>`detect: { env, app names, executable, candidates }` | 支持 `%ENV%` 展开、自动检测路径及原生浏览选择（默认不限制文件后缀） |
| **密钥凭据 (Secret)** | `type: secret` | - | 用于 API Key 等敏感信息输入 |

---

## 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源。
