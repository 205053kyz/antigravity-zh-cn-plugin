'use strict';
/**
 * Applies verified, deterministic Simplified Chinese (zh-CN) localization patches
 * to Electron shell files in a build copy of app.asar (never modifies extracted_asar).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function replaceExact(content, target, replacement, fileLabel) {
  if (!content.includes(target)) {
    throw new Error(`[patch_electron_shell] Target not found in ${fileLabel}:\n${target.slice(0, 140)}`);
  }
  return content.replace(target, replacement);
}

function patchFile(buildDistDir, relPath, patchFn) {
  const fullPath = path.join(buildDistDir, relPath);
  const orig = fs.readFileSync(fullPath, 'utf8');
  const next = patchFn(orig, relPath);
  // Syntax-verify with V8 vm.Script before writing!
  new vm.Script(next, { filename: relPath });
  fs.writeFileSync(fullPath, next, 'utf8');
  return relPath;
}

function patchElectronShell(buildDistDir) {
  const patched = [];

  // 1. dist/tray.js (supports both v2.39.0+ formatRunningAgentsLabel helper and legacy inline assignment)
  patched.push(patchFile(buildDistDir, 'tray.js', (s, f) => {
    const v239Target = `function formatRunningAgentsLabel(count) {
    return ((count > 0 ? \`\${count}\` : 'No') +
        ' agent' +
        (count === 1 ? '' : 's') +
        ' running');
}`;
    if (s.includes(v239Target)) {
      return replaceExact(
        s,
        v239Target,
        `function formatRunningAgentsLabel(count) {
    return count > 0
        ? \`\${count} 个 Agent 运行中\`
        : '当前无运行中的 Agent';
}`,
        f
      );
    }
    return replaceExact(
      s,
      `            countItem.label =
                (count > 0 ? \`\${count}\` : 'No') +
                    ' agent' +
                    (count === 1 ? '' : 's') +
                    ' running';`,
      `            countItem.label =
                count > 0
                    ? \`\${count} 个 Agent 运行中\`
                    : '当前无运行中的 Agent';`,
      f
    );
  }));

  // 2. dist/updater.js
  patched.push(patchFile(buildDistDir, 'updater.js', (s, f) => {
    s = replaceExact(
      s,
      `    MenuUpdateStep["CheckForUpdates"] = "Check for Updates";
    MenuUpdateStep["CheckingForUpdates"] = "Checking for Updates...";
    MenuUpdateStep["DownloadingUpdate"] = "Downloading Update...";
    MenuUpdateStep["RestartToUpdate"] = "Restart to Update";`,
      `    MenuUpdateStep["CheckForUpdates"] = "检查更新";
    MenuUpdateStep["CheckingForUpdates"] = "正在检查更新……";
    MenuUpdateStep["DownloadingUpdate"] = "正在下载更新……";
    MenuUpdateStep["RestartToUpdate"] = "重启以更新";`,
      f
    );
    s = replaceExact(
      s,
      `            const options = {
                type: 'info',
                title: 'Check for Updates',
                message: 'No updates available',
                buttons: ['OK'],
            };`,
      `            const options = {
                type: 'info',
                title: '检查更新',
                message: '当前已是最新版本',
                buttons: ['确定'],
            };`,
      f
    );
    return s;
  }));

  // 3. dist/menu.js — localize custom menu items AND translate built-in Electron default menus to zh-CN
  patched.push(patchFile(buildDistDir, 'menu.js', (s, f) => {
    s = replaceExact(
      s,
      `                label: item.label || 'Actual Size',`,
      `                label: '实际大小',`,
      f
    );
    s = replaceExact(
      s,
      `                label: item.label || 'Zoom In',`,
      `                label: '放大',`,
      f
    );
    s = replaceExact(
      s,
      `                label: 'Zoom In',`,
      `                label: '放大',`,
      f
    );
    s = replaceExact(
      s,
      `                label: item.label || 'Zoom Out',`,
      `                label: '缩小',`,
      f
    );
    s = replaceExact(
      s,
      `        label: 'New Window',`,
      `        label: '新建窗口',`,
      f
    );
    s = replaceExact(
      s,
      `        label: 'Docs',`,
      `        label: '帮助文档',`,
      f
    );
    s = replaceExact(
      s,
      `    return { label: 'Connect to WSL', submenu };`,
      `    return { label: '连接到 WSL', submenu };`,
      f
    );
    s = replaceExact(
      s,
      `    return { label: 'Reopen Locally', click: () => relaunchWithWslDistro('') };`,
      `    return { label: '在本地重新打开', click: () => relaunchWithWslDistro('') };`,
      f
    );
    // Translate default Electron menu bar labels cleanly right before Menu.setApplicationMenu(menu)
    s = replaceExact(
      s,
      `    // Re-apply the menu so the change takes effect.
    electron_1.Menu.setApplicationMenu(menu);`,
      `    // Localize default Electron application menu labels to Simplified Chinese (zh-CN).
    const zhMenuLabels = {
        'File': '文件', 'Edit': '编辑', 'View': '查看', 'Window': '窗口', 'Help': '帮助',
        'Undo': '撤销', 'Redo': '重做', 'Cut': '剪切', 'Copy': '复制', 'Paste': '粘贴',
        'Paste and Match Style': '粘贴并匹配样式', 'Delete': '删除', 'Select All': '全选',
        'Reload': '重新加载', 'Force Reload': '强制重新加载', 'Toggle Developer Tools': '切换开发者工具',
        'Actual Size': '实际大小', 'Zoom In': '放大', 'Zoom Out': '缩小',
        'Toggle Full Screen': '切换全屏', 'Minimize': '最小化', 'Zoom': '缩放',
        'Close': '关闭', 'Close Window': '关闭窗口', 'Quit': '退出', 'Exit': '退出',
        'Learn More': '了解更多', 'Services': '服务', 'Hide': '隐藏', 'Hide Others': '隐藏其他',
        'Show All': '全部显示', 'Bring All to Front': '前置全部窗口', 'Speech': '语音',
        'Start Speaking': '开始朗读', 'Stop Speaking': '停止朗读'
    };
    const localizeMenuTree = (m) => {
        if (!m || !Array.isArray(m.items)) return;
        for (const it of m.items) {
            if (it && typeof it.label === 'string') {
                const clean = it.label.replace(/&/g, '');
                if (zhMenuLabels[clean]) it.label = zhMenuLabels[clean];
            }
            if (it && it.submenu) localizeMenuTree(it.submenu);
        }
    };
    localizeMenuTree(menu);
    // Re-apply the menu so the change takes effect.
    electron_1.Menu.setApplicationMenu(menu);`,
      f
    );
    // Ensure addItemToSubmenu still matches 'File'/'Help' after top-level menu labels are translated!
    s = replaceExact(
      s,
      `function addItemToSubmenu(appMenu, submenuLabel, position, item) {
    const submenuItem = appMenu.items.find((item) => item.label === submenuLabel);`,
      `function addItemToSubmenu(appMenu, submenuLabel, position, item) {
    const zhAlias = { File: '文件', Edit: '编辑', View: '查看', Window: '窗口', Help: '帮助' };
    const submenuItem = appMenu.items.find((item) => item.label === submenuLabel || item.label === zhAlias[submenuLabel]);`,
      f
    );
    return s;
  }));

  // 4. dist/main.js
  patched.push(patchFile(buildDistDir, 'main.js', (s, f) => {
    s = replaceExact(
      s,
      `const msg = \`language_server binary not found at:\\n\${languageServer_1.LS_BINARY}\\n\\nPlease build set a valid location.\`;`,
      `const msg = \`未找到 language_server 可执行文件：\\n\${languageServer_1.LS_BINARY}\\n\\n请检查安装路径是否完整。\`;`,
      f
    );
    s = replaceExact(s, `showErrorBox('Binary not found', msg)`, `showErrorBox('未找到可执行文件', msg)`, f);
    s = replaceExact(
      s,
      `                title: 'WSL distro not found',
                message: \`The WSL distro "\${WSL_DISTRO}" is no longer installed.\`,
                detail: 'Antigravity opened on Windows instead.',`,
      `                title: '未找到 WSL 发行版',
                message: \`WSL 发行版“\${WSL_DISTRO}”已卸载或不存在。\`,
                detail: 'Antigravity 已改为在 Windows 本地环境中打开。',`,
      f
    );
    s = replaceExact(
      s,
      `const msg = \`Failed to install the server into WSL distro "\${WSL_DISTRO}":\\n\${err.message}\`;`,
      `const msg = \`无法将服务端安装到 WSL 发行版“\${WSL_DISTRO}”：\\n\${err.message}\`;`,
      f
    );
    s = replaceExact(s, `showErrorBox('WSL setup failed', msg)`, `showErrorBox('WSL 配置失败', msg)`, f);
    s = replaceExact(s, `showErrorBox('Startup failed', msg)`, `showErrorBox('启动失败', msg)`, f);
    s = replaceExact(s, `                    label: 'New Window',`, `                    label: '新建窗口',`, f);
    s = replaceExact(s, `                label: 'No agents running',`, `                label: '当前无运行中的 Agent',`, f);
    s = replaceExact(s, `                label: \`Open \${electron_1.app.getName()}\`,`, `                label: \`打开 \${electron_1.app.getName()}\`,`, f);
    s = replaceExact(s, `                label: 'Quit',`, `                label: '退出',`, f);
    s = replaceExact(
      s,
      `    const options = {
        type: 'question',
        buttons: ['Cancel', 'Quit'],
        defaultId: 1,
        cancelId: 0,
        title: 'Confirm Quit',
        message: 'Are you sure you want to quit?',
        detail: 'There may be agents or background tasks running.',
    };`,
      `    const options = {
        type: 'question',
        buttons: ['取消', '退出'],
        defaultId: 1,
        cancelId: 0,
        title: '确认退出',
        message: '确定要退出 Antigravity 吗？',
        detail: '当前可能有正在运行的 Agent 或后台任务。',
    };`,
      f
    );
    return s;
  }));

  // 5. dist/ipcHandlers.js — dialog localization + unsandboxed main-process zh-CN plugin bridge
  patched.push(patchFile(buildDistDir, 'ipcHandlers.js', (s, f) => {
    s = replaceExact(
      s,
      `const remoteWindowSecurity_1 = require("./remote/remoteWindowSecurity");`,
      `const remoteWindowSecurity_1 = require("./remote/remoteWindowSecurity");
let __agyZhBridgeMain = null;
try {
    __agyZhBridgeMain = require("./i18n/zh_bridge_main");
    if (__agyZhBridgeMain && typeof __agyZhBridgeMain.registerZhLocalizationBridge === "function") {
        __agyZhBridgeMain.registerZhLocalizationBridge(utils_1);
    }
} catch (err) {
    console.warn("[AGY-ZH] Main bridge init failed:", err && err.message);
}`,
      f
    );
    s = replaceExact(
      s,
      `            const menu = electron_1.Menu.buildFromTemplate(template);`,
      `            if (__agyZhBridgeMain && typeof __agyZhBridgeMain.localizeContextMenuTemplate === "function") {
                __agyZhBridgeMain.localizeContextMenuTemplate(template);
            }
            const menu = electron_1.Menu.buildFromTemplate(template);`,
      f
    );
    s = replaceExact(s, `showErrorBox('Cannot open folder', t.error)`, `showErrorBox('无法打开文件夹', t.error)`, f);
    s = replaceExact(s, `message: 'Folder is on the Windows filesystem',`, `message: '该文件夹位于 Windows 文件系统中',`, f);
    s = replaceExact(s, `title: 'Open workspace',`, `title: '打开工作区',`, f);
    s = replaceExact(s, `title: 'Open workspaces',`, `title: '打开多个工作区',`, f);
    s = replaceExact(s, `title: 'Select Download Folder',`, `title: '选择下载文件夹',`, f);
    return s;
  }));

  // 6. dist/deviceChooser.js
  patched.push(patchFile(buildDistDir, 'deviceChooser.js', (s, f) => {
    s = replaceExact(
      s,
      `const KIND_NOUNS = {
    hid: 'HID device',
    usb: 'USB device',
    serial: 'serial port',
};`,
      `const KIND_NOUNS = {
    hid: 'HID 设备',
    usb: 'USB 设备',
    serial: '串口设备',
};`,
      f
    );
    s = replaceExact(s, `|| 'Unknown device'`, `|| '未知设备'`, f);
    s = replaceExact(s, `?? 'Unknown device'`, `?? '未知设备'`, f);
    s = replaceExact(
      s,
      `                        title: 'Connect a device',
                        message: \`\${origin} wants to connect to a \${KIND_NOUNS[kind]}\`,
                        detail: cancelId
                            ? 'Select a device:'
                            : 'No compatible devices found.',
                        buttons: [...snapshot.map(({ label }) => label), 'Cancel'],`,
      `                        title: '连接设备',
                        message: \`\${origin} 请求连接\${KIND_NOUNS[kind]}\`,
                        detail: cancelId
                            ? '请选择要连接的设备：'
                            : '未找到兼容设备。',
                        buttons: [...snapshot.map(({ label }) => label), '取消'],`,
      f
    );
    return s;
  }));

  // 7. dist/provisionSplash.js
  patched.push(patchFile(buildDistDir, 'provisionSplash.js', (s, f) => {
    s = replaceExact(
      s,
      `font: 500 13px system-ui, sans-serif;`,
      `font: 500 13px "Segoe UI", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif;`,
      f
    );
    s = replaceExact(
      s,
      `<div>Setting up WSL: \${escapeHtml(distro)}</div>`,
      `<div>正在配置 WSL：\${escapeHtml(distro)}</div>`,
      f
    );
    return s;
  }));

  // 8. dist/ideInstall/wizardHtml.js
  patched.push(patchFile(buildDistDir, 'ideInstall/wizardHtml.js', (s, f) => {
    s = replaceExact(s, `<html lang="en">`, `<html lang="zh-CN">`, f);
    s = replaceExact(s, `<title>Welcome to Antigravity</title>`, `<title>欢迎使用 Antigravity</title>`, f);
    s = replaceExact(
      s,
      `font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;`,
      `font-family: 'Inter', 'Segoe UI', 'Microsoft YaHei UI', 'PingFang SC', -apple-system, sans-serif;`,
      f
    );
    s = replaceExact(s, `Setting up…`, `正在初始化……`, f);
    s = replaceExact(s, `<h1>Welcome to the new Antigravity!</h1>`, `<h1>欢迎使用全新 Antigravity！</h1>`, f);
    s = replaceExact(
      s,
      `<p>Antigravity has been redesigned to put agents first with new capabilities. If you'd still like a code editor, you can download it as a separate app named <b>Antigravity IDE</b>.</p>`,
      `<p>Antigravity 已全面焕新，以 Agent 为核心带来更强大的智能协作体验。如果您仍需要独立的代码编辑器，可一并下载 <b>Antigravity IDE</b>。</p>`,
      f
    );
    s = replaceExact(s, `<span>Download the Antigravity IDE</span>`, `<span>同时下载 Antigravity IDE</span>`, f);
    s = replaceExact(s, `Explore the new Antigravity`, `开始体验全新 Antigravity`, f);
    return s;
  }));

  // 9. dist/remote/disconnectedPage.js (supports both v2.40.0+ BODY_BUTTON_LABELS and legacy BUTTON_LABELS)
  patched.push(patchFile(buildDistDir, 'remote/disconnectedPage.js', (s, f) => {
    const v240Labels = `const BODY_BUTTON_LABELS = {
    reconnect: 'Reconnect',
    stop: 'Stop Server',
    close: 'Close',
};`;
    if (s.includes(v240Labels)) {
      s = replaceExact(
        s,
        v240Labels,
        `const BODY_BUTTON_LABELS = {
    reconnect: '重新连接',
    stop: '停止服务器',
    close: '关闭',
};`,
        f
      );
    } else {
      s = replaceExact(
        s,
        `const BUTTON_LABELS = {
    reconnect: 'Reconnect',
    stop: 'Stop Server',
    close: 'Close',
};`,
        `const BUTTON_LABELS = {
    reconnect: '重新连接',
    stop: '停止服务器',
    close: '关闭',
};`,
        f
      );
    }
    s = replaceExact(
      s,
      `    const title = restarting
        ? 'Restarting…'
        : connecting
            ? 'Reconnecting…'
            : 'Disconnected';
    const heading = restarting
        ? \`Restarting the Antigravity server on \${host}…\`
        : connecting
            ? \`Reconnecting to \${host}…\`
            : \`Disconnected from \${host}\`;`,
      `    const title = restarting
        ? '正在重启……'
        : connecting
            ? '正在重新连接……'
            : '连接已断开';
    const heading = restarting
        ? \`正在重启 \${host} 上的 Antigravity 服务器……\`
        : connecting
            ? \`正在重新连接到 \${host}……\`
            : \`与 \${host} 的连接已断开\`;`,
      f
    );
    s = replaceExact(
      s,
      `    const body = restarting
        ? 'This window opens it again once it has started.'
        : connecting
            ? page.serverStopped
                ? \`Its server on \${host} stopped, and its agents with it.\`
                : \`Agents keep running on \${host}.\`
            : page.serverStopped
                ? \`Its agents on \${host} stopped with it.\`
                : \`Agents keep running on \${host} unless its server stopped.\`;`,
      `    const body = restarting
        ? '服务器启动完成后，此窗口将自动重新打开。'
        : connecting
            ? page.serverStopped
                ? \`\${host} 上的服务器已停止，运行中的 Agent 也随之停止。\`
                : \`Agent 仍在 \${host} 上继续运行。\`
            : page.serverStopped
                ? \`\${host} 上的 Agent 已随之停止。\`
                : \`除非服务器停止，否则 Agent 将继续在 \${host} 上运行。\`;`,
      f
    );
    s = replaceExact(s, `<html lang="en">`, `<html lang="zh-CN">`, f);
    s = replaceExact(
      s,
      `font: 14px system-ui, -apple-system, 'Segoe UI', sans-serif;`,
      `font: 14px 'Segoe UI', 'Microsoft YaHei UI', 'PingFang SC', system-ui, sans-serif;`,
      f
    );
    return s;
  }));

  // 10. dist/remote/sshPrompts.js
  patched.push(patchFile(buildDistDir, 'remote/sshPrompts.js', (s, f) => {
    s = replaceExact(s, `const TOUCH_TITLE = 'Touch your security key';`, `const TOUCH_TITLE = '请轻触您的安全密钥';`, f);
    s = replaceExact(s, `['Password', who]`, `['密码', who]`, f);
    s = replaceExact(s, `['Current password', who]`, `['当前密码', who]`, f);
    s = replaceExact(s, `['New password', who]`, `['新密码', who]`, f);
    s = replaceExact(s, `['Confirm new password', who]`, `['确认新密码', who]`, f);
    s = replaceExact(s, `['Passphrase', baseName(key)]`, `['密钥口令', baseName(key)]`, f);
    s = replaceExact(s, `\`Trust \${hostName(host.split(' (')[0])}?\``, `\`信任主机 \${hostName(host.split(' (')[0])} 吗？\``, f);
    s = replaceExact(s, `\`Connect to \${hostName(host)} anyway?\``, `\`仍要连接到 \${hostName(host)} 吗？\``, f);
    s = replaceExact(s, `return 'Accept updated host keys?';`, `return '接受已更新的主机密钥吗？';`, f);
    s = replaceExact(s, `\`Add \${baseName(key.split(' (')[0])} to ssh-agent?\``, `\`将 \${baseName(key.split(' (')[0])} 添加到 ssh-agent 吗？\``, f);
    s = replaceExact(s, `return \`Question from \${who}\`;`, `return \`来自 \${who} 的确认请求\`;`, f);
    s = replaceExact(s, `return \`Verification code for \${who}\`;`, `return \`输入 \${who} 的验证码\`;`, f);
    s = replaceExact(s, `return \`Password for \${who}\`;`, `return \`输入 \${who} 的密码\`;`, f);
    s = replaceExact(s, `return /\\bpin\\b/i.test(text) ? \`PIN for \${who}\` : \`Sign in to \${who}\`;`, `return /\\bpin\\b/i.test(text) ? \`输入 \${who} 的 PIN 码\` : \`登录到 \${who}\`;`, f);
    s = replaceExact(s, `\`\${asked[0]} for \${hostPromptsMarked ? asked[1] : label}\``, `\`\${hostPromptsMarked ? asked[1] : label} 的\${asked[0]}\``, f);
    s = replaceExact(s, `const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";`, `const FONT = "'Segoe UI', 'Microsoft YaHei UI', 'PingFang SC', system-ui, sans-serif";`, f);
    s = replaceExact(s, `<html lang="en"`, `<html lang="zh-CN"`, f);
    s = replaceExact(s, `<p class="context">Connecting to <span id="label"></span></p>`, `<p class="context">正在连接到 <span id="label"></span></p>`, f);
    s = replaceExact(s, `Asked again: your last answer may not have worked.`, `再次提示：您上次输入的内容可能无效。`, f);
    s = replaceExact(s, `That's too long.`, `输入内容过长。`, f);
    s = replaceExact(s, `<button id="cancel" class="secondary">Cancel</button><button id="continue" class="primary">Continue</button>`, `<button id="cancel" class="secondary">取消</button><button id="continue" class="primary">继续</button>`, f);
    s = replaceExact(s, `buttons: confirm ? ['Yes', 'No'] : ['Cancel'],`, `buttons: confirm ? ['是', '否'] : ['取消'],`, f);
    return s;
  }));

  // 11. dist/remote/sshErrorText.js
  patched.push(patchFile(buildDistDir, 'remote/sshErrorText.js', (s, f) => {
    s = replaceExact(s, `return \`Error code: \${err.code}\\nLogs: \${logPath()}\`;`, `return \`错误代码：\${err.code}\\n日志路径：\${logPath()}\`;`, f);
    s = replaceExact(s, `\`\${label} reported: \${text}\``, `\`\${label} 返回错误：\${text}\``, f);
    s = replaceExact(s, `'The connection was closed before it finished.'`, `'连接在完成前已关闭。'`, f);
    s = replaceExact(s, `\`Windows SSH hosts aren't supported yet. \${sshArgs_1.LINUX_HOST_NEEDED}\``, `\`暂不支持 Windows SSH 主机。\${sshArgs_1.LINUX_HOST_NEEDED}\``, f);
    s = replaceExact(s, `\`\${text}\\nLogs: \${logPath()}\``, `\`\${text}\\n日志路径：\${logPath()}\``, f);
    return s;
  }));

  // 12. dist/remote/sshArgs.js
  patched.push(patchFile(buildDistDir, 'remote/sshArgs.js', (s, f) => {
    s = replaceExact(s, `exports.LINUX_HOST_NEEDED = 'Antigravity needs a Linux host on x64 or arm64 with glibc 2.26 or newer.';`, `exports.LINUX_HOST_NEEDED = 'Antigravity 需要运行 glibc 2.26 或更高版本的 x64 / arm64 Linux 主机。';`, f);
    s = replaceExact(s, `return \`Couldn't connect to the SSH host (\${String(code)}).\`;`, `return \`无法连接到 SSH 主机（\${String(code)}）。\`;`, f);
    s = replaceExact(
      s,
      `const AUTH_FAILED_TEXT = {
    yes: 'SSH authentication failed. Check your password, code or keys, then try again.',
    onReconnect: 'SSH authentication failed. Click Reconnect to sign in again.',
    no: "SSH authentication failed. Antigravity can't answer password or code prompts on Windows yet: set up key-based login with ssh-agent, then try again.",
};`,
      `const AUTH_FAILED_TEXT = {
    yes: 'SSH 身份验证失败。请检查密码、验证码或密钥后重试。',
    onReconnect: 'SSH 身份验证失败。请点击“重新连接”重新登录。',
    no: 'SSH 身份验证失败。Windows 暂不支持交互式密码或验证码提示：请先通过 ssh-agent 配置密钥登录，然后重试。',
};`,
      f
    );
    s = replaceExact(s, `"That SSH host isn't valid. Enter an alias from your SSH config or a host like user@host or user@host:2222."`, `'SSH 主机地址无效。请输入 SSH 配置文件中的别名，或使用 user@host / user@host:2222 格式。'`, f);
    s = replaceExact(s, `"The host's SSH key is unknown or has changed. Save it with ssh in a terminal. If it changed, ask the host's owner first: the connection may be intercepted."`, `'该主机的 SSH 密钥未知或已变更。请先在终端中使用 ssh 保存密钥；如果密钥发生变更，请先向主机管理员确认以防中间人攻击。'`, f);
    s = replaceExact(s, `"The host's SSH key has changed or isn't trusted. If it changed, ask the host's owner first: the connection may be intercepted."`, `'该主机的 SSH 密钥已变更或不受信任。如果密钥发生变更，请先向主机管理员确认以防连接遭到拦截。'`, f);
    s = replaceExact(s, `return \`Couldn't connect to the SSH host. Check its name, your network and ssh config (e.g. a ProxyCommand), and that ssh to it works in a terminal\${prompts === 'no' ? ' without a prompt' : ''}.\`;`, `return \`无法连接到 SSH 主机。请检查主机名、网络与 SSH 配置（如 ProxyCommand），并确认在终端中可正常通过 ssh 连接\${prompts === 'no' ? '（无需交互式提示）' : ''}。\`;`, f);
    s = replaceExact(s, `"SSH can't use your SSH config file. Fix the problem ssh reports, or choose another config file."`, `'SSH 无法使用当前配置文件。请修复 ssh 报告的问题，或选择其他配置文件。'`, f);
    s = replaceExact(s, `'SSH port forwarding failed. Make sure the server allows TCP forwarding (AllowTcpForwarding) for your account, then try again.'`, `'SSH 端口转发失败。请确认服务器允许您的账号使用 TCP 转发（AllowTcpForwarding）后重试。'`, f);
    s = replaceExact(s, `\`The SSH host isn't supported. \${exports.LINUX_HOST_NEEDED} Windows and macOS hosts aren't supported yet.\``, `\`不支持该 SSH 主机。\${exports.LINUX_HOST_NEEDED}暂不支持 Windows 和 macOS 主机。\``, f);
    s = replaceExact(s, `'Another host that shares your home directory runs the Antigravity server. Connect to that host, or connect again and choose Take Over.'`, `'另一台共享同一主目录的主机正在运行 Antigravity 服务器。请连接到该主机，或重新连接并选择“接管”。'`, f);
    s = replaceExact(s, `"Couldn't install the Antigravity server on the SSH host. Make sure it has free disk space, and that it or this computer can download from the internet."`, `'无法在 SSH 主机上安装 Antigravity 服务器。请确保磁盘空间充足，且主机或本机可正常访问互联网以下载安装包。'`, f);
    s = replaceExact(s, `\`The Antigravity server failed to start on the SSH host. See its log in ~/\${types_1.REMOTE_INSTALL_ROOT}/data on that host.\``, `\`SSH 主机上的 Antigravity 服务器启动失败。请查看该主机 ~/\${types_1.REMOTE_INSTALL_ROOT}/data 中的日志。\``, f);
    s = replaceExact(s, `'The Antigravity server on the SSH host stopped. Reconnect to start it again.'`, `'SSH 主机上的 Antigravity 服务器已停止。请重新连接以再次启动。'`, f);
    s = replaceExact(s, `'The SSH connection closed. Check your network connection, then reconnect.'`, `'SSH 连接已断开。请检查网络连接后重试。'`, f);
    s = replaceExact(s, `'The connection was cancelled.'`, `'连接已取消。'`, f);
    s = replaceExact(s, `"Couldn't connect to the SSH host. Try ssh to it in a terminal, and see the Antigravity log for details."`, `'无法连接到 SSH 主机。请尝试在终端中执行 ssh 连接，并查看 Antigravity 日志了解详情。'`, f);
    return s;
  }));

  // 13. dist/remote/remoteManager.js
  patched.push(patchFile(buildDistDir, 'remote/remoteManager.js', (s, f) => {
    s = replaceExact(s, `title: 'Choose an SSH config file',`, `title: '选择 SSH 配置文件',`, f);
    s = replaceExact(s, `message: \`\${name} can't be the SSH config file\`,`, `message: \`无法将 \${name} 用作 SSH 配置文件\`,`, f);
    s = replaceExact(
      s,
      `                title: 'Choose another SSH config file',
                ...refusal,
                buttons: ['Choose Another File…', 'Cancel'],`,
      `                title: '选择其他 SSH 配置文件',
                ...refusal,
                buttons: ['选择其他文件……', '取消'],`,
      f
    );
    s = replaceExact(s, `                title: 'SSH connection failed',`, `                title: 'SSH 连接失败',`, f);
    const legacyRestartFailed = `                title: 'Could not restart the SSH server',
                message: \`\${entry.label} still runs Antigravity server \${running}.\`,`;
    if (s.includes(legacyRestartFailed)) {
      s = replaceExact(
        s,
        legacyRestartFailed,
        `                title: '无法重启 SSH 服务器',
                message: \`\${entry.label} 仍在运行 Antigravity 服务器 \${running}。\`,`,
        f
      );
    }
    const v240ServerTooOld = `throw new types_1.RemoteError('SERVER_TOO_OLD', \`\${entry.label} is still running an older Antigravity server (\${(0, types_1.sanitizeRemoteText)(running.version, 64)}) instead of \${sshSession.expectedVersion}.\`, { explainsItself: true });`;
    if (s.includes(v240ServerTooOld)) {
      s = replaceExact(
        s,
        v240ServerTooOld,
        `throw new types_1.RemoteError('SERVER_TOO_OLD', \`\${entry.label} 仍在运行旧版 Antigravity 服务器（\${(0, types_1.sanitizeRemoteText)(running.version, 64)}），而非 \${sshSession.expectedVersion}。\`, { explainsItself: true });`,
        f
      );
    }
    s = replaceExact(
      s,
      `                    buttons: ['Stop Server', 'Cancel'],
                    defaultId: 1,
                    cancelId: 1,
                    title: 'Stop SSH server',
                    message: \`Stop the Antigravity server on \${entry.label}?\`,
                    detail: 'Agents running on this host will stop and its window will close. ' +
                        'The server starts again the next time you connect.',`,
      `                    buttons: ['停止服务器', '取消'],
                    defaultId: 1,
                    cancelId: 1,
                    title: '停止 SSH 服务器',
                    message: \`确定要停止 \${entry.label} 上的 Antigravity 服务器吗？\`,
                    detail: '该主机上正在运行的 Agent 将随之停止，且对应窗口将会关闭。下次连接时服务器会自动重新启动。',`,
      f
    );
    s = replaceExact(s, `'Could not stop the SSH server'`, `'无法停止 SSH 服务器'`, f);
    s = replaceExact(
      s,
      `            title: 'Stop SSH server',
            message: \`Not connected to \${label}\`,
            detail: 'Reconnect first, then stop its server.',`,
      `            title: '停止 SSH 服务器',
            message: \`尚未连接到 \${label}\`,
            detail: '请先重新连接，然后再停止服务器。',`,
      f
    );
    s = replaceExact(
      s,
      `            buttons: ['Allow', "Don't Allow"],
            // The host decides when this shows: a Return meant for it mustn't allow.
            defaultId: 1,
            cancelId: 1,
            noLink: true,
            title: 'Microphone access',
            message: \`Allow \${label} to use your microphone?\`,
            detail: \`The page in this window comes from \${label}. If you allow it, that \` +
                "host can use this computer's microphone for voice whenever one of " +
                'its windows is open. Antigravity asks again after you quit it.',`,
      `            buttons: ['允许', '不允许'],
            // The host decides when this shows: a Return meant for it mustn't allow.
            defaultId: 1,
            cancelId: 1,
            noLink: true,
            title: '麦克风权限',
            message: \`允许 \${label} 使用您的麦克风吗？\`,
            detail: \`此窗口中的页面来自 \${label}。如果您允许，只要其窗口处于打开状态，该主机即可使用本机麦克风进行语音交互。退出 Antigravity 后将重新询问。\`,`,
      f
    );
    s = replaceExact(
      s,
      `            buttons: ['Sign In', 'Cancel'],
            // The host decides when this shows: a Return meant for it mustn't accept.
            defaultId: 1,
            cancelId: 1,
            title: 'Sign in',
            message: \`Sign in to your organization for \${entry.label}?\`,
            detail: 'Continue only if you just chose to sign in with your organization ' +
                \`in this window. \${entry.label} will get access to your \` +
                "organization's Google Cloud account.\\n" +`,
      `            buttons: ['登录', '取消'],
            // The host decides when this shows: a Return meant for it mustn't accept.
            defaultId: 1,
            cancelId: 1,
            title: '登录',
            message: \`要为 \${entry.label} 登录您的组织账号吗？\`,
            detail: \`仅当您刚刚在此窗口中选择了组织登录时才继续操作。\${entry.label} 将获得您所在组织的 Google Cloud 账号访问权限。\\n\` +`,
      f
    );
    s = replaceExact(
      s,
      `            buttons: ['Continue', 'Cancel'],
            // The host decides when this shows: a Return meant for it mustn't accept.
            defaultId: 1,
            cancelId: 1,
            title: 'Sign in',
            message: \`Finish this sign-in on \${entry.label}?\`,
            detail: \`Continue only if you just chose to sign in from the \${entry.label} \` +
                'window. Your browser opens the sign-in page; once you sign in, ' +
                \`\${entry.label} gets access to that account.\\n\` +
                \`Sign-in page: \${(0, types_1.sanitizeRemoteText)(new URL(origin).host, 200)}\`,`,
      `            buttons: ['继续', '取消'],
            // The host decides when this shows: a Return meant for it mustn't accept.
            defaultId: 1,
            cancelId: 1,
            title: '登录',
            message: \`要在 \${entry.label} 上完成此登录操作吗？\`,
            detail: \`仅当您刚刚从 \${entry.label} 窗口发起了登录时才继续操作。浏览器将打开登录页面；完成登录后，\${entry.label} 将获得该账号的访问权限。\\n登录页面：\${(0, types_1.sanitizeRemoteText)(new URL(origin).host, 200)}\`,`,
      f
    );
    return s;
  }));

  // 14. dist/preload.js — inline 100% sandbox-safe zh-CN runtime engine (ZERO fs/local require!)
  patched.push(patchFile(buildDistDir, 'preload.js', (s, f) => {
    const inlineRuntime = fs.readFileSync(path.join(__dirname, 'zh_preload_inline.js'), 'utf8');
    s = replaceExact(
      s,
      `const notificationAPI = {
    send: (options) => electron_1.ipcRenderer.invoke('notification:send', options),`,
      `${inlineRuntime}
const notificationAPI = {
    send: (options) => electron_1.ipcRenderer.invoke('notification:send', __agyZhRuntime.translateNotificationOptions(options)),`,
      f
    );
    s = s + `\n// Attach Antigravity Simplified Chinese (zh-CN) sandbox-safe runtime\n__agyZhRuntime.install();\n`;
    return s;
  }));

  // 15. dist/computer/computerTray.js (v2.38.0+ Computer Use native notification)
  if (fs.existsSync(path.join(buildDistDir, 'computer/computerTray.js'))) {
    patched.push(patchFile(buildDistDir, 'computer/computerTray.js', (s, f) => {
      return replaceExact(
        s,
        `                title: row.status === 'needs_confirmation'
                    ? 'An agent needs your confirmation'
                    : 'An agent needs your permission',`,
        `                title: row.status === 'needs_confirmation'
                    ? '有 Agent 需要您的确认'
                    : '有 Agent 需要您的权限',`,
        f
      );
    }));
  }

  // 16. dist/computer/desktopTrayController.js (v2.38.0+ Computer Use tray menu)
  if (fs.existsSync(path.join(buildDistDir, 'computer/desktopTrayController.js'))) {
    patched.push(patchFile(buildDistDir, 'computer/desktopTrayController.js', (s, f) => {
      s = replaceExact(
        s,
        `const STATUS_TEXT = {
    needs_confirmation: 'Needs confirmation',
    needs_permission: 'Needs permission',
    in_control: "You're in control",
    working: 'Working',
};`,
        `const STATUS_TEXT = {
    needs_confirmation: '等待确认',
    needs_permission: '等待授权',
    in_control: '当前由您接管',
    working: '处理中',
};`,
        f
      );
      s = replaceExact(
        s,
        `    items.push({ label: 'Review in Hub', click: () => a.review(r) });
    items.push({
        // Escape '&' as '&&' for Electron Menu.buildFromTemplate accelerator mnemonic.
        label: r.status === 'needs_confirmation' ? 'Deny && Stop' : 'Stop',`,
        `    items.push({ label: '在 Hub 中查看', click: () => a.review(r) });
    items.push({
        // Escape '&' as '&&' for Electron Menu.buildFromTemplate accelerator mnemonic.
        label: r.status === 'needs_confirmation' ? '拒绝并停止' : '停止',`,
        f
      );
      const v239StopAll = `        {
            id: exports.TRAY_STOP_ALL_ID,
            label: 'Stop all desktop agents',
            click: () => a.stopAll(),
        },`;
      if (s.includes(v239StopAll)) {
        s = replaceExact(
          s,
          v239StopAll,
          `        {
            id: exports.TRAY_STOP_ALL_ID,
            label: '停止所有桌面 Agent',
            click: () => a.stopAll(),
        },`,
          f
        );
      } else {
        s = replaceExact(
          s,
          `        { id: exports.TRAY_STOP_ALL_ID, label: 'Stop all agents', click: () => a.stopAll() },`,
          `        { id: exports.TRAY_STOP_ALL_ID, label: '停止所有 Agent', click: () => a.stopAll() },`,
          f
        );
      }
      return s;
    }));
  }

  return patched;
}

module.exports = { patchElectronShell };
