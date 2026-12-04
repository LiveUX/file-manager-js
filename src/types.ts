export type ThemeName =
    | 'bootstrap5'
    | 'tailwind'
    | 'shadcn'
    | 'flowbite'
    | 'daisyui'
    | 'tabler'
    | 'preline'
    | 'material'
    | 'unstyled';

export type ColorScheme = 'auto' | 'light' | 'dark';

export type IconSetName =
    | 'classic'
    | 'windows11'
    | 'macos'
    | 'linux'
    | 'minimal'
    | 'vscode';

export type LocaleCode =
    | 'en'
    | 'tr'
    | 'fr'
    | 'de'
    | 'es'
    | 'ar'
    | 'it'
    | 'pt'
    | 'nl'
    | 'pl'
    | 'ja'
    | 'zh_CN';

export type ViewMode = 'grid' | 'list';
export type SortField = 'name' | 'size' | 'date' | 'type';
export type SortDir = 'asc' | 'desc';
export type TypeFilter = 'all' | 'folder' | 'image' | 'doc' | 'video';
export type DisplayMode = 'inline' | 'modal' | 'offcanvas';
export type OffcanvasPosition = 'start' | 'end' | 'top' | 'bottom';
export type MobileDialogMode = 'auto' | 'fullscreen' | 'sheet';
export type PickerVariant = 'compact' | 'card' | 'dropzone' | 'avatar' | 'input';
export type FolderStyle = 'tile' | 'card';
export type InspectorMode = 'on_select' | 'always' | 'hidden';

export interface VolumeDefinition {
    name: string;
    label: string;
    driver?: 'LocalFileSystem' | 'AwsS3' | 'Cloud' | string;
    network?: boolean;
    icon?: string;
}

export interface Breadcrumb {
    label: string;
    path: string;
}

export interface QuotaSummary {
    enabled: boolean;
    usedBytes: number;
    maxBytes: number;
    remainingBytes: number;
    percent: number;
    usedFormatted: string;
    maxFormatted: string;
    remainingFormatted: string;
}

export interface FocalPoint {
    x: number;
    y: number;
}

export interface FileItem {
    kind: 'file' | 'folder';
    name: string;
    path: string;
    size: number;
    mime: string;
    ext: string;
    lastModified: number;
    createdAt?: number | null;
    url?: string | null;
    downloadUrl?: string | null;
    thumbUrl?: string | null;
    width?: number | null;
    height?: number | null;
    isImage?: boolean;
    color?: string | null;
    icon?: string | null;
    pinned?: boolean;
    itemCount?: number | null;
    alt?: string | null;
    title?: string | null;
    caption?: string | null;
    tags?: string[];
    focalPoint?: FocalPoint | null;
}

export interface TreeNode {
    name: string;
    path: string;
    hasChildren: boolean;
    color?: string | null;
    icon?: string | null;
    pinned?: boolean;
    itemCount?: number | null;
    children?: TreeNode[];
}

export interface TrashEntry {
    id: string;
    name: string;
    originalPath: string;
    kind: 'file' | 'folder';
    size: number;
    mime?: string;
    deletedAt: number;
}

export interface UsageReference {
    entity: string;
    id?: string;
    label: string;
    field?: string;
    url?: string | null;
}

export interface ListResponse {
    ok: boolean;
    volume: string;
    volumeLabel?: string;
    path: string;
    fallbackApplied?: boolean;
    recursive?: boolean;
    serverPaginated?: boolean;
    filterApplied?: boolean;
    breadcrumbs: Breadcrumb[];
    urlBases?: { download?: string | null; thumb?: string | null } | null;
    items: FileItem[];
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
    fromCache?: boolean;
    durationMs?: number;
    quota?: QuotaSummary | null;
    error?: string;
}

