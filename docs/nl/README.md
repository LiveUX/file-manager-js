# @liveux/file-manager — TypeScript, React, Vite & Next.js Gids

Afhankelijkheidsvrije File Manager & DAM voor React, Next.js, Vite, Web Components en puur HTML met 9 thema’s, 6 SVG-iconensets, 12 talen (RTL) en 9 editor-adapters.

## Installatie

```bash
npm install @liveux/file-manager
```

## React / Vite Gebruik

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="nl" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="nl" height="640px" />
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

## Compatibele backends

Verbind via `baseUrl` of `HttpTransport` met `@liveux/file-manager/server`, puur PHP, Symfony, Go, Rust of `createIndexedDbTransport()`.
