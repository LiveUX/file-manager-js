/**
 * Security utilities for @liveux/file-manager/server and browser demo transports.
 * Mirrors LiveUX FileManagerBundle security invariants:
 *  - Strict path normalization & traversal prevention
 *  - Windows reserved filename & hidden/dot-segment rejection
 *  - SVG XSS sanitization
 *  - Timing-safe CSRF & HMAC token helpers
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u2028-\u202E\u2060\u2066-\u2069\uFEFF\u061C]/;
const WINDOWS_RESERVED_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9]|conin\$|conout\$)(?:\.|$)/i;
const FULLWIDTH_DOT_RE = /[\uFF0E\u3002\uFF61\uFE52\u2024]/g;
const DANGEROUS_EXTENSIONS = new Set([
    'php', 'phtml', 'phar', 'php3', 'php4', 'php5', 'php7', 'php8',
    'exe', 'bat', 'cmd', 'com', 'msi', 'dll', 'sh', 'bash', 'zsh', 'ps1',
    'jsp', 'jspx', 'asp', 'aspx', 'cgi', 'pl', 'py', 'rb', 'htaccess', 'htpasswd',
]);

export const SAFE_TEXT_PREVIEW_EXTENSIONS = new Set([
    'txt', 'md', 'markdown', 'json', 'yaml', 'yml',
    'csv', 'css', 'scss', 'ts', 'sql', 'log', 'toml',
]);

export const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico']);
export const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'ogv', 'mov', 'avi', 'mkv', 'm4v']);
export const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac']);
export const DOC_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'rtf', 'txt', 'md', 'csv']);

export class SecurityError extends Error {
    readonly status: number;
    readonly code: string;

    constructor(message: string, status = 400, code = 'errors.invalid_path') {
        super(message);
        this.name = 'SecurityError';
        this.status = status;
        this.code = code;
    }
}

export function normalizeRelativePath(raw: string): string {
    if (typeof raw !== 'string') {
        throw new SecurityError('Invalid path.', 400, 'errors.invalid_path');
    }
    if (CONTROL_CHARS_RE.test(raw)) {
        throw new SecurityError('Path contains forbidden control characters.', 400, 'errors.invalid_path');
    }
    const trimmed = raw.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (trimmed === '') {
        return '';
    }
    if (/^[a-z]:/i.test(trimmed)) {
        throw new SecurityError('Absolute drive paths are forbidden.', 400, 'errors.invalid_path');
    }
    const segments = trimmed.split('/');
    const out: string[] = [];
    for (const seg of segments) {
        if (seg === '') {
            throw new SecurityError('Empty path segment.', 400, 'errors.invalid_path');
        }
        const norm = seg.normalize('NFKC').replace(FULLWIDTH_DOT_RE, '.');
        if (
            norm === '.'
            || norm === '..'
            || norm.startsWith('.')
            || norm.endsWith('.')
            || norm.toLowerCase() === '.trash'
            || WINDOWS_RESERVED_RE.test(norm)
            || seg !== seg.trim()
        ) {
            throw new SecurityError(`Forbidden path segment "${seg}".`, 400, 'errors.invalid_path');
        }
        out.push(seg);
    }
    return out.join('/');
}

export function normalizeSegmentName(raw: string): string {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || trimmed.includes('/') || trimmed.includes('\\')) {
        throw new SecurityError('Invalid file or folder name.', 422, 'errors.invalid_name');
    }
    return normalizeRelativePath(trimmed);
}

export function assertSafeFilename(name: string, allowExtensions?: string[], denyExtensions?: string[]): void {
    const clean = normalizeSegmentName(name);
    const ext = getExtension(clean);
    if (ext && DANGEROUS_EXTENSIONS.has(ext)) {
        throw new SecurityError(`File type ".${ext}" is not allowed.`, 422, 'errors.file_type_denied');
    }
    if (denyExtensions && denyExtensions.length > 0 && ext && denyExtensions.map((e) => e.toLowerCase().replace(/^\./, '')).includes(ext)) {
        throw new SecurityError(`File type ".${ext}" is denied.`, 422, 'errors.file_type_denied');
    }
    if (allowExtensions && allowExtensions.length > 0 && ext && !allowExtensions.map((e) => e.toLowerCase().replace(/^\./, '')).includes(ext)) {
        throw new SecurityError(`File type ".${ext}" is not in the allowlist.`, 422, 'errors.file_type_denied');
    }
}

export function getExtension(filename: string): string {
    const idx = filename.lastIndexOf('.');
    if (idx <= 0 || idx === filename.length - 1) return '';
    return filename.slice(idx + 1).toLowerCase();
}

export function getCategory(ext: string): 'image' | 'video' | 'audio' | 'doc' | 'other' {
    if (IMAGE_EXTENSIONS.has(ext)) return 'image';
    if (VIDEO_EXTENSIONS.has(ext)) return 'video';
    if (AUDIO_EXTENSIONS.has(ext)) return 'audio';
    if (DOC_EXTENSIONS.has(ext)) return 'doc';
    return 'other';
}

export function guessMimeType(filename: string): string {
    const ext = getExtension(filename);
    const map: Record<string, string> = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
        webp: 'image/webp',
        avif: 'image/avif',
        svg: 'image/svg+xml',
        bmp: 'image/bmp',
        ico: 'image/x-icon',
        pdf: 'application/pdf',
        txt: 'text/plain; charset=utf-8',
        md: 'text/markdown; charset=utf-8',
        markdown: 'text/markdown; charset=utf-8',
        json: 'application/json; charset=utf-8',
        yaml: 'text/yaml; charset=utf-8',
        yml: 'text/yaml; charset=utf-8',
        csv: 'text/csv; charset=utf-8',
        css: 'text/css; charset=utf-8',
        scss: 'text/x-scss; charset=utf-8',
        ts: 'text/typescript; charset=utf-8',
        js: 'text/javascript; charset=utf-8',
        sql: 'text/plain; charset=utf-8',
        log: 'text/plain; charset=utf-8',
        toml: 'text/plain; charset=utf-8',
        mp4: 'video/mp4',
        webm: 'video/webm',
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        ogg: 'audio/ogg',
        zip: 'application/zip',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
    return map[ext] ?? 'application/octet-stream';
}

export function sanitizeSvg(svgContent: string): string {
    let cleaned = svgContent
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        .replace(/<script\b[\s\S]*?<\/script>/gi, '')
        .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
        .replace(/<(?:iframe|object|embed|applet|meta|link|base)\b[^>]*\/?>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpeg|jpg|gif|webp);base64,))[^"]*"|'\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpeg|jpg|gif|webp);base64,))[^']*')/gi, '');
    // Strip external http(s) hrefs inside SVG <use>/<image>
    cleaned = cleaned.replace(/(?:href|xlink:href)\s*=\s*(?:"https?:\/\/[^"]*"|'https?:\/\/[^']*')/gi, '');
    return cleaned.trim();
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
