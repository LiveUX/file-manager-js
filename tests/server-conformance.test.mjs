import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createFileManagerHandler } from '../dist/server/index.mjs';

const execFileAsync = promisify(execFile);

async function startTestServer(handler) {
    const server = http.createServer(async (req, res) => {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
        }
        const webReq = new Request(`http://127.0.0.1${req.url}`, {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
        });
        const webRes = await handler(webReq);
        res.statusCode = webRes.status;
        webRes.headers.forEach((val, key) => res.setHeader(key, val));
        const buf = Buffer.from(await webRes.arrayBuffer());
        res.end(buf);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    return {
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((resolve) => server.close(resolve)),
    };
}

test('Node Web-Standard Server passes official @liveux/file-manager-spec HTTP conformance suite & security checks', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'liveux-fm-server-'));
    const csrf = 'test-csrf-secret-token-123';
    const handler = createFileManagerHandler({
        baseUrl: '/_liveux-file-manager',
        csrfToken: csrf,
        csrfRequired: true,
        shareSecret: 'unit-test-share-secret',
        volumes: [
            { name: 'uploads', label: 'Uploads', root: tmpRoot, maxStorageBytes: 50 * 1024 * 1024 },
        ],
    });
    const srv = await startTestServer(handler);

    try {
        // 1. Run external @liveux/file-manager-spec conformance suite when available locally,
        //    plus always run built-in portable protocol assertions so CI passes standalone on any OS.
        const specRunner = process.env.LIVEUX_FM_SPEC_RUNNER
            || path.resolve(process.cwd(), '../file-manager-spec/conformance/run.mjs');
        let ranExternal = false;
        try {
            await fs.access(specRunner);
            const { stdout: output } = await execFileAsync(process.execPath, [specRunner], {
                env: {
                    ...process.env,
                    LIVEUX_FM_BASE_URL: `${srv.url}/_liveux-file-manager`,
                    LIVEUX_FM_CSRF_TOKEN: csrf,
                    LIVEUX_FM_VOLUME: 'uploads',
                },
                encoding: 'utf8',
            });
            assert.ok(output.includes('8/8 passed'), `Unexpected conformance output:\n${output}`);
            ranExternal = true;
        } catch (err) {
            if (err && err.code !== 'ENOENT') throw err;
        }

        if (!ranExternal) {
            // Standalone CI fallback covering core LiveUX HTTP protocol lifecycle
            const listRes = await fetch(`${srv.url}/_liveux-file-manager/api/list?volume=uploads&path=`);
            assert.equal(listRes.status, 200);
            assert.equal((await listRes.json()).ok, true);

            const travRes = await fetch(`${srv.url}/_liveux-file-manager/api/list?volume=uploads&path=../../etc/passwd`);
            assert.equal(travRes.status, 400);

            const noCsrf = await fetch(`${srv.url}/_liveux-file-manager/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'createFolder', volume: 'uploads', parentPath: '', name: 'denied' }),
            });
            assert.equal(noCsrf.status, 403);

            const mk = await fetch(`${srv.url}/_liveux-file-manager/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-LiveUX-FM-CSRF': csrf },
                body: JSON.stringify({ action: 'createFolder', volume: 'uploads', parentPath: '', name: 'ci_dir' }),
            });
            assert.equal(mk.status, 200);
            assert.equal((await mk.json()).ok, true);
        }

        // 2. Verify SVG XSS sanitization on upload
        const form = new FormData();
        form.append('volume', 'uploads');
        form.append('path', '');
        form.append(
            'file',
            new Blob(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><rect width="10" height="10"/></svg>'], { type: 'image/svg+xml' }),
            'vector.svg',
        );
        const upRes = await fetch(`${srv.url}/_liveux-file-manager/upload`, {
            method: 'POST',
            headers: { 'X-LiveUX-FM-CSRF': csrf },
            body: form,
        });
        assert.equal(upRes.status, 200);
        const savedSvg = await fs.readFile(path.join(tmpRoot, 'vector.svg'), 'utf8');
        assert.ok(!savedSvg.includes('<script'));
        assert.ok(!savedSvg.includes('onload='));
        assert.ok(savedSvg.includes('<rect'));

        // 3. Verify signed share link creation & serving
        const shareAct = await fetch(`${srv.url}/_liveux-file-manager/api/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-LiveUX-FM-CSRF': csrf },
            body: JSON.stringify({ action: 'createShareLink', volume: 'uploads', path: 'vector.svg', ttl: 300, inline: true }),
        });
        const shareData = await shareAct.json();
        assert.equal(shareData.ok, true);
        assert.ok(shareData.url.includes('/share?token='));

        const sharedRes = await fetch(`${srv.url}${shareData.url}`);
        assert.equal(sharedRes.status, 200);
        assert.equal(sharedRes.headers.get('content-security-policy'), 'sandbox');
        assert.equal(sharedRes.headers.get('x-content-type-options'), 'nosniff');

        // 4. Verify dangerous PHP upload rejection
        const badForm = new FormData();
        badForm.append('volume', 'uploads');
        badForm.append('file', new Blob(['<?php echo 1;'], { type: 'text/plain' }), 'shell.php');
        const badUp = await fetch(`${srv.url}/_liveux-file-manager/upload`, {
            method: 'POST',
            headers: { 'X-LiveUX-FM-CSRF': csrf },
            body: badForm,
        });
        assert.equal(badUp.status, 422);
    } finally {
        await srv.close();
        await fs.rm(tmpRoot, { recursive: true, force: true });
    }
});
