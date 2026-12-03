const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { users } = require('../models/models');
const loginRouter = require('../routes/users');
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const serve = require('./http');

const key = randomBytes(32).toString('hex');
const orgId = '64e0380b3cc28d087655693b';
const userId = '64e03e5e3cc28d0886756963';
process.env.JWT_SECRET = key;
process.env.ORG_ID = orgId;
const password = 'test-only-password';
const storedHash = bcrypt.hashSync(password, 4);
const invalidLogin = { error: 'Invalid username or password' };
function application() {
  const app = express();
  app.use(express.json());
  app.use('/users', loginRouter);
  app.get('/protected', requireAuth, (req, res) => res.json({ orgId: req.user.orgId }));
  app.post('/protected', requireAuth, requireRole('editor'), (req, res) => res.json({ orgId: req.user.orgId }));
  return app;
}
function login(base, data) {
  return fetch(base + '/users/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
}
function storedUser(overrides = {}) {
  return { _id: userId, username: 'test-user', password: storedHash, role: 'viewer', org: orgId, ...overrides };
}

test('unknown username and incorrect password have identical status and body', async t => {
  const find = t.mock.method(users, 'findOne', async () => null);
  const base = await serve(t, application());
  const unknown = await login(base, { username: 'missing-user', password });
  find.mock.mockImplementation(async () => storedUser());
  const wrongPassword = await login(base, { username: 'test-user', password: 'incorrect' });
  assert.equal(unknown.status, 401);
  assert.equal(wrongPassword.status, 401);
  assert.deepEqual(await unknown.json(), invalidLogin);
  assert.deepEqual(await wrongPassword.json(), invalidLogin);
});

for (const role of ['viewer', 'editor']) {
  test(`issues a verifiable ${role} token using only database identity and organization`, async t => {
    const find = t.mock.method(users, 'findOne', async () => storedUser({ role }));
    const base = await serve(t, application());
    const response = await login(base, { username: 'test-user', password, role: 'owner', orgId: '000000000000000000000000' });
    assert.equal(response.status, 200);
    const body = await response.json();
    const claims = jwt.verify(body.token, key, { algorithms: ['HS256'] });
    assert.equal(claims.role, role);
    assert.equal(claims.name, 'test-user');
    assert.equal(claims.orgId, orgId);
    assert.equal(claims.sub, userId);
    assert.equal(claims.exp - claims.iat, 30 * 24 * 60 * 60);
    assert.equal(claims.password, undefined);
    assert.deepEqual(find.mock.calls[0].arguments[0], { username: 'test-user', org: orgId });
  });
  test(`a real login response works with authentication and ${role} authorization`, async t => {
    t.mock.method(users, 'findOne', async () => storedUser({ role }));
    const base = await serve(t, application());
    const response = await login(base, { username: 'test-user', password });
    const { token } = await response.json();
    const headers = { Authorization: `Bearer ${token}` };
    const read = await fetch(base + '/protected', { headers });
    assert.equal(read.status, 200);
    assert.deepEqual(await read.json(), { orgId });
    const write = await fetch(base + '/protected', { method: 'POST', headers });
    assert.equal(write.status, role === 'editor' ? 200 : 403);
  });
}

for (const [label, input] of [
  ['missing credentials', {}], ['blank username', { username: ' ', password }],
  ['object username', { username: { $ne: null }, password }],
  ['array password', { username: 'test-user', password: [] }],
  ['empty password', { username: 'test-user', password: '' }]
]) {
  test(`rejects ${label} before a database query`, async t => {
    const find = t.mock.method(users, 'findOne', async () => { throw new Error('Must not query'); });
    const base = await serve(t, application());
    const response = await login(base, input);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), invalidLogin);
    assert.equal(find.mock.callCount(), 0);
  });
}

for (const [label, override] of [['missing organization', { org: null }], ['invalid role', { role: 'owner' }]]) {
  test(`does not issue a token for an account with ${label}`, async t => {
    t.mock.method(users, 'findOne', async () => storedUser(override));
    const base = await serve(t, application());
    const response = await login(base, { username: 'test-user', password });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), invalidLogin);
  });
}

test('an internal login failure does not expose database or credential details', async t => {
  t.mock.method(users, 'findOne', async () => { throw new Error('Private database diagnostic'); });
  const base = await serve(t, application());
  const response = await login(base, { username: 'test-user', password });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Unable to log in. Please try again.' });
});
