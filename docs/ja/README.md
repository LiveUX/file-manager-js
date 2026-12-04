# @liveux/file-manager — TypeScript / React / Vite / Next.js ガイド

React、Next.js、Vite、Web Components、素のHTML向けの依存関係ゼロのファイルマネージャー＆DAM。9テーマ、6種類のSVGアイコンセット、12言語（RTL対応）、9種のエディタアダプターを内蔵。

## インストール

```bash
npm install @liveux/file-manager
```

## React / Vite での利用

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="ja" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="ja" height="640px" />
    </>
  );
}
```

## Next.js App Router（フルスタック）

```ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [{ name: 'uploads', label: 'Uploads', root: path.join(process.cwd(), 'public/uploads') }],
});
```

## 対応バックエンド

`baseUrl` または `HttpTransport` 経由で `@liveux/file-manager/server`、Pure PHP、Symfony、Go、Rust、またはサーバー不要の `createIndexedDbTransport()` に接続できます。
