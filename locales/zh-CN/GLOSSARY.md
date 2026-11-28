# Antigravity 简体中文（zh-CN）专业本地化术语表与规范

## 1. 翻译原则
1. **专业、自然、符合中文开发者习惯**：对标 VS Code 官方简体中文版与 Google 官方开发者工具本地化水准，杜绝机翻腔和生硬直译。
2. **严格区分保留项与翻译项**：
   - **不翻译**：代码片段、标识符、命令/参数、文件路径、URL、MIME、正则、CSS/HTML、内部调试日志/第三方库底层报错、以及下方“保留英文”列表中的专业词汇与品牌名。
   - **全部翻译**：所有面向用户的菜单、按钮、标签、标题、设置项、描述、提示语、占位符、空状态、通知、弹窗、状态文案、快捷键说明、时间/计数模板。
3. **排印与标点**：
   - 中文语句内使用全角中文标点（`，。：？！（）“”……`）。
   - 中英文及数字之间保留一个半角空格（例如：`在 MCP 服务器中启用 3 个工具`），紧邻中文标点时不加空格（例如：`确定要删除“$1”吗？`）。
   - **严格保留原文首尾空格**（例如 `"Error: "` -> `"错误："` 或 `" already exists."` -> `" 已存在。"`，用于内联 JSX 文本拼接）。
   - 保持缩写/按钮精炼（按钮通常 2–6 个汉字，不拖沓）。

## 2. 必须保留英文的专业词汇与品牌名
- **品牌与产品**：`Antigravity`, `Antigravity IDE`, `Google`, `Gemini`, `Gemini Pro`, `Gemini Flash`, `GitHub`, `GitLab`, `Chrome`, `Google Chrome`, `Google Drive`, `Google Cloud`, `Google Chat`, `Google Docs`, `Google Sheets`, `Google Slides`, `Gmail`, `AI Studio`, `Vertex AI`, `VS Code`, `Cider`, `CitC`, `Colab`, `Jupyter`, `Figma`, `Canva`, `Slack`, `Jira`, `Confluence`, `Bitbucket`, `ClickUp`, `Cloudflare`, `Netlify`, `Auth0`, `Databricks`, `Looker`, `Strava`, `OpenSSH`, `Windows`, `macOS`, `Linux`
- **技术缩写与协议**：`AI`, `API`, `CLI`, `SDK`, `IDE`, `MCP`, `WebMCP`, `URL`, `URI`, `SSH`, `WSL`, `HTTP`, `HTTPS`, `OAuth`, `QR`, `PDF`, `JSON`, `JSONC`, `YAML`, `TOML`, `HTML`, `CSS`, `SVG`, `DOM`, `Git`, `PR`, `Diff`, `Token`, `Cron`, `PIN`, `OTP`, `2FA`, `USB`, `HID`, `WebRTC`, `GPU`, `CPU`, `RAM`, `DNS`, `IP`, `TLS`, `SSL`, `VPN`, `PAC`, `UI`, `UX`, `LLM`, `ADC`, `ABFS`
- **保留英文的核心架构词**（可与中文自然搭配）：
  - `Agent` -> `Agent`（`Main Agent` -> `主 Agent`，`Subagent` -> `子 Agent`，`Subagents` -> `子 Agent`）
  - `Worktree` -> `Worktree`（`New Worktree` -> `新建 Worktree`，`Previous Worktrees` -> `历史 Worktree`）
  - `Sidecar` -> `Sidecar`（`Sidecar View` -> `Sidecar 视图`）
  - `Hook` / `Hooks` -> `Hook` / `Hooks`
  - `Swarm` -> `Swarm`
  - `Pull Request` / `Pull Requests` -> `Pull Request`

