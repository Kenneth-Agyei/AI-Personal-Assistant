import assert from 'assert';
import { spawn, type ChildProcess } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import net from 'net';
import { tmpdir } from 'os';
import { join } from 'path';
import { deflateSync } from 'zlib';

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 3099;
      srv.close(() => resolve(port));
    });
  });
}

function buildMinimalFlatePdf(text: string): Buffer {
  const streamData = deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${text}) Tj ET`, 'latin1'));
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj\n',
  ];
  const obj4Head = `4 0 obj << /Length ${streamData.length} /Filter /FlateDecode >>\nstream\n`;
  const obj4Tail = '\nendstream\nendobj\n%%EOF\n';
  return Buffer.concat([
    Buffer.from('%PDF-1.4\n', 'latin1'),
    Buffer.from(objects.join(''), 'latin1'),
    Buffer.from(obj4Head, 'latin1'),
    streamData,
    Buffer.from(obj4Tail, 'latin1'),
  ]);
}

async function waitForHealth(baseUrl: string, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server did not become healthy within ${timeoutMs}ms`);
}

async function main() {
  const tempDir = mkdtempSync(join(tmpdir(), 'kenny-ai-e2e-'));
  const dbPath = join(tempDir, 'e2e.db');
  const filesDir = join(tempDir, 'files');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let server: ChildProcess | null = null;

  try {
    const nextBin = join(process.cwd(), 'node_modules', '.bin', 'next');
    server = spawn(nextBin, ['start', '-p', String(port), '-H', '127.0.0.1'], {
      detached: true,
      env: {
        ...process.env,
        DATABASE_PATH: dbPath,
        FILES_DIR: filesDir,
        APP_URL: baseUrl,
        SESSION_SECRET:
          process.env.SESSION_SECRET || 'e2e-test-session-secret-with-more-than-32-chars',
        DATA_ENCRYPTION_KEY:
          process.env.DATA_ENCRYPTION_KEY ||
          '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      },
      stdio: 'ignore',
    });
    server.unref();

    await waitForHealth(baseUrl);

    // 1. Verify UI SSR routes return 200
    for (const path of [
      '/',
      '/login',
      '/register',
      '/assistant',
      '/tasks',
      '/calendar',
      '/memory',
      '/people',
      '/missions',
      '/automations',
      '/agents',
      '/learning',
      '/developer',
      '/finance',
      '/files',
      '/research',
      '/notifications',
      '/approvals',
      '/settings',
    ]) {
      const r = await fetch(`${baseUrl}${path}`);
      assert.strictEqual(r.status, 200, `Expected 200 for UI page ${path}, got ${r.status}`);
    }

    // 2. Register user & extract HttpOnly session cookie
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'e2e@example.com',
        password: 'E2eStrongPassword123!',
        name: 'E2E Runner',
      }),
    });
    assert.strictEqual(regRes.status, 201, 'Register failed');
    const cookieHeader = regRes.headers.get('set-cookie');
    assert.ok(cookieHeader, 'Missing session cookie on register');
    const sessionCookie = cookieHeader.split(';')[0];

    const authedFetch = (path: string, init: RequestInit = {}) =>
      fetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
          ...(init.headers ?? {}),
          Cookie: sessionCookie,
        },
      });

    // 3. Exercise core Personal OS APIs end-to-end
    const missionRes = await authedFetch('/api/missions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'E2E Mission', outcome: 'Verify production build' }),
    });
    assert.strictEqual(missionRes.status, 201);

    const agentRes = await authedFetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentKey: 'productivity', goal: 'Check tasks' }),
    });
    assert.strictEqual(agentRes.status, 201);

    const tickRes = await authedFetch('/api/automations/tick', { method: 'POST' });
    assert.strictEqual(tickRes.status, 200);

    const briefingRes = await authedFetch('/api/briefing');
    assert.strictEqual(briefingRes.status, 200);

    const form = new FormData();
    const pdfBlob = new Blob([new Uint8Array(buildMinimalFlatePdf('Live E2E PDF Extract'))], {
      type: 'application/pdf',
    });
    form.append('file', pdfBlob, 'smoke.pdf');
    const uploadRes = await authedFetch('/api/files', { method: 'POST', body: form });
    assert.strictEqual(uploadRes.status, 201);
    const uploadedData = (await uploadRes.json()) as { file: { extractionStatus: string } };
    assert.strictEqual(uploadedData.file.extractionStatus, 'extracted');

    const receiptRes = await authedFetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'parse_receipt',
        receiptText: 'Trader Market\n2026-11-28\nTOTAL $19.45',
      }),
    });
    assert.strictEqual(receiptRes.status, 200);
    const receiptData = (await receiptRes.json()) as { preview: { amountCents: number } };
    assert.strictEqual(receiptData.preview.amountCents, 1945);

    const exportRes = await authedFetch('/api/privacy/export');
    assert.strictEqual(exportRes.status, 200);

    console.log(
      'E2E live Next.js smoke verification passed across 19 UI routes and all API flows.',
    );
  } finally {
    if (server?.pid) {
      try {
        process.kill(-server.pid, 'SIGKILL');
      } catch {
        server.kill('SIGKILL');
      }
    }
    rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
