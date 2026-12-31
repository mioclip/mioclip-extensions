## 提交类型 / Submission Type

请勾选一种 / Please check one:

- [ ] **方式 A：外部仓库清单 PR（推荐）** — 仅新增/更新 `registry/<identifier>.yaml`
- [ ] **方式 B：直接源码 PR** — 新增/更新 `extensions/<Name>.mioclipext/`

---

## 检查清单 / Checklist

### 通用收录要求 / Inclusion Guidelines
- [ ] 该扩展为**通用型、日常能使用到**的实用扩展（非个人/公司私有流程、一次性脚本、广告引流或低差异重复造轮子）

### 方式 A：外部仓库清单 PR (`registry/<identifier>.yaml`)
- [ ] 文件名与 `identifier` 一致，且未使用保留前缀 `com.mioclip.extension.`
- [ ] `downloadUrl` 使用带固定版本号 tag 的不可变 HTTPS `.mioclipextz` 链接（禁止 `/releases/latest/download/`、`main`/`master` 分支直链）
- [ ] `sha256` 为真实安装包文件的 64 位小写十六进制校验和
- [ ] 安装包内 `Config.yaml` 的 `identifier` 与 `version` 与清单严格一致
- [ ] JS 代码未调用 `api.github.com`，安装包内未打包平台二进制 CLI
- [ ] （可选）已在本地运行 `node scripts/validate-registry.mjs` 通过

### 方式 B：直接源码 PR (`extensions/<Name>.mioclipext/`)
- [ ] 目录结构与 `Config.yaml` 字段合法，提供清晰的中英文 `name` / `description`
- [ ] 未在 JS 中调用 `api.github.com`，未提交预编译二进制文件
- [ ] 已在本地 MioClip 客户端实测可用

## 变更说明 / Notes

<!-- 简要描述扩展功能或本次版本更新内容 / Briefly describe the extension or release changes -->
