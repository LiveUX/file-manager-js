import type {
    Capabilities,
    FileManagerEndpoints,
    FileManagerOptions,
    QuotaSummary,
    VolumeDefinition,
} from '../types.js';
import { getCatalog, isRtlLocale, normalizeLocale, resolveBcp47Locale } from '../i18n/catalogs.js';
import { renderUiIcon } from '../icons/ui-icons-data.js';
import { escapeHtml } from '../engine/js/url_guard_module.js';

export const BROWSER_CTRL = 'liveux--file-manager-bundle--browser';
export const PACKAGE_VERSION = '1.0.0';

let nextInstanceSeq = 1;

export const DEFAULT_SHELL_CAPABILITIES: Required<Capabilities> = {
    upload: true,
    remoteImport: false,
    editImage: true,
    createFolder: true,
    rename: true,
    clone: true,
    move: true,
    copy: true,
    delete: true,
    usageGuard: false,
    trashRestore: true,
    trashPurge: true,
    download: true,
    share: true,
    downloadZip: true,
    extractZip: false,
    clearCache: true,
    cacheEnabled: true,
    foldersFirst: true,
    editMetadata: true,
    aiEnrich: false,
    trashEnabled: true,
    showFolderTree: true,
    showFolderItemCount: true,
    showQuota: true,
    showQuotaDetails: true,
    showNavButtons: true,
    showHistoryButtons: true,
    showUpButton: true,
    showRefreshButton: true,
    showBreadcrumbs: true,
    showSearch: true,
    showTypeFilter: true,
    showViewToggle: true,
    showSizeSlider: true,
    showPagination: true,
    showPerPageSelector: true,
    showSort: true,
    showPerfBadge: true,
    showFullscreenButton: true,
    showSettingsButton: true,
    showFooter: true,
    showContextNav: true,
    inspectorOnFolder: false,
    allowContextMenu: true,
    allowPdfPreview: true,
    allowVideoPreview: true,
    allowDragMove: true,
    allowDropzoneUpload: true,
    confirmDelete: true,
};

function escAttr(val: string | number | boolean | null | undefined): string {
    return escapeHtml(String(val ?? ''));
}

function jsonAttr(val: unknown): string {
    return escapeHtml(JSON.stringify(val));
}

