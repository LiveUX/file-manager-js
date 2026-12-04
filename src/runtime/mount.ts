import type {
    ColorScheme,
    DialogHostInstance,
    DialogHostOptions,
    DialogOpenOptions,
    FileManagerInstance,
    FileManagerOptions,
    FileManagerTransport,
    FilePickerInstance,
    FilePickerOptions,
    IconSetName,
    LocaleCode,
    SelectedFile,
    ThemeName,
} from '../types.js';
import BrowserController from '../engine/controllers/browser_controller.js';
import PickerController from '../engine/controllers/picker_controller.js';
import { ensureFileManagerGlobal, openFileManager as dispatchOpenFileManager } from '../engine/js/file_manager_api.js';
import { HttpTransport, resolveEndpoints } from '../transport/http-transport.js';
import { BROWSER_CTRL, renderBrowserShellHtml } from '../shell/render-browser.js';
import { PICKER_CTRL, renderPickerHtml } from '../shell/render-picker.js';
import { renderDialogHostHtml } from '../shell/render-dialog.js';
import { isRtlLocale, normalizeLocale, resolveBcp47Locale } from '../i18n/catalogs.js';

export { dispatchOpenFileManager as openFileManager, ensureFileManagerGlobal };

export function createFileManager(container: HTMLElement, initialOptions: FileManagerOptions = {}): FileManagerInstance {
    let currentOptions: FileManagerOptions = { ...initialOptions };
    let controller: BrowserController | null = null;
    let rootEl: HTMLElement | null = null;
    let selectedHandler: EventListener | null = null;

    const mountFresh = (opts: FileManagerOptions, preservePath?: { path: string; volume: string }): void => {
        teardown();
        const transport: FileManagerTransport = opts.transport ?? new HttpTransport({
            baseUrl: opts.baseUrl,
            headers: opts.headers,
        });
        const endpoints = resolveEndpoints(transport.baseUrl ?? opts.baseUrl, opts.endpoints);
        const volumes = opts.volumes ?? transport.getVolumes?.() ?? [
            { name: opts.volume || 'uploads', label: 'Media Library', driver: 'LocalFileSystem' },
        ];
        const activeVolume = preservePath?.volume || opts.volume || volumes[0]!.name;
        const activePath = preservePath?.path ?? opts.path ?? '';

        container.innerHTML = renderBrowserShellHtml({
            options: { ...opts, volume: activeVolume, path: activePath },
            endpoints,
            volumes,
            initialQuota: opts.quota ?? null,
        });

        const mountedRoot = container.firstElementChild as HTMLElement | null;
        if (!mountedRoot) {
            throw new Error('[LiveUX FileManager] Failed to render browser shell root element.');
        }
        rootEl = mountedRoot;

        selectedHandler = (e: Event) => {
            const detail = (e as CustomEvent<{ files?: SelectedFile[] }>).detail;
            if (Array.isArray(detail?.files)) {
                opts.onSelect?.(detail.files);
            }
        };
        rootEl.addEventListener('liveux:file-manager:selected', selectedHandler);

        controller = new BrowserController(rootEl, BROWSER_CTRL, (url: string, init?: RequestInit) => transport.fetch(url, init));
        controller.mount();

        // Hydrate directory & folder tree immediately from active transport
        void controller.navigateTo(activePath, activeVolume, true, { skipHistory: true });
        void controller.refreshFullTree(true, true, true);
    };

    const teardown = (): void => {
        if (rootEl && selectedHandler) {
            rootEl.removeEventListener('liveux:file-manager:selected', selectedHandler);
            selectedHandler = null;
        }
        if (controller) {
            controller.unmount();
            controller = null;
        }
        rootEl = null;
    };

    mountFresh(currentOptions);

    return {
        get element(): HTMLElement {
            return rootEl ?? container;
        },
        get controller(): unknown {
            return controller;
        },
        refresh(): void {
            if (controller) {
                void controller.refreshDirectoryAndTree({ force: true, serverRefresh: true });
            }
        },
        navigate(path: string, volume?: string): void {
            if (controller) {
                void controller.navigateTo(path, volume ?? controller.volumeValue, true);
            }
        },
        setTheme(theme: ThemeName | string): void {
            currentOptions = { ...currentOptions, theme };
            const wrap = rootEl?.querySelector<HTMLElement>('[data-liveux-theme]');
            if (wrap) {
                wrap.setAttribute('data-liveux-theme', String(theme));
            }
        },
        setColorScheme(scheme: ColorScheme): void {
            currentOptions = { ...currentOptions, colorScheme: scheme };
            if (rootEl) {
                if (scheme === 'auto') {
                    rootEl.removeAttribute('data-fm-color-scheme');
                } else {
                    rootEl.setAttribute('data-fm-color-scheme', scheme);
                }
            }
            if (controller) {
                controller.colorSchemeValue = scheme;
            }
        },
        setLocale(locale: LocaleCode | string): void {
            const keep = controller ? { path: controller.pathValue, volume: controller.volumeValue } : undefined;
            currentOptions = { ...currentOptions, locale };
            mountFresh(currentOptions, keep);
        },
        setIconSet(iconSet: IconSetName | string): void {
            const nextSet = String(iconSet || 'classic').trim() || 'classic';
            currentOptions = { ...currentOptions, iconSet: nextSet };
            if (!controller) return;
            const ctrl = controller;
            ctrl.iconSetNameValue = nextSet;
            if (ctrl._jsonValueOverrides) {
                delete ctrl._jsonValueOverrides.iconSetValue;
            }
            if (ctrl._jsonValueCache) {
                delete ctrl._jsonValueCache.iconSetValue;
            }
            ctrl.syncSharedAssetCache();
            ctrl._folderSvgCache?.clear();
            ctrl._fileTypeSvgCache?.clear();

            const rerender = (): void => {
                if (controller !== ctrl) return;
                ctrl._folderSvgCache?.clear();
                ctrl._fileTypeSvgCache?.clear();
                ctrl.applyClientView();
                ctrl.renderSidebarTree(false);
                ctrl.renderInspector?.();
            };

            if (nextSet !== 'classic') {
                void ctrl.ensureBuiltinIconsLoaded().then(rerender);
            } else {
                rerender();
            }
        },
        getSelected(): SelectedFile[] {
            if (!controller?.selectedMap) return [];
            return Array.from(controller.selectedMap.values()) as unknown as SelectedFile[];
        },
        destroy(): void {
            teardown();
            container.innerHTML = '';
        },
    };
}

