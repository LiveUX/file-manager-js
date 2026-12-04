# @liveux/file-manager — TypeScript, React, Vite & Next.js Guide

Zero-dependency File Manager & Digital Asset Manager for React, Next.js, Vite, Web Components, and Vanilla HTML with 9 themes, 6 SVG icon sets, 12 languages (RTL), and 9 WYSIWYG editor adapters.

## Installation

```bash
npm install @liveux/file-manager
```

## React / Vite Usage

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="en" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="en" height="640px" />
    </>
  );
}
```

## Next.js App Router (Full-Stack)

```ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [{ name: 'uploads', label: 'Uploads', root: path.join(process.cwd(), 'public/uploads') }],
});
```

## Compatible Backends

Connect via `baseUrl` or custom `HttpTransport` to `@liveux/file-manager/server`, Pure PHP (`liveux/file-manager-php`), Symfony (`liveux/file-manager-bundle`), Go (`file-manager-go`), Rust (`file-manager-rs`), or zero-backend `createIndexedDbTransport()`.
