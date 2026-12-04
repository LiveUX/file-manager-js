import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type {
    DialogHostInstance,
    DialogHostOptions,
    DialogOpenOptions,
    FileManagerInstance,
    FileManagerOptions,
    FilePickerInstance,
    FilePickerOptions,
    SelectedFile,
} from '../types.js';
import { createDialogHost, createFileManager, createFilePicker, openFileManager } from '../runtime/mount.js';

export interface FileManagerBrowserProps extends FileManagerOptions {
    className?: string;
    style?: React.CSSProperties;
}

export const FileManagerBrowser = forwardRef<FileManagerInstance | null, FileManagerBrowserProps>(
    function FileManagerBrowser(props, ref) {
        const { className, style, ...options } = props;
        const containerRef = useRef<HTMLDivElement | null>(null);
        const instanceRef = useRef<FileManagerInstance | null>(null);
        const mountedRef = useRef(false);

        useImperativeHandle(ref, () => instanceRef.current as FileManagerInstance, []);

        // Mount once or when structural connection/mode options change
        useEffect(() => {
            const el = containerRef.current;
            if (!el) return;
            const inst = createFileManager(el, options);
            instanceRef.current = inst;
            mountedRef.current = true;
            return () => {
                mountedRef.current = false;
                inst.destroy();
                instanceRef.current = null;
            };
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [options.baseUrl, options.transport, options.profile, options.mode, options.multiple]);

        // Live-update visual & locale props without full unmount
        useEffect(() => {
            if (!mountedRef.current || !instanceRef.current) return;
            if (options.theme) instanceRef.current.setTheme(options.theme);
        }, [options.theme]);

        useEffect(() => {
            if (!mountedRef.current || !instanceRef.current) return;
            if (options.colorScheme) instanceRef.current.setColorScheme(options.colorScheme);
        }, [options.colorScheme]);

        useEffect(() => {
            if (!mountedRef.current || !instanceRef.current) return;
            if (options.iconSet) instanceRef.current.setIconSet(options.iconSet);
        }, [options.iconSet]);

        useEffect(() => {
            if (!mountedRef.current || !instanceRef.current) return;
            if (options.locale) instanceRef.current.setLocale(options.locale);
        }, [options.locale]);

        return React.createElement('div', { ref: containerRef, className, style });
    },
);

export interface FileManagerPickerProps extends FilePickerOptions {
    className?: string;
    style?: React.CSSProperties;
}

export const FileManagerPicker = forwardRef<FilePickerInstance | null, FileManagerPickerProps>(
    function FileManagerPicker(props, ref) {
        const { className, style, ...options } = props;
        const containerRef = useRef<HTMLDivElement | null>(null);
        const instanceRef = useRef<FilePickerInstance | null>(null);

        useImperativeHandle(ref, () => instanceRef.current as FilePickerInstance, []);

        useEffect(() => {
            const el = containerRef.current;
            if (!el) return;
            const inst = createFilePicker(el, options);
            instanceRef.current = inst;
            return () => {
                inst.destroy();
                instanceRef.current = null;
            };
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [options.variant, options.multiple, options.profile, options.mode, options.position]);

        useEffect(() => {
            if (instanceRef.current && options.theme) instanceRef.current.setTheme(options.theme);
        }, [options.theme]);

        useEffect(() => {
            if (instanceRef.current && options.colorScheme) instanceRef.current.setColorScheme(options.colorScheme);
        }, [options.colorScheme]);

        useEffect(() => {
            if (instanceRef.current && options.locale) instanceRef.current.setLocale(options.locale);
        }, [options.locale]);

        useEffect(() => {
            if (instanceRef.current && options.value !== undefined) {
                const current = instanceRef.current.getValue();
                if (JSON.stringify(current) !== JSON.stringify(options.value)) {
                    instanceRef.current.setValue(options.value);
                }
            }
        }, [options.value]);

        return React.createElement('div', { ref: containerRef, className, style });
    },
);

export interface FileManagerDialogHostProps extends Omit<DialogHostOptions, 'container'> {}

export function FileManagerDialogHost(props: FileManagerDialogHostProps): null {
    const hostRef = useRef<DialogHostInstance | null>(null);

    useEffect(() => {
        const host = createDialogHost(props);
        hostRef.current = host;
        return () => {
            host.destroy();
            hostRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (hostRef.current) {
            hostRef.current.updateOptions({
                profile: props.profile,
                locale: props.locale,
                theme: props.theme,
                colorScheme: props.colorScheme,
                zIndex: props.zIndex,
                ...(props.browserOptions ?? {}),
            });
        }
    }, [props.profile, props.locale, props.theme, props.colorScheme, props.zIndex, props.browserOptions]);

    return null;
}

export function useFileManager(): { open: (options?: DialogOpenOptions) => Promise<SelectedFile[]> } {
    const open = useCallback((options?: DialogOpenOptions) => openFileManager(options), []);
    return { open };
}

export { openFileManager };
export type {
    DialogHostOptions,
    DialogOpenOptions,
    FileManagerInstance,
    FileManagerOptions,
    FilePickerInstance,
    FilePickerOptions,
    SelectedFile,
};
