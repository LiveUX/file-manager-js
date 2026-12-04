import type { DialogHostOptions } from '../types.js';
import { getCatalog, isRtlLocale, normalizeLocale, resolveBcp47Locale } from '../i18n/catalogs.js';
import { escapeHtml } from '../engine/js/url_guard_module.js';

export const DIALOG_CTRL = 'liveux--file-manager-bundle--dialog';

function esc(v: string | number | boolean | null | undefined): string {
    return escapeHtml(String(v ?? ''));
}

export function renderDialogHostHtml(options: DialogHostOptions = {}): string {
    const c = DIALOG_CTRL;
    const locale = normalizeLocale(options.locale);
    const rtl = isRtlLocale(locale);
    const bcp47 = resolveBcp47Locale(locale);
    const cat = getCatalog(locale);
    const zIndex = Math.max(1, options.zIndex ?? 1050);

    return `<div class="liveux-fm-dialog-host" data-liveux-fm-dialog-host="1" data-controller="${c}" style="--liveux-fm-z-base:${zIndex}">
<dialog class="liveux-fm-dialog" aria-label="${esc(cat['title'] ?? 'File Manager')}" lang="${esc(bcp47)}" dir="${rtl ? 'rtl' : 'ltr'}" data-${c}-target="dialog" data-mobile-mode="auto">
<div class="liveux-fm-dialog-body" data-${c}-target="body"></div>
</dialog>
</div>`;
}
