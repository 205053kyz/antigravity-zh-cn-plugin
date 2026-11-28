// === BEGIN AGY-ZH SANDBOX-SAFE RUNTIME LOCALIZATION ENGINE ===
// Pure browser JS + electron_1.ipcRenderer only (zero fs/path/local require calls;
// 100% compatible with Electron 44 sandboxed preload scripts).
const __agyZhRuntime = (() => {
    const EXCLUDED_TAGS = new Set([
        'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD', 'SAMP', 'VAR',
        'SVG', 'MATH', 'CANVAS', 'TEXTAREA', 'INPUT', 'IFRAME', 'OBJECT', 'EMBED'
    ]);
    // NOTE: Never use [class*="material-symbol"] because Tailwind arbitrary selectors like
    // `[&:has(>.material-symbols-outlined:first-child)]:pl-1.5` appear on menu items!
    const EXCLUDED_SELECTOR = [
        'code', 'pre', 'kbd', 'samp', 'svg', 'math', 'canvas', 'script', 'style',
        '.material-symbols-outlined',
        '.material-symbols-rounded',
        '.material-symbols-sharp',
        '.material-icons',
        '[data-lexical-editor]',
        '[contenteditable="true"]',
        '[data-markdown-root]',
        '[data-markdown-block-index]',
        '[data-diff]',
        '[data-diff-type]',
        '[data-file-uri]',
        '[data-active-file-uri]',
        '[data-symbol-name]',
        '[data-model]',
        '[data-model-label]',
        '[data-model-base]',
        '[data-ssh-config-file]',
        '[data-no-translate]',
        '.xterm',
        '.monaco-editor',
        '.cm-editor',
        '.shiki',
        '.code-block'
    ].join(',');
    const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
    const ASCII_LETTER_RE = /[A-Za-z]/;
    const URL_OR_PATH_RE = /^(?:https?:\/\/|file:\/\/|mailto:|\/[\w.-]+\/|~\/|[A-Za-z]:\\)/;
    // Short standalone words that must NOT be trim-translated when they are fragments
    // of a split multi-text-node sentence (e.g. "No " + "automations" + " yet").
    const STANDALONE_ONLY_WORDS = new Set([
        'No', 'Yes', 'On', 'Off', 'All', 'New', 'Add', 'Run', 'Set', 'In', 'At', 'To', 'Of', 'Or', 'By', 'As'
    ]);

    let enabled = false;
    let exactMap = new Map();
    let exactNormMap = new Map();
    let templateRules = [];
    let observer = null;
    let pendingNodes = new Set();
    let pendingAttrs = new Set();
    let flushScheduled = false;

    const origTextMap = new WeakMap();
    const lastTranslatedText = new WeakMap();
    const origAttrMap = new WeakMap();
    const lastTranslatedAttrs = new WeakMap();

    function normalizeKey(str) {
        return str
            .replace(/\u2026/g, '...')
            .replace(/[\u2018\u2019]/g, "'")
            .replace(/[\u201C\u201D]/g, '"');
    }

    function isLocallyOverriddenOff() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                const pref = window.localStorage.getItem('agy_ui_lang');
                if (pref === 'en' || pref === 'en-US') return true;
            }
        } catch {
            // Ignore
        }
        return false;
    }

    function compileBundle(raw) {
        const nextExact = new Map();
        const nextExactNorm = new Map();
        const nextTemplates = [];
        if (raw && raw.exact) {
            for (const [k, v] of Object.entries(raw.exact)) {
                if (typeof v !== 'string' || !v) continue;
                nextExact.set(k, v);
                const norm = normalizeKey(k);
                if (norm !== k && !nextExactNorm.has(norm)) {
                    nextExactNorm.set(norm, v);
                }
            }
        }
        if (raw && Array.isArray(raw.templates)) {
            for (let i = 0; i < raw.templates.length; i++) {
                const item = raw.templates[i];
                if (!item || typeof item.pattern !== 'string' || typeof item.replace !== 'string') continue;
                try {
                    nextTemplates.push({
                        re: new RegExp(item.pattern, item.flags || ''),
                        replace: item.replace,
                    });
                } catch {
                    // Skip invalid regex
                }
            }
        }
        exactMap = nextExact;
        exactNormMap = nextExactNorm;
        templateRules = nextTemplates;
    }

    // Format English duration phrases like "6 days, 22 hours" / "3 hours, 37 minutes" / "2d 5h" -> Chinese
    function formatZhDuration(raw) {
        let s = raw.trim();
        if (/^less than (?:a|1) minute$/i.test(s) || s === '<1m' || s === '< 1m') {
            return '不到 1 分钟';
        }
        s = s
            .replace(/(\d+)\s*days?\b/gi, '$1 天')
            .replace(/(\d+)\s*hours?\b/gi, '$1 小时')
            .replace(/(\d+)\s*hrs?\b/gi, '$1 小时')
            .replace(/(\d+)\s*minutes?\b/gi, '$1 分钟')
            .replace(/(\d+)\s*mins?\b/gi, '$1 分钟')
            .replace(/(\d+)\s*seconds?\b/gi, '$1 秒')
            .replace(/(\d+)\s*secs?\b/gi, '$1 秒')
            .replace(/(\d+)d\b/g, '$1 天')
            .replace(/(\d+)h\b/g, '$1 小时')
            .replace(/(\d+)m\b/g, '$1 分钟')
            .replace(/(\d+)s\b/g, '$1 秒')
            .replace(/\s*,\s*/g, ' ')
            .replace(/\s+and\s+/gi, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();
        return s;
    }

    const QUOTA_WINDOW_MAP = {
        'weekly': '每周',
        '5-hour': '5 小时',
        'five-hour': '5 小时',
        'five hour': '5 小时',
        'daily': '每日',
        'hourly': '每小时',
        'monthly': '每月',
    };
    const QUOTA_AMOUNT_MAP = {
        'some': '部分',
        'most': '大部分',
        'all': '全部',
        'part': '部分',
        'half': '一半',
        'nearly all': '几乎全部',
        'almost all': '几乎全部',
        'none': '0%',
    };

    function padWin(win) {
        return /^\d/.test(win) ? ' ' + win : win;
    }

    function translateQuotaDynamic(trimmed) {
        // 1. "You have used some of your weekly limit, it will fully refresh in 6 days, 22 hours."
        let m = /^You have used (some|most|all|part|half|nearly all|almost all|\d+(?:\.\d+)?%) of your (weekly|5-hour|five-hour|five hour|daily|hourly|monthly) limit(?:,?\s*(?:and\s+)?it will (?:fully )?(?:refresh|reset) in ([^.]+))?\.?$/i.exec(trimmed);
        if (m) {
            const amtKey = m[1].toLowerCase();
            const amt = QUOTA_AMOUNT_MAP[amtKey] || m[1];
            const win = padWin(QUOTA_WINDOW_MAP[m[2].toLowerCase()] || m[2]);
            if (m[3]) {
                return `您已使用${amt}${win}配额，将在 ${formatZhDuration(m[3])}后完全重置。`;
            }
            return `您已使用${amt}${win}配额。`;
        }
        // 2. "You have not used any of your weekly limit..." / "You haven't used any of your..."
        m = /^You (?:have not|haven't) used any of your (weekly|5-hour|five-hour|five hour|daily|hourly|monthly) limit(?:\.|,\s*it will (?:fully )?(?:refresh|reset) in ([^.]+)\.?)?$/i.exec(trimmed);
        if (m) {
            const win = padWin(QUOTA_WINDOW_MAP[m[1].toLowerCase()] || m[1]);
            if (m[2]) {
                return `您尚未使用${win}配额，将在 ${formatZhDuration(m[2])}后重置。`;
            }
            return `您尚未使用${win}配额。`;
        }
        // 3. "You have reached your weekly limit, it will fully refresh in ..."
        m = /^You(?:'ve| have) reached your (weekly|5-hour|five-hour|five hour|daily|hourly|monthly) limit(?:[,.]\s*(?:it will (?:fully )?(?:refresh|reset)|(?:refreshes|resets)) in ([^.]+))?\.?$/i.exec(trimmed);
        if (m) {
            const win = padWin(QUOTA_WINDOW_MAP[m[1].toLowerCase()] || m[1]);
            if (m[2]) {
                return `您已达到${win}配额上限，将在 ${formatZhDuration(m[2])}后完全重置。`;
            }
            return `您已达到${win}配额上限。`;
        }
        // 4. "It will fully refresh in ..." / "Resets in ..." / "Refreshes in ..."
        m = /^(?:It will )?(?:fully )?(?:refresh(?:es)?|reset(?:s)?) in ([^.]+)\.?$/i.exec(trimmed);
        if (m) {
            return `将在 ${formatZhDuration(m[1])}后重置`;
        }
        return null;
    }

    function translateString(str, isFragment) {
        if (!enabled || !str || typeof str !== 'string') return str;
        if (!ASCII_LETTER_RE.test(str)) return str;

        const direct = exactMap.get(str);
        if (direct !== undefined) return direct;

        const trimmed = str.trim();
        if (!trimmed || trimmed.length > 680 || URL_OR_PATH_RE.test(trimmed)) return str;

        // Protect split-sentence fragments like "No " before "automations" + " yet"
        if (isFragment && STANDALONE_ONLY_WORDS.has(trimmed)) return str;

        const leadIdx = str.indexOf(trimmed);
        const lead = str.slice(0, leadIdx);
        const trail = str.slice(leadIdx + trimmed.length);

        let hit = exactMap.get(trimmed);
        if (hit !== undefined) return lead + hit + trail;

        const norm = normalizeKey(trimmed);
        if (norm !== trimmed) {
            hit = exactMap.get(norm) ?? exactNormMap.get(norm);
            if (hit !== undefined) return lead + hit + trail;
        }

        // Dynamic quota / countdown sentences
        if (trimmed.length <= 260) {
            const quotaHit = translateQuotaDynamic(trimmed);
            if (quotaHit !== null) return lead + quotaHit + trail;
        }

        if (trimmed.length <= 680) {
            for (let i = 0; i < templateRules.length; i++) {
                const rule = templateRules[i];
                if (rule.re.test(trimmed)) {
                    const replaced = trimmed.replace(rule.re, rule.replace);
                    if (replaced !== trimmed) {
                        return lead + replaced + trail;
                    }
                }
            }
        }
        return str;
    }

    function isElementExcludedForText(el) {
        if (!el || el.nodeType !== 1) return false;
        if (EXCLUDED_TAGS.has(el.tagName)) return true;
        try {
            if (typeof el.closest === 'function' && el.closest(EXCLUDED_SELECTOR)) {
                return true;
            }
        } catch {
            return false;
        }
        return false;
    }

    function hasLetterTextSibling(node) {
        const parent = node.parentNode;
        if (!parent || parent.childNodes.length <= 1) return false;
        for (let i = 0; i < parent.childNodes.length; i++) {
            const sib = parent.childNodes[i];
            if (sib !== node && sib.nodeType === 3 && ASCII_LETTER_RE.test(sib.nodeValue || '')) {
                return true;
            }
        }
        return false;
    }

    // Coalesce elements whose ALL children are pure Text nodes (e.g. <p>"No ", "automations", " yet"</p>)
    // Keeps every Text node in place (first node holds translation, others set to "") so React reconciliation never breaks!
    function tryTranslateCompoundTextElement(el) {
        if (!enabled || !el || el.nodeType !== 1) return false;
        if (isElementExcludedForText(el)) return false;
        const children = el.childNodes;
        if (children.length < 2 || children.length > 8) return false;

        let combined = '';
        let allTranslatedUnchanged = true;
        for (let i = 0; i < children.length; i++) {
            const c = children[i];
            if (c.nodeType !== 3) return false; // only pure-text-children elements
            const v = c.nodeValue || '';
            if (lastTranslatedText.get(c) !== v) allTranslatedUnchanged = false;
            combined += v;
        }
        if (allTranslatedUnchanged) return true;
        if (!ASCII_LETTER_RE.test(combined)) return false;

        const translated = translateString(combined, false);
        if (translated === combined) return false;

        for (let i = 0; i < children.length; i++) {
            const c = children[i];
            origTextMap.set(c, c.nodeValue || '');
            const nextVal = i === 0 ? translated : '';
            lastTranslatedText.set(c, nextVal);
            c.nodeValue = nextVal;
        }
        return true;
    }

    function translateTextNode(node) {
        if (!enabled || !node || node.nodeType !== 3) return;
        const val = node.nodeValue;
        if (!val || !ASCII_LETTER_RE.test(val)) return;
        if (lastTranslatedText.get(node) === val) return;

        const parent = node.parentElement;
        if (!parent || isElementExcludedForText(parent)) return;

        // First try compound multi-text-node match on parent (e.g., "No " + "automations" + " yet")
        if (parent.childNodes.length >= 2 && tryTranslateCompoundTextElement(parent)) {
            return;
        }

        const isFragment = /\s$/.test(val) || /^\s/.test(val) || hasLetterTextSibling(node);
        const translated = translateString(val, isFragment);
        if (translated !== val) {
            origTextMap.set(node, val);
            lastTranslatedText.set(node, translated);
            node.nodeValue = translated;
        }
    }

    function translateElementAttributes(el) {
        if (!enabled || !el || el.nodeType !== 1) return;
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'SVG') return;

        let lastMap = lastTranslatedAttrs.get(el);
        let origMap = origAttrMap.get(el);
        for (let i = 0; i < TRANSLATABLE_ATTRS.length; i++) {
            const attr = TRANSLATABLE_ATTRS[i];
            if (!el.hasAttribute(attr)) continue;
            const val = el.getAttribute(attr);
            if (!val || !ASCII_LETTER_RE.test(val)) continue;
            if (lastMap && lastMap[attr] === val) continue;
            const translated = translateString(val, false);
            if (translated !== val) {
                if (!lastMap) {
                    lastMap = Object.create(null);
                    lastTranslatedAttrs.set(el, lastMap);
                }
                if (!origMap) {
                    origMap = Object.create(null);
                    origAttrMap.set(el, origMap);
                }
                origMap[attr] = val;
                lastMap[attr] = translated;
                el.setAttribute(attr, translated);
            }
        }
    }

    function translateSubtree(root) {
        if (!enabled || !root) return;
        if (root.nodeType === 3) {
            translateTextNode(root);
            return;
        }
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) {
            translateElementAttributes(root);
            if (isElementExcludedForText(root)) return;
            if (tryTranslateCompoundTextElement(root)) return;
        }
        const doc = root.nodeType === 9 ? root : root.ownerDocument;
        if (!doc || typeof doc.createTreeWalker !== 'function') return;

        const walker = doc.createTreeWalker(root, 5, {
            acceptNode(node) {
                if (node.nodeType === 1) {
                    translateElementAttributes(node);
                    if (isElementExcludedForText(node)) return 2;
                    if (tryTranslateCompoundTextElement(node)) return 2;
                    return 3;
                }
                return 1;
            }
        });
        let cur;
        while ((cur = walker.nextNode())) {
            translateTextNode(cur);
        }
    }

    function restoreSubtreeToEnglish(root) {
        if (!root) return;
        const doc = root.nodeType === 9 ? root : root.ownerDocument;
        if (!doc || typeof doc.createTreeWalker !== 'function') return;
        const walker = doc.createTreeWalker(root, 5);
        let cur;
        while ((cur = walker.nextNode())) {
            if (cur.nodeType === 3) {
                const orig = origTextMap.get(cur);
                if (orig !== undefined && lastTranslatedText.get(cur) === cur.nodeValue) {
                    cur.nodeValue = orig;
                    lastTranslatedText.delete(cur);
                }
            } else if (cur.nodeType === 1) {
                const origMap = origAttrMap.get(cur);
                const lastMap = lastTranslatedAttrs.get(cur);
                if (origMap && lastMap) {
                    for (const attr of Object.keys(origMap)) {
                        if (cur.getAttribute(attr) === lastMap[attr]) {
                            cur.setAttribute(attr, origMap[attr]);
                        }
                    }
                    lastTranslatedAttrs.delete(cur);
                }
            }
        }
    }

    function injectChineseTypography(doc) {
        try {
            if (doc.documentElement) doc.documentElement.lang = 'zh-CN';
            if (doc.getElementById('agy-zh-font-style')) return;
            const style = doc.createElement('style');
            style.id = 'agy-zh-font-style';
            style.textContent = ':root{--font-sans:"Segoe UI","Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Noto Sans SC",system-ui,-apple-system,BlinkMacSystemFont,Roboto,sans-serif;}body{font-family:var(--font-sans,"Segoe UI","Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif);}';
            (doc.head || doc.documentElement)?.appendChild(style);
        } catch {
            // Ignore
        }
    }

    function removeChineseTypography(doc) {
        try {
            if (doc.documentElement) doc.documentElement.lang = 'en';
            const style = doc.getElementById('agy-zh-font-style');
            if (style && style.parentNode) style.parentNode.removeChild(style);
        } catch {
            // Ignore
        }
    }

    function updateDocumentTitle(doc) {
        try {
            if (!enabled || !doc || typeof doc.title !== 'string') return;
            if (doc.title === 'Jetski Web') {
                doc.title = 'Antigravity';
                return;
            }
            const t = translateString(doc.title, false);
            if (t !== doc.title) doc.title = t;
        } catch {
            // Ignore
        }
    }

    function flushPending() {
        flushScheduled = false;
        if (!enabled) {
            pendingNodes.clear();
            pendingAttrs.clear();
            return;
        }
        const nodes = pendingNodes;
        const attrs = pendingAttrs;
        pendingNodes = new Set();
        pendingAttrs = new Set();

        for (const el of attrs) {
            if (el && el.isConnected) translateElementAttributes(el);
        }
        for (const node of nodes) {
            if (!node || !node.isConnected) continue;
            if (node.nodeType === 3) {
                translateTextNode(node);
            } else if (node.nodeType === 1) {
                if (node.tagName === 'TITLE') {
                    updateDocumentTitle(document);
                } else {
                    translateSubtree(node);
                }
            }
        }
    }

    function scheduleFlush() {
        if (!flushScheduled) {
            flushScheduled = true;
            queueMicrotask(flushPending);
        }
    }

    function startObserving() {
        if (!enabled || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        const root = document.documentElement;
        if (!root) return;

        injectChineseTypography(document);
        updateDocumentTitle(document);
        translateSubtree(root);

        if (observer) return;
        observer = new MutationObserver((mutations) => {
            if (!enabled) return;
            for (let i = 0; i < mutations.length; i++) {
                const m = mutations[i];
                if (m.type === 'characterData') {
                    if (m.target) pendingNodes.add(m.target);
                } else if (m.type === 'attributes') {
                    if (m.target && m.target.nodeType === 1) pendingAttrs.add(m.target);
                } else if (m.type === 'childList') {
                    const added = m.addedNodes;
                    for (let j = 0; j < added.length; j++) {
                        const n = added[j];
                        if (n.nodeType === 1 || n.nodeType === 3) pendingNodes.add(n);
                    }
                    // If text nodes were added/changed inside an existing element, re-check parent for compound text
                    if (m.target && m.target.nodeType === 1 && added.length > 0 && added[0].nodeType === 3) {
                        pendingNodes.add(m.target);
                    }
                }
            }
            if (pendingNodes.size > 0 || pendingAttrs.size > 0) {
                scheduleFlush();
            }
        });
        observer.observe(root, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: TRANSLATABLE_ATTRS,
        });
    }

    function stopObservingAndRestore() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        pendingNodes.clear();
        pendingAttrs.clear();
        if (typeof document !== 'undefined' && document.documentElement) {
            removeChineseTypography(document);
            restoreSubtreeToEnglish(document.documentElement);
        }
    }

    function applyState(payload) {
        const shouldEnable = Boolean(payload && payload.enabled) && !isLocallyOverriddenOff();
        if (shouldEnable) {
            if (payload && payload.bundle) {
                compileBundle(payload.bundle);
            }
            enabled = true;
            if (typeof document !== 'undefined') {
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', startObserving, { once: true });
                } else {
                    startObserving();
                }
            }
        } else {
            enabled = false;
            stopObservingAndRestore();
        }
    }

    function translateNotificationOptions(options) {
        if (!enabled || !options || typeof options !== 'object') return options;
        const next = { ...options };
        if (typeof next.title === 'string') next.title = translateString(next.title, false);
        if (typeof next.body === 'string') next.body = translateString(next.body, false);
        return next;
    }

    function install() {
        try {
            const initial = electron_1.ipcRenderer.sendSync('agy-zh:get-bundle-sync');
            applyState(initial);
            if (typeof window !== 'undefined') {
                window.addEventListener('load', () => {
                    if (enabled && typeof document !== 'undefined' && document.documentElement) {
                        startObserving();
                    }
                }, { once: true });
            }
            electron_1.ipcRenderer.on('agy-zh:state-changed', (_event, payload) => {
                applyState(payload);
            });
        } catch (err) {
            console.warn('[AGY-ZH] Preload init failed:', err && err.message);
        }
    }

    return {
        install,
        translateString,
        translateNotificationOptions,
        applyState,
        formatZhDuration,
    };
})();
// === END AGY-ZH SANDBOX-SAFE RUNTIME LOCALIZATION ENGINE ===
