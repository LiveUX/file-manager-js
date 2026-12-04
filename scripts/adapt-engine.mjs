#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = path.join(ROOT, 'src', 'engine');

function patchFile(relPath, replacer) {
    const abs = path.join(ENGINE, relPath);
    const before = fs.readFileSync(abs, 'utf8');
    const after = replacer(before);
    if (after !== before) {
        fs.writeFileSync(abs, after, 'utf8');
        console.log(`Patched ${relPath}`);
    }
}

// 1. Replace @hotwired/stimulus with zero-dependency DomController
for (const ctrlFile of ['controllers/browser_controller.js', 'controllers/dialog_controller.js', 'controllers/picker_controller.js']) {
    patchFile(ctrlFile, (src) =>
        src.replace(
            "import { Controller } from '@hotwired/stimulus';",
            "import { DomController as Controller } from '../../runtime/dom-controller.js';",
        ),
    );
}

// 2. Route fetch() through controller.request() so custom transports (HttpTransport, MemoryTransport, IndexedDbTransport) work without monkey-patching global fetch
patchFile('controllers/browser_controller.js', (src) =>
    src
        .replace(
            'const fetchPromise = fetch(`${this.listUrlValue}?${listMeta.params.toString()}`, { signal: controller.signal, headers: reqHeaders });',
            'const fetchPromise = this.request(`${this.listUrlValue}?${listMeta.params.toString()}`, { signal: controller.signal, headers: reqHeaders });',
        )
        .replace(
            'const p = fetch(`${trashUrl}?${params.toString()}`, {',
            'const p = this.request(`${trashUrl}?${params.toString()}`, {',
        )
        .replace(
            'const res = await fetch(`${this.listUrlValue}?${params.toString()}`, {',
            'const res = await this.request(`${this.listUrlValue}?${params.toString()}`, {',
        )
        .replace(
            'fetch(presignAbortUrl, {',
            'this.request(presignAbortUrl, {',
        )
        .replace(
            'fetch(actionUrl, {',
            'this.request(actionUrl, {',
        )
        .replace(
            "import('../styles/browser-overlays.css')",
            'Promise.resolve()',
        ),
);

patchFile('controllers/dialog_controller.js', (src) =>
    src
        .replace(
            'const fetchPromise = fetch(buildDialogUrl(effectiveVolume, effectivePath), {',
            'const fetchPromise = this.request(buildDialogUrl(effectiveVolume, effectivePath), {',
        )
        .replace(
            "this._browserCssPromise = import('../styles/browser.css')",
            'this._browserCssPromise = Promise.resolve()',
        ),
);

patchFile('controllers/picker_controller.js', (src) =>
    src.replace(
        "const p = import('../styles/picker-gallery.css')",
        'const p = Promise.resolve()',
    ),
);

