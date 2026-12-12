# Antigravity 简体中文汉化插件 (zh-CN)

面向 **Google Antigravity** 桌面端（Windows，已完整适配并实测验证 **v2.40.0**）的专业级简体中文（`zh-CN`）界面汉化插件。以标准 Antigravity 插件形式集成至本体，可在 **Plugins（插件）** 页面直接查看、启用与关闭。

---

## 核心特性

- **标准插件化集成，支持实时启停**
  安装后直接显示在 Antigravity 的 **自定义配置 → 已安装（Plugins）** 列表中。拨动插件开关即可在**简体中文 / 原版英文**之间实时切换，无需重装或重启。
- **双层全覆盖汉化（不修改官方签名二进制）**
  - **Hub Web UI 全量汉化**：内置 **5,407 条**精确界面词条 + **1,086 条**全锚定动态正则模板，覆盖侧边栏、新建对话推荐语、全部设置项、命令面板、右上角及右键菜单、模型选择/思考强度与配额/备用配额重置、工作区浏览器与本地 Chrome 标签页、项目邀请与共享团队 Agent、电脑操作（Computer Use）与应用权限确认、话题路由与暂缓提醒（Snooze）、远程 MCP 服务器与权限保存规则、Chrome Cookie 导入、工作区信任受限模式、自动化任务、插件市场（含 85+ 款官方与合作伙伴插件功能简介）、子 Agent / 后台任务 / 产物面板及桌面通知。
  - **Electron 原生壳层汉化**：覆盖原生菜单栏（文件/编辑/查看/窗口/帮助）、系统托盘（含运行中 Agent 计数与电脑操作托盘菜单/系统通知）、更新器、退出确认框、工作区选择对话框、设备选择器、WSL 启动页、IDE 欢迎向导及 SSH 断连/认证弹窗。
  - **完全保留官方 `language_server.exe`**：全程不修改任何官方签名服务端可执行文件。
- **严格保护代码、对话内容与专业英文术语**
  - 自动跳过代码块、编辑器与 Diff、终端输出、聊天正文与产物内容、文件路径、模型名称及图标字体元素，绝不破坏代码或对话数据。
  - 遵循专业中文开发者术语表（[GLOSSARY.md](locales/zh-CN/GLOSSARY.md)），保留 `Antigravity`、`Agent`、`MCP`、`SSH`、`WSL`、`Git`、`Worktree`、`Sidecar`、`Token`、品牌名与模型名等必须为英文的专业词汇。
- **Electron 44 沙箱安全 + 零闪烁渲染**
  - 通过非沙箱主进程桥接同步下发词典，渲染进程采用纯浏览器 JS 微任务批处理与 React 协调安全的就地文本更新，兼顾零闪烁与高稳定性，并针对中文界面优化系统无衬线字体栈。
- **完整适配 v2.40.0，支持安全备份与无损还原**
  - 已在 **Antigravity v2.40.0** 上完整适配并实测验证；安装时自动按版本号备份原版 `app.asar` 并执行 SHA-256 校验，随时支持一键还原原版英文界面。

---

## 系统要求

- Windows 10 / 11
- 已安装 **Google Antigravity**（当前完整适配 **v2.40.0**）
- PowerShell 5.1 或 PowerShell 7（Windows 自带）

---

## 快速开始

### 1. 克隆仓库

```powershell
git clone https://github.com/205053kyz/antigravity-zh-cn-plugin.git
cd antigravity-zh-cn-plugin
```

### 2. 一键安装并启动

在 PowerShell 中执行（`-ForceClose` 会先关闭正在运行的 Antigravity 以解除 `app.asar` 文件占用，`-Relaunch` 会在安装校验完成后自动重启）：

```powershell
powershell -ExecutionPolicy Bypass -File ".\install_zh.ps1" -ForceClose -Relaunch
```

安装脚本会自动完成以下步骤：
1. 检测本机已安装的 Antigravity 版本并自动备份原版 `app.asar` 至本地 `backup/`；
2. 基于本机原版 `app.asar` 在本地构建并通过 V8 语法与沙箱合规校验；
3. 将标准插件安装到 `%USERPROFILE%\.gemini\config\plugins\zh-cn-localization\`；
4. 部署并通过 SHA-256 哈希校验后重启 Antigravity。

---

## 使用与管理

- **随时切换中 / 英文**：打开 Antigravity → **自定义配置 → 已安装** → 找到 **简体中文汉化 (zh-CN)**，切换开关即可即时在简体中文与英文间切换。
- **关于 Antigravity 官方升级**：官方更新会覆盖 `resources\app.asar`。若为小版本更新且壳层结构未发生变化，可尝试重新运行一次 `install_zh.ps1 -ForceClose -Relaunch` 重新注入；若涉及新增界面文案或大版本结构重构，请关注本仓库后续版本更新。
- **自定义或微调翻译词条**：
  1. 编辑 `locales/zh-CN/overrides.json`（最高优先级）或 `locales/zh-CN/templates_qa.json`；
  2. 运行 `install_zh.ps1 -ForceClose -Relaunch` 重新构建并同步（若仅微调词典，同步 `zh_cn_bundle.json` 至插件目录后在 Antigravity 内按 `Ctrl+R` 即可热加载）。

---

## 一键还原原版英文界面

```powershell
powershell -ExecutionPolicy Bypass -File ".\restore_en.ps1" -ForceClose -Relaunch
```

如需同时移除插件目录，附加 `-RemovePlugin` 参数即可：

```powershell
powershell -ExecutionPolicy Bypass -File ".\restore_en.ps1" -ForceClose -Relaunch -RemovePlugin
```

---

## 目录结构

```text
├── install_zh.ps1                 # 一键安装与本地构建脚本
├── restore_en.ps1                 # 一键还原原版英文界面脚本
├── plugin/zh-cn-localization/     # 标准 Antigravity 插件本体（清单、图标、管理技能与合并词典）
├── locales/zh-CN/                 # 术语表 GLOSSARY.md、分片词典、高频覆写与动态正则模板
├── src/                           # 沙箱安全运行时引擎、主进程插件桥接、Electron 壳层补丁器
└── scripts/                       # 本地 ASAR 构建脚本与端到端校验脚本
```

---

## 许可与免责声明

- 本仓库仅包含原创汉化词典、术语表、运行时本地化引擎与自动化构建脚本，**不包含任何 Google Antigravity 官方二进制文件或源码**，遵循 [MIT License](LICENSE) 开源。
- 本项目为社区非官方本地化插件，与 Google 官方无隶属关系。
