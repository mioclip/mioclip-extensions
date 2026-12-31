## Submission Type / 提交类型

Please check one / 请勾选一种:

- [ ] **Option A: External Repository Manifest PR (Recommended) / 方式 A：外部仓库清单 PR（推荐）** — Add or update only `registry/<identifier>.yaml` / 仅新增或更新 `registry/<identifier>.yaml`
- [ ] **Option B: Direct Source PR / 方式 B：直接源码 PR** — Add or update `extensions/<Name>.mioclipext/` / 新增或更新 `extensions/<Name>.mioclipext/`

---

## Checklist / 检查清单

### Inclusion Guidelines / 通用收录要求
- [ ] General-purpose, everyday-useful extension (not personal/company-internal workflows, one-off scripts, spam, or low-differentiation duplicates) / 该扩展为**通用型、日常能使用到**的实用扩展（非个人/公司私有流程、一次性脚本、广告引流或低差异重复造轮子）

### Option A: Manifest PR (`registry/<identifier>.yaml`) / 方式 A：外部仓库清单 PR
- [ ] Filename matches `identifier` and does not use the reserved `com.mioclip.extension.` prefix / 文件名与 `identifier` 一致，且未使用保留前缀 `com.mioclip.extension.`
- [ ] `downloadUrl` is an immutable HTTPS `.mioclipextz` URL pinned to a release tag (no `/releases/latest/download/` or `main`/`master` links) / `downloadUrl` 使用带固定版本号 tag 的不可变 HTTPS `.mioclipextz` 链接（禁止 `/releases/latest/download/`、`main`/`master` 分支直链）
- [ ] `sha256` is the real 64-char lowercase hex checksum of the archive / `sha256` 为真实安装包文件的 64 位小写十六进制校验和
- [ ] `Config.yaml` `identifier` and `version` inside the archive match the manifest exactly / 安装包内 `Config.yaml` 的 `identifier` 与 `version` 与清单严格一致
- [ ] JS code does not call `api.github.com`, and no platform binary CLIs are bundled in the archive / JS 代码未调用 `api.github.com`，安装包内未打包平台二进制 CLI
- [ ] (Optional) `node scripts/validate-registry.mjs` passes locally / （可选）已在本地运行 `node scripts/validate-registry.mjs` 通过

### Option B: Direct Source PR (`extensions/<Name>.mioclipext/`) / 方式 B：直接源码 PR
- [ ] Valid layout and `Config.yaml` fields with clear English and Chinese `name` / `description` / 目录结构与 `Config.yaml` 字段合法，提供清晰的中英文 `name` / `description`
- [ ] No `api.github.com` calls in JS and no precompiled binaries committed / 未在 JS 中调用 `api.github.com`，未提交预编译二进制文件
- [ ] Tested locally in the MioClip app / 已在本地 MioClip 客户端实测可用

## Notes / 变更说明

<!-- Briefly describe the extension or release changes / 简要描述扩展功能或本次版本更新内容 -->
