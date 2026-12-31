# MioClip Extensions AGENTS.md

## 开发军规
1. **Git 红线**：未经用户明确允许严禁执行 `git commit` / `git push`。
2. **严禁调用 GitHub API（`api.github.com`）**：扩展与工具的 CLI 运行时 / 模型下载、版本更新检测**绝对禁止**请求 `api.github.com`（会触发未鉴权 60 次/小时限流且无法走代理镜像）。必须统一使用静态直链（如 `https://github.com/.../releases/download/<tag>/...`、`.../releases/latest/download/...` 或 `https://mioclip.github.io/...` 静态 JSON 清单），下载 GitHub Release 资源时统一传 `useMirror: true` 交给主程序「关于」的镜像加速路由与保底回源（严禁在扩展 JS 中硬编码第三方镜像前缀）。
3. **CLI 与模型分离分发**：严禁将跨平台二进制 CLI 打包进 `.mioclipextz` 扩展包，统一放在 `tools/` 下通过 GitHub Releases 按需下载；CLI 版本与模型版本在本地 `mioclip.storage`（不要放进 `sync`）独立记录，支持按需单独更新。
4. **截图/临时文件清理**：调用 `mioclip.screen.captureRegion()` 的扩展必须在识别完成或滚动保留少量近期截图后及时清理 `<cacheDir>/screen/` 下的旧文件，避免磁盘堆积。
