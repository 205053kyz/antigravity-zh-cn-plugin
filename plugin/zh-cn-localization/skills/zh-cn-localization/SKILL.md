---
name: zh-cn-localization
description: 管理 Antigravity 简体中文（zh-CN）界面汉化插件：检查状态、微调词条并重建同步。
---

# Antigravity 简体中文（zh-CN）汉化插件

适配 Google Antigravity（Windows，**v2.42.0**）。

- **插件目录**：`~/.gemini/config/plugins/zh-cn-localization/`
- **启停汉化**：在 Antigravity 的 **自定义配置 → 已安装** 中切换 **简体中文汉化 (zh-CN)** 开关即可实时生效。
- **微调词条**：编辑仓库 `locales/zh-CN/overrides.json`，再运行：
  ```powershell
  powershell -ExecutionPolicy Bypass -File ".\install_zh.ps1" -ForceClose -Relaunch
  ```
- **还原英文**：
  ```powershell
  powershell -ExecutionPolicy Bypass -File ".\restore_en.ps1" -ForceClose -Relaunch
  ```