function formatBytesLabel(bytes: number): string {
    if (bytes >= 1073741824) return `${Math.round(bytes / 1073741824)}G`;
    if (bytes >= 1048576) return `${Math.round(bytes / 1048576)}M`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)}K`;
    return `${bytes}B`;
}

export interface RenderBrowserInput {
    options: FileManagerOptions;
    endpoints: Required<FileManagerEndpoints>;
    volumes: VolumeDefinition[];
    initialQuota?: QuotaSummary | null;
}

export function renderBrowserShellHtml(input: RenderBrowserInput): string {
    const { options, endpoints, volumes } = input;
    const caps: Required<Capabilities> = { ...DEFAULT_SHELL_CAPABILITIES, ...(options.capabilities ?? {}) };
    const locale = normalizeLocale(options.locale);
    const rtl = isRtlLocale(locale);
    const bcp47 = resolveBcp47Locale(locale);
    const catalog = getCatalog(locale, options.messages);
    const t = (key: string): string => catalog[key] ?? key;

    const theme = (options.theme || 'tailwind').trim();
    const colorScheme = options.colorScheme || 'auto';
    const iconSet = (options.iconSet || 'classic').trim();
    const mode = options.mode || 'inline';
    const multiple = Boolean(options.multiple);
    const viewMode = options.viewMode || 'grid';
    const sortBy = options.sortBy || 'name';
    const sortDir = options.sortDir || 'asc';
    const typeFilter = options.typeFilter || 'all';
    const perPage = Math.max(1, options.perPage || 24);
    const perPageOpts = options.perPageOptions && options.perPageOptions.length > 0 ? options.perPageOptions : [24, 48, 96];
    const itemSize = options.itemSize ?? 158;
    const cardAspect = options.cardAspectRatio || '4/3';
    const folderStyle = options.folderStyle || 'tile';
    const inspectorMode = options.inspectorMode || 'on_select';
    const treeLines = options.treeLines !== false;
    const kbd = options.keyboardShortcuts !== false;
    const thumbnailsEnabled = options.thumbnailsEnabled !== false;
    const lazyLoad = options.lazyLoad !== false;
    const zIndex = Math.max(1, options.zIndex ?? 1050);
    const uploadMaxSize = options.uploadMaxSize ?? 10 * 1024 * 1024;
    const chunkSize = options.chunkSize ?? 2 * 1024 * 1024;
    const chunkEnabled = options.chunkEnabled !== false;
    const parallelUploads = options.parallelUploads ?? 3;
    const profile = options.profile || 'default';
    const resolvedVolumes: VolumeDefinition[] = volumes.length > 0
        ? volumes
        : [{ name: options.volume || 'uploads', label: 'Media Library', driver: 'LocalFileSystem' }];
    const activeVol = resolvedVolumes.find((v) => v.name === options.volume) ?? resolvedVolumes[0]!;
    const activePath = options.path || '';
    const quota = input.initialQuota ?? options.quota ?? null;
    const instanceId = `lfm-${nextInstanceSeq++}`;
    const c = BROWSER_CTRL;

    const icon = (key: string, size = 14, cls = '', fallback = 'file'): string => renderUiIcon(key, size, cls, fallback);

    const rootAttrs: string[] = [
        `class="liveux-fm-root"`,
        `data-controller="${c}"`,
        `tabindex="-1"`,
        `lang="${escAttr(bcp47)}"`,
        `dir="${rtl ? 'rtl' : 'ltr'}"`,
        `data-${c}-profile-value="${escAttr(profile)}"`,
        `data-${c}-locale-value="${escAttr(locale)}"`,
        `data-${c}-volume-value="${escAttr(activeVol.name)}"`,
        `data-${c}-volume-label-value="${escAttr(activeVol.label)}"`,
        `data-${c}-path-value="${escAttr(activePath)}"`,
        `data-${c}-per-page-value="${perPage}"`,
        `data-${c}-per-page-options-value="${jsonAttr(perPageOpts)}"`,
        `data-${c}-view-mode-value="${escAttr(viewMode)}"`,
        `data-${c}-multiple-value="${multiple ? 'true' : 'false'}"`,
        `data-${c}-mode-value="${escAttr(mode)}"`,
        `data-${c}-type-filter-value="${escAttr(typeFilter)}"`,
        `data-${c}-sort-by-value="${escAttr(sortBy)}"`,
        `data-${c}-sort-dir-value="${escAttr(sortDir)}"`,
        `data-${c}-thumbnails-enabled-value="${thumbnailsEnabled ? 'true' : 'false'}"`,
        `data-${c}-lazy-load-value="${lazyLoad ? 'true' : 'false'}"`,
        `data-${c}-tree-lines-value="${treeLines ? 'true' : 'false'}"`,
        `data-${c}-show-tree-value="${caps.showFolderTree ? 'true' : 'false'}"`,
        `data-${c}-inspector-mode-value="${escAttr(inspectorMode)}"`,
        `data-${c}-color-scheme-value="${escAttr(colorScheme)}"`,
        `data-${c}-item-size-value="${itemSize}"`,
        `data-${c}-card-aspect-ratio-value="${escAttr(cardAspect)}"`,
        `data-${c}-folder-style-value="${escAttr(folderStyle)}"`,
        `data-${c}-keyboard-shortcuts-value="${kbd ? 'true' : 'false'}"`,
        `data-${c}-remember-last-dir-value="${options.rememberLastDir === false ? 'false' : 'true'}"`,
        `data-${c}-list-url-value="${escAttr(endpoints.list)}"`,
        `data-${c}-tree-url-value="${escAttr(endpoints.tree)}"`,
        `data-${c}-trash-url-value="${escAttr(endpoints.trash)}"`,
        `data-${c}-preview-text-url-value="${escAttr(endpoints.previewText)}"`,
        `data-${c}-action-url-value="${escAttr(endpoints.action)}"`,
        `data-${c}-upload-url-value="${escAttr(endpoints.upload)}"`,
        `data-${c}-image-edit-url-value="${escAttr(endpoints.imageEdit)}"`,
        `data-${c}-zip-url-value="${escAttr(endpoints.zip)}"`,
        `data-${c}-upload-max-size-value="${uploadMaxSize}"`,
        `data-${c}-upload-max-size-label-value="${escAttr(formatBytesLabel(uploadMaxSize))}"`,
        `data-${c}-chunk-size-value="${chunkSize}"`,
        `data-${c}-chunk-enabled-value="${chunkEnabled ? 'true' : 'false'}"`,
        `data-${c}-parallel-uploads-value="${parallelUploads}"`,
        `data-${c}-icon-set-name-value="${escAttr(iconSet)}"`,
        `data-${c}-capabilities-value="${jsonAttr(caps)}"`,
        `data-${c}-i18n-value="${jsonAttr(catalog)}"`,
        `data-${c}-bundle-version-value="${PACKAGE_VERSION}"`,
        `data-${c}-z-index-value="${zIndex}"`,
    ];

    if (options.csrfToken) {
        rootAttrs.push(`data-${c}-csrf-token-value="${escAttr(options.csrfToken)}"`);
    }
    if (options.uploadAllow && options.uploadAllow.length > 0) {
        rootAttrs.push(`data-${c}-upload-allow-value="${jsonAttr(options.uploadAllow)}"`);
    }
    if (options.uploadDeny && options.uploadDeny.length > 0) {
        rootAttrs.push(`data-${c}-upload-deny-value="${jsonAttr(options.uploadDeny)}"`);
    }
    if (quota) {
        rootAttrs.push(`data-${c}-initial-quota-value="${jsonAttr(quota)}"`);
    }
    if (colorScheme !== 'auto') {
        rootAttrs.push(`data-fm-color-scheme="${escAttr(colorScheme)}"`);
    }
    if (options.height && mode === 'inline') {
        rootAttrs.push(`style="height:${escAttr(options.height)}"`);
    }

    const quotaPct = quota?.percent ?? 0;
    const quotaLevel = quotaPct >= 90 ? 'is-danger' : (quotaPct >= 75 ? 'is-warning' : '');
    const quotaHiddenCls = quota?.enabled ? '' : 'liveux-fm-hidden';
    const quotaUsed = escAttr(quota?.usedFormatted ?? '0 B');
    const quotaMax = escAttr(quota?.maxFormatted ?? '');

    const localVolumes = resolvedVolumes.filter((v) => !v.network && v.driver !== 'AwsS3' && v.driver !== 'Cloud');
    const cloudVolumes = resolvedVolumes.filter((v) => Boolean(v.network) || v.driver === 'AwsS3' || v.driver === 'Cloud');
    const renderVolGroup = (vol: VolumeDefinition): string => {
        const isActive = vol.name === activeVol.name && activePath === '';
        const vIcon = vol.icon || (vol.network || vol.driver === 'AwsS3' || vol.driver === 'Cloud' ? 'cloud' : 'disk');
        return `<div class="liveux-fm-vol-group" role="none" data-volume-group="${escAttr(vol.name)}"><div class="liveux-fm-tree-row${isActive ? ' is-active' : ''}" role="treeitem" aria-selected="${isActive ? 'true' : 'false'}" tabindex="0" data-tree-node="1" data-volume="${escAttr(vol.name)}" data-path="">${icon(vIcon, 15, 'liveux-fm-shrink-0', 'disk')}<span class="liveux-fm-truncate liveux-fm-grow">${escAttr(vol.label)}</span></div><div role="none" data-volume-tree-container="${escAttr(vol.name)}"></div></div>`;
    };

    const volumeSectionsHtml: string[] = [];
    if (localVolumes.length > 0) {
        if (resolvedVolumes.length > 1) {
            volumeSectionsHtml.push(`<div class="liveux-fm-row-between liveux-fm-sidebar-sec-head" role="none"><span class="liveux-fm-section-label">${escAttr(t('volumes.local'))}</span></div>`);
        }
        volumeSectionsHtml.push(...localVolumes.map(renderVolGroup));
    }
    if (cloudVolumes.length > 0) {
        if (localVolumes.length > 0) {
            volumeSectionsHtml.push('<hr class="liveux-fm-hr" role="none">');
        }
        volumeSectionsHtml.push(`<div class="liveux-fm-row-between liveux-fm-sidebar-sec-head" role="none"><span class="liveux-fm-section-label">${escAttr(t('volumes.network'))}</span><span class="liveux-fm-badge is-pill is-success liveux-fm-badge-2xs">${cloudVolumes.length}</span></div>`);
        volumeSectionsHtml.push(...cloudVolumes.map(renderVolGroup));
    }

    const topbarHtml = `<div class="liveux-fm-header liveux-fm-topbar">
