'use strict';
/**
 * Electron Main-Process Bridge for Antigravity Simplified Chinese (zh-CN) Plugin.
 * Runs in the unsandboxed main process:
 *  - Detects whether the `zh-cn-localization` plugin is installed & enabled
 *  - Reads `zh_cn_bundle.json` from `~/.gemini/config/plugins/zh-cn-localization/locales/`
 *    (falling back to bundled `dist/i18n/zh_cn_bundle.json`)
 *  - Serves `{ enabled, bundle }` synchronously & asynchronously to sandboxed preload scripts
 *  - Watches `~/.gemini/config/config.json` and `~/.gemini/config/plugins/` so toggling the
 *    plugin ON/OFF in Antigravity's Plugins UI immediately switches the UI language live!
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ipcMain } = require('electron');

const PLUGIN_ID = 'zh-cn-localization';
let registered = false;
let cachedBundle = null;
let cachedBundleMtime = 0;
let cachedCompiled = null;
let lastEnabledState = null;

function getConfigDir() {
  return path.join(os.homedir(), '.gemini', 'config');
}

function getPluginDir() {
  return path.join(getConfigDir(), 'plugins', PLUGIN_ID);
}

function getPluginBundlePath() {
  return path.join(getPluginDir(), 'locales', 'zh_cn_bundle.json');
}

function getFallbackBundlePath() {
  return path.join(__dirname, 'zh_cn_bundle.json');
}

function isPluginInstalled() {
  try {
    return fs.existsSync(path.join(getPluginDir(), 'plugin.json'));
  } catch {
    return false;
  }
}

function isPluginEnabledInConfig() {
  // If plugin directory was uninstalled/removed, disable localization automatically.
  if (!isPluginInstalled()) {
    return false;
  }
  const cfgPath = path.join(getConfigDir(), 'config.json');
  try {
    if (!fs.existsSync(cfgPath)) {
      return true; // Default enabled when installed and not explicitly disabled
    }
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const entry =
      (raw && raw.plugins && raw.plugins[PLUGIN_ID]) ||
      (raw && raw.userConfig && raw.userConfig.plugins && raw.userConfig.plugins[PLUGIN_ID]) ||
      (raw && raw.user_config && raw.user_config.plugins && raw.user_config.plugins[PLUGIN_ID]);

    if (entry && typeof entry === 'object') {
      if (entry.enabled === false || entry.disabled === true) {
        return false;
      }
      if (entry.enabled === true || entry.disabled === false) {
        return true;
      }
    }
    if (Array.isArray(raw && raw.disabledPlugins) && raw.disabledPlugins.includes(PLUGIN_ID)) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

function loadBundleObject() {
  const candidates = [getPluginBundlePath(), getFallbackBundlePath()];
  for (const p of candidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const stat = fs.statSync(p);
      if (cachedBundle && cachedBundleMtime === stat.mtimeMs) {
        return cachedBundle;
      }
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      cachedBundle = parsed;
      cachedBundleMtime = stat.mtimeMs;
      cachedCompiled = null;
      return parsed;
    } catch (err) {
      console.warn('[AGY-ZH] Failed reading bundle at', p, err && err.message);
    }
  }
  return { exact: {}, templates: [] };
}

function buildPayload() {
  const enabled = isPluginEnabledInConfig();
  return {
    enabled,
    pluginInstalled: isPluginInstalled(),
    bundle: enabled ? loadBundleObject() : null,
  };
}

function broadcastStateToAllHubWindows(utilsModule) {
  const enabled = isPluginEnabledInConfig();
  if (enabled === lastEnabledState) return;
  lastEnabledState = enabled;
  const payload = {
    enabled,
    pluginInstalled: isPluginInstalled(),
    bundle: enabled ? loadBundleObject() : null,
  };
  try {
    const wins = typeof utilsModule.getHubWindows === 'function' ? utilsModule.getHubWindows() : [];
    for (const win of wins) {
      const wc = typeof utilsModule.getHubWebContents === 'function' ? utilsModule.getHubWebContents(win) : win.webContents;
      if (wc && !wc.isDestroyed()) {
        wc.send('agy-zh:state-changed', payload);
      }
    }
  } catch (err) {
    console.warn('[AGY-ZH] Broadcast failed:', err && err.message);
  }
}

function registerZhLocalizationBridge(utilsModule) {
  if (registered) return;
  registered = true;
  lastEnabledState = isPluginEnabledInConfig();

  ipcMain.on('agy-zh:get-bundle-sync', (event) => {
    try {
      event.returnValue = buildPayload();
    } catch (err) {
      console.warn('[AGY-ZH] get-bundle-sync error:', err && err.message);
      event.returnValue = { enabled: false, pluginInstalled: false, bundle: null };
    }
  });

  ipcMain.handle('agy-zh:get-bundle', () => {
    try {
      return buildPayload();
    } catch {
      return { enabled: false, pluginInstalled: false, bundle: null };
    }
  });

  // Watch ~/.gemini/config for plugin toggle (config.json) or plugin install/uninstall
  let debounceTimer = null;
  const triggerCheck = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      cachedBundleMtime = 0; // allow hot-reload if bundle changed
      broadcastStateToAllHubWindows(utilsModule);
    }, 250);
  };

  for (const dirToWatch of [getConfigDir(), path.join(getConfigDir(), 'plugins')]) {
    try {
      if (fs.existsSync(dirToWatch)) {
        const w = fs.watch(dirToWatch, { persistent: false }, () => triggerCheck());
        w.on('error', () => {});
      }
    } catch {
      // Non-fatal
    }
  }
}

function getCompiledTranslator() {
  const bundle = loadBundleObject();
  if (cachedCompiled && cachedCompiled.source === bundle) return cachedCompiled;
  const exact = new Map(Object.entries((bundle && bundle.exact) || {}));
  const templates = [];
  for (const r of (bundle && bundle.templates) || []) {
    if (!r || typeof r.pattern !== 'string' || typeof r.replace !== 'string') continue;
    try {
      templates.push({ re: new RegExp(r.pattern, r.flags || ''), replace: r.replace });
    } catch {
      // ignore
    }
  }
  cachedCompiled = { source: bundle, exact, templates };
  return cachedCompiled;
}

function translateLabelMain(label) {
  if (!label || typeof label !== 'string' || !/[A-Za-z]/.test(label)) return label;
  const { exact, templates } = getCompiledTranslator();
  const trimmed = label.trim();
  const hit = exact.get(label) ?? exact.get(trimmed);
  if (hit !== undefined) return hit;
  for (let i = 0; i < templates.length; i++) {
    const r = templates[i];
    if (r.re.test(trimmed)) {
      const rep = trimmed.replace(r.re, r.replace);
      if (rep !== trimmed) return rep;
    }
  }
  return label;
}

function localizeContextMenuTemplate(template) {
  if (!Array.isArray(template) || !isPluginEnabledInConfig()) return template;
  const walk = (items) => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it || typeof it !== 'object') continue;
      if (typeof it.label === 'string') it.label = translateLabelMain(it.label);
      if (typeof it.sublabel === 'string') it.sublabel = translateLabelMain(it.sublabel);
      if (typeof it.toolTip === 'string') it.toolTip = translateLabelMain(it.toolTip);
      if (Array.isArray(it.submenu)) walk(it.submenu);
    }
  };
  walk(template);
  return template;
}

module.exports = {
  registerZhLocalizationBridge,
  isPluginEnabledInConfig,
  isPluginInstalled,
  localizeContextMenuTemplate,
};
