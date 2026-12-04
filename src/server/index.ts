import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Breadcrumb, QuotaSummary, VolumeDefinition } from '../types.js';
import { getCatalog, normalizeLocale } from '../i18n/catalogs.js';
import {
    assertSafeFilename,
    formatBytes,
    getCategory,
    getExtension,
    guessMimeType,
    IMAGE_EXTENSIONS,
    normalizeRelativePath,
    normalizeSegmentName,
    SAFE_TEXT_PREVIEW_EXTENSIONS,
    sanitizeSvg,
    SecurityError,
} from './security.js';
import { buildZipArchive, type ZipInputEntry } from './zip.js';

export interface ServerVolumeConfig {
    name: string;
    label: string;
    root: string;
    urlPrefix?: string;
    maxStorageBytes?: number;
    readOnly?: boolean;
}

export interface ServerAuthContext {
    request: Request;
    action: string;
    profile: string;
    volume: string;
    path: string;
    targetPath?: string;
}

export interface FileManagerServerConfig {
    volumes: ServerVolumeConfig[];
    baseUrl?: string;
    csrfToken?: string | ((request: Request) => string | Promise<string>);
    csrfRequired?: boolean;
    shareSecret?: string;
    uploadMaxSizeBytes?: number;
    uploadAllow?: string[];
    uploadDeny?: string[];
    trashEnabled?: boolean;
    /** Optional fail-closed authorizer callback. Return false to reject with 403. */
    authorize?: (ctx: ServerAuthContext) => boolean | Promise<boolean>;
}

interface StoredMeta {
    folders: Record<string, { color?: string | null; icon?: string | null; pinned?: boolean }>;
    files: Record<string, { alt?: string; title?: string; caption?: string; tags?: string[]; focalPoint?: { x: number; y: number } | null }>;
}

interface TrashRecord {
    id: string;
    name: string;
    originalPath: string;
    isFolder: boolean;
    size: number;
    deletedAt: number;
    storedName: string;
}

const MAX_TEXT_PREVIEW_BYTES = 65536;
const META_FILENAME = '.liveux-fm-meta.json';
const TRASH_DIRNAME = '.trash';
const TRASH_INDEX_FILENAME = 'index.json';
const CHUNK_DIRNAME = '.liveux-fm-chunks';

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            ...extraHeaders,
        },
    });
}

function buildBreadcrumbs(cleanPath: string): Breadcrumb[] {
    if (!cleanPath) return [];
    const parts = cleanPath.split('/');
    const out: Breadcrumb[] = [];
    let acc = '';
    for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part;
        out.push({ label: part, path: acc });
    }
    return out;
}

function formatDateTime(tsSec: number): string {
    const d = new Date(tsSec * 1000);
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function timingSafeEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

async function ensureConfinedPath(rootReal: string, relPath: string): Promise<string> {
    const clean = normalizeRelativePath(relPath);
    const target = clean ? path.resolve(rootReal, clean) : rootReal;
    const rel = path.relative(rootReal, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
        throw new SecurityError('Path escapes configured storage root.', 403, 'errors.invalid_path');
    }
    // Walk deepest existing ancestor and verify realpath does not escape via symlinks
    let probe = target;
    while (true) {
        try {
            const realProbe = await fs.realpath(probe);
            const realRel = path.relative(rootReal, realProbe);
            if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
                throw new SecurityError('Symlink escape detected.', 403, 'errors.invalid_path');
            }
            break;
        } catch (err: unknown) {
            if (err instanceof SecurityError) throw err;
            const parent = path.dirname(probe);
            if (parent === probe) break;
            probe = parent;
        }
    }
    return target;
}

async function computeDirSize(absDir: string): Promise<{ bytes: number; files: number; folders: number }> {
    let bytes = 0;
    let files = 0;
    let folders = 0;
    const entries = await fs.readdir(absDir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(absDir, entry.name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
            folders += 1;
            const sub = await computeDirSize(full);
            bytes += sub.bytes;
            files += sub.files;
            folders += sub.folders;
        } else if (entry.isFile()) {
            files += 1;
            const st = await fs.stat(full).catch(() => null);
            if (st) bytes += st.size;
        }
    }
    return { bytes, files, folders };
}