<div class="liveux-fm-topbar-left">
${caps.showFolderTree ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-subtle" title="${escAttr(t('sidebar.toggle'))}${kbd ? ' (B)' : ''}" aria-label="${escAttr(t('sidebar.toggle'))}" aria-expanded="true" data-action="${c}#toggleSidebar">${icon('menu', 15)}</button>` : ''}
${caps.showNavButtons ? `<div class="liveux-fm-btn-group liveux-fm-shrink-0">
${caps.showHistoryButtons ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-xs liveux-fm-mobile-hide" data-${c}-target="backBtn" data-action="${c}#goBack" title="${escAttr(t('actions.back'))}" aria-label="${escAttr(t('actions.back'))}" disabled>${icon('back', 13)}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-xs liveux-fm-mobile-hide" data-${c}-target="forwardBtn" data-action="${c}#goForward" title="${escAttr(t('actions.forward'))}" aria-label="${escAttr(t('actions.forward'))}" disabled>${icon('forward', 13)}</button>` : ''}
${caps.showUpButton ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-xs" data-${c}-target="upBtn" data-action="${c}#goUp" title="${escAttr(t('actions.up'))}" aria-label="${escAttr(t('actions.up'))}"${activePath === '' ? ' disabled' : ''}>${icon('up', 13)}</button>` : ''}
${caps.showRefreshButton ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-xs" data-action="${c}#refreshCurrent" title="${escAttr(t('actions.refresh'))}" aria-label="${escAttr(t('actions.refresh'))}">${icon('refresh', 13)}</button>` : ''}
</div>` : ''}
${resolvedVolumes.length > 1 ? `<select class="liveux-fm-select liveux-fm-select-xs liveux-fm-shrink-0 ${caps.showFolderTree ? 'liveux-fm-sidebar-fallback' : ''}" aria-label="${escAttr(t('ui.select_volume'))}" data-${c}-target="volumeSelect" data-action="change->${c}#switchVolume">${resolvedVolumes.map((v) => `<option value="${escAttr(v.name)}"${v.name === activeVol.name ? ' selected' : ''}>${v.network || v.driver === 'AwsS3' || v.driver === 'Cloud' ? '☁ ' : ''}${escAttr(v.label)}</option>`).join('')}</select>` : ''}
${caps.showBreadcrumbs ? `<nav aria-label="${escAttr(t('ui.breadcrumbs_label'))}" class="liveux-fm-breadcrumbs" data-${c}-target="breadcrumbs"><a href="#" class="liveux-fm-crumb-link" title="${escAttr(activeVol.label)}" aria-current="location" data-path="" data-volume="${escAttr(activeVol.name)}">${escAttr(activeVol.label)}</a></nav>` : `<strong class="liveux-fm-title">${escAttr(t('title'))}</strong>`}
<span class="liveux-fm-count-pill liveux-fm-mono" data-${c}-target="totalCount">0</span>
<span class="liveux-fm-spinner liveux-fm-hidden" role="status" aria-live="polite" aria-label="${escAttr(t('actions.refresh'))}" data-${c}-target="spinner"></span>
</div>
<div class="liveux-fm-topbar-right">
${(caps.showSearch || caps.showTypeFilter) ? `<div class="liveux-fm-search-group">
${caps.showSearch ? `${icon('search', 13, 'liveux-fm-search-group-icon')}<input type="search" class="liveux-fm-search-group-input" placeholder="${escAttr(t('search.placeholder'))}" aria-label="${escAttr(t('search.placeholder'))}" data-${c}-target="searchInput" data-action="input->${c}#onSearchInput compositionend->${c}#onSearchInput"><button type="button" class="liveux-fm-search-group-btn" aria-pressed="false" data-${c}-target="recursiveSearchBtn" data-action="${c}#toggleRecursiveSearch" title="${escAttr(t('search.recursive_toggle'))}" aria-label="${escAttr(t('search.recursive_toggle'))}">${icon('search_deep', 13)}</button>` : ''}
${caps.showSearch && caps.showTypeFilter ? '<span class="liveux-fm-search-group-sep" aria-hidden="true"></span>' : ''}
${caps.showTypeFilter ? `<select class="liveux-fm-search-group-select" title="${escAttr(t('filters.label'))}" aria-label="${escAttr(t('filters.label'))}" data-${c}-target="typeFilters" data-action="change->${c}#setTypeFilter">${(['all', 'folder', 'image', 'doc', 'video'] as const).map((fk) => `<option value="${fk}"${typeFilter === fk ? ' selected' : ''}>${escAttr(t(`filters.${fk}`))}</option>`).join('')}</select>` : ''}
</div>` : ''}
${caps.showSort ? `<div class="liveux-fm-sort-group">
<select class="liveux-fm-sort-select" title="${escAttr(t('sort.title'))}" aria-label="${escAttr(t('sort.title'))}" data-${c}-target="sortBySelect" data-action="change->${c}#setSortBy"><option value="name"${sortBy === 'name' ? ' selected' : ''}>${escAttr(t('sort.field_name'))}</option><option value="size"${sortBy === 'size' ? ' selected' : ''}>${escAttr(t('sort.field_size'))}</option><option value="date"${sortBy === 'date' ? ' selected' : ''}>${escAttr(t('sort.field_date'))}</option><option value="type"${sortBy === 'type' ? ' selected' : ''}>${escAttr(t('sort.field_type'))}</option></select>
<button type="button" class="liveux-fm-sort-dir liveux-fm-mono" data-${c}-target="sortDirBtn" data-action="${c}#toggleSortDir" title="${escAttr(t(sortDir === 'desc' ? 'sort.desc' : 'sort.asc'))}" aria-label="${escAttr(t(sortDir === 'desc' ? 'sort.desc' : 'sort.asc'))}">${sortDir === 'asc' ? '↑' : '↓'}</button>
</div>` : ''}
${caps.showViewToggle ? `<div class="liveux-fm-segmented" data-${c}-target="viewButtons">
<button type="button" class="${viewMode === 'grid' ? 'is-active' : ''}" aria-pressed="${viewMode === 'grid' ? 'true' : 'false'}" data-view="grid" data-action="${c}#setViewMode" title="${escAttr(t('ui.view_grid'))}" aria-label="${escAttr(t('ui.view_grid'))}">${icon('grid', 13)}</button>
<button type="button" class="${viewMode === 'list' ? 'is-active' : ''}" aria-pressed="${viewMode === 'list' ? 'true' : 'false'}" data-view="list" data-action="${c}#setViewMode" title="${escAttr(t('ui.view_list'))}" aria-label="${escAttr(t('ui.view_list'))}">${icon('list', 13)}</button>
</div>` : ''}
${caps.showQuota ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-xs liveux-fm-quota-pill ${quotaLevel} ${quotaHiddenCls} ${caps.showFolderTree ? 'liveux-fm-sidebar-fallback' : ''}" data-${c}-target="quotaPill" data-action="${c}#openQuotaDetailsModal" title="${escAttr(t('quota.click_hint'))}">${icon('quota', 13)} <span class="liveux-fm-mono" dir="ltr" data-${c}-target="quotaPillText">${quotaUsed} / ${quotaMax}</span></button>` : ''}
${caps.trashEnabled ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-xs ${caps.showFolderTree ? 'liveux-fm-sidebar-fallback' : ''}" data-${c}-target="trashBtn" data-action="${c}#toggleTrash" title="${escAttr(t('trash.title'))}" aria-label="${escAttr(t('trash.title'))}">${icon('trash', 13)}</button>` : ''}
${caps.createFolder ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-xs" data-${c}-target="newFolderBtn" data-action="${c}#openNewFolderModal" title="${escAttr(t('actions.new_folder'))}" aria-label="${escAttr(t('actions.new_folder'))}">${icon('new_folder', 14)}</button>` : ''}
${caps.upload ? `<input type="file" multiple hidden class="liveux-fm-hidden" data-${c}-target="fileInput" data-action="change->${c}#onFileInputChange"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-btn-xs" data-${c}-target="uploadBtn" data-action="${c}#openUploadModal" title="${escAttr(t('actions.upload'))}" aria-label="${escAttr(t('actions.upload'))}">${icon('upload', 13)} <span class="liveux-fm-hide-sm">${escAttr(t('actions.upload'))}</span></button>` : ''}
${caps.showPerfBadge ? `<span class="liveux-fm-badge is-neutral liveux-fm-mono liveux-fm-hide-md" data-${c}-target="perfBadge">0ms</span>` : ''}
</div>
${(caps.showFullscreenButton || caps.showSettingsButton || mode !== 'inline') ? `<div class="liveux-fm-topbar-end">
<span class="liveux-fm-topbar-sep liveux-fm-mobile-hide" aria-hidden="true"></span>
${caps.showFullscreenButton ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-subtle liveux-fm-mobile-dialog-hide" data-${c}-target="fullscreenBtn" data-action="${c}#toggleFullscreen" title="${escAttr(t('actions.fullscreen'))}" aria-label="${escAttr(t('actions.fullscreen'))}">${icon('fullscreen', 14)}</button>` : ''}
${caps.showSettingsButton ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-subtle" data-action="${c}#toggleSettings" aria-haspopup="true" aria-expanded="false" title="${escAttr(t('settings.title'))}" aria-label="${escAttr(t('settings.title'))}">${icon('settings', 14)}</button>` : ''}
${mode !== 'inline' ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-icon liveux-fm-btn-subtle liveux-fm-topbar-close" data-action="${c}#closeDialog" title="${escAttr(t('actions.close'))}" aria-label="${escAttr(t('actions.close'))}">${icon('close', 14)}</button>` : ''}
</div>` : ''}
</div>`;

    const sidebarHtml = caps.showFolderTree ? `<aside class="liveux-fm-sidebar" aria-label="${escAttr(t('sidebar.title'))}" data-${c}-target="sidebar">
<div class="liveux-fm-sidebar-top">
<span class="liveux-fm-section-label liveux-fm-truncate liveux-fm-grow" data-${c}-target="treeTitleLabel">${escAttr(t('sidebar.title'))}</span>
<input type="search" class="liveux-fm-input liveux-fm-sidebar-filter liveux-fm-hidden" hidden placeholder="${escAttr(t('search.folders'))}" aria-label="${escAttr(t('search.folders'))}" data-${c}-target="treeSearchWrap" data-action="input->${c}#onTreeSearchInput compositionend->${c}#onTreeSearchInput">
<div class="liveux-fm-sidebar-tree-btns liveux-fm-shrink-0"><button type="button" class="liveux-fm-btn liveux-fm-btn-ghost liveux-fm-sidebar-mini-btn" title="${escAttr(t('sidebar.expand_all'))}" aria-label="${escAttr(t('sidebar.expand_all'))}" data-action="${c}#expandAllTree">+</button><button type="button" class="liveux-fm-btn liveux-fm-btn-ghost liveux-fm-sidebar-mini-btn" title="${escAttr(t('sidebar.collapse_all'))}" aria-label="${escAttr(t('sidebar.collapse_all'))}" data-action="${c}#collapseAllTree">−</button><button type="button" class="liveux-fm-btn liveux-fm-btn-ghost liveux-fm-sidebar-mini-btn liveux-fm-mobile-only" title="${escAttr(t('actions.close'))}" aria-label="${escAttr(t('actions.close'))}" data-action="${c}#closeMobileSidebar">✕</button></div>
</div>
<div class="liveux-fm-sidebar-scroll">
<div class="liveux-fm-pinned-box liveux-fm-hidden" role="tree" aria-label="${escAttr(t('sidebar.pinned'))}" data-${c}-target="pinnedFolders"></div>
<div class="liveux-fm-tree" role="tree" aria-label="${escAttr(t('sidebar.title'))}" data-${c}-target="tree" data-tree-lines="${treeLines ? 'true' : 'false'}">${volumeSectionsHtml.join('')}</div>
</div>
${caps.showQuota ? `<button type="button" class="liveux-fm-quota-box ${quotaHiddenCls}" data-${c}-target="quotaBox" data-action="${c}#openQuotaDetailsModal" title="${escAttr(t('quota.click_hint'))}"><span class="liveux-fm-row-between liveux-fm-text-xs"><span class="liveux-fm-row-sm liveux-fm-muted">${icon('quota', 12)}<span>${escAttr(t('quota.label'))}</span></span><span class="liveux-fm-mono liveux-fm-quota-pct ${quotaLevel}" dir="ltr" data-${c}-target="quotaPercent">${quotaPct}%</span></span><progress class="liveux-fm-progress liveux-fm-quota-meter ${quotaLevel}" max="100" value="${quotaPct}" aria-hidden="true" data-${c}-target="quotaBar"></progress><span class="liveux-fm-row-between liveux-fm-quota-sub"><span class="liveux-fm-mono" dir="ltr" data-${c}-target="quotaText">${quotaUsed} / ${quotaMax}</span><span class="liveux-fm-quota-more" aria-hidden="true">↗</span></span></button>` : ''}
${caps.trashEnabled ? `<div class="liveux-fm-sidebar-footer"><button type="button" class="liveux-fm-tree-row liveux-fm-w-full liveux-fm-row-between" data-${c}-target="sidebarTrashBtn" data-action="${c}#toggleTrash" title="${escAttr(t('trash.title'))}"><span class="liveux-fm-row">${icon('trash', 15)}<span>${escAttr(t('trash.title'))}</span></span></button></div>` : ''}
<div class="liveux-fm-sidebar-resizer" role="separator" aria-orientation="vertical" data-action="mousedown->${c}#startSidebarResize"></div>
</aside><div class="liveux-fm-sidebar-backdrop" aria-hidden="true" data-action="click->${c}#closeMobileSidebar"></div>` : '';

    const dropActions = caps.allowDropzoneUpload
        ? ` dragenter->${c}#onDropZoneDragEnter dragover->${c}#onDropZoneDragOver dragleave->${c}#onDropZoneDragLeave drop->${c}#onDropZoneDrop`
        : '';

    const mainHtml = `<div class="liveux-fm-main">
<div class="liveux-fm-content-scroll" data-${c}-target="contentArea" data-action="mousedown->${c}#onContentMouseDown click->${c}#onContentAreaClick${dropActions}"><div class="liveux-fm-empty">…</div></div>
<div class="liveux-fm-bulkbar liveux-fm-hidden" hidden data-${c}-target="bulkBar">
<div class="liveux-fm-row-sm"><span class="liveux-fm-badge is-primary liveux-fm-mono" data-${c}-target="bulkCount">0</span><span class="liveux-fm-strong">${escAttr(t('inspector.selected_count'))}</span></div>
<span class="liveux-fm-bulkbar-sep" aria-hidden="true"></span>
<div class="liveux-fm-row-sm liveux-fm-row-wrap">
${(caps.move || caps.copy) ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-xs" data-action="${c}#bulkMove">${escAttr(t(caps.move ? 'actions.move_verb' : 'actions.copy_verb'))}</button>` : ''}
${caps.downloadZip ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-outline-primary liveux-fm-btn-xs" data-action="${c}#downloadZip">${escAttr(t('actions.download_zip'))}</button>` : ''}
${caps.delete ? `<button type="button" class="liveux-fm-btn liveux-fm-btn-danger liveux-fm-btn-xs" data-action="${c}#bulkDelete">${escAttr(t('actions.delete'))}</button>` : ''}
<button type="button" class="liveux-fm-btn liveux-fm-btn-ghost liveux-fm-btn-xs" data-action="${c}#clearSelection" title="${escAttr(t('actions.cancel'))}" aria-label="${escAttr(t('actions.cancel'))}">✕</button>
</div>
</div>
<div class="liveux-fm-bulkbar liveux-fm-hidden" hidden data-${c}-target="clipboardBar">
<div class="liveux-fm-row-sm liveux-fm-minw-0"><span class="liveux-fm-badge is-accent liveux-fm-mono" data-${c}-target="clipboardCount">0</span><span class="liveux-fm-strong liveux-fm-truncate liveux-fm-clip-lbl" data-${c}-target="clipboardLabel"></span></div>
<span class="liveux-fm-bulkbar-sep" aria-hidden="true"></span>
<div class="liveux-fm-row-sm liveux-fm-shrink-0"><button type="button" class="liveux-fm-btn liveux-fm-btn-primary liveux-fm-btn-xs" data-${c}-target="clipboardPasteBtn" data-action="${c}#pasteHere">${escAttr(t('actions.paste_here'))}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-ghost liveux-fm-btn-xs" data-action="${c}#clearClipboard" title="${escAttr(t('actions.cancel'))}" aria-label="${escAttr(t('actions.cancel'))}">✕</button></div>
</div>
${caps.allowDropzoneUpload ? `<div class="liveux-fm-drop-overlay liveux-fm-hidden" hidden data-${c}-target="dropOverlay"><div class="liveux-fm-drop-overlay-card">${icon('cloud_upload', 36)}<div class="liveux-fm-strong">${escAttr(t('dropzone.title'))}</div><div class="liveux-fm-muted liveux-fm-mono liveux-fm-text-xs" data-${c}-target="dropOverlayPath"></div></div></div>` : ''}
${(caps.showPagination || caps.showFooter) && mode === 'inline' ? `<div class="liveux-fm-pagination ${caps.showFooter ? '' : 'liveux-fm-hidden'}" data-${c}-target="paginationBar">
<div class="liveux-fm-row-sm liveux-fm-minw-0">${caps.showFooter ? `<span class="liveux-fm-muted liveux-fm-truncate liveux-fm-pag-status" role="status" data-${c}-target="footerStatus"></span>` : ''}</div>
${caps.showPagination ? `<div class="liveux-fm-row-sm liveux-fm-shrink-0">
${caps.showPerPageSelector ? `<select class="liveux-fm-select liveux-fm-select-xs liveux-fm-hidden" title="${escAttr(t('sort.limit'))}" aria-label="${escAttr(t('sort.limit'))}" data-${c}-target="perPageSelect" data-action="change->${c}#setPerPage">${perPageOpts.map((opt) => `<option value="${opt}"${perPage === opt ? ' selected' : ''}>${opt}</option>`).join('')}</select>` : ''}
<div class="liveux-fm-row-sm liveux-fm-shrink-0" data-${c}-target="pagerGroup"></div>
</div>` : ''}
</div>` : ''}
</div>`;

    const inspectorHtml = inspectorMode !== 'hidden'
        ? `<aside class="liveux-fm-inspector ${inspectorMode === 'always' ? '' : 'liveux-fm-hidden'}" aria-label="${escAttr(t('inspector.title'))}"${inspectorMode === 'always' ? '' : ' hidden'} data-${c}-target="inspector"><span class="liveux-fm-section-label">${escAttr(t('inspector.title'))}</span><div class="liveux-fm-empty liveux-fm-inspector-empty">${escAttr(t('inspector.empty'))}</div></aside>`
        : '';

    const footerHtml = mode !== 'inline'
        ? `<div class="liveux-fm-footer"><div class="liveux-fm-muted liveux-fm-truncate liveux-fm-minw-0 liveux-fm-footer-status" role="status" data-${c}-target="footerStatus">${caps.showFooter ? escAttr(t('footer.hint')) : ''}</div><div class="liveux-fm-row-sm liveux-fm-shrink-0 liveux-fm-footer-controls">${caps.showPagination ? `<div class="liveux-fm-footer-pager" data-${c}-target="paginationBar">${caps.showPerPageSelector ? `<select class="liveux-fm-select liveux-fm-select-xs liveux-fm-hidden" title="${escAttr(t('sort.limit'))}" aria-label="${escAttr(t('sort.limit'))}" data-${c}-target="perPageSelect" data-action="change->${c}#setPerPage">${perPageOpts.map((opt) => `<option value="${opt}"${perPage === opt ? ' selected' : ''}>${opt}</option>`).join('')}</select>` : ''}<div class="liveux-fm-row-sm liveux-fm-shrink-0" data-${c}-target="pagerGroup"></div></div>` : ''}<div class="liveux-fm-row-sm liveux-fm-footer-actions"><button type="button" class="liveux-fm-btn" data-action="${c}#closeDialog">${escAttr(t('actions.cancel'))}</button><button type="button" class="liveux-fm-btn liveux-fm-btn-primary" data-${c}-target="confirmSelectionBtn" data-action="${c}#confirmSelection" disabled>${escAttr(t('actions.select'))}</button></div></div></div>`
        : '';

    const overlaysHtml = `${caps.allowContextMenu ? `<div class="liveux-fm-ctx-menu" role="menu" hidden data-${c}-target="contextMenu"></div>` : ''}
<div class="liveux-fm-modal-backdrop" hidden data-${c}-target="modalBackdrop" data-action="mousedown->${c}#onModalBackdropMouseDown click->${c}#closeModalFromBackdrop">
<div class="liveux-fm-modal-card" role="dialog" aria-modal="true" aria-labelledby="${instanceId}-modal-title" data-action="click->${c}#stopPropagation">
<div class="liveux-fm-modal-header"><h2 class="liveux-fm-modal-title" id="${instanceId}-modal-title" data-${c}-target="modalTitle"></h2><button type="button" class="liveux-fm-modal-close" data-action="${c}#closeModal" aria-label="${escAttr(t('actions.close'))}" title="${escAttr(t('actions.close'))}">${icon('close', 15)}</button></div>
<div class="liveux-fm-modal-content" data-${c}-target="modalBody"></div>
</div>
</div>
<div class="liveux-fm-lightbox liveux-fm-hidden" hidden role="dialog" aria-modal="true" data-${c}-target="lightbox" data-action="mousedown->${c}#onModalBackdropMouseDown click->${c}#closeLightboxFromBackdrop"></div>`;

    return `<div ${rootAttrs.join(' ')}>
<div data-liveux-theme="${escAttr(theme)}" class="liveux-fm-theme-wrap">
<div class="liveux-fm-shell"${itemSize <= 132 ? ' data-size-tier="compact"' : ''} data-sidebar-open="${caps.showFolderTree ? 'true' : 'false'}" data-${c}-target="shell">
${topbarHtml}
${caps.showSettingsButton ? `<div class="liveux-fm-popover" hidden data-${c}-target="settingsPopover"></div>` : ''}
<div class="liveux-fm-banner liveux-fm-hidden" role="status" aria-live="polite" data-${c}-target="statusBanner"></div>
${caps.upload ? `<div class="liveux-fm-upload-queue liveux-fm-hidden" data-${c}-target="uploadQueue"></div>` : ''}
<div class="liveux-fm-body">${sidebarHtml}${mainHtml}${inspectorHtml}</div>
${footerHtml}
${overlaysHtml}
</div>
</div>
</div>`;
}
