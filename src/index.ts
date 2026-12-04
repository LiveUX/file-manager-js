export type * from './types.js';

export { DomController } from './runtime/dom-controller.js';
export {
    createFileManager,
    createDialogHost,
    createFilePicker,
    openFileManager,
    ensureFileManagerGlobal,
} from './runtime/mount.js';

export { HttpTransport, resolveEndpoints } from './transport/http-transport.js';
export type { HttpTransportOptions } from './transport/http-transport.js';

export {
    DemoStorageTransport,
    createMemoryTransport,
    createIndexedDbTransport,
} from './transport/demo-transport.js';
export type { DemoStorageTransportOptions } from './transport/demo-transport.js';

export {
    SUPPORTED_LOCALES,
    RTL_LOCALES,
    I18N_CATALOGS,
    normalizeLocale,
    isRtlLocale,
    resolveBcp47Locale,
    getCatalog,
    translate,
} from './i18n/catalogs.js';

export { UI_ICONS, FOLDER_BADGE_ICONS, renderUiIcon } from './icons/ui-icons-data.js';
export { renderBrowserShellHtml, BROWSER_CTRL, DEFAULT_SHELL_CAPABILITIES } from './shell/render-browser.js';
export { renderPickerHtml, PICKER_CTRL } from './shell/render-picker.js';
export { renderDialogHostHtml, DIALOG_CTRL } from './shell/render-dialog.js';
export { registerLiveUXFileManagerElements, LiveUXFileManagerElement, LiveUXFilePickerElement } from './elements/index.js';
export * as editors from './editors/index.js';
