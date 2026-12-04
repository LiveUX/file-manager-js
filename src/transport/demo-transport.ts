import type { Breadcrumb, FileManagerTransport, FocalPoint, QuotaSummary, VolumeDefinition } from '../types.js';
import { getCatalog, normalizeLocale } from '../i18n/catalogs.js';
import { registerVirtualPreview } from '../engine/js/url_guard_module.js';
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
    SecurityError,
} from '../server/security.js';
import { buildZipArchive, type ZipInputEntry } from '../server/zip.js';

export interface DemoFileRecord {
    kind: 'file';
    volume: string;
    path: string;
    name: string;
    size: number;
    mime: string;
    lastModified: number;
    createdAt: number;
    /** Data URL (`data:image/png;base64,...`) for binary/images or UTF-8 text content for text files */
    dataUrl?: string;
    textContent?: string;
    meta?: {
        alt?: string;
        title?: string;
        caption?: string;
        tags?: string[];
        focalPoint?: FocalPoint | null;
    } | null;
}

export interface DemoFolderRecord {
    kind: 'folder';
    volume: string;
    path: string;
    name: string;
    lastModified: number;
    color?: string | null;
    icon?: string | null;
    pinned?: boolean;
}

export interface DemoTrashRecord {
    id: string;
    volume: string;
    name: string;
    originalPath: string;
    isFolder: boolean;
    size: number;
    deletedAt: number;
    snapshot: Array<DemoFileRecord | DemoFolderRecord>;
}

interface DemoStoreState {
    folders: DemoFolderRecord[];
    files: DemoFileRecord[];
    trash: DemoTrashRecord[];
}

export interface DemoStorageTransportOptions {
    /** Persist changes in browser IndexedDB (default false for MemoryTransport, true for IndexedDbTransport). */
    persist?: boolean;
    /** IndexedDB database name (default 'liveux-fm-demo-v1'). */
    dbName?: string;
    /** Custom base URL matched by internal router (default '/_liveux-demo-fm'). */
    baseUrl?: string;
    /** Custom volumes list. */
    volumes?: VolumeDefinition[];
    /** Max virtual storage quota per volume in bytes (default 50 MB). */
    maxQuotaBytes?: number;
}

// Valid 1x1 PNG fallback for non-browser (Node.js) unit test environments
const FALLBACK_1X1_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function renderDemoArtworkPng(
    title: string,
    subtitle: string,
    colors: [string, string, string],
    width = 960,
    height = 640,
    shape: 'waves' | 'cards' | 'avatar' | 'product' | 'chart' = 'waves',
): string {
    if (typeof document === 'undefined') return FALLBACK_1X1_PNG;
    try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return FALLBACK_1X1_PNG;

        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, colors[0]);
        grad.addColorStop(0.55, colors[1]);
        grad.addColorStop(1, colors[2]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Decorative geometric accents
        ctx.save();
        if (shape === 'waves') {
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath();
            ctx.arc(width * 0.82, height * 0.22, height * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.09)';
            ctx.beginPath();
            ctx.arc(width * 0.16, height * 0.85, height * 0.42, 0, Math.PI * 2);
            ctx.fill();
        } else if (shape === 'cards') {
            for (let i = 0; i < 3; i += 1) {
                ctx.fillStyle = `rgba(255,255,255,${0.12 + i * 0.05})`;
                const bx = width * (0.08 + i * 0.29);
                const by = height * 0.18;
                ctx.fillRect(bx, by, width * 0.25, height * 0.42);
            }
        } else if (shape === 'avatar') {
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.arc(width / 2, height * 0.38, width * 0.19, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(width / 2, height * 0.92, width * 0.34, Math.PI, 0);
            ctx.fill();
        } else if (shape === 'product') {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.beginPath();
            ctx.arc(width * 0.68, height * 0.5, height * 0.32, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(width * 0.68, height * 0.5, height * 0.22, 0, Math.PI * 2);
            ctx.stroke();
        } else if (shape === 'chart') {
            const bars = [0.35, 0.58, 0.44, 0.78, 0.64, 0.88, 0.72];
            bars.forEach((h, idx) => {
                ctx.fillStyle = idx === 5 ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.28)';
                const bw = width * 0.07;
                const bh = height * 0.48 * h;
                ctx.fillRect(width * 0.14 + idx * (bw + 24), height * 0.72 - bh, bw, bh);
            });
        }
        ctx.restore();

        // Subtle glass badge
        ctx.fillStyle = 'rgba(15,23,42,0.34)';
        const padX = Math.round(width * 0.06);
        const boxH = Math.round(height * 0.22);
        const boxY = height - boxH - Math.round(height * 0.07);
        ctx.fillRect(padX, boxY, width - padX * 2, boxH);

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.round(height * 0.062)}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(title, padX + 26, boxY + Math.round(boxH * 0.48));

        ctx.fillStyle = 'rgba(255,255,255,0.84)';
        ctx.font = `500 ${Math.round(height * 0.036)}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(subtitle, padX + 26, boxY + Math.round(boxH * 0.80));

        return canvas.toDataURL('image/png');
    } catch {
        return FALLBACK_1X1_PNG;
    }
}

function estimateDataUrlBytes(dataUrl: string): number {
    const comma = dataUrl.indexOf(',');
    if (comma < 0) return dataUrl.length;
    return Math.round((dataUrl.length - comma - 1) * 0.75);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
    const comma = dataUrl.indexOf(',');
    const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    if (typeof atob === 'function') {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
}

async function blobToDataUrl(blob: Blob): Promise<string> {
    if (typeof FileReader !== 'undefined') {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
            reader.readAsDataURL(blob);
        });
    }
    const buf = new Uint8Array(await blob.arrayBuffer());
    const b64 = Buffer.from(buf).toString('base64');
    return `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
}

