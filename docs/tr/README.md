# @liveux/file-manager — TypeScript, React, Vite ve Next.js Rehberi

React, Next.js, Vite, Web Components ve Saf HTML için 9 tema, 6 SVG ikon seti, 12 dil (RTL dahil) ve 9 WYSIWYG editör adaptörlü sıfır bağımlılıklı Dosya Yöneticisi ve DAM.

## Kurulum

```bash
npm install @liveux/file-manager
```

## React / Vite Kullanımı

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="tr" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="tr" height="640px" />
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

## Uyumlu Arka Uçlar (Backends)

`baseUrl` veya özel `HttpTransport` ile `@liveux/file-manager/server`, Saf PHP (`liveux/file-manager-php`), Symfony (`liveux/file-manager-bundle`), Go (`file-manager-go`), Rust (`file-manager-rs`) veya arka uçsuz `createIndexedDbTransport()` ile bağlanın.
