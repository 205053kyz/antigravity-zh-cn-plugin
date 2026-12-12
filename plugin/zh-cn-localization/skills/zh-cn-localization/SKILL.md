---
name: zh-cn-localization
description: 管理 Antigravity 简体中文（zh-CN）界面汉化插件：检查汉化状态、添加或微调翻译词条、重新构建并同步插件词典包。
---

# Antigravity 简体中文（zh-CN）汉化插件

本插件为 Google Antigravity（Windows，完整适配 v2.40.0）提供专业级简体中文界面本地化，并在 Antigravity 的 **Plugins（插件）** 界面中直接显示与管理。

## 文件位置

- **已安装插件目录**：`~/.gemini/config/plugins/zh-cn-localization/`
- **运行时词典包**：`~/.gemini/config/plugins/zh-cn-localization/locales/zh_cn_bundle.json`
- **源码仓库目录**：克隆本仓库后的根目录（包含 `locales/zh-CN/`、`src/`、`scripts/`、`install_zh.ps1`、`restore_en.ps1`）

## 常用操作

### 1. 启用 / 禁用汉化
直接在 Antigravity 的 **自定义配置 → 已安装（Plugins）** 页面切换 **简体中文汉化 (zh-CN)** 的开关即可实时启停简体中文界面，无需卸载或重启。

### 2. 新增或修改翻译词条
1. 在仓库根目录编辑 `locales/zh-CN/overrides.json`（最高优先级）或 `locales/zh-CN/templates_qa.json`。
2. 重新运行安装脚本构建并同步：
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\install_zh.ps1" -ForceClose -Relaunch
   ```
   若仅修改词典内容，将生成的 `plugin/zh-cn-localization/locales/zh_cn_bundle.json` 覆盖到 `~/.gemini/config/plugins/zh-cn-localization/locales/` 后在 Antigravity 内按 `Ctrl+R` 即可热加载生效。

### 3. 还原原版英文界面
```powershell
powershell -ExecutionPolicy Bypass -File ".\restore_en.ps1" -ForceClose -Relaunch
```