patchFile('js/theme_css_module.js', (src) =>
    src.replace(/importer = \(\) => import\('\.\.\/styles\/themes\/[^']+'\);/g, 'importer = () => Promise.resolve();'),
);

patchFile('js/action_runtime_module.js', (src) =>
    src
        .replace('const res = await fetch(actionUrl, {', 'const res = await ctrl.request(actionUrl, {')
        .replace(
            'const fetchPromise = (inFlightMap && inFlightMap[url]) || fetch(url, {',
            'const fetchPromise = (inFlightMap && inFlightMap[url]) || ctrl.request(url, {',
        ),
);

// Clean targeted replacements for all helper modules:
const helperPatches = [
    ['js/clipboard_bulk_module.js', 'const res = await fetch(zipUrl, {', 'const res = await ctrl.request(zipUrl, {'],
    ['js/dialog_runtime_module.js', 'res = await fetch(buildDialogUrl(volume, path), {', 'res = await ctrl.request(buildDialogUrl(volume, path), {'],
    ['js/image_editor_module.js', 'const res = await fetch(imageEditUrl, {', 'const res = await ctrl.request(imageEditUrl, {'],
    ['js/preview_lightbox_module.js', 'const res = await fetch(`${previewTextUrl}${previewTextUrl.includes(\'?\') ? \'&\' : \'?\'}${params.toString()}`, {', 'const res = await ctrl.request(`${previewTextUrl}${previewTextUrl.includes(\'?\') ? \'&\' : \'?\'}${params.toString()}`, {'],
    ['js/sidebar_async_module.js', 'const res = await fetch(`${treeUrl}?${params.toString()}`, {', 'const res = await ctrl.request(`${treeUrl}?${params.toString()}`, {'],
    ['js/trash_module.js', 'res = await fetch(`${trashUrl}?${params.toString()}`, {', 'res = await ctrl.request(`${trashUrl}?${params.toString()}`, {'],
    ['js/upload_engine_module.js', 'fetch(presignAbortUrl, fetchOpts).catch(() => {});', 'ctrl.request(presignAbortUrl, fetchOpts).catch(() => {});'],
    ['js/upload_engine_module.js', "const completeRes = await fetch(ctrl._getApiUrl?.('presignCompleteUrlValue') ?? ctrl.presignCompleteUrlValue, {", "const completeRes = await ctrl.request(ctrl._getApiUrl?.('presignCompleteUrlValue') ?? ctrl.presignCompleteUrlValue, {"],
    ['js/upload_engine_module.js', "const initRes = await fetch(ctrl._getApiUrl?.('presignUrlValue') ?? ctrl.presignUrlValue, {", "const initRes = await ctrl.request(ctrl._getApiUrl?.('presignUrlValue') ?? ctrl.presignUrlValue, {"],
    ['js/upload_engine_module.js', "const res = await fetch(ctrl._getApiUrl?.('uploadUrlValue') ?? ctrl.uploadUrlValue, {", "const res = await ctrl.request(ctrl._getApiUrl?.('uploadUrlValue') ?? ctrl.uploadUrlValue, {"],
    ['js/navigation_async_module.js', "async function fetchListJson(url, signal, headers = { 'X-Requested-With': 'XMLHttpRequest' }) {\n    const res = await fetch(url, { signal, headers });", "async function fetchListJson(ctrl, url, signal, headers = { 'X-Requested-With': 'XMLHttpRequest' }) {\n    const res = await ctrl.request(url, { signal, headers });"],
    ['js/navigation_async_module.js', 'const { res, data } = await fetchListJson(`${ctrl.listUrlValue}?${queryStr}`, controller.signal, reqHeaders);', 'const { res, data } = await fetchListJson(ctrl, `${ctrl.listUrlValue}?${queryStr}`, controller.signal, reqHeaders);'],
    ['js/navigation_async_module.js', 'const { res, data } = await fetchListJson(`${ctrl.listUrlValue}?${params.toString()}`, controller.signal);', 'const { res, data } = await fetchListJson(ctrl, `${ctrl.listUrlValue}?${params.toString()}`, controller.signal);'],
];

for (const [rel, from, to] of helperPatches) {
    patchFile(rel, (src) => src.replaceAll(from, to));
}

// 3. Compile UI icons & folder badges into src/icons/ui-icons-data.ts
const uiIconsDir = path.join(ROOT, 'src', 'icons', '_ui');
const uiIcons = {};
for (const file of fs.readdirSync(uiIconsDir).sort()) {
    if (!file.endsWith('.svg')) continue;
    const key = file.slice(0, -4);
    uiIcons[key] = fs.readFileSync(path.join(uiIconsDir, file), 'utf8').trim();
}
const badgesDir = path.join(ROOT, 'src', 'icons', '_folder_badges');
const folderBadges = {};
for (const file of fs.readdirSync(badgesDir).sort()) {
    if (!file.endsWith('.svg')) continue;
    const key = file.slice(0, -4);
    folderBadges[key] = fs.readFileSync(path.join(badgesDir, file), 'utf8').trim();
}

fs.writeFileSync(
    path.join(ROOT, 'src', 'icons', 'ui-icons-data.ts'),
    `// Auto-generated from @liveux/file-manager-spec SVG icon assets.\n` +
    `export const UI_ICONS: Record<string, string> = ${JSON.stringify(uiIcons, null, 2)};\n\n` +
    `export const FOLDER_BADGE_ICONS: Record<string, string> = ${JSON.stringify(folderBadges, null, 2)};\n\n` +
    `export function renderUiIcon(key: string, size = 14, className = '', fallbackKey = 'file'): string {\n` +
    `    const raw = UI_ICONS[key] ?? UI_ICONS[fallbackKey] ?? '';\n` +
    `    if (!raw) return '';\n` +
    `    const cls = className ? \` class="\${className}"\` : '';\n` +
    `    return raw.replace(/<svg\\b([^>]*)>/i, (_m, attrs: string) => {\n` +
    `        const cleaned = attrs.replace(/\\s+(?:width|height|class)="[^"]*"/gi, '');\n` +
    `        return \`<svg width="\${size}" height="\${size}" aria-hidden="true"\${cls}\${cleaned}>\`;\n` +
    `    });\n` +
    `}\n`,
    'utf8',
);

// 4. Generate typed 12-language i18n bundle src/i18n/catalogs.ts
const locales = ['ar', 'de', 'en', 'es', 'fr', 'it', 'ja', 'nl', 'pl', 'pt', 'tr', 'zh_CN'];
const catalogImports = locales.map((l) => `import ${l}_catalog from './${l}.json' with { type: 'json' };`).join('\n');
// Use standard ES JSON imports (esbuild handles JSON natively without import attributes issues in CJS/TS)
const catalogData = {};
for (const l of locales) {
    catalogData[l] = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'i18n', `${l}.json`), 'utf8'));
}
fs.writeFileSync(
    path.join(ROOT, 'src', 'i18n', 'catalogs.ts'),
    `import type { LocaleCode } from '../types.js';\n\n` +
    `export const SUPPORTED_LOCALES: readonly LocaleCode[] = ${JSON.stringify(locales)} as const;\n` +
    `export const RTL_LOCALES: ReadonlySet<string> = new Set(['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'khw', 'ks', 'ps', 'sd', 'syr', 'ug', 'ur', 'yi']);\n\n` +
    `export const I18N_CATALOGS: Record<LocaleCode, Record<string, string>> = ${JSON.stringify(catalogData)};\n\n` +
    `export function normalizeLocale(raw?: string | null): LocaleCode {\n` +
    `    const val = String(raw ?? 'en').trim().replace(/-/g, '_');\n` +
    `    if (val in I18N_CATALOGS) return val as LocaleCode;\n` +
    `    const lower = val.toLowerCase();\n` +
    `    if (lower.startsWith('zh')) return 'zh_CN';\n` +
    `    const base = lower.split('_')[0] ?? 'en';\n` +
    `    if (base in I18N_CATALOGS) return base as LocaleCode;\n` +
    `    return 'en';\n` +
    `}\n\n` +
    `export function isRtlLocale(raw?: string | null): boolean {\n` +
    `    const base = String(raw ?? 'en').trim().replace(/_/g, '-').split('-')[0]?.toLowerCase() ?? 'en';\n` +
    `    return RTL_LOCALES.has(base);\n` +
    `}\n\n` +
    `export function resolveBcp47Locale(raw?: string | null): string {\n` +
    `    const norm = normalizeLocale(raw);\n` +
    `    return norm.replace(/_/g, '-');\n` +
    `}\n\n` +
    `export function getCatalog(locale?: string | null, overrides?: Record<string, string>): Record<string, string> {\n` +
    `    const code = normalizeLocale(locale);\n` +
    `    const base = { ...I18N_CATALOGS.en, ...I18N_CATALOGS[code] };\n` +
    `    return overrides ? { ...base, ...overrides } : base;\n` +
    `}\n\n` +
    `export function translate(key: string, params: Record<string, string | number> = {}, locale?: string | null, overrides?: Record<string, string>): string {\n` +
    `    const cat = getCatalog(locale, overrides);\n` +
    `    let msg = cat[key] ?? I18N_CATALOGS.en[key] ?? key;\n` +
    `    for (const [k, v] of Object.entries(params)) {\n` +
    `        msg = msg.replaceAll(k, String(v));\n` +
    `    }\n` +
    `    return msg;\n` +
    `}\n`,
    'utf8',
);

console.log('Engine adaptation, UI icons data, and 12-language i18n catalogs generated!');