export interface Capabilities {
    upload?: boolean;
    remoteImport?: boolean;
    editImage?: boolean;
    createFolder?: boolean;
    rename?: boolean;
    clone?: boolean;
    move?: boolean;
    copy?: boolean;
    delete?: boolean;
    usageGuard?: boolean;
    trashRestore?: boolean;
    trashPurge?: boolean;
    download?: boolean;
    share?: boolean;
    downloadZip?: boolean;
    extractZip?: boolean;
    clearCache?: boolean;
    cacheEnabled?: boolean;
    foldersFirst?: boolean;
    editMetadata?: boolean;
    aiEnrich?: boolean;
    trashEnabled?: boolean;
    showFolderTree?: boolean;
    showFolderItemCount?: boolean;
    showQuota?: boolean;
    showQuotaDetails?: boolean;
    showNavButtons?: boolean;
    showHistoryButtons?: boolean;
    showUpButton?: boolean;
    showRefreshButton?: boolean;
    showBreadcrumbs?: boolean;
    showSearch?: boolean;
    showTypeFilter?: boolean;
    showViewToggle?: boolean;
    showSizeSlider?: boolean;
    showPagination?: boolean;
    showPerPageSelector?: boolean;
    showSort?: boolean;
    showPerfBadge?: boolean;
    showFullscreenButton?: boolean;
    showSettingsButton?: boolean;
    showFooter?: boolean;
    showContextNav?: boolean;
    inspectorOnFolder?: boolean;
    allowContextMenu?: boolean;
    allowPdfPreview?: boolean;
    allowVideoPreview?: boolean;
    allowDragMove?: boolean;
    allowDropzoneUpload?: boolean;
    confirmDelete?: boolean;
}

export interface FileManagerEndpoints {
    list?: string;
    tree?: string;
    trash?: string;
    previewText?: string;
    action?: string;
    i18n?: string;
    upload?: string;
    presign?: string;
    presignComplete?: string;
    presignAbort?: string;
    imageEdit?: string;
    download?: string;
    share?: string;
    zip?: string;
    thumb?: string;
    dialog?: string;
}

export interface FileManagerTransport {
    /**
     * Execute a LiveUX FileManager HTTP request (or handle it in-memory / via IndexedDB).
     */
    fetch(input: string, init?: RequestInit): Promise<Response>;
    /**
     * Optional base URL prefix used to build default endpoint URLs.
     */
    readonly baseUrl?: string;
    /**
     * Optional initial volumes metadata provided by the transport (e.g. demo / local backends).
     */
    getVolumes?(): VolumeDefinition[];
    /**
     * Optional reset helper for demo transports.
     */
    reset?(): Promise<void> | void;
}

export interface SelectedFile {
    name: string;
    path: string;
    url: string;
    downloadUrl?: string;
    thumbUrl?: string;
    size: number;
    mime: string;
    ext: string;
    volume?: string;
    width?: number | null;
    height?: number | null;
    alt?: string | null;
    title?: string | null;
    caption?: string | null;
    focalPoint?: FocalPoint | null;
}

export interface FileManagerOptions {
    /** API prefix, e.g. '/_liveux-file-manager' or '/api/file-manager'. Ignored if custom endpoints or transport provide them. */
    baseUrl?: string;
    /** Custom per-endpoint URL overrides. */
    endpoints?: FileManagerEndpoints;
    /** Custom transport (HttpTransport, MemoryTransport, IndexedDbTransport, etc.). */
    transport?: FileManagerTransport;
    /** Extra headers sent with every HTTP request (e.g. Authorization). */
    headers?: Record<string, string>;
    /** CSRF token sent via X-LiveUX-FM-CSRF header on POST requests. */
    csrfToken?: string;
    /** Profile identifier sent to backend. */
    profile?: string;
    /** Active volume key. */
    volume?: string;
    /** Available volumes rendered in sidebar / volume switcher. */
    volumes?: VolumeDefinition[];
    /** Initial folder path. */
    path?: string;
    /** UI language code (12 built-in languages + RTL for 'ar'). */
    locale?: LocaleCode | string;
    /** Visual theme token (9 built-in themes + custom CSS token). */
    theme?: ThemeName | string;
    /** Color scheme preference. */
    colorScheme?: ColorScheme;
    /** Built-in SVG icon set. */
    iconSet?: IconSetName | string;
    /** Render mode. */
    mode?: DisplayMode;
    /** Allow multi-file selection in picker/dialog modes. */
    multiple?: boolean;
    /** Initial view layout. */
    viewMode?: ViewMode;
    /** Initial sort field & direction. */
    sortBy?: SortField;
    sortDir?: SortDir;
    /** Initial type filter. */
    typeFilter?: TypeFilter;
    /** Initial page size & options. */
    perPage?: number;
    perPageOptions?: number[];
    /** Card size in pixels (default 158). */
    itemSize?: number;
    /** Card media aspect ratio ('4/3', '1/1', '16/9', '3/4'). */
    cardAspectRatio?: '4/3' | '1/1' | '16/9' | '3/4';
    /** Folder card style. */
    folderStyle?: FolderStyle;
    /** Inspector visibility mode. */
    inspectorMode?: InspectorMode;
    /** CSS height of the inline browser container (e.g. '640px'). */
    height?: string;
    /** Fine-grained capability flags. */
    capabilities?: Capabilities;
    /** Enable thumbnails & lazy loading. */
    thumbnailsEnabled?: boolean;
    lazyLoad?: boolean;
    /** Show folder tree guide lines. */
    treeLines?: boolean;
    /** Enable keyboard shortcuts. */
    keyboardShortcuts?: boolean;
    /** Remember last visited directory in sessionStorage. */
    rememberLastDir?: boolean;
    /** Upload max size in bytes (default 10 MB) & chunk size (default 2 MB). */
    uploadMaxSize?: number;
    chunkSize?: number;
    chunkEnabled?: boolean;
    parallelUploads?: number;
    uploadAllow?: string[];
    uploadDeny?: string[];
    /** Custom i18n message overrides. */
    messages?: Record<string, string>;
    /** Quota summary shown initially (updated automatically from /api/list). */
    quota?: QuotaSummary | null;
    /** Z-index base for modals/dialogs. */
    zIndex?: number;
    /** Callback fired when files are selected in modal/offcanvas mode or double-clicked. */
    onSelect?: (files: SelectedFile[]) => void;
    /** Callback fired when user clicks Close/Cancel in modal/offcanvas mode. */
    onClose?: () => void;
}