## 3. 核心术语标准译法（全项目必须严格统一）
| English | 简体中文标准译法 |
| --- | --- |
| New Conversation | 新建对话 |
| Conversation / Conversations | 对话 |
| Untitled Conversation | 未命名对话 |
| Workspace / Workspaces | 工作区 |
| New Workspace | 新建工作区 |
| Project / Projects | 项目 |
| New Project | 新建项目 |
| Automations | 自动化任务 |
| Scheduled / Scheduled Tasks | 定时任务 |
| Background Task / Background Tasks | 后台任务 |
| Customizations | 自定义配置 |
| Plugin / Plugins | 插件 |
| Bundle / Bundles | 插件包 |
| Skill / Skills | 技能 |
| Rule / Rules | 规则 |
| MCP Server / MCP Servers | MCP 服务器 |
| MCP Tools | MCP 工具 |
| MCP App | MCP 应用 |
| Marketplace | 插件市场 |
| Connector / Connectors | 连接器 |
| Artifact / Artifacts | 产物 |
| Side Panel / Side Pane | 侧边面板 |
| Sidebar | 侧边栏 |
| Overview Panel | 概览面板 |
| Side Question / Side Questions | 侧边提问 |
| Thought Process | 思考过程 |
| Thinking / Thinking... | 思考中 / 思考中…… |
| Working | 处理中 |
| Waiting for your approval | 等待您的批准 |
| Needs attention / Needs Input | 需要处理 / 需要输入 |
| Action required | 需要操作 |
| Always Proceed | 始终自动执行 |
| Proceed in Sandbox | 仅在沙箱内自动执行 |
| Request Review | 请求审核 |
| Terminal Sandbox / Sandbox | 终端沙箱 / 沙箱 |
| Sandbox Mode | 沙箱模式 |
| Permissions / Global Permissions / Local Permissions | 权限 / 全局权限 / 本地权限 |
| File Permissions / Network Permissions | 文件权限 / 网络权限 |
| Terminal & Tooling Permissions | 终端与工具权限 |
| Allowlist / Denylist | 允许列表 / 拒绝列表 |
| Inherit Global | 继承全局设置 |
| Allow / Deny / Approve / Decline / Reject | 允许 / 拒绝 / 批准 / 拒绝 / 已拒绝 |
| Proceed | 继续执行 |
| Dismiss | 忽略 |
| Cancel / Confirm / OK / Close / Save / Delete / Remove / Rename / Restore / Reset | 取消 / 确认 / 确定 / 关闭 / 保存 / 删除 / 移除 / 重命名 / 恢复 / 重置 |
| Copy / Copied / Copy Path / Copy Link / Copy Command | 复制 / 已复制 / 复制路径 / 复制链接 / 复制命令 |
| Settings / General / Appearance / Notifications / Account / Developer / Advanced | 设置 / 常规 / 外观 / 通知 / 账号 / 开发者 / 高级 |
| Keybinding / Shortcuts / Keyboard Shortcuts | 快捷键 / 键盘快捷键 |
| Remote Control | 远程控制 |
| Built-in Browser / External Browser | 内置浏览器 / 外部浏览器 |
| Code Search | 代码搜索 |
| Files Changed / Modified Files | 已更改文件 / 已修改文件 |
| Staged Changes / Branch Changes | 已暂存更改 / 分支更改 |
| View Diff / View Stacked Diff / Collapse Diffs | 查看差异 / 查看堆叠差异 / 折叠差异 |
| Commit / Push / Pull / Fork | 提交 / 推送 / 拉取 / 派生 |
| Fork Conversation | 派生对话 |
| Pin / Unpin / Pinned / Auto Pin | 置顶 / 取消置顶 / 已置顶 / 自动置顶 |
| Archive / Archived | 归档 / 已归档 |
| Inbox / Inbox Mode | 收件箱 / 收件箱模式 |
| Context / Context usage | 上下文 / 上下文用量 |
| Model Quota / Model Credits | 模型配额 / 模型额度 |
| Prompt / Last Prompt | 提示词 / 上一条提示词 |
| Queue Message / Queued messages | 加入队列 / 待发送队列 |
| Live chat / Voice / Live transcript | 实时语音对话 / 语音 / 实时转写 |
| Provide Feedback | 提供反馈 |
| Check for Updates / Restart to Update | 检查更新 / 重启以更新 |
| Sign in / Sign out / Authenticate | 登录 / 退出登录 / 身份验证 |
| This Computer / Local / Remote | 本机 / 本地 / 远程 |
| Terminal / Terminals / Split Terminal / Kill Terminal | 终端 / 终端 / 拆分终端 / 终止终端 |
| Telemetry | 遥测数据 |
| Turbo / Turbo mode | 极速 / 极速模式 |
| Zoom In / Zoom Out / Reset Zoom / Actual Size | 放大 / 缩小 / 重置缩放 / 实际大小 |
