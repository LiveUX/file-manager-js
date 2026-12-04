declare module '*/engine/controllers/browser_controller.js' {
    import type { DomController, FetchLike } from './runtime/dom-controller.js';
    export default class BrowserController extends DomController {
        volumeValue: string;
        pathValue: string;
        localeValue: string;
        iconSetNameValue: string;
        colorSchemeValue: string;
        selectedMap: Map<string, Record<string, unknown>>;
        _jsonValueOverrides?: Record<string, unknown>;
        _jsonValueCache?: Record<string, unknown>;
        _folderSvgCache?: Map<string, string> | null;
        _fileTypeSvgCache?: Map<string, string> | null;
        constructor(element: HTMLElement, identifier: string, fetchImpl?: FetchLike);
        mount(): this;
        unmount(): void;
        syncSharedAssetCache(): void;
        ensureBuiltinIconsLoaded(): Promise<unknown>;
        navigateTo(targetPath: string, targetVolume?: string, forceReload?: boolean, options?: Record<string, unknown>): Promise<void>;
        refreshCurrent(): Promise<void>;
        refreshDirectoryAndTree(opts?: Record<string, unknown>): Promise<void>;
        refreshFullTree(force?: boolean, serverRefresh?: boolean, allowHidden?: boolean): Promise<void>;
        applyClientView(): void;
        renderSidebarTree(scrollIntoView?: boolean, options?: Record<string, unknown>): void;
        renderInspector?(): void;
    }
}

declare module '*/engine/controllers/picker_controller.js' {
    import type { DomController, FetchLike } from './runtime/dom-controller.js';
    export default class PickerController extends DomController {
        themeValue: string;
        localeValue: string;
        multipleValue: boolean;
        inputTarget: HTMLInputElement;
        hasInputTarget: boolean;
        constructor(element: HTMLElement, identifier: string, fetchImpl?: FetchLike);
        mount(): this;
        unmount(): void;
        syncView(force?: boolean): void;
    }
}

declare module '*/engine/js/file_manager_api.js' {
    import type { DialogOpenOptions, SelectedFile } from './types.js';
    export function openFileManager(options?: DialogOpenOptions): Promise<SelectedFile[]>;
    export function ensureFileManagerGlobal(): void;
}

declare module '*/engine/js/url_guard_module.js' {
    export const SAFE_DATA_IMAGE_RE: RegExp;
    export function escapeHtml(str: unknown): string;
    export function isSafeUrl(url: unknown): boolean;
    export function isSafeHttpOrPathUrl(url: unknown): boolean;
    export function isSafeSameOriginPath(url: unknown): boolean;
    export function isSafeRelativePath(val: unknown): boolean;
    export function isRtlLocale(rawLocale?: string): boolean;
    export function resolveBcp47Locale(rawLocale?: string): string;
    export function registerVirtualPreview(key: string, safeDataImageUrl: string): void;
    export function resolveVirtualPreview(urlOrPath: string): string;
    export function clearVirtualPreviews(): void;
}

declare module '*/engine/js/integrations/ckeditor5_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForCKEditor5(editor: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/editorjs_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForEditorJs(editor: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/grapesjs_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function createGrapesJsAssetManagerConfig(options?: DialogOpenOptions): Record<string, unknown>;
    export function openFileManagerForGrapesJs(editor: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/lexical_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForLexical(editor: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/quill_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForQuill(quill: unknown, options?: DialogOpenOptions): Promise<void>;
    export function createQuillImageHandler(quillOrGetter: unknown, options?: DialogOpenOptions): () => Promise<void>;
}
declare module '*/engine/js/integrations/summernote_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForSummernote(summernoteTarget: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/tinymce_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function createTinyMceFilePicker(options?: DialogOpenOptions): (callback: (url: string, meta?: Record<string, string>) => void, value: string, meta: Record<string, unknown>) => Promise<void>;
}
declare module '*/engine/js/integrations/tiptap_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function insertFromFileManager(editor: unknown, options?: DialogOpenOptions): Promise<void>;
}
declare module '*/engine/js/integrations/trix_adapter.js' {
    import type { DialogOpenOptions } from './types.js';
    export function openFileManagerForTrix(trixElement: unknown, options?: DialogOpenOptions): Promise<void>;
    export function bindTrixFileManager(trixElement: unknown, buttonElement: unknown, options?: DialogOpenOptions): () => void;
}
