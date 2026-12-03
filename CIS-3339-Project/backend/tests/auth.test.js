const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const serve = require('./http');

const key = randomBytes(32).toString('hex');
process.env.JWT_SECRET = key;
const orgId = '64e0380b3cc28d087655693b';
function token(claims = {}, options = {}) {
  return jwt.sign({ orgId, role: 'editor', ...claims }, key, { expiresIn: '5m', ...options });
}
function application() {
  const app = express();
  app.use(express.json());
  app.get('/read', requireAuth, (req, res) => res.json({ user: req.user }));
  app.post('/write', requireAuth, requireRole('editor'), (req, res) => res.json({ orgId: req.user.orgId }));
  return app;
}

for (const authorization of [undefined, '', 'Basic abc', 'Bearer', 'Bearer one two', 'Bearer broken']) {
  test(`rejects missing or malformed authorization: ${authorization || '(empty)'}`, async t => {
    const base = await serve(t, application());
    const response = await fetch(base + '/read', { headers: authorization ? { Authorization: authorization } : {} });
    assert.equal(response.status, 401);
    assert.equal(typeof (await response.json()).error, 'string');
  });
}

const invalidTokens = [
  ['wrong signature', () => jwt.sign({ orgId, role: 'editor' }, 'different-test-key', { expiresIn: '5m' })],
  ['expired token', () => token({}, { expiresIn: -1 })],
  ['future activation', () => token({}, { notBefore: '5m' })],
  ['wrong algorithm', () => token({}, { algorithm: 'HS384' })],
  ['unsigned token', () => jwt.sign({ orgId, role: 'editor' }, null, { algorithm: 'none', expiresIn: '5m' })],
  ['legacy token missing organization', () => jwt.sign({ role: 'editor' }, key, { expiresIn: '5m' })],
  ['object instead of organization ID', () => token({ orgId: { $ne: null } })],
  ['unknown role', () => token({ role: 'owner' })],
  ['missing role', () => jwt.sign({ orgId }, key, { expiresIn: '5m' })],
  ['missing expiry', () => jwt.sign({ orgId, role: 'editor' }, key)]
];
for (const [label, makeToken] of invalidTokens) {
  test(`rejects ${label}`, async t => {
    const base = await serve(t, application());
    const response = await fetch(base + '/read', { headers: { Authorization: `Bearer ${makeToken()}` } });
    assert.equal(response.status, 401);
  });
}

for (const role of ['viewer', 'editor']) {
  test(`allows authenticated ${role} reads and exposes the signed organization`, async t => {
    const base = await serve(t, application());
    const response = await fetch(base + '/read', { headers: { Authorization: `bearer ${token({ role })}` } });
    assert.equal(response.status, 200);
    const { user } = await response.json();
    assert.equal(user.role, role);
    assert.equal(user.orgId, orgId);
  });
}

test('returns 403 for a viewer mutation before reaching the handler', async t => {
  const base = await serve(t, application());
  const response = await fetch(base + '/write', { method: 'POST', headers: { Authorization: `Bearer ${token({ role: 'viewer' })}` } });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: 'Insufficient permissions' });
});

test('allows an editor mutation and ignores an organization supplied in the body', async t => {
  const base = await serve(t, application());
  const response = await fetch(base + '/write', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ orgId: '64e0380b3cc28d087655693c' })
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { orgId });
});

test('requireRole rejects an unauthenticated request', async t => {
  const app = express();
  app.post('/write', requireRole('editor'), (req, res) => res.sendStatus(200));
  const base = await serve(t, app);
  assert.equal((await fetch(base + '/write', { method: 'POST' })).status, 401);
});

test('downstream errors are not misreported as invalid JWTs', () => {
  const req = { get: () => `Bearer ${token()}` };
  const failure = new Error('downstream failure');
  assert.throws(() => requireAuth(req, {}, () => { throw failure; }), error => error === failure);
});

test('keeps the old middleware import and named imports compatible', () => {
  const oldImport = require('../auth/authMiddleWare');
  assert.equal(oldImport, requireAuth);
  assert.equal(oldImport.requireAuth, requireAuth);
  assert.equal(oldImport.requireRole, requireRole);
  assert.throws(() => requireRole('edtor'), TypeError);
});
