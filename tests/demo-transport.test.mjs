import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createMemoryTransport,
    SUPPORTED_LOCALES,
    getCatalog,
    isRtlLocale,
    renderBrowserShellHtml,
    renderPickerHtml,
    resolveEndpoints,
} from '../dist/index.mjs';

test('12 languages and Arabic RTL detection work out of the box', () => {
    assert.equal(SUPPORTED_LOCALES.length, 12);
    assert.equal(isRtlLocale('ar'), true);
    assert.equal(isRtlLocale('en'), false);
    assert.equal(isRtlLocale('tr'), false);

    for (const loc of SUPPORTED_LOCALES) {
        const cat = getCatalog(loc);
        assert.ok(Object.keys(cat).length >= 490, `Expected >=490 keys for ${loc}`);
        assert.ok(cat['actions.upload'], `Missing actions.upload in ${loc}`);
    }
});

test('renderBrowserShellHtml and renderPickerHtml escape XSS and apply theme + RTL', () => {
    const html = renderBrowserShellHtml({
        options: {
            theme: 'shadcn',
            locale: 'ar',
            iconSet: 'vscode',
            profile: '"><script>alert(1)</script>',
        },
        endpoints: resolveEndpoints('/api/fm'),
        volumes: [{ name: 'media', label: '<img src=x onerror=alert(1)>' }],
    });
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(html.includes('data-liveux-theme="shadcn"'));
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(!html.includes('<img src=x onerror=alert(1)>'));

    for (const variant of ['compact', 'card', 'dropzone', 'avatar', 'input']) {
        const pHtml = renderPickerHtml({ variant, theme: 'tailwind', locale: 'tr', name: 'cover' });
        assert.ok(pHtml.includes(`data-liveux--file-manager-bundle--picker-variant-value="${variant}"`));
        assert.ok(pHtml.includes('lang="tr"'));
    }
});

test('DemoStorageTransport (MemoryTransport) supports full DAM lifecycle and ZIP download', async () => {
    const transport = createMemoryTransport();
    const base = transport.baseUrl;

    // 1. List root
    const listRes = await transport.fetch(`${base}/api/list?volume=media&path=`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.ok, true);
    assert.ok(list.items.length >= 5);
    assert.equal(list.quota.enabled, true);

    // Verify demo images emit clean picker-compatible URLs (never raw data: in url) + safe data-URI thumbUrl
    const heroImg = list.items.find((i) => i.name === 'hero-showcase.png');
    assert.ok(heroImg, 'Expected hero-showcase.png in seed');
    assert.ok(heroImg.url.startsWith('/_liveux-demo-fm/download?'), `Expected clean root-relative url, got ${heroImg.url}`);
    assert.ok(!heroImg.url.startsWith('data:'), 'Image url must not be raw data: URI so Form Pickers accept it');
    assert.ok(heroImg.thumbUrl.startsWith('data:image/png;base64,'), 'Expected inline data-URI thumbUrl');

    // 2. Reject path traversal
    const badRes = await transport.fetch(`${base}/api/list?volume=media&path=../../etc/passwd`);
    assert.equal(badRes.status, 400);

    // 3. Create folder -> upload -> preview-text -> rename -> clone -> zip -> delete -> trash -> restore -> purge
    const postAction = async (body) => {
        const res = await transport.fetch(`${base}/api/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ volume: 'media', ...body }),
        });
        return { res, data: await res.json() };
    };

    const mk = await postAction({ action: 'createFolder', parentPath: '', name: 'unit-test-dir' });
    assert.equal(mk.res.status, 200);
    assert.equal(mk.data.path, 'unit-test-dir');

    const form = new FormData();
    form.append('volume', 'media');
    form.append('path', 'unit-test-dir');
    form.append('file', new Blob(['hello demo transport'], { type: 'text/plain' }), 'notes.txt');
    const upRes = await transport.fetch(`${base}/upload`, { method: 'POST', body: form });
    assert.equal(upRes.status, 200);
    const upData = await upRes.json();
    assert.equal(upData.ok, true);

    const prevRes = await transport.fetch(`${base}/api/preview-text?volume=media&path=unit-test-dir/notes.txt`);
    const prevData = await prevRes.json();
    assert.equal(prevData.ok, true);
    assert.equal(prevData.content, 'hello demo transport');

    const zipRes = await transport.fetch(`${base}/zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ volume: 'media', paths: ['unit-test-dir/notes.txt'] }),
    });
    assert.equal(zipRes.status, 200);
    const zipBuf = new Uint8Array(await zipRes.arrayBuffer());
    // PK\x03\x04 ZIP magic signature
    assert.equal(zipBuf[0], 0x50);
    assert.equal(zipBuf[1], 0x4b);
    assert.equal(zipBuf[2], 0x03);
    assert.equal(zipBuf[3], 0x04);

    const del = await postAction({ action: 'delete', paths: ['unit-test-dir'] });
    assert.equal(del.data.ok, true);

    const trashRes = await transport.fetch(`${base}/api/trash?volume=media`);
    const trashData = await trashRes.json();
    const deleted = trashData.entries.find((e) => e.name === 'unit-test-dir');
    assert.ok(deleted, 'Deleted folder should appear in trash');

    const restore = await postAction({ action: 'restoreTrash', id: deleted.id });
    assert.equal(restore.data.ok, true);

    const qd = await postAction({ action: 'quotaDetails' });
    assert.equal(qd.data.ok, true);
    assert.ok(qd.data.fileCount > 0);
});
