# @liveux/file-manager — Przewodnik TypeScript, React, Vite i Next.js

Menedżer plików i DAM bez zależności dla React, Next.js, Vite, Web Components i czystego HTML z 9 motywami, 6 zestawami ikon SVG, 12 językami (RTL) i 9 adapterami edytorów.

## Instalacja

```bash
npm install @liveux/file-manager
```

## Użycie w React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="pl" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="pl" height="640px" />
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

## Kompatybilne backendy

Połącz przez `baseUrl` lub `HttpTransport` z `@liveux/file-manager/server`, czystym PHP, Symfony, Go, Rust lub `createIndexedDbTransport()`.
