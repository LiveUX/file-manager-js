# LiveUX FileManager JS / TypeScript (`@liveux/file-manager`)

<p>
  <a href="https://github.com/LiveUX/file-manager-js/actions/workflows/ci.yml"><img src="https://github.com/LiveUX/file-manager-js/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="https://liveux.github.io/file-manager-playground/"><img src="https://img.shields.io/badge/Live_Demo-Try_in_Browser_(Zero_Backend)-0EA5E9?style=flat-square" alt="Live Demo"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License"></a>
</p>

Modern, **zero-dependency TypeScript File Manager & Digital Asset Manager (DAM)** for **React, Next.js, Vite, Vue, Svelte, Web Components, and Vanilla HTML** — with **9 built-in themes**, **6 MIT SVG icon sets**, **12 native languages (including Arabic RTL)**, **5 Picker variants**, **9 WYSIWYG editor adapters**, and **pluggable transports** (HTTP, Node.js/Next.js App Router server, or Browser IndexedDB Demo).

> **Interactive Live Demo (Zero Backend):** [https://liveux.github.io/file-manager-playground/](https://liveux.github.io/file-manager-playground/)

**Documentation (12 Languages):**
[English](docs/en/README.md) · [Türkçe](docs/tr/README.md) · [Français](docs/fr/README.md) · [Deutsch](docs/de/README.md) · [Español](docs/es/README.md) · [العربية](docs/ar/README.md) · [Italiano](docs/it/README.md) · [Português](docs/pt/README.md) · [Nederlands](docs/nl/README.md) · [Polski](docs/pl/README.md) · [日本語](docs/ja/README.md) · [简体中文](docs/zh_CN/README.md)

## Features

- **Zero Runtime Dependencies:** Built-in `DomController` engine (no Stimulus, no Bootstrap/Tailwind JS required).
- **9 Built-in Themes + Dark Mode:** `bootstrap5`, `tailwind`, `shadcn`, `flowbite`, `daisyui`, `tabler`, `preline`, `material`, `unstyled` + `auto | light | dark`.
- **6 SVG Icon Sets + 12 Languages (RTL):** `classic`, `windows11`, `macos`, `linux`, `minimal`, `vscode`; `en, tr, fr, de, es, ar (RTL), it, pt, nl, pl, ja, zh_CN`.
- **Full DAM Toolkit:** Drag & Drop + `Ctrl+V` chunked uploads, inline HTML5 `<canvas>` Image Editor (crop/rotate/flip/resize), PDF/video/audio/code lightbox, Focal Point & alt/tags metadata, Recycle Bin, ZIP archive download, Storage Quota analytics, keyboard navigation.
- **9 WYSIWYG Editor Adapters:** TinyMCE, CKEditor 5, Tiptap, Quill, Trix, Summernote, Editor.js, GrapesJS, Lexical.
- **Universal Backend Compatibility:** Works with `@liveux/file-manager/server` (Next.js / Node / Hono / Express / Bun), Pure PHP (`liveux/file-manager-php`), Symfony (`liveux/file-manager-bundle`), Go (`file-manager-go`), Rust (`file-manager-rs`), or zero-backend browser `IndexedDbTransport`.

## Quick Start

```bash
npm install @liveux/file-manager
```

### React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function MediaPage() {
  return (
    <>
      <FileManagerDialogHost baseUrl="/api/file-manager" theme="shadcn" locale="en" />
      <FileManagerBrowser
        baseUrl="/api/file-manager"
        theme="shadcn"
        iconSet="vscode"
        locale="en"
        height="680px"
      />
    </>
  );
}
```

### Next.js App Router (Full-Stack TypeScript)

```ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [
    { name: 'uploads', label: 'Media Library', root: path.join(process.cwd(), 'public/uploads'), urlPrefix: '/uploads' },
  ],
});
```

```tsx
// app/media/page.tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser } from '@liveux/file-manager/next';

export default function Page() {
  return <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" height="680px" />;
}
```

### Vanilla TypeScript / Web Components

```ts
import '@liveux/file-manager/styles/core.css';
import { createFileManager, createDialogHost, registerLiveUXFileManagerElements } from '@liveux/file-manager';

createDialogHost({ browserOptions: { baseUrl: '/_liveux-file-manager', theme: 'tailwind' } });
createFileManager(document.getElementById('fm')!, {
  baseUrl: '/_liveux-file-manager',
  theme: 'tailwind',
  locale: 'tr',
  height: '640px',
});

// Or use native Custom Elements:
registerLiveUXFileManagerElements();
// <liveux-file-manager base-url="/_liveux-file-manager" theme="shadcn" locale="en" height="640px"></liveux-file-manager>
```

## License

MIT — see [LICENSE](LICENSE).
