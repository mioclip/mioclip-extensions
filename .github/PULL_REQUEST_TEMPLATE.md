## 提交类型 / Submission Type

请勾选一种 / Please check one:

- [ ] **方式 A：外部仓库清单 PR（推荐） / Option A: External Repository Manifest PR (Recommended)** — 仅新增/更新 `registry/<identifier>.yaml` / Add or update only `registry/<identifier>.yaml`
- [ ] **方式 B：直接源码 PR / Option B: Direct Source PR** — 新增/更新 `extensions/<Name>.mioclipext/` / Add or update `extensions/<Name>.mioclipext/`

---

## 检查清单 / Checklist

### 通用收录要求 / Inclusion Guidelines
- [ ] 该扩展为**通用型、日常能使用到**的实用扩展（非个人/公司私有流程、一次性脚本、广告引流或低差异重复造轮子） / General-purpose, everyday-useful extension (not personal/company-internal workflows, one-off scripts, spam, or low-differentiation duplicates)

### 方式 A：外部仓库清单 PR / Option A: Manifest PR (`registry/<identifier>.yaml`)
- [ ] 文件名与 `identifier` 一致，且未使用保留前缀 `com.mioclip.extension.` / Filename matches `identifier` and does not use the reserved `com.mioclip.extension.` prefix
- [ ] `downloadUrl` 使用带固定版本号 tag 的不可变 HTTPS `.mioclipextz` 链接（禁止 `/releases/latest/download/`、`main`/`master` 分支直链） / `downloadUrl` is an immutable HTTPS `.mioclipextz` URL pinned to a release tag (no `/releases/latest/download/` or `main`/`master` links)
- [ ] `sha256` 为真实安装包文件的 64 位小写十六进制校验和 / `sha256` is the real 64-char lowercase hex checksum of the archive
- [ ] 安装包内 `Config.yaml` 的 `identifier` 与 `version` 与清单严格一致 / `Config.yaml` `identifier` and `version` inside the archive match the manifest exactly
- [ ] JS 代码未调用 `api.github.com`，安装包内未打包平台二进制 CLI / JS code does not call `api.github.com`, and no platform binary CLIs are bundled in the archive
- [ ] （可选）已在本地运行 `node scripts/validate-registry.mjs` 通过 / (Optional) `node scripts/validate-registry.mjs` passes locally

### 方式 B：直接源码 PR / Option B: Direct Source PR (`extensions/<Name>.mioclipext/`)
- [ ] 目录结构与 `Config.yaml` 字段合法，提供清晰的中英文 `name` / `description` / Valid layout and `Config.yaml` fields with clear English and Chinese `name` / `description`
- [ ] 未在 JS 中调用 `api.github.com`，未提交预编译二进制文件 / No `api.github.com` calls in JS and no precompiled binaries committed
- [ ] 已在本地 MioClip 客户端实测可用 / Tested locally in the MioClip app

## 变更说明 / Notes

<!-- 简要描述扩展功能或本次版本更新内容 / Briefly describe the extension or release changes -->
