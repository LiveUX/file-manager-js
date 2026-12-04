# @liveux/file-manager — Guide TypeScript, React, Vite & Next.js

Gestionnaire de fichiers et DAM sans dépendance pour React, Next.js, Vite, Web Components et HTML pur avec 9 thèmes, 6 jeux d’icônes SVG, 12 langues (RTL) et 9 adaptateurs d’éditeurs.

## Installation

```bash
npm install @liveux/file-manager
```

## Utilisation React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="fr" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="fr" height="640px" />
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

## Backends compatibles

Connectez-vous via `baseUrl` ou `HttpTransport` à `@liveux/file-manager/server`, PHP pur, Symfony, Go, Rust ou `createIndexedDbTransport()`.
