'use strict';
process.noAsar = true;
/**
 * Portable Builder for Antigravity Simplified Chinese (zh-CN) Plugin & Shell Bridge.
 * Uses relative repository paths and %LOCALAPPDATA% (zero hardcoded user paths).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { patchElectronShell } = require('../src/patch_electron_shell');

const WORK_DIR = path.resolve(__dirname, '..');
const LOCAL_APP_DATA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const ORIG_ASAR = process.env.ANTIGRAVITY_ASAR || path.join(LOCAL_APP_DATA, 'Programs', 'Antigravity', 'resources', 'app.asar');
const BACKUP_DIR = path.join(WORK_DIR, 'backup');
const LOCALES_DIR = path.join(WORK_DIR, 'locales', 'zh-CN');
const STAGING_DIR = path.join(WORK_DIR, 'build', 'asar_staging');
const OUT_DIR = path.join(WORK_DIR, 'dist_output');
const OUT_ASAR = path.join(OUT_DIR, 'app.asar');
const REPORT_PATH = path.join(OUT_DIR, 'build_report.json');

function readAsarHeader(asarPath) {
  const fd = fs.openSync(asarPath, 'r');
  try {
    const hdr16 = Buffer.alloc(16);
    fs.readSync(fd, hdr16, 0, 16, 0);
    const hdrSize = hdr16.readUInt32LE(4);
    const strLen = hdr16.readUInt32LE(12);
    const jsonBuf = Buffer.alloc(strLen);
    fs.readSync(fd, jsonBuf, 0, strLen, 16);
    const header = JSON.parse(jsonBuf.toString('utf8'));
    const dataOffset = 8 + hdrSize;
    return { header, dataOffset };
  } finally {
    fs.closeSync(fd);
  }
}

function inspectAsarMeta(asarPath) {
  const { header, dataOffset } = readAsarHeader(asarPath);
  const fd = fs.openSync(asarPath, 'r');
  try {
    let version = 'unknown';
    const pkgEntry = header && header.files && header.files['package.json'];
    if (pkgEntry && !pkgEntry.unpacked) {
      const buf = Buffer.alloc(pkgEntry.size);
      fs.readSync(fd, buf, 0, pkgEntry.size, dataOffset + Number(pkgEntry.offset));
      const pkg = JSON.parse(buf.toString('utf8'));
      if (pkg && pkg.version) version = String(pkg.version);
    }
    const isAlreadyPatched = Boolean(
      header && header.files && header.files.dist && header.files.dist.files &&
      header.files.dist.files.i18n && header.files.dist.files.i18n.files &&
      (header.files.dist.files.i18n.files['zh_bridge_main.js'] || header.files.dist.files.i18n.files['zh_i18n_runtime.js'])
    );
    return { version, isAlreadyPatched };
  } finally {
    fs.closeSync(fd);
  }
}

function resolvePristineSourceAsar() {
  if (!fs.existsSync(ORIG_ASAR)) {
    throw new Error(`Antigravity app.asar not found at: ${ORIG_ASAR}`);
  }
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const installedMeta = inspectAsarMeta(ORIG_ASAR);
  const versionedBackup = path.join(BACKUP_DIR, `app.asar.${installedMeta.version}.orig`);
  const latestBackup = path.join(BACKUP_DIR, 'app.asar.orig');

  if (!installedMeta.isAlreadyPatched) {
    if (!fs.existsSync(versionedBackup)) {
      fs.copyFileSync(ORIG_ASAR, versionedBackup);
    }
    fs.copyFileSync(ORIG_ASAR, latestBackup);
    return { sourceAsar: versionedBackup, targetVersion: installedMeta.version };
  }

  if (fs.existsSync(versionedBackup)) {
    return { sourceAsar: versionedBackup, targetVersion: installedMeta.version };
  }
  if (fs.existsSync(latestBackup)) {
    const bakMeta = inspectAsarMeta(latestBackup);
    return { sourceAsar: latestBackup, targetVersion: bakMeta.version };
  }
  throw new Error(`No pristine backup found for Antigravity v${installedMeta.version}.`);
}

function extractFullAsar(asarPath, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  const { header, dataOffset } = readAsarHeader(asarPath);
  const fd = fs.openSync(asarPath, 'r');
  let fileCount = 0;

  function walk(node, relPrefix) {
    if (!node || !node.files) return;
    for (const [name, entry] of Object.entries(node.files)) {
      const rel = relPrefix ? `${relPrefix}/${name}` : name;
      if (entry.files) {
        fs.mkdirSync(path.join(destDir, rel), { recursive: true });
        walk(entry, rel);
      } else if (!entry.unpacked) {
        const outPath = path.join(destDir, rel);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        const size = entry.size || 0;
        const buf = Buffer.alloc(size);
        if (size > 0) {
          fs.readSync(fd, buf, 0, size, dataOffset + Number(entry.offset));
        }
        fs.writeFileSync(outPath, buf);
        fileCount++;
      }
    }
  }
  walk(header, '');
  fs.closeSync(fd);
  return { origHeader: header, fileCount };
}

function packAsar(srcDir, origHeader, outAsarPath) {
  const filePayloads = [];
  let currentOffset = 0;

  function cloneUnpackedSubtree(origNode) {
    return JSON.parse(JSON.stringify(origNode));
  }

  function buildDirNode(absDir, origDirNode) {
    const filesObj = {};
    const diskEntries = fs.readdirSync(absDir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const seen = new Set();

    for (const dirent of diskEntries) {
      seen.add(dirent.name);
      const childAbs = path.join(absDir, dirent.name);
      const origChild = origDirNode && origDirNode.files ? origDirNode.files[dirent.name] : undefined;

      if (dirent.isDirectory()) {
        const sub = buildDirNode(childAbs, origChild);
        if (origChild && origChild.unpacked) sub.unpacked = true;
        filesObj[dirent.name] = sub;
      } else {
        const data = fs.readFileSync(childAbs);
        const entry = {
          size: data.length,
          offset: String(currentOffset),
        };
        if (origChild && origChild.executable) entry.executable = true;
        filePayloads.push(data);
        currentOffset += data.length;
        filesObj[dirent.name] = entry;
      }
    }

    if (origDirNode && origDirNode.files) {
      for (const [name, origChild] of Object.entries(origDirNode.files)) {
        if (!seen.has(name) && origChild.unpacked) {
          filesObj[name] = cloneUnpackedSubtree(origChild);
        }
      }
    }

    return { files: filesObj };
  }

  const newHeader = buildDirNode(srcDir, origHeader);
  const headerJson = Buffer.from(JSON.stringify(newHeader), 'utf8');

  const strLen = headerJson.length;
  const padLen = (4 - (strLen % 4)) % 4;
  const innerPayloadSize = 4 + strLen + padLen;
  const innerPickleSize = 4 + innerPayloadSize;

  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(innerPickleSize, 4);
  prefix.writeUInt32LE(innerPayloadSize, 8);
  prefix.writeUInt32LE(strLen, 12);

  fs.mkdirSync(path.dirname(outAsarPath), { recursive: true });
  const ws = fs.openSync(outAsarPath, 'w');
  try {
    fs.writeSync(ws, prefix);
    fs.writeSync(ws, headerJson);
    if (padLen > 0) fs.writeSync(ws, Buffer.alloc(padLen));
    for (const chunk of filePayloads) {
      if (chunk.length > 0) fs.writeSync(ws, chunk);
    }
  } finally {
    fs.closeSync(ws);
  }
  return { totalFiles: filePayloads.length, totalBytes: currentOffset, headerBytes: headerJson.length };
}

function buildLocaleBundle(targetVersion) {
  const exact = {};
  const partFiles = fs.readdirSync(LOCALES_DIR)
    .filter(f => /^part_.*\.json$/.test(f))
    .sort();

  const partCounts = {};
  for (const pf of partFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, pf), 'utf8'));
    let added = 0;
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === 'string' && v.trim() && v !== k) {
        if (!(k in exact)) {
          exact[k] = v;
          added++;
        }
      }
    }
    partCounts[pf] = added;
  }

  const overridesPath = path.join(LOCALES_DIR, 'overrides.json');
  let overrideCount = 0;
  if (fs.existsSync(overridesPath)) {
    const ov = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
    for (const [k, v] of Object.entries(ov)) {
      if (typeof v === 'string' && v.trim()) {
        exact[k] = v;
        overrideCount++;
      }
    }
  }

  const tplFiles = fs.readdirSync(LOCALES_DIR)
    .filter(f => /^templates(?:_.*)?\.json$/.test(f))
    .sort((a, b) => (a === 'templates.json' ? 1 : b === 'templates.json' ? -1 : a.localeCompare(b)));

  const templates = [];
  const seenPatterns = new Set();
  for (const tf of tplFiles) {
    const rawTemplates = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, tf), 'utf8'));
    for (const rule of rawTemplates) {
      if (!rule || typeof rule.pattern !== 'string' || typeof rule.replace !== 'string') continue;
      if (seenPatterns.has(rule.pattern)) continue;
      new RegExp(rule.pattern, rule.flags || '');
      seenPatterns.add(rule.pattern);
      templates.push({ pattern: rule.pattern, flags: rule.flags || '', replace: rule.replace });
    }
  }

  const bundle = {
    meta: {
      locale: 'zh-CN',
      targetApp: 'Antigravity',
      targetVersion,
      builtAt: new Date().toISOString(),
      exactCount: Object.keys(exact).length,
      templateCount: templates.length,
    },
    exact,
    templates,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const bundleJson = JSON.stringify(bundle);
  fs.writeFileSync(path.join(OUT_DIR, 'zh_cn_bundle.json'), bundleJson, 'utf8');

  const pluginLocalesDir = path.join(WORK_DIR, 'plugin', 'zh-cn-localization', 'locales');
  fs.mkdirSync(pluginLocalesDir, { recursive: true });
  fs.writeFileSync(path.join(pluginLocalesDir, 'zh_cn_bundle.json'), bundleJson, 'utf8');

  return { bundle, partCounts, overrideCount };
}

function main() {
  const { sourceAsar, targetVersion } = resolvePristineSourceAsar();
  const { bundle, partCounts, overrideCount } = buildLocaleBundle(targetVersion);

  const { origHeader, fileCount } = extractFullAsar(sourceAsar, STAGING_DIR);
  const buildDistDir = path.join(STAGING_DIR, 'dist');
  const patchedShellFiles = patchElectronShell(buildDistDir);

  const i18nDir = path.join(buildDistDir, 'i18n');
  fs.mkdirSync(i18nDir, { recursive: true });
  const bridgeSrc = fs.readFileSync(path.join(WORK_DIR, 'src', 'zh_bridge_main.js'), 'utf8');
  new vm.Script(bridgeSrc, { filename: 'zh_bridge_main.js' });
  fs.writeFileSync(path.join(i18nDir, 'zh_bridge_main.js'), bridgeSrc, 'utf8');
  fs.writeFileSync(path.join(i18nDir, 'zh_cn_bundle.json'), JSON.stringify(bundle), 'utf8');

  const packInfo = packAsar(STAGING_DIR, origHeader, OUT_ASAR);

  const verifyRead = readAsarHeader(OUT_ASAR);
  const verifyFd = fs.openSync(OUT_ASAR, 'r');
  try {
    function verifyEntry(relPath) {
      let cur = verifyRead.header;
      for (const seg of relPath.split('/')) {
        if (!cur || !cur.files || !cur.files[seg]) {
          throw new Error(`Missing packed entry: ${relPath}`);
        }
        cur = cur.files[seg];
      }
      const buf = Buffer.alloc(cur.size);
      fs.readSync(verifyFd, buf, 0, cur.size, verifyRead.dataOffset + Number(cur.offset));
      return buf.toString('utf8');
    }
    for (const rel of patchedShellFiles) {
      new vm.Script(verifyEntry('dist/' + rel), { filename: 'verify:dist/' + rel });
    }
    const packedPreload = verifyEntry('dist/preload.js');
    const badRequires = [...packedPreload.matchAll(/\brequire\s*\(\s*(['"])([^'"]+)\1\s*\)/g)]
      .map(m => m[2])
      .filter(mod => mod !== 'electron');
    if (badRequires.length > 0) {
      throw new Error(`preload.js violates Electron sandbox: disallowed require(${badRequires.join(', ')})`);
    }
    new vm.Script(verifyEntry('dist/i18n/zh_bridge_main.js'), { filename: 'verify:zh_bridge_main.js' });
    const parsedBundle = JSON.parse(verifyEntry('dist/i18n/zh_cn_bundle.json'));
    if (Object.keys(parsedBundle.exact).length !== bundle.meta.exactCount) {
      throw new Error('Round-trip bundle exactCount mismatch');
    }
  } finally {
    fs.closeSync(verifyFd);
  }

  fs.rmSync(path.join(WORK_DIR, 'build'), { recursive: true, force: true });

  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(OUT_ASAR)).digest('hex');
  const report = {
    status: 'SUCCESS',
    targetVersion,
    sourceAsar,
    outputAsar: OUT_ASAR,
    outputSizeBytes: fs.statSync(OUT_ASAR).size,
    outputSha256: sha256,
    extractedOrigFiles: fileCount,
    packedFiles: packInfo.totalFiles,
    patchedShellFiles,
    partCounts,
    overrideCount,
    exactTranslations: bundle.meta.exactCount,
    templateRules: bundle.meta.templateCount,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
}

main();
