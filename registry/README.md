# External Extension Registry (`registry/`)

MioClip supports an **External Repository Manifest PR workflow** for third-party extensions: you keep your source code, issues, and releases in **your own GitHub repository**, and only submit a small YAML manifest PR here whenever you publish a new version (or automate it with our reusable GitHub Action).

MioClip 支持**外部仓库清单 PR 模式**：第三方开发者无需把扩展源码搬进本仓库，只需把扩展托管在**自己的仓库**里，每次发版时向本目录提交一个十几行的 YAML 清单 PR 即可（也可接入官方一键复用的 GitHub Action 在发 Release 时自动提 PR）。审核通过并合并后，扩展会自动同步到官网与 MioClip 官方扩展商店。

---

## Inclusion Guidelines / 收录标准

The official store curates **general-purpose, everyday-useful** extensions for a broad audience (e.g., **batch rename, image compression/conversion, translation, text formatting, popular notes/todo integrations, developer utilities**). Extensions should be complete, maintained, and include clear English/Chinese metadata.

- **Author Attribution**: We recommend adding `author: { name, url }` to your `Config.yaml` (or `registry/<identifier>.yaml`) so the website and in-app store display a clickable author link.
- **Not Accepted**: Personal/company-internal workflows, overly niche one-off scripts, low-differentiation duplicates, promotional/spam packages, and undeclared risky scripts will not be listed — please distribute those via a **custom store source** or direct `.mioclipextz` sharing.

官方扩展商店面向大众用户，并非所有提交都会被收录。提交前请确认你的扩展符合以下原则：

- **欢迎收录**：**通用型且日常能使用到**的实用扩展，例如：**批量重命名、图片压缩/格式转换、翻译查词、文本清洗排版、常用笔记/待办联动、开发效率工具**等；要求功能完整、维护稳定、中英文信息清晰。
- **推荐配置作者署名**：建议在 `Config.yaml`（或清单 `registry/<identifier>.yaml`）中填写 `author: { name, url }`，官网与客户端扩展商店会直接展示可点击的作者名和主页链接。
- **不予收录**（此类扩展建议使用「自建商店源」或直接分享 `.mioclipextz` 离线包）：
  - 仅限个人/特定公司内部的私有流程、内网工具或过于小众的一次性脚本；
  - 与商店已有扩展高度重复，且无明显体验或能力提升的作品；
  - 广告引流、违规脚本、未经声明的高危操作或长期失效的半成品。

---

## Quick Start / 快速开始

1. Package your extension in your own repository as `.mioclipextz` (a standard ZIP containing `Config.yaml` at root or under a single `<Name>.mioclipext/` folder).
   *在你自己的仓库打包扩展为 `.mioclipextz`（标准 Zip 包，根目录直接包含 `Config.yaml`，或顶层为单个 `<Name>.mioclipext/Config.yaml` 目录）。*
2. Publish a GitHub Release with a versioned tag (e.g. `v1.0.0`) and attach `MyExt.mioclipextz`.
   *发布一个带固定版本号 tag 的 GitHub Release（例如 `v1.0.0`），上传 `MyExt.mioclipextz`。*
3. Compute the archive SHA-256 checksum / *计算安装包 SHA-256*:
   - **Windows (PowerShell)**: `(Get-FileHash .\MyExt.mioclipextz -Algorithm SHA256).Hash.ToLower()`
   - **macOS**: `shasum -a 256 MyExt.mioclipextz`
   - **Linux**: `sha256sum MyExt.mioclipextz`
4. Copy [`_template.yaml`](./_template.yaml) to `registry/<identifier>.yaml` (filename must match `identifier` exactly).
   *在本目录复制 [`_template.yaml`](./_template.yaml) 并重命名为 `registry/<identifier>.yaml`（文件名必须与 `identifier` 完全一致）。*

```yaml
identifier: com.example.hello-world
version: "1.0.0"
category: developer
repo: https://github.com/example/mioclip-hello-world
downloadUrl: https://github.com/example/mioclip-hello-world/releases/download/v1.0.0/HelloWorld.mioclipextz
sha256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
# Optional fields (auto-inferred from Config.yaml or repo URL if omitted):
# 以下字段可选（不填时自动从包内 Config.yaml 或 repo URL 推断）：
# author:
#   name: Example Author
#   url: https://github.com/example
# homepage: https://example.com/hello-world
# license: MIT
```

5. Validate locally (optional) / *本地校验（可选）*:

```bash
node scripts/validate-registry.mjs
```

6. Open a Pull Request. GitHub Actions automatically downloads the archive, verifies `sha256`, and checks `Config.yaml` against the manifest before maintainer review and merge.
   *提交 Pull Request。GitHub Actions 会自动下载校验安装包、核对 `sha256`、检查压缩包内 `Config.yaml` 与清单一致，绿灯后由维护者审核合并。*

---

## Manifest Schema / 字段规范

### Required Fields / 必填字段

