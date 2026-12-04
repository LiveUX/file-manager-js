import type { FileManagerEndpoints, FileManagerTransport } from '../types.js';

export interface HttpTransportOptions {
    /** Base API prefix, e.g. '/_liveux-file-manager' or '/api/file-manager' */
    baseUrl?: string;
    /** Default headers added to every request (e.g. Authorization) */
    headers?: Record<string, string>;
    /** Fetch credentials mode (default 'same-origin') */
    credentials?: RequestCredentials;
    /** Optional custom fetch implementation */
    fetch?: typeof globalThis.fetch;
}

export function resolveEndpoints(baseUrl = '/_liveux-file-manager', overrides: FileManagerEndpoints = {}): Required<FileManagerEndpoints> {
    const clean = baseUrl.replace(/\/+$/, '');
    return {
        list: overrides.list ?? `${clean}/api/list`,
        tree: overrides.tree ?? `${clean}/api/tree`,
        trash: overrides.trash ?? `${clean}/api/trash`,
        previewText: overrides.previewText ?? `${clean}/api/preview-text`,
        action: overrides.action ?? `${clean}/api/action`,
        i18n: overrides.i18n ?? `${clean}/api/i18n`,
        upload: overrides.upload ?? `${clean}/upload`,
        presign: overrides.presign ?? `${clean}/upload/presign`,
        presignComplete: overrides.presignComplete ?? `${clean}/upload/presign/complete`,
        presignAbort: overrides.presignAbort ?? `${clean}/upload/presign/abort`,
        imageEdit: overrides.imageEdit ?? `${clean}/image-edit`,
        download: overrides.download ?? `${clean}/download`,
        share: overrides.share ?? `${clean}/share`,
        zip: overrides.zip ?? `${clean}/zip`,
        thumb: overrides.thumb ?? `${clean}/thumb`,
        dialog: overrides.dialog ?? `${clean}/dialog`,
    };
}

export class HttpTransport implements FileManagerTransport {
    readonly baseUrl: string;
    private readonly defaultHeaders: Record<string, string>;
    private readonly credentials: RequestCredentials;
    private readonly fetchFn: typeof globalThis.fetch;

    constructor(options: HttpTransportOptions = {}) {
        this.baseUrl = (options.baseUrl ?? '/_liveux-file-manager').replace(/\/+$/, '');
        this.defaultHeaders = { ...(options.headers ?? {}) };
        this.credentials = options.credentials ?? 'same-origin';
        this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    }

    fetch(input: string, init: RequestInit = {}): Promise<Response> {
        const mergedHeaders = new Headers(this.defaultHeaders);
        if (init.headers) {
            const incoming = new Headers(init.headers);
            incoming.forEach((value, key) => {
                mergedHeaders.set(key, value);
            });
        }
        return this.fetchFn(input, {
            ...init,
            credentials: init.credentials ?? this.credentials,
            headers: mergedHeaders,
        });
    }
}
