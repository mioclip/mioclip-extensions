# External Extension Registry (`registry/`)

MioClip supports a **winget-style manifest PR workflow** for third-party extensions: you keep your source code, issues, and releases in **your own GitHub repository**, and only submit a small YAML manifest PR here whenever you publish a new version.

MioClip 支持类似 **winget 的清单 PR 模式**：第三方开发者无需把扩展源码搬进本仓库，只需把扩展托管在**自己的仓库**里，每次发版时向本目录提交一个十几行的 YAML 清单 PR 即可。审核通过并合并后，扩展会自动同步到官网与 MioClip 官方扩展商店。

---

## 快速开始 / Quick Start

1. 在你自己的仓库打包扩展为 `.mioclipextz`（标准 Zip 包，根目录直接包含 `Config.yaml`，或顶层为单个 `<Name>.mioclipext/Config.yaml` 目录）。
2. 发布一个带固定版本号 tag 的 GitHub Release（例如 `v1.0.0`），上传 `MyExt.mioclipextz`。
3. 计算安装包 SHA-256：
   - **Windows (PowerShell)**: `(Get-FileHash .\MyExt.mioclipextz -Algorithm SHA256).Hash.ToLower()`
   - **macOS**: `shasum -a 256 MyExt.mioclipextz`
   - **Linux**: `sha256sum MyExt.mioclipextz`
4. 在本目录复制 [`_template.yaml`](./_template.yaml) 并重命名为 `registry/<identifier>.yaml`（文件名必须与 `identifier` 完全一致）：

```yaml
identifier: com.example.hello-world
version: "1.0.0"
category: developer
repo: https://github.com/example/mioclip-hello-world
downloadUrl: https://github.com/example/mioclip-hello-world/releases/download/v1.0.0/HelloWorld.mioclipextz
sha256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
# 以下字段可选（不填时自动从包内 Config.yaml 或 repo URL 推断）：
# author:
#   name: Example Author
#   url: https://github.com/example
# homepage: https://example.com/hello-world
# license: MIT
```

5. 本地校验（可选）：

```bash
node scripts/validate-registry.mjs
```

6. 提交 Pull Request。GitHub Actions 会自动下载校验安装包、核对 `sha256`、检查压缩包内 `Config.yaml` 与清单一致，绿灯后由维护者审核合并。

---

## 字段规范 / Manifest Schema

### 必填字段 / Required Fields

| 字段 / Field | 规则 / Rule |
| :--- | :--- |
| `identifier` | 反向域名，至少 3 段（`^[a-z0-9-]+(\.[a-z0-9-]+){2,}$`）；**不能**以 `com.mioclip.extension.` 开头（官方保留前缀）；不能与官方或已有外部扩展重复。 |
| `version` | 标准 SemVer（如 `"1.0.0"` 或 `"1.2.0-beta.1"`），必须与包内 `Config.yaml` 的 `version` 完全一致。 |
| `category` | 必须是以下之一：`translation` \| `search_ai` \| `text_tools` \| `developer` \| `shopping`。 |
| `repo` | 扩展源码仓库地址，必须为 `https://`（不含用户名/密码或 `#fragment`）。 |
| `downloadUrl` | `.mioclipextz` 安装包**不可变** `https://` 直链。 |
| `sha256` | 安装包文件的 64 位小写十六进制 SHA-256 校验和。 |

### 可选字段 / Optional Fields

| 字段 / Field | 说明 / Description |
| :--- | :--- |
| `author` | 字符串或 `{ name, url }` 对象；不填时优先取包内 `Config.yaml` 的 `author`，再回退到 `repo` 的所有者。 |
| `homepage` | 项目主页 URL，必须为 `https://`。 |
| `license` | 开源协议标识（如 `MIT`、`Apache-2.0`）。 |

> **不需要重复填写** `name`、`description`、`icon`、`mioclip version`、`options`、`commands`：构建脚本会自动从校验通过的 `.mioclipextz` 内 `Config.yaml` 中提取。

---

## 不可变链接与安全规则 / Immutable URL & Security Rules

- **必须使用不可变下载链接**：例如 `https://github.com/<owner>/<repo>/releases/download/v1.0.0/MyExt.mioclipextz` 或锁定 commit SHA 的直链。
- **严禁浮动链接**：validator 会直接拒绝以下格式：
  - `/releases/latest/download/...`
  - `https://raw.githubusercontent.com/<owner>/<repo>/main/...` 或 `/master/...`
  - `https://github.com/<owner>/<repo>/raw/main/...` 或 `/master/...`
  - `https://github.com/<owner>/<repo>/blob/...`
- **禁止调用 `api.github.com`**：压缩包内的 `.js` / `.mjs` / `.cjs` 文件不得请求 `api.github.com`（请使用静态直链或 Release 文件链接）。
- **禁止路径穿越**：Zip 条目不得包含 `..`、前导 `/` 或 Windows 盘符。
- **禁止在 `.mioclipextz` 中塞入平台二进制 CLI**：请按需通过 GitHub Releases 下载并校验。

---

## 发版自动提 PR 示例 / Optional GitHub Actions Bump Workflow

你可以在自己的扩展仓库里放一个 workflow，每次推送 `v*` tag 发布 Release 后自动计算 `sha256` 并向 `mioclip/mioclip-extensions` 提交版本更新 PR（需配置一个拥有 fork `public_repo` 权限的 `REGISTRY_PR_TOKEN` Secret）：

```yaml
name: Bump MioClip Registry
on:
  release:
    types: [published]

jobs:
  bump:
    runs-on: ubuntu-latest
    steps:
      - name: Download release asset and compute SHA256
        env:
          TAG: ${{ github.event.release.tag_name }}
          REPO: ${{ github.repository }}
          ASSET: MyExt.mioclipextz
          ID: com.example.hello-world
          CATEGORY: developer
        run: |
          URL="https://github.com/${REPO}/releases/download/${TAG}/${ASSET}"
          curl -fsSL "$URL" -o "$ASSET"
          SHA=$(sha256sum "$ASSET" | awk '{print $1}')
          VER="${TAG#v}"
          cat > manifest.yaml <<EOF
          identifier: ${ID}
          version: "${VER}"
          category: ${CATEGORY}
          repo: https://github.com/${REPO}
          downloadUrl: ${URL}
          sha256: "${SHA}"
          EOF
          cat manifest.yaml
```

将生成的 `manifest.yaml` 提交为你 fork 中 `mioclip/mioclip-extensions` 的 `registry/<identifier>.yaml` 并创建 PR 即可。
