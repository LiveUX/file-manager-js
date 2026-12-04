# @liveux/file-manager — Guia TypeScript, React, Vite e Next.js

Gerenciador de arquivos e DAM sem dependências para React, Next.js, Vite, Web Components e HTML puro com 9 temas, 6 conjuntos de ícones SVG, 12 idiomas (RTL) e 9 adaptadores de editores.

## Instalação

```bash
npm install @liveux/file-manager
```

## Uso com React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="pt" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="pt" height="640px" />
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

## Backends compatíveis

Conecte via `baseUrl` ou `HttpTransport` a `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust ou `createIndexedDbTransport()`.
