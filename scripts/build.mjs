#!/usr/bin/env node
/**
 * Production build pipeline for @liveux/file-manager:
 *  1. Compiles ESM (.mjs) and CJS (.cjs) bundles for all entrypoints (core, react, next, server, elements, editors)
 *  2. Compiles standalone IIFE browser bundle (dist/browser/liveux-file-manager.global.js) for pure HTML / CDN usage
 *  3. Generates TypeScript .d.ts declarations via tsc
 *  4. Minifies core.css + builds lazy theme CSS & copies i18n JSON catalogs into dist/
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const ENTRY_POINTS = [
    { in: 'src/index.ts', out: 'index', platform: 'browser' },
    { in: 'src/react/index.tsx', out: 'react/index', platform: 'browser', external: ['react', 'react-dom', 'react/jsx-runtime'] },
    { in: 'src/next/index.tsx', out: 'next/index', platform: 'browser', external: ['react', 'react-dom', 'react/jsx-runtime', 'next'], banner: "'use client';" },
    { in: 'src/server/index.ts', out: 'server/index', platform: 'node', external: ['node:*'] },
    { in: 'src/elements/index.ts', out: 'elements/index', platform: 'browser' },
    { in: 'src/editors/index.ts', out: 'editors/index', platform: 'browser' },
];

for (const entry of ENTRY_POINTS) {
    const shared = {
        entryPoints: [path.join(ROOT, entry.in)],
        bundle: true,
        sourcemap: true,
        minify: true,
        target: 'es2022',
        platform: entry.platform,
        external: entry.external ?? [],
        ...(entry.banner ? { banner: { js: entry.banner } } : {}),
    };

    await esbuild.build({
        ...shared,
        format: 'esm',
        outfile: path.join(DIST, `${entry.out}.mjs`),
    });

    await esbuild.build({
        ...shared,
        format: 'cjs',
        outfile: path.join(DIST, `${entry.out}.cjs`),
    });
}

// Standalone Pure HTML / CDN IIFE bundle (exposes window.LiveUXFM + window.LiveUXFileManager)
await esbuild.build({
    entryPoints: [path.join(ROOT, 'src/index.ts')],
    bundle: true,
    minify: true,
    sourcemap: true,
    format: 'iife',
    globalName: 'LiveUXFM',
    target: 'es2020',
    platform: 'browser',
    outfile: path.join(DIST, 'browser/liveux-file-manager.global.js'),
});

// CSS build (minify core.css + images + copy to dist/styles/core.css)
const stylesDist = path.join(DIST, 'styles');
const imagesDist = path.join(DIST, 'images');
fs.mkdirSync(stylesDist, { recursive: true });
fs.mkdirSync(imagesDist, { recursive: true });

for (const img of fs.readdirSync(path.join(ROOT, 'src/images'))) {
    fs.copyFileSync(path.join(ROOT, 'src/images', img), path.join(imagesDist, img));
}

const rawCoreCss = fs.readFileSync(path.join(ROOT, 'src/styles/core.css'), 'utf8');
const minCss = await esbuild.transform(rawCoreCss, { loader: 'css', minify: true });
fs.writeFileSync(path.join(stylesDist, 'core.css'), minCss.code, 'utf8');
fs.writeFileSync(path.join(DIST, 'browser/liveux-file-manager.css'), minCss.code, 'utf8');

// Copy 12-language i18n JSON catalogs
const i18nDist = path.join(DIST, 'i18n');
fs.mkdirSync(i18nDist, { recursive: true });
for (const file of fs.readdirSync(path.join(ROOT, 'src/i18n'))) {
    if (file.endsWith('.json')) {
        fs.copyFileSync(path.join(ROOT, 'src/i18n', file), path.join(i18nDist, file));
    }
}

// Emit TypeScript .d.ts files
execSync('npx tsc --emitDeclarationOnly', { cwd: ROOT, stdio: 'inherit' });

console.log('\nBuild completed successfully! Output files:');
for (const rel of [
    'dist/index.mjs',
    'dist/index.cjs',
    'dist/react/index.mjs',
    'dist/next/index.mjs',
    'dist/server/index.mjs',
    'dist/elements/index.mjs',
    'dist/editors/index.mjs',
    'dist/browser/liveux-file-manager.global.js',
    'dist/browser/liveux-file-manager.css',
    'dist/styles/core.css',
]) {
    const abs = path.join(ROOT, rel);
    const kb = (fs.statSync(abs).size / 1024).toFixed(1);
    console.log(`  ${rel.padEnd(44)} ${kb.padStart(7)} KB`);
}