function createInitialSeedState(): DemoStoreState {
    const now = Math.floor(Date.now() / 1000);
    const day = 86400;

    const imgHero = renderDemoArtworkPng('LiveUX FileManager', '9 Themes · 6 Icon Sets · 12 Languages', ['#0ea5e9', '#6366f1', '#1e1b4b'], 1200, 720, 'waves');
    const imgWatch = renderDemoArtworkPng('Chrono Titanium', 'Product Photography · 4:3 Studio', ['#0f172a', '#334155', '#0ea5e9'], 960, 720, 'product');
    const imgShoes = renderDemoArtworkPng('Aero Runner X', 'E-Commerce Catalog · WebP Ready', ['#f97316', '#ec4899', '#7c3aed'], 960, 720, 'product');
    const imgDash = renderDemoArtworkPng('Analytics Overview', 'Dark UI · Live Quota & Metrics', ['#111827', '#1d4ed8', '#06b6d4'], 1280, 720, 'chart');
    const imgCards = renderDemoArtworkPng('Design System', 'Tailwind · Shadcn · Flowbite · DaisyUI', ['#10b981', '#0d9488', '#0f766e'], 960, 640, 'cards');
    const imgAvatar1 = renderDemoArtworkPng('Ada Lovelace', 'Lead Architect', ['#6366f1', '#8b5cf6', '#ec4899'], 512, 512, 'avatar');
    const imgAvatar2 = renderDemoArtworkPng('Deniz Kaya', 'Product Designer', ['#0ea5e9', '#14b8a6', '#10b981'], 512, 512, 'avatar');
    const imgCloud = renderDemoArtworkPng('Cloudfront CDN Edge', 'AWS S3 / Cloudflare R2 Asset', ['#f59e0b', '#ea580c', '#9a3412'], 1200, 720, 'waves');

    const readmeMd = `# LiveUX FileManager Ecosystem

Welcome to the **zero-backend interactive demo**! Everything you do here runs locally in your browser via \`DemoStorageTransport\` (backed by \`IndexedDB\`).

## Try These Features
- **Switch Themes:** Try all 9 built-in themes (\`tailwind\`, \`shadcn\`, \`bootstrap5\`, \`flowbite\`, \`daisyui\`, \`tabler\`, \`preline\`, \`material\`, \`unstyled\`) + Dark Mode.
- **12 Languages + RTL:** Switch to **العربية (Arabic)** to see live RTL layout & keyboard inversion.
- **Inline Image Editor:** Right-click any image → *Edit Image* to crop, rotate, flip, resize, and save!
- **Drag & Drop + Upload:** Drop files from your computer directly onto this panel.
- **Trash & Restore:** Delete any file and restore it from the Recycle Bin.
`;

    const configJson = JSON.stringify({
        ecosystem: 'LiveUX FileManager',
        version: '1.0.0',
        themes: ['bootstrap5', 'tailwind', 'shadcn', 'flowbite', 'daisyui', 'tabler', 'preline', 'material', 'unstyled'],
        iconSets: ['classic', 'windows11', 'macos', 'linux', 'minimal', 'vscode'],
        locales: ['en', 'tr', 'fr', 'de', 'es', 'ar', 'it', 'pt', 'nl', 'pl', 'ja', 'zh_CN'],
        backends: ['Pure PHP 8.3+', 'Symfony 6.4/7.x/8.x', 'Node.js / Next.js', 'Go (net/http)', 'Rust (Axum + OpenDAL)'],
    }, null, 2);

    const protocolYaml = `openapi: 3.1.0
info:
  title: LiveUX FileManager HTTP Protocol
  version: 1.0.0
endpoints:
  - GET  /api/list
  - GET  /api/tree
  - GET  /api/trash
  - GET  /api/preview-text
  - POST /api/action
  - POST /upload
  - POST /image-edit
  - POST /zip
  - GET  /download
  - GET  /thumb
`;

    const metricsCsv = `month,uploads,bandwidth_gb,cache_hit_ratio\n2026-08,14200,184.5,98.4%\n2026-09,19850,241.2,99.1%\n2026-10,27410,312.8,99.3%\n2026-11,34900,408.0,99.6%\n`;

    const folders: DemoFolderRecord[] = [
        { kind: 'folder', volume: 'media', path: 'campaigns', name: 'campaigns', lastModified: now - day * 2, color: '#6366f1', icon: 'star', pinned: true },
        { kind: 'folder', volume: 'media', path: 'campaigns/launch-2026', name: 'launch-2026', lastModified: now - day, color: '#0ea5e9', icon: 'globe', pinned: false },
        { kind: 'folder', volume: 'media', path: 'products', name: 'products', lastModified: now - day * 3, color: '#10b981', icon: 'bag', pinned: true },
        { kind: 'folder', volume: 'media', path: 'docs', name: 'docs', lastModified: now - day * 4, color: '#f59e0b', icon: 'doc', pinned: false },
        { kind: 'folder', volume: 'media', path: 'team', name: 'team', lastModified: now - day * 5, color: '#ec4899', icon: 'users', pinned: false },
        { kind: 'folder', volume: 'cloud_s3', path: 'cdn-assets', name: 'cdn-assets', lastModified: now - day, color: '#f97316', icon: 'globe', pinned: true },
        { kind: 'folder', volume: 'cloud_s3', path: 'backups', name: 'backups', lastModified: now - day * 6, color: '#64748b', icon: 'archive', pinned: false },
    ];

    const files: DemoFileRecord[] = [
        {
            kind: 'file', volume: 'media', path: 'hero-showcase.png', name: 'hero-showcase.png',
            size: estimateDataUrlBytes(imgHero), mime: 'image/png', lastModified: now - 3600, createdAt: now - day * 3,
            dataUrl: imgHero,
            meta: { alt: 'LiveUX FileManager Hero Banner', title: 'Hero Showcase', caption: 'Zero-dependency multi-platform DAM', tags: ['hero', 'banner', 'featured'], focalPoint: { x: 0.5, y: 0.42 } },
        },
        {
            kind: 'file', volume: 'media', path: 'design-system.png', name: 'design-system.png',
            size: estimateDataUrlBytes(imgCards), mime: 'image/png', lastModified: now - 7200, createdAt: now - day * 2,
            dataUrl: imgCards,
            meta: { alt: 'Nine Built-in Themes Preview', title: 'Design System', tags: ['themes', 'ui'], focalPoint: { x: 0.5, y: 0.5 } },
        },
        {
            kind: 'file', volume: 'media', path: 'README.md', name: 'README.md',
            size: new TextEncoder().encode(readmeMd).byteLength, mime: 'text/markdown; charset=utf-8',
            lastModified: now - 1800, createdAt: now - day * 5, textContent: readmeMd,
        },
        {
            kind: 'file', volume: 'media', path: 'campaigns/launch-2026/analytics-dashboard.png', name: 'analytics-dashboard.png',
            size: estimateDataUrlBytes(imgDash), mime: 'image/png', lastModified: now - day, createdAt: now - day * 2,
            dataUrl: imgDash,
            meta: { alt: 'Dark Mode Analytics Dashboard', tags: ['campaign', 'dark-mode'] },
        },
        {
            kind: 'file', volume: 'media', path: 'products/chrono-titanium.png', name: 'chrono-titanium.png',
            size: estimateDataUrlBytes(imgWatch), mime: 'image/png', lastModified: now - day * 2, createdAt: now - day * 4,
            dataUrl: imgWatch,
            meta: { alt: 'Chrono Titanium Watch', title: 'Chrono Titanium', tags: ['watch', 'catalog'] },
        },
        {
            kind: 'file', volume: 'media', path: 'products/aero-runner-x.png', name: 'aero-runner-x.png',
            size: estimateDataUrlBytes(imgShoes), mime: 'image/png', lastModified: now - day * 3, createdAt: now - day * 4,
            dataUrl: imgShoes,
            meta: { alt: 'Aero Runner X Sneakers', title: 'Aero Runner X', tags: ['shoes', 'featured'] },
        },
        {
            kind: 'file', volume: 'media', path: 'docs/liveux-config.json', name: 'liveux-config.json',
            size: new TextEncoder().encode(configJson).byteLength, mime: 'application/json; charset=utf-8',
            lastModified: now - day, createdAt: now - day * 3, textContent: configJson,
        },
        {
            kind: 'file', volume: 'media', path: 'docs/protocol-openapi.yaml', name: 'protocol-openapi.yaml',
            size: new TextEncoder().encode(protocolYaml).byteLength, mime: 'text/yaml; charset=utf-8',
            lastModified: now - day * 2, createdAt: now - day * 3, textContent: protocolYaml,
        },
        {
            kind: 'file', volume: 'media', path: 'docs/storage-metrics.csv', name: 'storage-metrics.csv',
            size: new TextEncoder().encode(metricsCsv).byteLength, mime: 'text/csv; charset=utf-8',
            lastModified: now - day * 2, createdAt: now - day * 4, textContent: metricsCsv,
        },
        {
            kind: 'file', volume: 'media', path: 'team/ada-lovelace.png', name: 'ada-lovelace.png',
            size: estimateDataUrlBytes(imgAvatar1), mime: 'image/png', lastModified: now - day * 4, createdAt: now - day * 8,
            dataUrl: imgAvatar1,
            meta: { alt: 'Ada Lovelace Avatar', tags: ['team', 'avatar'] },
        },
        {
            kind: 'file', volume: 'media', path: 'team/deniz-kaya.png', name: 'deniz-kaya.png',
            size: estimateDataUrlBytes(imgAvatar2), mime: 'image/png', lastModified: now - day * 4, createdAt: now - day * 8,
            dataUrl: imgAvatar2,
            meta: { alt: 'Deniz Kaya Avatar', tags: ['team', 'avatar'] },
        },
        {
            kind: 'file', volume: 'cloud_s3', path: 'cdn-assets/edge-banner.png', name: 'edge-banner.png',
            size: estimateDataUrlBytes(imgCloud), mime: 'image/png', lastModified: now - 5400, createdAt: now - day * 2,
            dataUrl: imgCloud,
            meta: { alt: 'Cloudfront CDN Edge Banner', tags: ['s3', 'r2', 'cdn'] },
        },
        {
            kind: 'file', volume: 'cloud_s3', path: 'backups/audit-2026.log', name: 'audit-2026.log',
            size: 164, mime: 'text/plain; charset=utf-8', lastModified: now - day * 5, createdAt: now - day * 5,
            textContent: '[2026-12-01 09:00:00] INFO Backup verified (SHA-256 OK)\n[2026-12-03 14:22:10] INFO R2 replication synced 0 errors\n',
        },
    ];

    const trash: DemoTrashRecord[] = [
        {
            id: 'demo-trash-1',
            volume: 'media',
            name: 'draft-notes.txt',
            originalPath: 'docs/draft-notes.txt',
            isFolder: false,
            size: 74,
            deletedAt: now - 7200,
            snapshot: [{
                kind: 'file',
                volume: 'media',
                path: 'docs/draft-notes.txt',
                name: 'draft-notes.txt',
                size: 74,
                mime: 'text/plain; charset=utf-8',
                lastModified: now - 86400,
                createdAt: now - 86400,
                textContent: 'Restorable sample draft file inside the LiveUX FileManager Recycle Bin!\n',
            }],
        },
    ];

    return { folders, files, trash };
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

function parentOf(p: string): string {
    const idx = p.lastIndexOf('/');
    return idx < 0 ? '' : p.slice(0, idx);
}

function baseNameOf(p: string): string {
    const idx = p.lastIndexOf('/');
    return idx < 0 ? p : p.slice(idx + 1);
}

function formatDateTime(tsSec: number): string {
    const d = new Date(tsSec * 1000);
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function jsonResponse(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}

export class DemoStorageTransport implements FileManagerTransport {
    readonly baseUrl: string;
    private readonly persist: boolean;
    private readonly dbName: string;
    private readonly volumes: VolumeDefinition[];
    private readonly maxQuotaBytes: number;
    private state: DemoStoreState | null = null;
    private initPromise: Promise<DemoStoreState> | null = null;

    constructor(options: DemoStorageTransportOptions = {}) {
        this.baseUrl = (options.baseUrl ?? '/_liveux-demo-fm').replace(/\/+$/, '');
        this.persist = Boolean(options.persist);
        this.dbName = options.dbName ?? 'liveux-fm-demo-v1';
        this.maxQuotaBytes = options.maxQuotaBytes ?? 50 * 1024 * 1024;
        this.volumes = options.volumes ?? [
            { name: 'media', label: 'Media Library', driver: 'LocalFileSystem', network: false, icon: 'disk' },
            { name: 'cloud_s3', label: 'Cloud S3 / R2', driver: 'AwsS3', network: true, icon: 'cloudflare_r2' },
        ];
    }

    getVolumes(): VolumeDefinition[] {
        return [...this.volumes];
    }

    async reset(): Promise<void> {
        this.state = createInitialSeedState();
        this.registerAllPreviews(this.state);
        this.initPromise = Promise.resolve(this.state);
        await this.saveState();
    }

    private registerAllPreviews(state: DemoStoreState): void {
        for (const f of state.files) {
            if (f.dataUrl && IMAGE_EXTENSIONS.has(getExtension(f.name))) {
                const dl = `${this.baseUrl}/download?volume=${encodeURIComponent(f.volume)}&path=${encodeURIComponent(f.path)}`;
                registerVirtualPreview(`${dl}&inline=1`, f.dataUrl);
                registerVirtualPreview(dl, f.dataUrl);
                registerVirtualPreview(`${f.volume}:${f.path}`, f.dataUrl);
                registerVirtualPreview(f.path, f.dataUrl);
            }
        }
    }

    private async ensureState(): Promise<DemoStoreState> {
        if (this.state) return this.state;
        if (!this.initPromise) {
            this.initPromise = (async () => {
                if (this.persist) {
                    const loaded = await this.loadFromIdb().catch(() => null);
                    if (loaded) {
                        this.state = loaded;
                        this.registerAllPreviews(loaded);
                        return loaded;
                    }
                }
                const seeded = createInitialSeedState();
                this.state = seeded;
                this.registerAllPreviews(seeded);
                if (this.persist) {
                    await this.saveState().catch(() => {});
                }
                return seeded;
            })();
        }
        return this.initPromise;
    }

    private openIdb(): Promise<IDBDatabase | null> {
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(this.dbName, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('store')) {
                    db.createObjectStore('store');
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    private async loadFromIdb(): Promise<DemoStoreState | null> {
        const db = await this.openIdb();
        if (!db) return null;
        return new Promise((resolve) => {
            const tx = db.transaction('store', 'readonly');
            const req = tx.objectStore('store').get('state');
            req.onsuccess = () => {
                const val = req.result as DemoStoreState | undefined;
                resolve(val && Array.isArray(val.files) && Array.isArray(val.folders) ? val : null);
            };
            req.onerror = () => resolve(null);
        });
    }

    private async saveState(): Promise<void> {
        if (!this.persist || !this.state) return;
        const db = await this.openIdb().catch(() => null);
        if (!db) return;
        await new Promise<void>((resolve) => {
            const tx = db.transaction('store', 'readwrite');
            tx.objectStore('store').put(this.state, 'state');
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        });
    }

    private buildQuota(state: DemoStoreState, volume: string): QuotaSummary {
        const used = state.files.filter((f) => f.volume === volume).reduce((acc, f) => acc + f.size, 0);
        const trashBytes = state.trash.filter((t) => t.volume === volume).reduce((acc, t) => acc + t.size, 0);
        const totalUsed = used + trashBytes;
        const remaining = Math.max(0, this.maxQuotaBytes - totalUsed);
        const percent = Math.min(100, Math.round((totalUsed / this.maxQuotaBytes) * 1000) / 10);
        return {
            enabled: true,
            usedBytes: totalUsed,
            maxBytes: this.maxQuotaBytes,
            remainingBytes: remaining,
            percent,
            usedFormatted: formatBytes(totalUsed),
            maxFormatted: formatBytes(this.maxQuotaBytes),
            remainingFormatted: formatBytes(remaining),
        };
    }

    private serializeFile(file: DemoFileRecord): Record<string, unknown> {
        const ext = getExtension(file.name);
        const isImg = IMAGE_EXTENSIONS.has(ext);
        const downloadUrl = `${this.baseUrl}/download?volume=${encodeURIComponent(file.volume)}&path=${encodeURIComponent(file.path)}`;
        const inlineUrl = `${downloadUrl}&inline=1`;
        if (isImg && file.dataUrl) {
            registerVirtualPreview(inlineUrl, file.dataUrl);
            registerVirtualPreview(downloadUrl, file.dataUrl);
            registerVirtualPreview(`${file.volume}:${file.path}`, file.dataUrl);
            registerVirtualPreview(file.path, file.dataUrl);
        }
        return {
            kind: 'file',
            name: file.name,
            path: file.path,
            size: file.size,
            sizeFormatted: formatBytes(file.size),
            extension: ext,
            ext,
            mime: file.mime,
            category: getCategory(ext),
            lastModified: file.lastModified,
            createdAt: file.createdAt,
            isImage: isImg,
            url: inlineUrl,
            downloadUrl,
            thumbUrl: isImg ? (file.dataUrl ?? inlineUrl) : null,
            meta: file.meta ?? null,
        };
    }

    private countFolderChildren(state: DemoStoreState, volume: string, folderPath: string): number {
        const subFolders = state.folders.filter((f) => f.volume === volume && parentOf(f.path) === folderPath).length;
        const subFiles = state.files.filter((f) => f.volume === volume && parentOf(f.path) === folderPath).length;
        return subFolders + subFiles;
    }

    async fetch(input: string, init: RequestInit = {}): Promise<Response> {
        const started = performance.now();
        try {
            const state = await this.ensureState();
            const url = new URL(input, 'http://demo.local');
            let subPath = url.pathname;
            if (subPath.startsWith(this.baseUrl)) {
                subPath = subPath.slice(this.baseUrl.length);
            }
            subPath = subPath.replace(/\/+$/, '') || '/';
            const method = (init.method || 'GET').toUpperCase();
            const resolveVol = (raw?: string | null): VolumeDefinition =>
                this.volumes.find((v) => v.name === raw) ?? this.volumes[0]!;

            if (method === 'GET' && subPath === '/api/i18n') {
                const locale = normalizeLocale(url.searchParams.get('locale'));
                return jsonResponse({ ok: true, locale, messages: getCatalog(locale) });
            }

            if (method === 'GET' && subPath === '/api/list') {
                const vol = resolveVol(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                const search = (url.searchParams.get('search') || '').trim().toLowerCase();
                const recursive = url.searchParams.get('recursive') === '1' && search !== '';
                const typeFilter = url.searchParams.get('type') || 'all';
                const sortBy = url.searchParams.get('sortBy') || 'name';
                const sortDir = url.searchParams.get('sortDir') === 'desc' ? 'desc' : 'asc';
                const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
                const perPage = Math.max(1, Number(url.searchParams.get('perPage') || 24) || 24);

                const inScope = (itemPath: string): boolean => {
                    if (!recursive) return parentOf(itemPath) === cleanPath;
                    return cleanPath === '' ? true : itemPath.startsWith(`${cleanPath}/`);
                };

                const folderItems: Array<Record<string, unknown>> = state.folders
                    .filter((f) => f.volume === vol.name && inScope(f.path))
                    .map((f) => ({
                        kind: 'folder',
                        name: f.name,
                        path: f.path,
                        color: f.color ?? null,
                        icon: f.icon ?? null,
                        pinned: Boolean(f.pinned),
                        lastModified: f.lastModified,
                        itemCount: this.countFolderChildren(state, vol.name, f.path),
                    }));

                const fileItems = state.files
                    .filter((f) => f.volume === vol.name && inScope(f.path))
                    .map((f) => this.serializeFile(f));

                const combined: Array<Record<string, unknown>> = [...folderItems, ...fileItems].filter((item) => {
                    if (search && !String(item.name).toLowerCase().includes(search)) return false;
                    if (typeFilter === 'all') return true;
                    if (typeFilter === 'folder') return item.kind === 'folder';
                    return item.kind === 'file' && item.category === typeFilter;
                });

                combined.sort((a, b) => {
                    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
                    let cmp = 0;
                    if (sortBy === 'size') cmp = Number(a.size ?? 0) - Number(b.size ?? 0);
                    else if (sortBy === 'date') cmp = Number(a.lastModified ?? 0) - Number(b.lastModified ?? 0);
                    else if (sortBy === 'type') cmp = String(a.extension ?? '').localeCompare(String(b.extension ?? ''));
                    else cmp = String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: 'base' });
                    return sortDir === 'desc' ? -cmp : cmp;
                });

                const tree = url.searchParams.get('includeTree') === '1'
                    ? state.folders.filter((f) => f.volume === vol.name).map((f) => ({
                        name: f.name,
                        path: f.path,
                        parent: parentOf(f.path),
                        color: f.color ?? null,
                        icon: f.icon ?? null,
                        pinned: Boolean(f.pinned),
                        itemCount: this.countFolderChildren(state, vol.name, f.path),
                    }))
                    : undefined;

                return jsonResponse({
                    ok: true,
                    volume: vol.name,
                    volumeLabel: vol.label,
                    path: cleanPath,
                    fallbackApplied: false,
                    recursive,
                    serverPaginated: false,
                    filterApplied: false,
                    breadcrumbs: buildBreadcrumbs(cleanPath),
                    items: combined,
                    total: combined.length,
                    page,
                    perPage,
                    totalPages: Math.max(1, Math.ceil(combined.length / perPage)),
                    fromCache: true,
                    durationMs: Math.max(0.1, Math.round((performance.now() - started) * 10) / 10),
                    quota: this.buildQuota(state, vol.name),
                    ...(tree !== undefined ? { tree } : {}),
                });
            }

            if (method === 'GET' && subPath === '/api/tree') {
                const vol = resolveVol(url.searchParams.get('volume'));
                const full = url.searchParams.get('full') === '1';
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                const folders = state.folders
                    .filter((f) => f.volume === vol.name && (full || parentOf(f.path) === cleanPath))
                    .map((f) => ({
                        name: f.name,
                        path: f.path,
                        parent: parentOf(f.path),
                        color: f.color ?? null,
                        icon: f.icon ?? null,
                        pinned: Boolean(f.pinned),
                        itemCount: this.countFolderChildren(state, vol.name, f.path),
                    }));
                return jsonResponse({ ok: true, volume: vol.name, folders });
            }

            if (method === 'GET' && subPath === '/api/trash') {
                const vol = resolveVol(url.searchParams.get('volume'));
                const entries = state.trash
                    .filter((t) => t.volume === vol.name)
                    .map((t) => ({
                        id: t.id,
                        name: t.name,
                        originalPath: t.originalPath,
                        isFolder: t.isFolder,
                        size: t.size,
                        deletedAt: formatDateTime(t.deletedAt),
                        deletedAtTs: t.deletedAt,
                    }));
                return jsonResponse({ ok: true, entries, quota: this.buildQuota(state, vol.name) });
            }

            if (method === 'GET' && subPath === '/api/preview-text') {
                const vol = resolveVol(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                const file = state.files.find((f) => f.volume === vol.name && f.path === cleanPath);
                if (!file) throw new SecurityError('File not found.', 404);
                const ext = getExtension(file.name);
                if (!SAFE_TEXT_PREVIEW_EXTENSIONS.has(ext)) {
                    throw new SecurityError('Unsupported text preview.', 422);
                }
                const content = file.textContent ?? (file.dataUrl ? new TextDecoder().decode(dataUrlToUint8Array(file.dataUrl)) : '');
                return jsonResponse({ ok: true, content, truncated: false, size: file.size, ext });
            }

            if (method === 'GET' && (subPath === '/download' || subPath === '/thumb')) {
                const vol = resolveVol(url.searchParams.get('volume'));
                const cleanPath = normalizeRelativePath(url.searchParams.get('path') || '');
                const file = state.files.find((f) => f.volume === vol.name && f.path === cleanPath);
                if (!file) throw new SecurityError('File not found.', 404);
                const bytes = file.dataUrl
                    ? dataUrlToUint8Array(file.dataUrl)
                    : new TextEncoder().encode(file.textContent ?? '');
                return new Response(bytes as unknown as BodyInit, {
                    status: 200,
                    headers: {
                        'Content-Type': file.mime,
                        'X-Content-Type-Options': 'nosniff',
                        'Content-Security-Policy': 'sandbox',
                    },
                });
            }

            if (method === 'POST' && subPath === '/upload') {
                const form = init.body instanceof FormData ? init.body : new FormData();
                const vol = resolveVol(String(form.get('volume') ?? '') || null);
                const dirPath = normalizeRelativePath(String(form.get('path') ?? ''));
                const fileField = form.get('file');
                if (!(fileField instanceof Blob)) throw new SecurityError('Missing uploaded file.', 422);
                const rawName = String(form.get('originalName') || (fileField instanceof File ? fileField.name : 'upload.bin'));
                const safeName = normalizeSegmentName(rawName);
                assertSafeFilename(safeName);
                const relPath = dirPath ? `${dirPath}/${safeName}` : safeName;
                const ext = getExtension(safeName);
                const now = Math.floor(Date.now() / 1000);

                let textContent: string | undefined;
                let dataUrl: string | undefined;
                if (SAFE_TEXT_PREVIEW_EXTENSIONS.has(ext)) {
                    textContent = await fileField.text();
                } else {
                    dataUrl = await blobToDataUrl(fileField);
                }

                const existingIdx = state.files.findIndex((f) => f.volume === vol.name && f.path === relPath);
                const rec: DemoFileRecord = {
                    kind: 'file',
                    volume: vol.name,
                    path: relPath,
                    name: safeName,
                    size: fileField.size,
                    mime: fileField.type || guessMimeType(safeName),
                    lastModified: now,
                    createdAt: now,
                    dataUrl,
                    textContent,
                };
                if (existingIdx >= 0) state.files[existingIdx] = rec;
                else state.files.push(rec);

                await this.saveState();
                return jsonResponse({ ok: true, completed: true, file: this.serializeFile(rec), quota: this.buildQuota(state, vol.name) });
            }

            if (method === 'POST' && subPath === '/image-edit') {
                const form = init.body instanceof FormData ? init.body : new FormData();
                const vol = resolveVol(String(form.get('volume') ?? '') || null);
                const srcPath = normalizeRelativePath(String(form.get('path') ?? ''));
                const fileField = form.get('file');
                if (!(fileField instanceof Blob)) throw new SecurityError('Missing edited image.', 422);
                const mode = String(form.get('mode') ?? 'copy');
                const parent = parentOf(srcPath);
                const targetName = mode === 'overwrite'
                    ? baseNameOf(srcPath)
                    : normalizeSegmentName(String(form.get('outputName') || `edited_${baseNameOf(srcPath)}`));
                const destPath = parent ? `${parent}/${targetName}` : targetName;
                const dataUrl = await blobToDataUrl(fileField);
                const now = Math.floor(Date.now() / 1000);
                const rec: DemoFileRecord = {
                    kind: 'file',
                    volume: vol.name,
                    path: destPath,
                    name: targetName,
                    size: fileField.size,
                    mime: fileField.type || guessMimeType(targetName),
                    lastModified: now,
                    createdAt: now,
                    dataUrl,
                };
                const idx = state.files.findIndex((f) => f.volume === vol.name && f.path === destPath);
                if (idx >= 0) state.files[idx] = rec;
                else state.files.push(rec);
                this.serializeFile(rec);
                await this.saveState();
                return jsonResponse({ ok: true, path: destPath, message: 'Image saved.' });
            }

            if (method === 'POST' && subPath === '/zip') {
                const body = JSON.parse(String(init.body ?? '{}')) as { volume?: string; paths?: string[] };
                const vol = resolveVol(body.volume);
                const rawPaths = Array.isArray(body.paths) ? body.paths : [];
                const entries: ZipInputEntry[] = [];
                for (const raw of rawPaths) {
                    const clean = normalizeRelativePath(raw);
                    const matchedFiles = state.files.filter((f) => f.volume === vol.name && (f.path === clean || f.path.startsWith(`${clean}/`)));
                    for (const f of matchedFiles) {
                        const bytes = f.dataUrl ? dataUrlToUint8Array(f.dataUrl) : new TextEncoder().encode(f.textContent ?? '');
                        entries.push({ name: f.path, data: bytes, lastModified: new Date(f.lastModified * 1000) });
                    }
                }
                const zipBytes = buildZipArchive(entries);
                return new Response(zipBytes as unknown as BodyInit, {
                    status: 200,
                    headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="liveux-archive.zip"' },
                });
            }

            if (method === 'POST' && subPath === '/api/action') {
                const payload = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
                const action = String(payload.action ?? '');
                const vol = resolveVol(typeof payload.volume === 'string' ? payload.volume : null);
                const now = Math.floor(Date.now() / 1000);

                if (action === 'createFolder') {
                    const parent = normalizeRelativePath(String(payload.parentPath ?? ''));
                    const name = normalizeSegmentName(String(payload.name ?? ''));
                    const full = parent ? `${parent}/${name}` : name;
                    if (!state.folders.some((f) => f.volume === vol.name && f.path === full)) {
                        state.folders.push({ kind: 'folder', volume: vol.name, path: full, name, lastModified: now });
                        await this.saveState();
                    }
                    return jsonResponse({ ok: true, path: full, message: `Folder created: ${name}` });
                }

                if (action === 'rename') {
                    const oldPath = normalizeRelativePath(String(payload.path ?? ''));
                    const newName = normalizeSegmentName(String(payload.newName ?? ''));
                    const parent = parentOf(oldPath);
                    const newPath = parent ? `${parent}/${newName}` : newName;
                    const folder = state.folders.find((f) => f.volume === vol.name && f.path === oldPath);
                    if (folder) {
                        folder.path = newPath;
                        folder.name = newName;
                        folder.lastModified = now;
                        for (const f of state.folders) {
                            if (f.volume === vol.name && f.path.startsWith(`${oldPath}/`)) {
                                f.path = `${newPath}${f.path.slice(oldPath.length)}`;
                            }
                        }
                        for (const fi of state.files) {
                            if (fi.volume === vol.name && fi.path.startsWith(`${oldPath}/`)) {
                                fi.path = `${newPath}${fi.path.slice(oldPath.length)}`;
                            }
                        }
                    } else {
                        const file = state.files.find((f) => f.volume === vol.name && f.path === oldPath);
                        if (!file) throw new SecurityError('Item not found.', 404);
                        assertSafeFilename(newName);
                        file.path = newPath;
                        file.name = newName;
                        file.mime = guessMimeType(newName);
                        file.lastModified = now;
                    }
                    await this.saveState();
                    return jsonResponse({ ok: true, path: newPath, message: `Renamed to ${newName}` });
                }

                if (action === 'clone') {
                    const srcPath = normalizeRelativePath(String(payload.path ?? ''));
                    const newName = normalizeSegmentName(String(payload.newName ?? `copy_${baseNameOf(srcPath)}`));
                    const parent = parentOf(srcPath);
                    const destPath = parent ? `${parent}/${newName}` : newName;
                    const file = state.files.find((f) => f.volume === vol.name && f.path === srcPath);
                    if (file) {
                        state.files.push({ ...file, path: destPath, name: newName, lastModified: now, createdAt: now });
                        await this.saveState();
                        return jsonResponse({ ok: true, path: destPath, message: `Duplicated as ${newName}` });
                    }
                    throw new SecurityError('Item not found.', 404);
                }

                if (action === 'move' || action === 'bulkMove') {
                    const copyMode = payload.mode === 'copy' || Boolean(payload.copy);
                    const targetDir = normalizeRelativePath(String(payload.targetDir ?? payload.targetPath ?? ''));
                    const targetVol = resolveVol(typeof payload.targetVolume === 'string' && payload.targetVolume ? payload.targetVolume : vol.name);
                    const srcList = action === 'bulkMove'
                        ? (Array.isArray(payload.paths) ? payload.paths.map(String) : [])
                        : [String(payload.path ?? '')];

                    for (const raw of srcList) {
                        const srcPath = normalizeRelativePath(raw);
                        const name = baseNameOf(srcPath);
                        const destPath = targetDir ? `${targetDir}/${name}` : name;
                        const file = state.files.find((f) => f.volume === vol.name && f.path === srcPath);
                        if (file) {
                            if (copyMode) {
                                state.files.push({ ...file, volume: targetVol.name, path: destPath, lastModified: now });
                            } else {
                                file.volume = targetVol.name;
                                file.path = destPath;
                                file.lastModified = now;
                            }
                            continue;
                        }
                        const folder = state.folders.find((f) => f.volume === vol.name && f.path === srcPath);
                        if (folder) {
                            if (targetVol.name === vol.name && (destPath === srcPath || destPath.startsWith(`${srcPath}/`))) {
                                throw new SecurityError('Cannot move folder into itself.', 422);
                            }
                            if (copyMode) {
                                state.folders.push({ ...folder, volume: targetVol.name, path: destPath, lastModified: now });
                            } else {
                                folder.volume = targetVol.name;
                                folder.path = destPath;
                                folder.lastModified = now;
                                for (const sf of state.folders) {
                                    if (sf.volume === vol.name && sf.path.startsWith(`${srcPath}/`)) {
                                        sf.volume = targetVol.name;
                                        sf.path = `${destPath}${sf.path.slice(srcPath.length)}`;
                                    }
                                }
                                for (const sfi of state.files) {
                                    if (sfi.volume === vol.name && sfi.path.startsWith(`${srcPath}/`)) {
                                        sfi.volume = targetVol.name;
                                        sfi.path = `${destPath}${sfi.path.slice(srcPath.length)}`;
                                    }
                                }
                            }
                        }
                    }
                    await this.saveState();
                    return jsonResponse({ ok: true, message: copyMode ? 'Copied.' : 'Moved.' });
                }

                if (action === 'delete') {
                    const rawPaths = Array.isArray(payload.paths)
                        ? payload.paths.map(String)
                        : (typeof payload.path === 'string' ? [payload.path] : []);
                    for (const raw of rawPaths) {
                        const clean = normalizeRelativePath(raw);
                        const folder = state.folders.find((f) => f.volume === vol.name && f.path === clean);
                        if (folder) {
                            const subFolders = state.folders.filter((f) => f.volume === vol.name && (f.path === clean || f.path.startsWith(`${clean}/`)));
                            const subFiles = state.files.filter((f) => f.volume === vol.name && f.path.startsWith(`${clean}/`));
                            const size = subFiles.reduce((s, f) => s + f.size, 0);
                            state.trash.push({
                                id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                                volume: vol.name,
                                name: folder.name,
                                originalPath: folder.path,
                                isFolder: true,
                                size,
                                deletedAt: now,
                                snapshot: [...subFolders, ...subFiles],
                            });
                            state.folders = state.folders.filter((f) => !(f.volume === vol.name && (f.path === clean || f.path.startsWith(`${clean}/`))));
                            state.files = state.files.filter((f) => !(f.volume === vol.name && f.path.startsWith(`${clean}/`)));
                        } else {
                            const fileIdx = state.files.findIndex((f) => f.volume === vol.name && f.path === clean);
                            if (fileIdx >= 0) {
                                const file = state.files[fileIdx]!;
                                state.trash.push({
                                    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                                    volume: vol.name,
                                    name: file.name,
                                    originalPath: file.path,
                                    isFolder: false,
                                    size: file.size,
                                    deletedAt: now,
                                    snapshot: [file],
                                });
                                state.files.splice(fileIdx, 1);
                            }
                        }
                    }
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Moved to trash.', quota: this.buildQuota(state, vol.name) });
                }

                if (action === 'restoreTrash') {
                    const id = String(payload.id ?? '');
                    const idx = state.trash.findIndex((t) => t.id === id);
                    if (idx < 0) throw new SecurityError('Trash entry not found.', 404);
                    const entry = state.trash[idx]!;
                    for (const item of entry.snapshot) {
                        if (item.kind === 'folder') {
                            if (!state.folders.some((f) => f.volume === item.volume && f.path === item.path)) {
                                state.folders.push(item);
                            }
                        } else {
                            state.files.push(item);
                        }
                    }
                    state.trash.splice(idx, 1);
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Restored.' });
                }

                if (action === 'purgeTrash') {
                    const id = String(payload.id ?? '');
                    state.trash = state.trash.filter((t) => t.id !== id);
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Permanently deleted.' });
                }

                if (action === 'emptyTrash') {
                    state.trash = state.trash.filter((t) => t.volume !== vol.name);
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Trash emptied.' });
                }

                if (action === 'saveMetadata' || action === 'togglePin') {
                    const clean = normalizeRelativePath(String(payload.path ?? ''));
                    const folder = state.folders.find((f) => f.volume === vol.name && f.path === clean);
                    if (!folder) throw new SecurityError('Folder not found.', 404);
                    if (action === 'togglePin') {
                        folder.pinned = !folder.pinned;
                    } else {
                        folder.color = typeof payload.color === 'string' && payload.color ? payload.color : null;
                        folder.icon = typeof payload.icon === 'string' && payload.icon ? payload.icon : null;
                    }
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Saved.' });
                }

                if (action === 'saveFileMetadata') {
                    const clean = normalizeRelativePath(String(payload.path ?? ''));
                    const file = state.files.find((f) => f.volume === vol.name && f.path === clean);
                    if (!file) throw new SecurityError('File not found.', 404);
                    const rawFp = payload.focalPoint as { x?: unknown; y?: unknown } | null | undefined;
                    const focalPoint: FocalPoint | null = rawFp && typeof rawFp === 'object' && typeof rawFp.x === 'number' && typeof rawFp.y === 'number'
                        ? { x: Math.min(1, Math.max(0, rawFp.x)), y: Math.min(1, Math.max(0, rawFp.y)) }
                        : null;
                    file.meta = {
                        alt: typeof payload.alt === 'string' ? payload.alt : undefined,
                        title: typeof payload.title === 'string' ? payload.title : undefined,
                        caption: typeof payload.caption === 'string' ? payload.caption : undefined,
                        tags: Array.isArray(payload.tags) ? payload.tags.map(String) : undefined,
                        focalPoint,
                    };
                    await this.saveState();
                    return jsonResponse({ ok: true, message: 'Saved.' });
                }

                if (action === 'createShareLink') {
                    const clean = normalizeRelativePath(String(payload.path ?? ''));
                    const ttl = Number(payload.ttl ?? 86400);
                    const exp = new Date((now + ttl) * 1000).toISOString();
                    return jsonResponse({
                        ok: true,
                        url: `${typeof location !== 'undefined' ? location.origin : 'https://liveux.github.io'}/demo-share/${encodeURIComponent(vol.name)}/${encodeURIComponent(clean)}?exp=${now + ttl}`,
                        expiresAt: exp,
                    });
                }

                if (action === 'quotaDetails') {
                    const volFiles = state.files.filter((f) => f.volume === vol.name);
                    const volFolders = state.folders.filter((f) => f.volume === vol.name);
                    const trashBytes = state.trash.filter((t) => t.volume === vol.name).reduce((s, t) => s + t.size, 0);
                    const catMap = new Map<string, { bytes: number; count: number }>();
                    for (const f of volFiles) {
                        const cat = getCategory(getExtension(f.name));
                        const prev = catMap.get(cat) ?? { bytes: 0, count: 0 };
                        catMap.set(cat, { bytes: prev.bytes + f.size, count: prev.count + 1 });
                    }
                    const largest = [...volFiles].sort((a, b) => b.size - a.size).slice(0, 5).map((f) => ({
                        name: f.name, path: f.path, bytes: f.size, formatted: formatBytes(f.size),
                    }));
                    return jsonResponse({
                        ok: true,
                        quota: this.buildQuota(state, vol.name),
                        fileCount: volFiles.length,
                        folderCount: volFolders.length,
                        byType: Array.from(catMap.entries()).map(([category, v]) => ({
                            category, bytes: v.bytes, count: v.count, formatted: formatBytes(v.bytes),
                        })),
                        topFolders: volFolders.slice(0, 5).map((fo) => {
                            const bytes = volFiles.filter((fi) => fi.path.startsWith(`${fo.path}/`)).reduce((s, x) => s + x.size, 0);
                            return { path: fo.path, bytes, formatted: formatBytes(bytes) };
                        }),
                        largestFiles: largest,
                        trashBytes,
                        trashFormatted: formatBytes(trashBytes),
                    });
                }

                if (action === 'clearCache' || action === 'checkUsage' || action === 'abortUpload') {
                    return jsonResponse({ ok: true, usage: [], message: 'OK' });
                }

                throw new SecurityError(`Unknown action "${action}".`, 422);
            }

            return jsonResponse({ ok: false, error: 'Not Found' }, 404);
        } catch (err: unknown) {
            if (err instanceof SecurityError) {
                return jsonResponse({ ok: false, error: err.message, code: err.code }, err.status);
            }
            return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Demo error' }, 500);
        }
    }
}

export function createMemoryTransport(options: Omit<DemoStorageTransportOptions, 'persist'> = {}): DemoStorageTransport {
    return new DemoStorageTransport({ ...options, persist: false });
}

export function createIndexedDbTransport(options: Omit<DemoStorageTransportOptions, 'persist'> = {}): DemoStorageTransport {
    return new DemoStorageTransport({ ...options, persist: true });
}