| Field / 字段 | Rule / 规则 |
| :--- | :--- |
| `identifier` | Reverse-domain ID with at least 3 segments (`^[a-z0-9-]+(\.[a-z0-9-]+){2,}$`); must **not** start with `com.mioclip.extension.` (reserved) or collide with existing extensions. / 反向域名，至少 3 段；**不能**以 `com.mioclip.extension.` 开头（官方保留前缀）；不能与官方或已有外部扩展重复。 |
| `version` | Standard SemVer (e.g. `"1.0.0"` or `"1.2.0-beta.1"`) matching `Config.yaml` `version` inside the archive. / 标准 SemVer，必须与包内 `Config.yaml` 的 `version` 完全一致。 |
| `category` | Must be one of: `translation` \| `search_ai` \| `text_tools` \| `developer` \| `shopping`. / 必须是这五项之一。 |
| `repo` | Source repo URL over `https://` (no credentials or `#fragment`). / 扩展源码仓库地址，必须为 `https://`（不含用户名/密码或 `#fragment`）。 |
| `downloadUrl` | **Immutable** direct `https://` URL to the `.mioclipextz` archive. / `.mioclipextz` 安装包**不可变** `https://` 直链。 |
| `sha256` | 64-character lowercase hex SHA-256 checksum of the archive. / 安装包文件的 64 位小写十六进制 SHA-256 校验和。 |

### Optional Fields / 可选字段

| Field / 字段 | Description / 说明 |
| :--- | :--- |
| `author` | String or `{ name, url }` object; falls back to `Config.yaml` `author`, then `repo` owner. / 字符串或 `{ name, url }` 对象；不填时优先取包内 `Config.yaml` 的 `author`，再回退到 `repo` 的所有者。 |
| `homepage` | Project homepage URL (`https://`). / 项目主页 URL，必须为 `https://`。 |
| `license` | SPDX license identifier (e.g. `MIT`, `Apache-2.0`). / 开源协议标识（如 `MIT`、`Apache-2.0`）。 |

> Do **not** duplicate `name`, `description`, `icon`, `mioclip version`, `options`, or `commands`: the build script extracts them automatically from the verified `Config.yaml` inside `.mioclipextz`.
> ***不需要重复填写** `name`、`description`、`icon`、`mioclip version`、`options`、`commands`：构建脚本会自动从校验通过的 `.mioclipextz` 内 `Config.yaml` 中提取。*

---

## Immutable URL & Security Rules / 不可变链接与安全规则

- **Immutable URLs required / 必须使用不可变下载链接**: e.g. `https://github.com/<owner>/<repo>/releases/download/v1.0.0/MyExt.mioclipextz` or commit-SHA pinned URLs（如锁定版本号或 commit SHA 的直链）.
- **No floating URLs / 严禁浮动链接**: rejected by the validator / validator 会直接拒绝以下格式:
  - `/releases/latest/download/...`
  - `https://raw.githubusercontent.com/<owner>/<repo>/main/...` or `/master/...`
  - `https://github.com/<owner>/<repo>/raw/main/...` or `/master/...`
  - `https://github.com/<owner>/<repo>/blob/...`
- **No `api.github.com` calls / 禁止调用 `api.github.com`**: `.js` / `.mjs` / `.cjs` files inside the archive must not call `api.github.com`; use static or release asset URLs instead（请使用静态直链或 Release 文件链接）.
- **No path traversal / 禁止路径穿越**: ZIP entries must not contain `..`, leading `/`, or Windows drive letters（Zip 条目不得包含 `..`、前导 `/` 或 Windows 盘符）.
- **No bundled platform binary CLIs / 禁止在 `.mioclipextz` 中塞入平台二进制 CLI**: download and verify on demand from GitHub Releases（请按需通过 GitHub Releases 下载并校验）.

---

## Auto-Submit PR on Release / 发版自动提 PR（官方复用 Action）

No custom scripting required: configure a repository secret `MIOCLIP_REGISTRY_TOKEN` (a GitHub PAT with `public_repo` scope) once, then add the workflow below. Every new GitHub Release will automatically compute `sha256` and open/update a manifest PR against `mioclip/mioclip-extensions`.

*无需手写脚本——在你的扩展仓库中只需配置一次 `MIOCLIP_REGISTRY_TOKEN`（GitHub PAT，勾选 `public_repo` 权限，用于自动 fork 并提交 PR），然后添加以下 workflow，以后每次发布 GitHub Release 都会自动计算 SHA-256 并向 `mioclip/mioclip-extensions` 提交/更新清单 PR：*

```yaml
name: Publish to MioClip Store
on:
  release:
    types: [published]

jobs:
  submit:
    runs-on: ubuntu-latest
    steps:
      - uses: mioclip/mioclip-extensions/actions/submit-registry-pr@main
        with:
          identifier: com.example.hello-world
          category: developer
          asset: HelloWorld.mioclipextz
          token: ${{ secrets.MIOCLIP_REGISTRY_TOKEN }}
```

> Optional inputs: `author_name`, `author_url`, `homepage`, `license`, `tag`, `version`, `repo` (see [`actions/submit-registry-pr/action.yml`](../actions/submit-registry-pr/action.yml)). Unchanged versions are skipped automatically without duplicate PRs.
> *可选参数：`author_name`、`author_url`、`homepage`、`license`、`tag`、`version`、`repo`。若清单版本无变化会自动跳过，不会重复提 PR。*
