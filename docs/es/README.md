# @liveux/file-manager — Guía de TypeScript, React, Vite y Next.js

Gestor de archivos y DAM sin dependencias para React, Next.js, Vite, Web Components y HTML puro con 9 temas, 6 sets de iconos SVG, 12 idiomas (RTL) y 9 adaptadores de editores.

## Instalación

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
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="es" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="es" height="640px" />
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

Conéctalo vía `baseUrl` o `HttpTransport` con `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust o `createIndexedDbTransport()`.
