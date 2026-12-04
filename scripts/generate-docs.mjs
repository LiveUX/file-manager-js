import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DOCS = {
    en: { title: '@liveux/file-manager — TypeScript, React, Vite & Next.js Guide', intro: 'Zero-dependency File Manager & Digital Asset Manager for React, Next.js, Vite, Web Components, and Vanilla HTML with 9 themes, 6 SVG icon sets, 12 languages (RTL), and 9 WYSIWYG editor adapters.', install: 'Installation', react: 'React / Vite Usage', next: 'Next.js App Router (Full-Stack)', backends: 'Compatible Backends', backendsNote: 'Connect via `baseUrl` or custom `HttpTransport` to `@liveux/file-manager/server`, Pure PHP (`liveux/file-manager-php`), Symfony (`liveux/file-manager-bundle`), Go (`file-manager-go`), Rust (`file-manager-rs`), or zero-backend `createIndexedDbTransport()`.' },
    tr: { title: '@liveux/file-manager — TypeScript, React, Vite ve Next.js Rehberi', intro: 'React, Next.js, Vite, Web Components ve Saf HTML için 9 tema, 6 SVG ikon seti, 12 dil (RTL dahil) ve 9 WYSIWYG editör adaptörlü sıfır bağımlılıklı Dosya Yöneticisi ve DAM.', install: 'Kurulum', react: 'React / Vite Kullanımı', next: 'Next.js App Router (Full-Stack)', backends: 'Uyumlu Arka Uçlar (Backends)', backendsNote: '`baseUrl` veya özel `HttpTransport` ile `@liveux/file-manager/server`, Saf PHP (`liveux/file-manager-php`), Symfony (`liveux/file-manager-bundle`), Go (`file-manager-go`), Rust (`file-manager-rs`) veya arka uçsuz `createIndexedDbTransport()` ile bağlanın.' },
    fr: { title: '@liveux/file-manager — Guide TypeScript, React, Vite & Next.js', intro: 'Gestionnaire de fichiers et DAM sans dépendance pour React, Next.js, Vite, Web Components et HTML pur avec 9 thèmes, 6 jeux d’icônes SVG, 12 langues (RTL) et 9 adaptateurs d’éditeurs.', install: 'Installation', react: 'Utilisation React / Vite', next: 'Next.js App Router (Full-Stack)', backends: 'Backends compatibles', backendsNote: 'Connectez-vous via `baseUrl` ou `HttpTransport` à `@liveux/file-manager/server`, PHP pur, Symfony, Go, Rust ou `createIndexedDbTransport()`.' },
    de: { title: '@liveux/file-manager — TypeScript, React, Vite & Next.js Handbuch', intro: 'Abhängigkeitsfreier File Manager & DAM für React, Next.js, Vite, Web Components und reines HTML mit 9 Themes, 6 SVG-Icon-Sets, 12 Sprachen (RTL) und 9 Editor-Adaptern.', install: 'Installation', react: 'React / Vite Verwendung', next: 'Next.js App Router (Full-Stack)', backends: 'Kompatible Backends', backendsNote: 'Verbinden Sie sich per `baseUrl` oder `HttpTransport` mit `@liveux/file-manager/server`, reinem PHP, Symfony, Go, Rust oder `createIndexedDbTransport()`.' },
    es: { title: '@liveux/file-manager — Guía de TypeScript, React, Vite y Next.js', intro: 'Gestor de archivos y DAM sin dependencias para React, Next.js, Vite, Web Components y HTML puro con 9 temas, 6 sets de iconos SVG, 12 idiomas (RTL) y 9 adaptadores de editores.', install: 'Instalación', react: 'Uso con React / Vite', next: 'Next.js App Router (Full-Stack)', backends: 'Backends compatibles', backendsNote: 'Conéctalo vía `baseUrl` o `HttpTransport` con `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust o `createIndexedDbTransport()`.' },
    ar: { title: '@liveux/file-manager — دليل TypeScript و React و Vite و Next.js', intro: 'مدير ملفات وأصول رقمية بدون تبعيات لـ React و Next.js و Vite و Web Components و HTML الخالص مع 9 سمات و 6 مجموعات أيقونات SVG و 12 لغة (مع دعم RTL كامل) و 9 محررات.', install: 'التثبيت', react: 'الاستخدام في React / Vite', next: 'Next.js App Router (متكامل)', backends: 'الخدمات الخلفية المتوافقة', backendsNote: 'اتصل عبر `baseUrl` أو `HttpTransport` مع `@liveux/file-manager/server` أو PHP الخالص أو Symfony أو Go أو Rust أو `createIndexedDbTransport()`.' },
    it: { title: '@liveux/file-manager — Guida TypeScript, React, Vite & Next.js', intro: 'File Manager e DAM senza dipendenze per React, Next.js, Vite, Web Components e HTML puro con 9 temi, 6 set di icone SVG, 12 lingue (RTL) e 9 adattatori per editor.', install: 'Installazione', react: 'Uso con React / Vite', next: 'Next.js App Router (Full-Stack)', backends: 'Backend compatibili', backendsNote: 'Collegati tramite `baseUrl` o `HttpTransport` a `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust o `createIndexedDbTransport()`.' },
    pt: { title: '@liveux/file-manager — Guia TypeScript, React, Vite e Next.js', intro: 'Gerenciador de arquivos e DAM sem dependências para React, Next.js, Vite, Web Components e HTML puro com 9 temas, 6 conjuntos de ícones SVG, 12 idiomas (RTL) e 9 adaptadores de editores.', install: 'Instalação', react: 'Uso com React / Vite', next: 'Next.js App Router (Full-Stack)', backends: 'Backends compatíveis', backendsNote: 'Conecte via `baseUrl` ou `HttpTransport` a `@liveux/file-manager/server`, PHP puro, Symfony, Go, Rust ou `createIndexedDbTransport()`.' },
    nl: { title: '@liveux/file-manager — TypeScript, React, Vite & Next.js Gids', intro: 'Afhankelijkheidsvrije File Manager & DAM voor React, Next.js, Vite, Web Components en puur HTML met 9 thema’s, 6 SVG-iconensets, 12 talen (RTL) en 9 editor-adapters.', install: 'Installatie', react: 'React / Vite Gebruik', next: 'Next.js App Router (Full-Stack)', backends: 'Compatibele backends', backendsNote: 'Verbind via `baseUrl` of `HttpTransport` met `@liveux/file-manager/server`, puur PHP, Symfony, Go, Rust of `createIndexedDbTransport()`.' },
    pl: { title: '@liveux/file-manager — Przewodnik TypeScript, React, Vite i Next.js', intro: 'Menedżer plików i DAM bez zależności dla React, Next.js, Vite, Web Components i czystego HTML z 9 motywami, 6 zestawami ikon SVG, 12 językami (RTL) i 9 adapterami edytorów.', install: 'Instalacja', react: 'Użycie w React / Vite', next: 'Next.js App Router (Full-Stack)', backends: 'Kompatybilne backendy', backendsNote: 'Połącz przez `baseUrl` lub `HttpTransport` z `@liveux/file-manager/server`, czystym PHP, Symfony, Go, Rust lub `createIndexedDbTransport()`.' },
    ja: { title: '@liveux/file-manager — TypeScript / React / Vite / Next.js ガイド', intro: 'React、Next.js、Vite、Web Components、素のHTML向けの依存関係ゼロのファイルマネージャー＆DAM。9テーマ、6種類のSVGアイコンセット、12言語（RTL対応）、9種のエディタアダプターを内蔵。', install: 'インストール', react: 'React / Vite での利用', next: 'Next.js App Router（フルスタック）', backends: '対応バックエンド', backendsNote: '`baseUrl` または `HttpTransport` 経由で `@liveux/file-manager/server`、Pure PHP、Symfony、Go、Rust、またはサーバー不要の `createIndexedDbTransport()` に接続できます。' },
    zh_CN: { title: '@liveux/file-manager — TypeScript / React / Vite / Next.js 指南', intro: '面向 React、Next.js、Vite、Web Components 和纯 HTML 的零依赖文件管理器与数字资产管理器（DAM），内置 9 套主题、6 套 SVG 图标、12 种语言（支持 RTL）及 9 个编辑器适配器。', install: '安装', react: 'React / Vite 用法', next: 'Next.js App Router（全栈）', backends: '兼容后端', backendsNote: '通过 `baseUrl` 或 `HttpTransport` 连接 `@liveux/file-manager/server`、纯 PHP、Symfony、Go、Rust 或零后端 `createIndexedDbTransport()`。' },
};