export interface FileManagerInstance {
    readonly element: HTMLElement;
    readonly controller: unknown;
    refresh(): void;
    navigate(path: string, volume?: string): void;
    setTheme(theme: ThemeName | string): void;
    setColorScheme(scheme: ColorScheme): void;
    setLocale(locale: LocaleCode | string): void;
    setIconSet(iconSet: IconSetName | string): void;
    getSelected(): SelectedFile[];
    destroy(): void;
}

export interface DialogOpenOptions {
    profile?: string;
    volume?: string;
    path?: string;
    mode?: 'modal' | 'offcanvas';
    position?: OffcanvasPosition;
    mobileMode?: MobileDialogMode | '';
    multiple?: boolean;
    iconSet?: IconSetName | string;
    locale?: LocaleCode | string;
    theme?: ThemeName | string;
    colorScheme?: ColorScheme;
    type?: TypeFilter | '';
    filetype?: string;
}

export interface DialogHostOptions {
    /** Base options merged into every opened dialog browser instance. */
    browserOptions?: Partial<FileManagerOptions>;
    /** Optional SSR frame URL (for Symfony / Pure PHP SSR dialogs). When omitted, renders client-side in 0ms. */
    frameUrl?: string;
    profile?: string;
    locale?: LocaleCode | string;
    theme?: ThemeName | string;
    colorScheme?: ColorScheme;
    zIndex?: number;
    container?: HTMLElement;
}

export interface DialogHostInstance {
    readonly element: HTMLElement;
    open(options?: DialogOpenOptions): Promise<SelectedFile[]>;
    close(): void;
    updateOptions(options: Partial<FileManagerOptions>): void;
    destroy(): void;
}

export interface FilePickerOptions {
    name?: string;
    id?: string;
    value?: string | string[];
    profile?: string;
    volume?: string;
    locale?: LocaleCode | string;
    theme?: ThemeName | string;
    colorScheme?: ColorScheme;
    variant?: PickerVariant;
    multiple?: boolean;
    maxFiles?: number;
    mode?: 'modal' | 'offcanvas';
    position?: OffcanvasPosition;
    mobileMode?: MobileDialogMode | '';
    returnType?: 'url' | 'path' | 'json';
    preview?: boolean;
    previewUrlPrefix?: string;
    thumbUrl?: string;
    disabled?: boolean;
    buttonLabel?: string;
    placeholder?: string;
    clearLabel?: string;
    removeLabel?: string;
    onChange?: (value: string | string[]) => void;
}

export interface FilePickerInstance {
    readonly element: HTMLElement;
    getValue(): string | string[];
    setValue(value: string | string[]): void;
    setTheme(theme: ThemeName | string): void;
    setColorScheme(scheme: ColorScheme): void;
    setLocale(locale: LocaleCode | string): void;
    destroy(): void;
}
