# @liveux/file-manager — Guida TypeScript, React, Vite & Next.js

File Manager e DAM senza dipendenze per React, Next.js, Vite, Web Components e HTML puro con 9 temi, 6 set di icone SVG, 12 lingue (RTL) e 9 adattatori per editor.

## Installazione

```bash
npm install @liveux/file-manager
```

## Uso con React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="it" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="it" height="640px" />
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

## Backend compatibili

Collegati tramite `baseUrl` o `HttpTransport` a `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust o `createIndexedDbTransport()`.
