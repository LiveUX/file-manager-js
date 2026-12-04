import type { FilePickerOptions } from '../types.js';
import { getCatalog, isRtlLocale, normalizeLocale, resolveBcp47Locale } from '../i18n/catalogs.js';
import { escapeHtml } from '../engine/js/url_guard_module.js';

export const PICKER_CTRL = 'liveux--file-manager-bundle--picker';

function esc(v: string | number | boolean | null | undefined): string {
    return escapeHtml(String(v ?? ''));
}

export function renderPickerHtml(options: FilePickerOptions): string {
    const c = PICKER_CTRL;
    const locale = normalizeLocale(options.locale);
    const rtl = isRtlLocale(locale);
    const bcp47 = resolveBcp47Locale(locale);
    const cat = getCatalog(locale);
    const t = (k: string): string => cat[k] ?? k;

    const variant = options.variant || 'compact';
    const theme = options.theme || 'tailwind';
    const colorScheme = options.colorScheme || 'auto';
    const multiple = Boolean(options.multiple);
    const disabled = Boolean(options.disabled);
    const preview = options.preview !== false;
    const maxFiles = Math.max(0, options.maxFiles ?? 0);
    const btnLabel = options.buttonLabel || t('picker.select');
    const placeholder = options.placeholder || t('picker.placeholder');
    const clearLabel = options.clearLabel || t('picker.clear');
    const removeLabel = options.removeLabel || t('picker.remove');
    const fileLabel = t('ui.file_label') || 'FILE';
    const movePrev = t('pagination.prev') || 'Previous';
    const moveNext = t('pagination.next') || 'Next';
    const inputName = options.name || 'file';
    const inputId = options.id || `lfm-picker-${Math.random().toString(36).slice(2, 8)}`;

    const serializedVal = multiple
        ? JSON.stringify(Array.isArray(options.value) ? options.value : (options.value ? [options.value] : []))
        : (Array.isArray(options.value) ? (options.value[0] ?? '') : (options.value ?? ''));

    const attrs: string[] = [
        `lang="${esc(bcp47)}"`,
        `dir="${rtl ? 'rtl' : 'ltr'}"`,
        `data-controller="${c}"`,
        `data-${c}-profile-value="${esc(options.profile || 'default')}"`,
        `data-${c}-locale-value="${esc(locale)}"`,
        `data-${c}-theme-value="${esc(theme)}"`,
        `data-${c}-variant-value="${esc(variant)}"`,
        `data-${c}-multiple-value="${multiple ? 'true' : 'false'}"`,
        `data-${c}-max-files-value="${maxFiles}"`,
        `data-${c}-mode-value="${esc(options.mode || 'modal')}"`,
        `data-${c}-position-value="${esc(options.position || 'end')}"`,
        `data-${c}-return-type-value="${esc(options.returnType || 'url')}"`,
        `data-${c}-preview-value="${preview ? 'true' : 'false'}"`,
        `data-${c}-file-label-value="${esc(fileLabel)}"`,
        `data-${c}-placeholder-value="${esc(placeholder)}"`,
        `data-${c}-button-label-value="${esc(btnLabel)}"`,
        `data-${c}-remove-label-value="${esc(removeLabel)}"`,
        `data-${c}-move-prev-label-value="${esc(movePrev)}"`,
        `data-${c}-move-next-label-value="${esc(moveNext)}"`,
        `data-liveux-theme="${esc(theme)}"`,
        `class="liveux-fm-picker${disabled ? ' is-disabled' : ''}"`,
    ];

    if (options.volume) attrs.push(`data-${c}-volume-value="${esc(options.volume)}"`);
    if (options.mobileMode) attrs.push(`data-${c}-mobile-mode-value="${esc(options.mobileMode)}"`);
    if (options.previewUrlPrefix) attrs.push(`data-${c}-preview-url-prefix-value="${esc(options.previewUrlPrefix)}"`);
    if (options.thumbUrl) attrs.push(`data-${c}-thumb-url-value="${esc(options.thumbUrl)}"`);
    if (colorScheme !== 'auto') attrs.push(`data-fm-color-scheme="${esc(colorScheme)}"`);

    const disAttr = disabled ? ' disabled' : '';
    const tabAttr = disabled ? ' tabindex="-1" aria-disabled="true"' : ' tabindex="0"';

    let inner = '';
    if (multiple) {
        const hiddenInput = `<input type="hidden" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}"${disAttr} data-${c}-target="input" />`;
        if (variant === 'input') {
            inner = `${hiddenInput}<div class="liveux-fm-picker-chips" data-${c}-target="galleryGrid"></div>`;
        } else if (variant === 'dropzone') {
            inner = `${hiddenInput}<div class="liveux-fm-picker-dropzone liveux-fm-picker-dz-spaced" role="button"${tabAttr} aria-label="${esc(btnLabel)}" data-${c}-target="dropzone" data-action="click->${c}#open keydown->${c}#onDropzoneKeydown"><svg width="26" height="26" aria-hidden="true" class="liveux-fm-picker-dz-icon" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z"/></svg><div class="liveux-fm-strong liveux-fm-text-sm">${esc(btnLabel)}</div><div class="liveux-fm-muted liveux-fm-text-xs">${esc(placeholder)}</div></div><div class="liveux-fm-picker-grid" data-${c}-target="galleryGrid"></div>`;
        } else {
            inner = `${hiddenInput}<div class="liveux-fm-picker-box"><div class="liveux-fm-picker-grid" data-${c}-target="galleryGrid"></div></div>`;
        }
        const maxLabel = maxFiles > 0 ? `<span class="liveux-fm-muted">${esc(t('picker.max').replace('%max%', String(maxFiles)))}</span>` : '';
        inner += `<div class="liveux-fm-picker-meta"><span data-${c}-target="countLabel">0</span>${maxLabel}</div>`;
    } else if (variant === 'card') {
        inner = `<input type="hidden" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}"${disAttr} data-${c}-target="input" /><div class="liveux-fm-picker-vcard"><div class="liveux-fm-stage is-checker liveux-fm-picker-vcard-stage" role="button"${tabAttr} aria-label="${esc(btnLabel)}" data-${c}-target="singlePreview" data-action="click->${c}#open keydown->${c}#onDropzoneKeydown"><span class="liveux-fm-muted liveux-fm-text-sm" aria-hidden="true">🖼️</span></div><div class="liveux-fm-picker-vcard-footer"><div class="liveux-fm-truncate liveux-fm-mono liveux-fm-muted liveux-fm-text-xs"${serializedVal ? ' dir="ltr"' : ''} data-${c}-target="fileLabel">${esc(serializedVal || placeholder)}</div><div class="liveux-fm-row-sm"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-btn-xs liveux-fm-grow" data-action="${c}#open"${disAttr}>${esc(btnLabel)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-outline-danger liveux-fm-btn-xs" title="${esc(clearLabel)}" aria-label="${esc(clearLabel)}" data-${c}-target="clearBtn" data-action="${c}#clearSingle"${!serializedVal || disabled ? ' disabled' : ''}>✕</button></div></div></div>`;
    } else if (variant === 'dropzone') {
        inner = `<input type="hidden" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}"${disAttr} data-${c}-target="input" /><div class="liveux-fm-picker-dropzone" data-${c}-target="dropzone" data-action="click->${c}#open"><div class="liveux-fm-picker-dropzone-preview" data-${c}-target="singlePreview"></div><div class="liveux-fm-truncate liveux-fm-mono liveux-fm-muted liveux-fm-text-xs liveux-fm-picker-dz-lbl"${serializedVal ? ' dir="ltr"' : ''} data-${c}-target="fileLabel">${esc(serializedVal || placeholder)}</div><div class="liveux-fm-row-sm liveux-fm-picker-dz-actions"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-btn-xs" data-action="${c}#open:stop"${disAttr}>${esc(btnLabel)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-outline-danger liveux-fm-btn-xs" title="${esc(clearLabel)}" aria-label="${esc(clearLabel)}" data-${c}-target="clearBtn" data-action="${c}#clearSingle:stop"${!serializedVal || disabled ? ' disabled' : ''}>✕</button></div></div>`;
    } else if (variant === 'avatar') {
        inner = `<input type="hidden" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}"${disAttr} data-${c}-target="input" /><div class="liveux-fm-picker-avatar-wrap"><div class="liveux-fm-picker-avatar" role="button"${tabAttr} aria-label="${esc(btnLabel)}" data-${c}-target="singlePreview" data-action="click->${c}#open keydown->${c}#onDropzoneKeydown"><span class="liveux-fm-muted" aria-hidden="true">👤</span></div><div class="liveux-fm-stack liveux-fm-minw-0"><div class="liveux-fm-truncate liveux-fm-mono liveux-fm-muted liveux-fm-text-xs"${serializedVal ? ' dir="ltr"' : ''} data-${c}-target="fileLabel">${esc(serializedVal || placeholder)}</div><div class="liveux-fm-row-sm"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-btn-xs" data-action="${c}#open"${disAttr}>${esc(btnLabel)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-outline-danger liveux-fm-btn-xs" title="${esc(clearLabel)}" aria-label="${esc(clearLabel)}" data-${c}-target="clearBtn" data-action="${c}#clearSingle"${!serializedVal || disabled ? ' disabled' : ''}>✕</button></div></div></div>`;
    } else if (variant === 'input') {
        inner = `<div class="liveux-fm-picker-inputgroup"><input type="text" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}" readonly${serializedVal ? ' dir="ltr"' : ''}${disAttr} placeholder="${esc(placeholder)}" class="liveux-fm-input liveux-fm-mono liveux-fm-grow" data-${c}-target="input" /><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-shrink-0" data-action="${c}#open"${disAttr}>${esc(btnLabel)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-outline-danger liveux-fm-shrink-0" title="${esc(clearLabel)}" aria-label="${esc(clearLabel)}" data-${c}-target="clearBtn" data-action="${c}#clearSingle"${!serializedVal || disabled ? ' disabled' : ''}>✕</button></div>`;
    } else {
        inner = `<div class="liveux-fm-picker-box liveux-fm-picker-single">${preview ? `<div class="liveux-fm-stage is-checker liveux-fm-picker-thumb liveux-fm-cursor-ptr" role="button"${tabAttr} aria-label="${esc(btnLabel)}" data-${c}-target="singlePreview" data-action="click->${c}#open keydown->${c}#onDropzoneKeydown"><span class="liveux-fm-muted liveux-fm-text-sm" aria-hidden="true">🖼️</span></div>` : ''}<div class="liveux-fm-grow"><input type="text" id="${esc(inputId)}" name="${esc(inputName)}" value="${esc(serializedVal)}" readonly${serializedVal ? ' dir="ltr"' : ''}${disAttr} placeholder="${esc(placeholder)}" class="liveux-fm-input liveux-fm-mono" data-${c}-target="input" /></div><div class="liveux-fm-row-sm liveux-fm-shrink-0"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary" data-action="${c}#open"${disAttr}>${esc(btnLabel)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-outline-danger" title="${esc(clearLabel)}" aria-label="${esc(clearLabel)}" data-${c}-target="clearBtn" data-action="${c}#clearSingle"${!serializedVal || disabled ? ' disabled' : ''}>✕</button></div></div>`;
    }

    return `<div ${attrs.join(' ')}>${inner}</div>`;
}
