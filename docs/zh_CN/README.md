# @liveux/file-manager — TypeScript / React / Vite / Next.js 指南

面向 React、Next.js、Vite、Web Components 和纯 HTML 的零依赖文件管理器与数字资产管理器（DAM），内置 9 套主题、6 套 SVG 图标、12 种语言（支持 RTL）及 9 个编辑器适配器。

## 安装

```bash
npm install @liveux/file-manager
```

## React / Vite 用法

```tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="zh_CN" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="zh_CN" height="640px" />
    </>
  );
}
```

## Next.js App Router（全栈）

```ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [{ name: 'uploads', label: 'Uploads', root: path.join(process.cwd(), 'public/uploads') }],
});
```

## 兼容后端

通过 `baseUrl` 或 `HttpTransport` 连接 `@liveux/file-manager/server`、纯 PHP、Symfony、Go、Rust 或零后端 `createIndexedDbTransport()`。
