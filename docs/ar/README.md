# @liveux/file-manager — دليل TypeScript و React و Vite و Next.js

مدير ملفات وأصول رقمية بدون تبعيات لـ React و Next.js و Vite و Web Components و HTML الخالص مع 9 سمات و 6 مجموعات أيقونات SVG و 12 لغة (مع دعم RTL كامل) و 9 محررات.

## التثبيت

```bash
npm install @liveux/file-manager
```

## الاستخدام في React / Vite

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="ar" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="ar" height="640px" />
    </>
  );
}
```

## Next.js App Router (متكامل)

```ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [{ name: 'uploads', label: 'Uploads', root: path.join(process.cwd(), 'public/uploads') }],
});
```

## الخدمات الخلفية المتوافقة

اتصل عبر `baseUrl` أو `HttpTransport` مع `@liveux/file-manager/server` أو PHP الخالص أو Symfony أو Go أو Rust أو `createIndexedDbTransport()`.