for (const [locale, d] of Object.entries(DOCS)) {
    const dir = path.join(ROOT, 'docs', locale);
    fs.mkdirSync(dir, { recursive: true });
    const md = `# ${d.title}

${d.intro}

## ${d.install}

\`\`\`bash
npm install @liveux/file-manager
\`\`\`

## ${d.react}

\`\`\`tsx
import '@liveux/file-manager/styles/core.css';
import { FileManagerBrowser, FileManagerDialogHost, FileManagerPicker } from '@liveux/file-manager/react';

export function App() {
  return (
    <>
      <FileManagerDialogHost browserOptions={{ baseUrl: '/api/file-manager' }} theme="tailwind" locale="${locale}" />
      <FileManagerBrowser baseUrl="/api/file-manager" theme="tailwind" locale="${locale}" height="640px" />
    </>
  );
}
\`\`\`

## ${d.next}

\`\`\`ts
// app/api/file-manager/[...slug]/route.ts
import { createNextFileManagerRouteHandlers } from '@liveux/file-manager/server';
import path from 'node:path';

export const { GET, POST } = createNextFileManagerRouteHandlers({
  baseUrl: '/api/file-manager',
  volumes: [{ name: 'uploads', label: 'Uploads', root: path.join(process.cwd(), 'public/uploads') }],
});
\`\`\`

## ${d.backends}

${d.backendsNote}
`;
    fs.writeFileSync(path.join(dir, 'README.md'), md, 'utf8');
}
console.log(`Generated @liveux/file-manager docs for ${Object.keys(DOCS).length} locales.`);
