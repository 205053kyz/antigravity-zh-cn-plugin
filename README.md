# Antigravity 简体中文汉化插件 (zh-CN)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

面向 **Google Antigravity**（Windows，已适配并实测验证 **v2.43.0**）的简体中文界面汉化插件。以标准插件形式集成至本体，可在 **Plugins（插件）** 界面实时开关切换中/英文。

## 特性

- **实时启停**：显示在 **自定义配置 → 已安装**，拨动开关即可切换简体中文 / 英文。
- **双层汉化**：内置 **6,092 条**精确词条 + **1,263 条**动态模板，覆盖 Hub Web UI 与 16 处 Electron 原生壳层（菜单栏、托盘、更新器、对话框、SSH 弹窗与电脑操作托盘通知），不修改官方 `language_server.exe`。
- **代码与术语保护**：自动跳过代码块、编辑器、Diff、终端、正文、路径与模型/品牌名，保留 `Antigravity`、`Agent`、`MCP`、`SSH`、`Git`、`Worktree` 等专业术语。
- **安全可逆**：安装前自动备份原版 `app.asar` 并做 SHA-256 与 Electron 44 沙箱校验，支持一键还原。

## 安装（Windows / PowerShell）

```powershell
git clone https://github.com/205053kyz/antigravity-zh-cn-plugin.git
cd antigravity-zh-cn-plugin
powershell -ExecutionPolicy Bypass -File ".\install_zh.ps1" -ForceClose -Relaunch
```

> 安装脚本会在本机自动合并词典、构建汉化 `app.asar`、安装标准插件并重启 Antigravity。

## 自定义词条与还原

- **微调翻译**：编辑 `locales/zh-CN/overrides.json` 后重新运行 `install_zh.ps1 -ForceClose -Relaunch`。
- **官方升级说明**：Antigravity 更新会覆盖 `app.asar`，请关注本仓库对应版本更新。
- **一键还原英文**（加 `-RemovePlugin` 可一并移除插件）：

```powershell
powershell -ExecutionPolicy Bypass -File ".\restore_en.ps1" -ForceClose -Relaunch
```

## 目录结构

```text
├── install_zh.ps1               # 一键本地构建与安装
├── restore_en.ps1               # 一键还原原版英文
├── plugin/zh-cn-localization/   # 标准 Antigravity 插件清单、图标与技能
├── locales/zh-CN/               # 合并去重词典、动态模板与用户覆写文件
├── src/                         # 沙箱安全运行时、主进程桥接与壳层补丁
└── scripts/build_asar.js        # 本地 ASAR 构建脚本
```

## 许可

仅包含原创词典、运行时引擎与构建脚本，不含任何官方二进制文件，采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)（SPDX: `LicenseRef-MITNC-1.0`）发布，与 Google 官方无隶属关系。
