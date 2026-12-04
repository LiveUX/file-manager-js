# @liveux/file-manager — TypeScript, React, Vite & Next.js Handbuch

Abhängigkeitsfreier File Manager & DAM für React, Next.js, Vite, Web Components und reines HTML mit 9 Themes, 6 SVG-Icon-Sets, 12 Sprachen (RTL) und 9 Editor-Adaptern.

## Installation

```bash
npm install @liveux/file-manager
```

## React / Vite Verwendung

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="de" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="de" height="640px" />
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

## Kompatible Backends

Verbinden Sie sich per `baseUrl` oder `HttpTransport` mit `@liveux/file-manager/server`, reinem PHP, Symfony, Go, Rust oder `createIndexedDbTransport()`.
