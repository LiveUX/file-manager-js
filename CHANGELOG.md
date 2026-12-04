# Changelog

All notable changes to **LiveUX FileManager JS/TS** (`@liveux/file-manager`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-04

### Added
- Zero-dependency TypeScript core (`DomController` + `mount`/`mountPicker`) working across Vanilla HTML, Vite, React, Next.js, Vue, Svelte, and Web Components.
- 9 built-in UI themes (Tailwind, Bootstrap, shadcn, Material, macOS, Windows 11, VS Code, Notion, Minimal) with Dark/Light mode and full RTL support.
- 6 SVG icon sets with live runtime switching (`setIconSet`) and 12 built-in UI languages.
- All 5 form picker variants (`compact`, `card`, `dropzone`, `avatar`, `input`) plus reorderable multi-file gallery and 9 WYSIWYG editor adapters.
- Pluggable transports: `HttpTransport`, zero-backend `DemoStorageTransport` (IndexedDB), and built-in Node.js / Next.js App Router server handler.
- Canvas image editor (crop, rotate, flip, resize), SEO & Focal Point metadata editor, and automated QA + HTTP conformance tests.