export function createDialogHost(options: DialogHostOptions = {}): DialogHostInstance {
    ensureFileManagerGlobal();
    let baseOptions: Partial<FileManagerOptions> = {
        profile: options.profile,
        locale: options.locale,
        theme: options.theme,
        colorScheme: options.colorScheme,
        zIndex: options.zIndex,
        ...(options.browserOptions ?? {}),
    };

    const mountTarget = options.container ?? document.body;
    const hostWrapper = document.createElement('div');
    hostWrapper.innerHTML = renderDialogHostHtml(options);
    const hostEl = hostWrapper.firstElementChild as HTMLElement;
    mountTarget.appendChild(hostEl);

    const dialog = hostEl.querySelector<HTMLDialogElement>('dialog.liveux-fm-dialog')!;
    const body = hostEl.querySelector<HTMLElement>('.liveux-fm-dialog-body')!;

    let activeBrowser: FileManagerInstance | null = null;
    let pendingResolve: ((files: SelectedFile[]) => void) | null = null;
    let backdropDown = false;
    let prevActiveEl: HTMLElement | null = null;

    const cleanupActive = (files: SelectedFile[] = []): void => {
        if (activeBrowser) {
            activeBrowser.destroy();
            activeBrowser = null;
        }
        body.innerHTML = '';
        document.documentElement.classList.remove('liveux-fm-scroll-lock');
        if (pendingResolve) {
            const r = pendingResolve;
            pendingResolve = null;
            r(files);
        }
        if (prevActiveEl && typeof prevActiveEl.focus === 'function') {
            try { prevActiveEl.focus(); } catch { /* noop */ }
        }
        prevActiveEl = null;
    };

    const closeDialog = (files: SelectedFile[] = []): void => {
        if (dialog.open) {
            try { dialog.close(); } catch { /* noop */ }
        }
        cleanupActive(files);
    };

    const openDialog = (openOpts: DialogOpenOptions = {}): Promise<SelectedFile[]> => {
        if (pendingResolve) {
            closeDialog([]);
        }
        return new Promise<SelectedFile[]>((resolve) => {
            pendingResolve = resolve;
            prevActiveEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

            const mode = openOpts.mode === 'offcanvas' ? 'offcanvas' : 'modal';
            const position = openOpts.position || 'end';
            const mobileMode = openOpts.mobileMode || 'auto';
            const locale = normalizeLocale(openOpts.locale || baseOptions.locale);
            const rtl = isRtlLocale(locale);
            const bcp47 = resolveBcp47Locale(locale);
            const theme = openOpts.theme || baseOptions.theme || 'tailwind';
            const colorScheme = openOpts.colorScheme || baseOptions.colorScheme || 'auto';

            dialog.dataset.mode = mode;
            dialog.dataset.position = position;
            dialog.dataset.mobileMode = mobileMode;
            dialog.lang = bcp47;
            dialog.dir = rtl ? 'rtl' : 'ltr';
            if (colorScheme === 'auto') {
                dialog.removeAttribute('data-fm-color-scheme');
            } else {
                dialog.setAttribute('data-fm-color-scheme', colorScheme);
            }

            if (!dialog.open) {
                try {
                    dialog.showModal();
                } catch {
                    dialog.setAttribute('open', '');
                }
            }
            document.documentElement.classList.add('liveux-fm-scroll-lock');

            const mergedType = openOpts.type || (openOpts.filetype === 'image' ? 'image' : openOpts.filetype === 'media' ? 'video' : 'all');
            activeBrowser = createFileManager(body, {
                ...baseOptions,
                profile: openOpts.profile || baseOptions.profile || 'default',
                volume: openOpts.volume || baseOptions.volume,
                path: openOpts.path ?? baseOptions.path ?? '',
                locale,
                theme,
                colorScheme,
                iconSet: openOpts.iconSet || baseOptions.iconSet || 'classic',
                mode,
                multiple: Boolean(openOpts.multiple),
                typeFilter: (mergedType as FileManagerOptions['typeFilter']) || 'all',
                onSelect: (files) => closeDialog(files),
                onClose: () => closeDialog([]),
            });
        });
    };

    const onBackdropDown = (e: MouseEvent): void => {
        backdropDown = e.target === dialog;
    };
    const onDialogClick = (e: MouseEvent): void => {
        if (backdropDown && e.target === dialog) {
            closeDialog([]);
        }
        backdropDown = false;
    };
    const onDialogClose = (): void => {
        cleanupActive([]);
    };

    const onGlobalOpen = (e: Event): void => {
        const ce = e as CustomEvent<DialogOpenOptions & { resolve?: (files: SelectedFile[]) => void }>;
        if (!ce?.detail) return;
        e.preventDefault();
        const extResolve = ce.detail.resolve;
        void openDialog(ce.detail).then((files) => {
            extResolve?.(files);
        });
    };

    dialog.addEventListener('mousedown', onBackdropDown);
    dialog.addEventListener('click', onDialogClick);
    dialog.addEventListener('close', onDialogClose);
    window.addEventListener('liveux:file-manager:open', onGlobalOpen);
    window.dispatchEvent(new CustomEvent('liveux:file-manager:dialog-ready'));

    return {
        element: hostEl,
        open: openDialog,
        close: () => closeDialog([]),
        updateOptions(next: Partial<FileManagerOptions>): void {
            baseOptions = { ...baseOptions, ...next };
        },
        destroy(): void {
            closeDialog([]);
            dialog.removeEventListener('mousedown', onBackdropDown);
            dialog.removeEventListener('click', onDialogClick);
            dialog.removeEventListener('close', onDialogClose);
            window.removeEventListener('liveux:file-manager:open', onGlobalOpen);
            hostEl.remove();
        },
    };
}

