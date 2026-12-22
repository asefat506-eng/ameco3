import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_URL || 'http://127.0.0.1:3000';

async function apiJson(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { res, body };
}

test('GET /api/health returns OK', async () => {
  const { res, body } = await apiJson('/api/health');
  assert.equal(res.status, 200);
  assert.ok(body);
});

test('GET /api/database/status reports active database connection', async () => {
  const { res, body } = await apiJson('/api/database/status');
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.diagnostics.connected, true);
  assert.ok(typeof body.diagnostics.collections?.users === 'number');
});

test('GET /api/bootstrap includes all 7 partner institutions and core datasets', async () => {
  const { res, body } = await apiJson('/api/bootstrap');
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.data?.users));
  assert.ok(Array.isArray(body.data?.reports));
  assert.ok(Array.isArray(body.data?.departments));

  const institutions = body.data.users.filter((u: any) => u.role === 'Institution');
  assert.ok(institutions.length >= 7, `Expected >= 7 institutions, got ${institutions.length}`);

  for (const u of body.data.users) {
    assert.equal('password' in u, false, `User ${u.id} leaked password field in /api/bootstrap`);
  }
});

test('POST /api/ai-analyze flags gibberish repeated characters as spam with Low priority', async () => {
  const { res, body } = await apiJson('/api/ai-analyze', {
    method: 'POST',
    body: JSON.stringify({
      title: 'KKKKKKKKKKKKKKKKKKKKKKKKK',
      description: 'BBBBBBBBBBBBBBBBBBBBBBBBB',
      category: 'Public Safety',
      targetLanguage: 'am',
    }),
  });
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.analysis.isSpam, true);
  assert.ok(body.analysis.spamScore >= 80);
  assert.ok(['Low', 'ዝቅተኛ'].includes(body.analysis.priority));
});

test('POST /api/ai-analyze accepts valid Amharic and English reports', async () => {
  const amRes = await apiJson('/api/ai-analyze', {
    method: 'POST',
    body: JSON.stringify({
      title: 'በባህር ዳር የውሃ መቆራረጥ',
      description: 'በቀበሌ 14 ለአምስት ቀናት ንጹህ የመጠጥ ውሃ አልመጣም ነዋሪዎች ተቸግረዋል።',
      category: 'Infrastructure & Utilities',
      targetLanguage: 'am',
    }),
  });
  assert.equal(amRes.res.status, 200);
  assert.equal(amRes.body.analysis.isSpam, false);
  assert.ok(amRes.body.analysis.spamScore < 50);

  const enRes = await apiJson('/api/ai-analyze', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Urgent corruption report in Bahir Dar',
      description: 'Witnessed unauthorized diversion of public funds at regional office.',
      category: 'Corruption & Bribery',
      targetLanguage: 'en',
    }),
  });
  assert.equal(enRes.res.status, 200);
  assert.equal(enRes.body.analysis.isSpam, false);
});

test('POST /api/ai-analyze rejects missing title or description with 400', async () => {
  const { res } = await apiJson('/api/ai-analyze', {
    method: 'POST',
    body: JSON.stringify({ title: '' }),
  });
  assert.equal(res.status, 400);
});

test('POST /api/auth/login rejects invalid credentials with 401 or 404', async () => {
  const { res } = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'nonexistent@ameco.et', password: 'WrongPassword@1' }),
  });
  assert.ok(res.status === 401 || res.status === 404, `Expected 401 or 404, got ${res.status}`);
});

test('POST /api/user/sync requires authentication', async () => {
  const { res } = await apiJson('/api/user/sync', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  assert.ok(res.status === 401 || res.status === 403);
});

test('PWA manifest is served from server', async () => {
  const res = await fetch(`${BASE_URL}/manifest.webmanifest`);
  assert.ok(res.status === 200 || res.status === 304);
});