export function createFileManagerHandler(config: FileManagerServerConfig): (request: Request) => Promise<Response> {
    if (!config.volumes || config.volumes.length === 0) {
        throw new Error('[LiveUX FileManager Server] At least one volume must be configured.');
    }

    const baseUrl = (config.baseUrl ?? '/_liveux-file-manager').replace(/\/+$/, '');
    const shareSecret = config.shareSecret || crypto.randomBytes(32).toString('hex');
    const maxUploadBytes = config.uploadMaxSizeBytes ?? 10 * 1024 * 1024;
    const trashEnabled = config.trashEnabled !== false;

    const getVolume = (name?: string | null): ServerVolumeConfig => {
        if (!name) return config.volumes[0]!;
        const found = config.volumes.find((v) => v.name === name);
        if (!found) {
            throw new SecurityError(`Unknown volume "${name}".`, 400, 'errors.invalid_volume');
        }
        return found;
    };

    const getRootReal = async (vol: ServerVolumeConfig): Promise<string> => {
        await fs.mkdir(vol.root, { recursive: true });
        return fs.realpath(vol.root);
    };

    const readMeta = async (rootReal: string): Promise<StoredMeta> => {
        const metaPath = path.join(rootReal, META_FILENAME);
        try {
            const raw = await fs.readFile(metaPath, 'utf8');
            const parsed = JSON.parse(raw) as Partial<StoredMeta>;
            return {
                folders: parsed.folders && typeof parsed.folders === 'object' ? parsed.folders : {},
                files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
            };
        } catch {
            return { folders: {}, files: {} };
        }
    };

    const writeMeta = async (rootReal: string, meta: StoredMeta): Promise<void> => {
        await fs.writeFile(path.join(rootReal, META_FILENAME), JSON.stringify(meta, null, 2), 'utf8');
    };

    const readTrashIndex = async (rootReal: string): Promise<TrashRecord[]> => {
        try {
            const raw = await fs.readFile(path.join(rootReal, TRASH_DIRNAME, TRASH_INDEX_FILENAME), 'utf8');
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const writeTrashIndex = async (rootReal: string, list: TrashRecord[]): Promise<void> => {
        const dir = path.join(rootReal, TRASH_DIRNAME);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, TRASH_INDEX_FILENAME), JSON.stringify(list, null, 2), 'utf8');
    };

    const assertAuthorized = async (ctx: ServerAuthContext): Promise<void> => {
        if (config.authorize) {
            const ok = await config.authorize(ctx);
            if (!ok) {
                throw new SecurityError('Access denied.', 403, 'errors.access_denied');
            }
        }
    };

    const assertCsrf = async (request: Request, formToken?: string): Promise<void> => {
        if (config.csrfRequired === false || !config.csrfToken) return;
        const expected = typeof config.csrfToken === 'function' ? await config.csrfToken(request) : config.csrfToken;
        if (!expected) return;
        const submitted = request.headers.get('X-LiveUX-FM-CSRF') || formToken || '';
        if (!submitted || !timingSafeEquals(submitted, expected)) {
            throw new SecurityError('Invalid or missing CSRF token.', 403, 'errors.csrf_invalid');
        }
    };

    const buildQuota = async (vol: ServerVolumeConfig, rootReal: string): Promise<QuotaSummary | null> => {
        if (!vol.maxStorageBytes || vol.maxStorageBytes <= 0) return null;
        const stats = await computeDirSize(rootReal);
        const remaining = Math.max(0, vol.maxStorageBytes - stats.bytes);
        const pct = Math.min(100, Math.round((stats.bytes / vol.maxStorageBytes) * 1000) / 10);
        return {
            enabled: true,
            usedBytes: stats.bytes,
            maxBytes: vol.maxStorageBytes,
            remainingBytes: remaining,
            percent: pct,
            usedFormatted: formatBytes(stats.bytes),
            maxFormatted: formatBytes(vol.maxStorageBytes),
            remainingFormatted: formatBytes(remaining),
        };
    };

    const serializeFile = (
        vol: ServerVolumeConfig,
        profile: string,
        relPath: string,
        name: string,
        size: number,
        mtimeSec: number,
        ctimeSec: number,
        meta: StoredMeta,
    ): Record<string, unknown> => {
        const ext = getExtension(name);
        const isImg = IMAGE_EXTENSIONS.has(ext);
        const qs = `profile=${encodeURIComponent(profile)}&volume=${encodeURIComponent(vol.name)}&path=${encodeURIComponent(relPath)}`;
        const downloadUrl = `${baseUrl}/download?${qs}`;
        const inlineUrl = vol.urlPrefix
            ? `${vol.urlPrefix.replace(/\/+$/, '')}/${relPath.split('/').map(encodeURIComponent).join('/')}`
            : `${downloadUrl}&inline=1`;
        const thumbUrl = isImg ? `${baseUrl}/thumb?${qs}&v=${mtimeSec}` : null;
        return {
            kind: 'file',
            name,
            path: relPath,
            size,
            sizeFormatted: formatBytes(size),
            extension: ext,
            ext,
            mime: guessMimeType(name),
            category: getCategory(ext),
            lastModified: mtimeSec,
            createdAt: ctimeSec,
            isImage: isImg,
            url: inlineUrl,
            downloadUrl,
            thumbUrl,
            meta: meta.files[relPath] ?? null,
        };
    };

    const listFullTree = async (rootReal: string, meta: StoredMeta, maxDepth = 6): Promise<Array<Record<string, unknown>>> => {
        const out: Array<Record<string, unknown>> = [];
        const walk = async (absDir: string, relDir: string, depth: number): Promise<void> => {
            if (depth > maxDepth) return;
            const entries = await fs.readdir(absDir, { withFileTypes: true }).catch(() => []);
            for (const entry of entries) {
                if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
                const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
                const abs = path.join(absDir, entry.name);
                const children = await fs.readdir(abs, { withFileTypes: true }).catch(() => []);
                const visibleCount = children.filter((c) => !c.name.startsWith('.') && !c.isSymbolicLink()).length;
                const fm = meta.folders[rel] ?? {};
                out.push({
                    name: entry.name,
                    path: rel,
                    parent: relDir,
                    color: fm.color ?? null,
                    icon: fm.icon ?? null,
                    pinned: Boolean(fm.pinned),
                    itemCount: visibleCount,
                });
                await walk(abs, rel, depth + 1);
            }
        };
        await walk(rootReal, '', 0);
        return out;
    };

    return async function handleFileManagerRequest(request: Request): Promise<Response> {
        const started = performance.now();
        try {
            const url = new URL(request.url, 'http://localhost');
            let subPath = url.pathname;
            if (subPath.startsWith(baseUrl)) {
                subPath = subPath.slice(baseUrl.length);
            }
            subPath = subPath.replace(/\/+$/, '') || '/';
            const method = request.method.toUpperCase();

            // 1. GET /api/i18n
            if (method === 'GET' && subPath === '/api/i18n') {
                const locale = normalizeLocale(url.searchParams.get('locale'));
                const messages = getCatalog(locale);
                return jsonResponse({ ok: true, locale, messages });
            }

            // 2. GET /api/list
            if (method === 'GET' && subPath === '/api/list') {
                const profile = url.searchParams.get('profile') || 'default';
                const vol = getVolume(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                await assertAuthorized({ request, action: 'view', profile, volume: vol.name, path: cleanPath });

                const rootReal = await getRootReal(vol);
                const absDir = await ensureConfinedPath(rootReal, cleanPath);
                const meta = await readMeta(rootReal);
                const search = (url.searchParams.get('search') || '').trim().toLowerCase();
                const recursive = url.searchParams.get('recursive') === '1' && search !== '';
                const typeFilter = url.searchParams.get('type') || 'all';
                const sortBy = url.searchParams.get('sortBy') || 'name';
                const sortDir = url.searchParams.get('sortDir') === 'desc' ? 'desc' : 'asc';
                const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
                const perPage = Math.min(500, Math.max(1, Number(url.searchParams.get('perPage') || 24) || 24));
                const wantsAll = url.searchParams.get('all') === '1';

                const items: Array<Record<string, unknown>> = [];
                const collectDir = async (dirAbs: string, dirRel: string, depth: number): Promise<void> => {
                    const entries = await fs.readdir(dirAbs, { withFileTypes: true }).catch(() => []);
                    for (const entry of entries) {
                        if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
                        const itemRel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
                        const itemAbs = path.join(dirAbs, entry.name);
                        const st = await fs.stat(itemAbs).catch(() => null);
                        if (!st) continue;
                        const mtimeSec = Math.floor(st.mtimeMs / 1000);
                        const ctimeSec = Math.floor((st.birthtimeMs || st.mtimeMs) / 1000);

                        if (entry.isDirectory()) {
                            if (!recursive || entry.name.toLowerCase().includes(search)) {
                                const childList = await fs.readdir(itemAbs).catch(() => []);
                                const fm = meta.folders[itemRel] ?? {};
                                items.push({
                                    kind: 'folder',
                                    name: entry.name,
                                    path: itemRel,
                                    color: fm.color ?? null,
                                    icon: fm.icon ?? null,
                                    pinned: Boolean(fm.pinned),
                                    lastModified: mtimeSec,
                                    itemCount: childList.filter((n) => !n.startsWith('.')).length,
                                });
                            }
                            if (recursive && depth < 6) {
                                await collectDir(itemAbs, itemRel, depth + 1);
                            }
                        } else if (entry.isFile()) {
                            if (!search || entry.name.toLowerCase().includes(search)) {
                                items.push(serializeFile(vol, profile, itemRel, entry.name, st.size, mtimeSec, ctimeSec, meta));
                            }
                        }
                    }
                };
                await collectDir(absDir, cleanPath, 0);

                const filtered = items.filter((item) => {
                    if (!recursive && search && !String(item.name).toLowerCase().includes(search)) return false;
                    if (typeFilter === 'all') return true;
                    if (typeFilter === 'folder') return item.kind === 'folder';
                    if (item.kind !== 'file') return false;
                    return item.category === typeFilter;
                });

                filtered.sort((a, b) => {
                    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
                    let cmp = 0;
                    if (sortBy === 'size') cmp = Number(a.size ?? 0) - Number(b.size ?? 0);
                    else if (sortBy === 'date') cmp = Number(a.lastModified ?? 0) - Number(b.lastModified ?? 0);
                    else if (sortBy === 'type') cmp = String(a.extension ?? '').localeCompare(String(b.extension ?? ''));
                    else cmp = String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: 'base' });
                    return sortDir === 'desc' ? -cmp : cmp;
                });

                const total = filtered.length;
                const serverPaginated = !wantsAll && !recursive && total > 500;
                const pagedItems = serverPaginated ? filtered.slice((page - 1) * perPage, page * perPage) : filtered;
                const quota = await buildQuota(vol, rootReal);
                const tree = url.searchParams.get('includeTree') === '1' ? await listFullTree(rootReal, meta) : undefined;

                return jsonResponse({
                    ok: true,
                    volume: vol.name,
                    volumeLabel: vol.label,
                    path: cleanPath,
                    fallbackApplied: false,
                    recursive,
                    serverPaginated,
                    filterApplied: serverPaginated,
                    breadcrumbs: buildBreadcrumbs(cleanPath),
                    items: pagedItems,
                    total,
                    page: serverPaginated ? page : 1,
                    perPage,
                    totalPages: Math.max(1, Math.ceil(total / perPage)),
                    fromCache: false,
                    durationMs: Math.round((performance.now() - started) * 10) / 10,
                    quota,
                    ...(tree !== undefined ? { tree } : {}),
                });
            }

            // 3. GET /api/tree
            if (method === 'GET' && subPath === '/api/tree') {
                const profile = url.searchParams.get('profile') || 'default';
                const vol = getVolume(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                await assertAuthorized({ request, action: 'view', profile, volume: vol.name, path: cleanPath });

                const rootReal = await getRootReal(vol);
                const meta = await readMeta(rootReal);
                if (url.searchParams.get('full') === '1') {
                    return jsonResponse({ ok: true, volume: vol.name, folders: await listFullTree(rootReal, meta) });
                }
                const absDir = await ensureConfinedPath(rootReal, cleanPath);
                const entries = await fs.readdir(absDir, { withFileTypes: true }).catch(() => []);
                const folders: Array<Record<string, unknown>> = [];
                for (const e of entries) {
                    if (!e.isDirectory() || e.isSymbolicLink() || e.name.startsWith('.')) continue;
                    const rel = cleanPath ? `${cleanPath}/${e.name}` : e.name;
                    const children = await fs.readdir(path.join(absDir, e.name)).catch(() => []);
                    const fm = meta.folders[rel] ?? {};
                    folders.push({
                        name: e.name,
                        path: rel,
                        parent: cleanPath,
                        color: fm.color ?? null,
                        icon: fm.icon ?? null,
                        pinned: Boolean(fm.pinned),
                        itemCount: children.filter((n) => !n.startsWith('.')).length,
                    });
                }
                return jsonResponse({ ok: true, volume: vol.name, folders });
            }

            // 4. GET /api/trash
            if (method === 'GET' && subPath === '/api/trash') {
                const profile = url.searchParams.get('profile') || 'default';
                const vol = getVolume(url.searchParams.get('volume'));
                await assertAuthorized({ request, action: 'view', profile, volume: vol.name, path: '' });
                const rootReal = await getRootReal(vol);
                const records = await readTrashIndex(rootReal);
                const entries = records.map((r) => ({
                    id: r.id,
                    name: r.name,
                    originalPath: r.originalPath,
                    isFolder: r.isFolder,
                    size: r.size,
                    deletedAt: formatDateTime(r.deletedAt),
                    deletedAtTs: r.deletedAt,
                }));
                return jsonResponse({ ok: true, entries, quota: await buildQuota(vol, rootReal) });
            }

            // 5. GET /api/preview-text
            if (method === 'GET' && subPath === '/api/preview-text') {
                const profile = url.searchParams.get('profile') || 'default';
                const vol = getVolume(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                if (!cleanPath) throw new SecurityError('Path is required.', 400);
                await assertAuthorized({ request, action: 'view', profile, volume: vol.name, path: cleanPath });

                const ext = getExtension(cleanPath);
                if (!SAFE_TEXT_PREVIEW_EXTENSIONS.has(ext)) {
                    throw new SecurityError('Preview is not supported for this file type.', 422, 'errors.preview_unsupported');
                }
                const rootReal = await getRootReal(vol);
                const absFile = await ensureConfinedPath(rootReal, cleanPath);
                const st = await fs.stat(absFile);
                const handle = await fs.open(absFile, 'r');
                try {
                    const readLen = Math.min(st.size, MAX_TEXT_PREVIEW_BYTES);
                    const buf = Buffer.alloc(readLen);
                    await handle.read(buf, 0, readLen, 0);
                    return jsonResponse({
                        ok: true,
                        content: buf.toString('utf8'),
                        truncated: st.size > MAX_TEXT_PREVIEW_BYTES,
                        size: st.size,
                        ext,
                    });
                } finally {
                    await handle.close();
                }
            }

            // 6. GET /download & GET /thumb
            if (method === 'GET' && (subPath === '/download' || subPath === '/thumb')) {
                const profile = url.searchParams.get('profile') || 'default';
                const vol = getVolume(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                if (!cleanPath) throw new SecurityError('Path is required.', 400);
                await assertAuthorized({ request, action: 'download', profile, volume: vol.name, path: cleanPath });

                const rootReal = await getRootReal(vol);
                const absFile = await ensureConfinedPath(rootReal, cleanPath);
                const data = await fs.readFile(absFile);
                const fileName = path.posix.basename(cleanPath);
                const mime = guessMimeType(fileName);
                const inline = subPath === '/thumb' || url.searchParams.get('inline') === '1';

                const headers: Record<string, string> = {
                    'Content-Type': mime,
                    'Content-Length': String(data.byteLength),
                    'X-Content-Type-Options': 'nosniff',
                    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fileName.replace(/["\\\r\n]/g, '_')}"`,
                    'Cache-Control': subPath === '/thumb' ? 'private, max-age=86400' : 'private, no-store',
                };
                if (inline) {
                    headers['Content-Security-Policy'] = 'sandbox';
                }
                return new Response(data, { status: 200, headers });
            }

            // 7. GET /share
            if (method === 'GET' && subPath === '/share') {
                const token = url.searchParams.get('token') || '';
                const [payloadB64, sig] = token.split('.');
                if (!payloadB64 || !sig) throw new SecurityError('Invalid share link.', 403);
                const expectedSig = crypto.createHmac('sha256', shareSecret).update(payloadB64).digest('base64url');
                if (!timingSafeEquals(sig, expectedSig)) throw new SecurityError('Invalid share link signature.', 403);
                const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
                    v: string; p: string; exp: number; i?: boolean;
                };
                if (Date.now() / 1000 > parsed.exp) throw new SecurityError('Share link has expired.', 403);
                const vol = getVolume(parsed.v);
                const rootReal = await getRootReal(vol);
                const absFile = await ensureConfinedPath(rootReal, parsed.p);
                const data = await fs.readFile(absFile);
                const fileName = path.posix.basename(parsed.p);
                return new Response(data, {
                    status: 200,
                    headers: {
                        'Content-Type': guessMimeType(fileName),
                        'X-Content-Type-Options': 'nosniff',
                        'Content-Security-Policy': 'sandbox',
                        'Content-Disposition': `${parsed.i ? 'inline' : 'attachment'}; filename="${fileName.replace(/["\\\r\n]/g, '_')}"`,
                    },
                });
            }

            // 8. POST /upload
            if (method === 'POST' && subPath === '/upload') {
                const form = await request.formData();
                await assertCsrf(request, String(form.get('_token') ?? ''));
                const profile = String(form.get('profile') ?? 'default');
                const vol = getVolume(String(form.get('volume') ?? '') || null);
                if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403, 'errors.access_denied');
                const dirPath = normalizeRelativePath(String(form.get('path') ?? ''));
                await assertAuthorized({ request, action: 'upload', profile, volume: vol.name, path: dirPath });

                const fileField = form.get('file');
                if (!(fileField instanceof File)) {
                    throw new SecurityError('No uploaded file provided.', 422, 'errors.upload_failed');
                }
                const originalName = normalizeSegmentName(String(form.get('originalName') || fileField.name));
                assertSafeFilename(originalName, config.uploadAllow, config.uploadDeny);

                const rootReal = await getRootReal(vol);
                const chunkIndexRaw = form.get('chunkIndex');
                const totalChunksRaw = form.get('totalChunks');
                const uploadId = String(form.get('uploadId') ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
                let finalBytes = new Uint8Array(await fileField.arrayBuffer());

                if (chunkIndexRaw !== null && totalChunksRaw !== null && uploadId) {
                    const chunkIndex = Number(chunkIndexRaw);
                    const totalChunks = Number(totalChunksRaw);
                    const chunkDir = path.join(rootReal, CHUNK_DIRNAME, uploadId);
                    await fs.mkdir(chunkDir, { recursive: true });
                    await fs.writeFile(path.join(chunkDir, `${chunkIndex}.part`), finalBytes);
                    if (chunkIndex + 1 < totalChunks) {
                        return jsonResponse({ ok: true, completed: false, chunkIndex, totalChunks });
                    }
                    const parts: Buffer[] = [];
                    let totalSize = 0;
                    for (let i = 0; i < totalChunks; i += 1) {
                        const partBuf = await fs.readFile(path.join(chunkDir, `${i}.part`));
                        totalSize += partBuf.byteLength;
                        if (totalSize > maxUploadBytes) {
                            await fs.rm(chunkDir, { recursive: true, force: true });
                            throw new SecurityError('Uploaded file exceeds max size.', 422, 'errors.file_too_large');
                        }
                        parts.push(partBuf);
                    }
                    finalBytes = new Uint8Array(Buffer.concat(parts));
                    await fs.rm(chunkDir, { recursive: true, force: true });
                } else if (finalBytes.byteLength > maxUploadBytes) {
                    throw new SecurityError('Uploaded file exceeds max size.', 422, 'errors.file_too_large');
                }

                if (getExtension(originalName) === 'svg') {
                    const sanitized = sanitizeSvg(new TextDecoder().decode(finalBytes));
                    finalBytes = new TextEncoder().encode(sanitized);
                }

                const relDest = dirPath ? `${dirPath}/${originalName}` : originalName;
                const absDest = await ensureConfinedPath(rootReal, relDest);
                await fs.mkdir(path.dirname(absDest), { recursive: true });
                await fs.writeFile(absDest, finalBytes);
                const nowSec = Math.floor(Date.now() / 1000);
                const meta = await readMeta(rootReal);
                return jsonResponse({
                    ok: true,
                    completed: true,
                    file: serializeFile(vol, profile, relDest, originalName, finalBytes.byteLength, nowSec, nowSec, meta),
                    quota: await buildQuota(vol, rootReal),
                });
            }

            // 9. POST /image-edit
            if (method === 'POST' && subPath === '/image-edit') {
                const form = await request.formData();
                await assertCsrf(request, String(form.get('_token') ?? ''));
                const profile = String(form.get('profile') ?? 'default');
                const vol = getVolume(String(form.get('volume') ?? '') || null);
                if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403, 'errors.access_denied');
                const sourcePath = normalizeRelativePath(String(form.get('path') ?? ''));
                await assertAuthorized({ request, action: 'edit_image', profile, volume: vol.name, path: sourcePath });

                const fileField = form.get('file');
                if (!(fileField instanceof File)) {
                    throw new SecurityError('Missing edited image file.', 422);
                }
                const mode = String(form.get('mode') ?? 'copy');
                const parentDir = path.posix.dirname(sourcePath) === '.' ? '' : path.posix.dirname(sourcePath);
                const targetName = mode === 'overwrite'
                    ? path.posix.basename(sourcePath)
                    : normalizeSegmentName(String(form.get('outputName') || `edited_${path.posix.basename(sourcePath)}`));
                assertSafeFilename(targetName);
                const destRel = parentDir ? `${parentDir}/${targetName}` : targetName;
                const rootReal = await getRootReal(vol);
                const absDest = await ensureConfinedPath(rootReal, destRel);
                const bytes = new Uint8Array(await fileField.arrayBuffer());
                if (bytes.byteLength > maxUploadBytes) {
                    throw new SecurityError('Edited image exceeds max size.', 422, 'errors.file_too_large');
                }
                await fs.writeFile(absDest, bytes);
                return jsonResponse({ ok: true, path: destRel, message: 'Image saved.' });
            }

            // 10. POST /zip
            if (method === 'POST' && subPath === '/zip') {
                await assertCsrf(request);
                const body = (await request.json()) as { profile?: string; volume?: string; paths?: string[] };
                const profile = body.profile || 'default';
                const vol = getVolume(body.volume);
                const rawPaths = Array.isArray(body.paths) ? body.paths : [];
                if (rawPaths.length === 0) throw new SecurityError('No paths selected.', 422);

                const rootReal = await getRootReal(vol);
                const entries: ZipInputEntry[] = [];
                const addEntry = async (rel: string): Promise<void> => {
                    const clean = normalizeRelativePath(rel);
                    await assertAuthorized({ request, action: 'download', profile, volume: vol.name, path: clean });
                    const abs = await ensureConfinedPath(rootReal, clean);
                    const st = await fs.stat(abs);
                    if (st.isDirectory()) {
                        const kids = await fs.readdir(abs);
                        for (const kid of kids) {
                            if (!kid.startsWith('.')) {
                                await addEntry(`${clean}/${kid}`);
                            }
                        }
                    } else if (st.isFile()) {
                        entries.push({ name: clean, data: new Uint8Array(await fs.readFile(abs)), lastModified: st.mtime });
                    }
                };
                for (const p of rawPaths) {
                    await addEntry(p);
                }
                const zipBytes = buildZipArchive(entries);
                return new Response(Buffer.from(zipBytes), {
                    status: 200,
                    headers: {
                        'Content-Type': 'application/zip',
                        'Content-Disposition': 'attachment; filename="archive.zip"',
                        'X-Content-Type-Options': 'nosniff',
                        'Cache-Control': 'private, no-store',
                    },
                });
            }

            // 11. POST /api/action (20 RPC commands)
            if (method === 'POST' && subPath === '/api/action') {
                await assertCsrf(request);
                const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
                if (!payload || typeof payload !== 'object') {
                    throw new SecurityError('Invalid JSON payload.', 400, 'errors.invalid_json');
                }
                const action = typeof payload.action === 'string' ? payload.action : '';
                const profile = typeof payload.profile === 'string' && payload.profile ? payload.profile : 'default';
                const vol = getVolume(typeof payload.volume === 'string' ? payload.volume : null);
                const rootReal = await getRootReal(vol);

                if (action === 'createFolder') {
                    if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403);
                    const parentPath = normalizeRelativePath(String(payload.parentPath ?? ''));
                    const name = normalizeSegmentName(String(payload.name ?? ''));
                    const createdRel = parentPath ? `${parentPath}/${name}` : name;
                    await assertAuthorized({ request, action: 'create_folder', profile, volume: vol.name, path: parentPath, targetPath: createdRel });
                    const abs = await ensureConfinedPath(rootReal, createdRel);
                    await fs.mkdir(abs, { recursive: Boolean(payload.ifNotExists) });
                    return jsonResponse({ ok: true, path: createdRel, message: `Folder created: ${name}` });
                }

                if (action === 'rename') {
                    if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403);
                    const oldRel = normalizeRelativePath(String(payload.path ?? ''));
                    const newName = normalizeSegmentName(String(payload.newName ?? ''));
                    const parent = path.posix.dirname(oldRel) === '.' ? '' : path.posix.dirname(oldRel);
                    const newRel = parent ? `${parent}/${newName}` : newName;
                    await assertAuthorized({ request, action: 'rename', profile, volume: vol.name, path: oldRel, targetPath: newRel });
                    const oldAbs = await ensureConfinedPath(rootReal, oldRel);
                    const newAbs = await ensureConfinedPath(rootReal, newRel);
                    const st = await fs.stat(oldAbs);
                    if (st.isFile()) assertSafeFilename(newName, config.uploadAllow, config.uploadDeny);
                    await fs.rename(oldAbs, newAbs);
                    return jsonResponse({ ok: true, path: newRel, message: `Renamed to ${newName}` });
                }

                if (action === 'clone') {
                    if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403);
                    const srcRel = normalizeRelativePath(String(payload.path ?? ''));
                    const newName = normalizeSegmentName(String(payload.newName ?? `copy_${path.posix.basename(srcRel)}`));
                    const parent = path.posix.dirname(srcRel) === '.' ? '' : path.posix.dirname(srcRel);
                    const destRel = parent ? `${parent}/${newName}` : newName;
                    await assertAuthorized({ request, action: 'clone', profile, volume: vol.name, path: srcRel, targetPath: destRel });
                    const srcAbs = await ensureConfinedPath(rootReal, srcRel);
                    const destAbs = await ensureConfinedPath(rootReal, destRel);
                    await fs.cp(srcAbs, destAbs, { recursive: true, errorOnExist: true, force: false });
                    return jsonResponse({ ok: true, path: destRel, message: `Cloned to ${newName}` });
                }

                if (action === 'move' || action === 'bulkMove') {
                    if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403);
                    const copyMode = payload.mode === 'copy' || Boolean(payload.copy);
                    const targetDir = normalizeRelativePath(String(payload.targetDir ?? payload.targetPath ?? ''));
                    const srcList = action === 'bulkMove'
                        ? (Array.isArray(payload.paths) ? payload.paths.map(String) : [])
                        : [String(payload.path ?? '')];
                    for (const rawSrc of srcList) {
                        const srcRel = normalizeRelativePath(rawSrc);
                        const baseName = path.posix.basename(srcRel);
                        const destRel = targetDir ? `${targetDir}/${baseName}` : baseName;
                        if (destRel === srcRel || destRel.startsWith(`${srcRel}/`)) {
                            throw new SecurityError('Cannot move a folder into itself.', 422);
                        }
                        await assertAuthorized({ request, action: copyMode ? 'copy' : 'move', profile, volume: vol.name, path: srcRel, targetPath: destRel });
                        const srcAbs = await ensureConfinedPath(rootReal, srcRel);
                        const destAbs = await ensureConfinedPath(rootReal, destRel);
                        if (copyMode) {
                            await fs.cp(srcAbs, destAbs, { recursive: true });
                        } else {
                            await fs.rename(srcAbs, destAbs);
                        }
                    }
                    return jsonResponse({ ok: true, message: copyMode ? 'Items copied.' : 'Items moved.' });
                }

                if (action === 'delete') {
                    if (vol.readOnly) throw new SecurityError('Volume is read-only.', 403);
                    const rawPaths = Array.isArray(payload.paths)
                        ? payload.paths.map(String)
                        : (typeof payload.path === 'string' ? [payload.path] : []);
                    const trashList = trashEnabled ? await readTrashIndex(rootReal) : [];
                    for (const raw of rawPaths) {
                        const rel = normalizeRelativePath(raw);
                        await assertAuthorized({ request, action: 'delete', profile, volume: vol.name, path: rel });
                        const abs = await ensureConfinedPath(rootReal, rel);
                        const st = await fs.stat(abs);
                        if (trashEnabled) {
                            const id = crypto.randomBytes(8).toString('hex');
                            const storedName = `${id}_${path.posix.basename(rel)}`;
                            const trashDir = path.join(rootReal, TRASH_DIRNAME);
                            await fs.mkdir(trashDir, { recursive: true });
                            const size = st.isDirectory() ? (await computeDirSize(abs)).bytes : st.size;
                            await fs.rename(abs, path.join(trashDir, storedName));
                            trashList.push({
                                id,
                                name: path.posix.basename(rel),
                                originalPath: rel,
                                isFolder: st.isDirectory(),
                                size,
                                deletedAt: Math.floor(Date.now() / 1000),
                                storedName,
                            });
                        } else {
                            await fs.rm(abs, { recursive: true, force: true });
                        }
                    }
                    if (trashEnabled) await writeTrashIndex(rootReal, trashList);
                    return jsonResponse({ ok: true, message: 'Deleted.', quota: await buildQuota(vol, rootReal) });
                }

                if (action === 'restoreTrash') {
                    const id = String(payload.id ?? '');
                    const trashList = await readTrashIndex(rootReal);
                    const idx = trashList.findIndex((t) => t.id === id);
                    if (idx < 0) throw new SecurityError('Trash entry not found.', 404);
                    const rec = trashList[idx]!;
                    await assertAuthorized({ request, action: 'trash_restore', profile, volume: vol.name, path: rec.originalPath });
                    const destAbs = await ensureConfinedPath(rootReal, rec.originalPath);
                    await fs.mkdir(path.dirname(destAbs), { recursive: true });
                    await fs.rename(path.join(rootReal, TRASH_DIRNAME, rec.storedName), destAbs);
                    trashList.splice(idx, 1);
                    await writeTrashIndex(rootReal, trashList);
                    return jsonResponse({ ok: true, message: 'Restored.' });
                }

                if (action === 'purgeTrash') {
                    const id = String(payload.id ?? '');
                    const trashList = await readTrashIndex(rootReal);
                    const idx = trashList.findIndex((t) => t.id === id);
                    if (idx < 0) throw new SecurityError('Trash entry not found.', 404);
                    const rec = trashList[idx]!;
                    await assertAuthorized({ request, action: 'trash_purge', profile, volume: vol.name, path: rec.originalPath });
                    await fs.rm(path.join(rootReal, TRASH_DIRNAME, rec.storedName), { recursive: true, force: true });
                    trashList.splice(idx, 1);
                    await writeTrashIndex(rootReal, trashList);
                    return jsonResponse({ ok: true, message: 'Permanently deleted.' });
                }

                if (action === 'emptyTrash') {
                    await assertAuthorized({ request, action: 'trash_purge', profile, volume: vol.name, path: '' });
                    await fs.rm(path.join(rootReal, TRASH_DIRNAME), { recursive: true, force: true });
                    return jsonResponse({ ok: true, message: 'Trash emptied.' });
                }

                if (action === 'saveMetadata' || action === 'togglePin') {
                    const rel = normalizeRelativePath(String(payload.path ?? ''));
                    await assertAuthorized({ request, action: 'edit_metadata', profile, volume: vol.name, path: rel });
                    const meta = await readMeta(rootReal);
                    const prev = meta.folders[rel] ?? {};
                    if (action === 'togglePin') {
                        meta.folders[rel] = { ...prev, pinned: !prev.pinned };
                    } else {
                        meta.folders[rel] = {
                            ...prev,
                            color: typeof payload.color === 'string' && payload.color ? payload.color : null,
                            icon: typeof payload.icon === 'string' && payload.icon ? payload.icon : null,
                        };
                    }
                    await writeMeta(rootReal, meta);
                    return jsonResponse({ ok: true, message: 'Saved.' });
                }

                if (action === 'saveFileMetadata') {
                    const rel = normalizeRelativePath(String(payload.path ?? ''));
                    await assertAuthorized({ request, action: 'edit_metadata', profile, volume: vol.name, path: rel });
                    const meta = await readMeta(rootReal);
                    const rawFp = payload.focalPoint as { x?: unknown; y?: unknown } | null | undefined;
                    const focalPoint = rawFp && typeof rawFp === 'object' && typeof rawFp.x === 'number' && typeof rawFp.y === 'number'
                        ? { x: Math.min(1, Math.max(0, rawFp.x)), y: Math.min(1, Math.max(0, rawFp.y)) }
                        : null;
                    meta.files[rel] = {
                        alt: typeof payload.alt === 'string' ? payload.alt : undefined,
                        title: typeof payload.title === 'string' ? payload.title : undefined,
                        caption: typeof payload.caption === 'string' ? payload.caption : undefined,
                        tags: Array.isArray(payload.tags) ? payload.tags.map(String) : undefined,
                        focalPoint,
                    };
                    await writeMeta(rootReal, meta);
                    return jsonResponse({ ok: true, message: 'Saved.' });
                }

                if (action === 'createShareLink') {
                    const rel = normalizeRelativePath(String(payload.path ?? ''));
                    await assertAuthorized({ request, action: 'share', profile, volume: vol.name, path: rel });
                    const ttl = Math.min(30 * 86400, Math.max(60, Number(payload.ttl ?? 86400)));
                    const exp = Math.floor(Date.now() / 1000) + ttl;
                    const payloadB64 = Buffer.from(JSON.stringify({ v: vol.name, p: rel, exp, i: Boolean(payload.inline) })).toString('base64url');
                    const sig = crypto.createHmac('sha256', shareSecret).update(payloadB64).digest('base64url');
                    return jsonResponse({
                        ok: true,
                        url: `${baseUrl}/share?token=${payloadB64}.${sig}`,
                        expiresAt: new Date(exp * 1000).toISOString(),
                    });
                }

                if (action === 'quotaDetails') {
                    const quota = await buildQuota(vol, rootReal);
                    const stats = await computeDirSize(rootReal);
                    return jsonResponse({
                        ok: true,
                        quota,
                        fileCount: stats.files,
                        folderCount: stats.folders,
                        byType: [],
                        topFolders: [],
                        largestFiles: [],
                        trashBytes: 0,
                        trashFormatted: '0 B',
                    });
                }

                if (action === 'clearCache' || action === 'checkUsage' || action === 'abortUpload') {
                    return jsonResponse({ ok: true, usage: [], message: 'OK' });
                }

                throw new SecurityError(`Unknown action "${action}".`, 422, 'errors.unknown_action');
            }

            return jsonResponse({ ok: false, error: 'Not Found' }, 404);
        } catch (err: unknown) {
            if (err instanceof SecurityError) {
                return jsonResponse({ ok: false, error: err.message, code: err.code }, err.status);
            }
            const msg = err instanceof Error ? err.message : 'Internal Server Error';
            return jsonResponse({ ok: false, error: msg }, 500);
        }
    };
}

/**
 * Convenience wrapper for Next.js App Router (`app/api/file-manager/[...slug]/route.ts`).
 *
 * Example:
 * ```ts
 * export const { GET, POST } = createNextFileManagerRouteHandlers({
 *   baseUrl: '/api/file-manager',
 *   volumes: [{ name: 'uploads', label: 'Uploads', root: './public/uploads', urlPrefix: '/uploads' }],
 * });
 * ```
 */
export function createNextFileManagerRouteHandlers(config: FileManagerServerConfig): {
    GET: (request: Request) => Promise<Response>;
    POST: (request: Request) => Promise<Response>;
} {
    const handler = createFileManagerHandler(config);
    return { GET: handler, POST: handler };
}

export function getVolumeDefinitions(volumes: ServerVolumeConfig[]): VolumeDefinition[] {
    return volumes.map((v) => ({
        name: v.name,
        label: v.label,
        driver: 'LocalFileSystem',
        network: false,
    }));
}