export function createFilePicker(container: HTMLElement, initialOptions: FilePickerOptions = {}): FilePickerInstance {
    let currentOptions: FilePickerOptions = { ...initialOptions };
    let controller: PickerController | null = null;
    let rootEl: HTMLElement | null = null;
    let changeHandler: EventListener | null = null;

    const readValue = (): string | string[] => {
        const input = rootEl?.querySelector<HTMLInputElement>(`input[data-${PICKER_CTRL}-target="input"]`);
        const raw = input?.value ?? '';
        if (currentOptions.multiple) {
            try {
                const parsed = JSON.parse(raw || '[]');
                return Array.isArray(parsed) ? parsed.map(String) : [];
            } catch {
                return raw ? [raw] : [];
            }
        }
        return raw;
    };

    const teardown = (): void => {
        const input = rootEl?.querySelector<HTMLInputElement>(`input[data-${PICKER_CTRL}-target="input"]`);
        if (input && changeHandler) {
            input.removeEventListener('change', changeHandler);
            changeHandler = null;
        }
        if (controller) {
            controller.unmount();
            controller = null;
        }
        rootEl = null;
    };

    const mountFresh = (opts: FilePickerOptions): void => {
        teardown();
        container.innerHTML = renderPickerHtml(opts);
        const mounted = container.firstElementChild as HTMLElement | null;
        if (!mounted) {
            throw new Error('[LiveUX FileManager] Failed to render picker root element.');
        }
        rootEl = mounted;
        controller = new PickerController(rootEl, PICKER_CTRL);
        controller.mount();

        const input = rootEl.querySelector<HTMLInputElement>(`input[data-${PICKER_CTRL}-target="input"]`);
        if (input) {
            changeHandler = () => {
                opts.onChange?.(readValue());
            };
            input.addEventListener('change', changeHandler);
        }
    };

    mountFresh(currentOptions);

    return {
        get element(): HTMLElement {
            return rootEl ?? container;
        },
        getValue: readValue,
        setValue(value: string | string[]): void {
            currentOptions = { ...currentOptions, value };
            const input = rootEl?.querySelector<HTMLInputElement>(`input[data-${PICKER_CTRL}-target="input"]`);
            if (input) {
                input.value = currentOptions.multiple
                    ? JSON.stringify(Array.isArray(value) ? value : (value ? [value] : []))
                    : (Array.isArray(value) ? (value[0] ?? '') : value);
                controller?.syncView(true);
            }
        },
        setTheme(theme: ThemeName | string): void {
            currentOptions = { ...currentOptions, theme };
            if (rootEl) {
                rootEl.setAttribute('data-liveux-theme', String(theme));
            }
            if (controller) {
                controller.themeValue = String(theme);
            }
        },
        setColorScheme(scheme: ColorScheme): void {
            currentOptions = { ...currentOptions, colorScheme: scheme };
            if (rootEl) {
                if (scheme === 'auto') {
                    rootEl.removeAttribute('data-fm-color-scheme');
                } else {
                    rootEl.setAttribute('data-fm-color-scheme', scheme);
                }
            }
        },
        setLocale(locale: LocaleCode | string): void {
            const val = readValue();
            currentOptions = { ...currentOptions, locale, value: val };
            mountFresh(currentOptions);
        },
        destroy(): void {
            teardown();
            container.innerHTML = '';
        },
    };
}
