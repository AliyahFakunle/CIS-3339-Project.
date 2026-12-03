const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cors = require('cors');
const createCorsOptions = require('../config/cors');
const serve = require('./http');
const origin = 'http://localhost:5173';

function application() {
  const app = express();
  app.use(cors(createCorsOptions(origin)));
  app.get('/example', (req, res) => res.json({ ok: true }));
  return app;
}

test('allows the configured frontend and varies the response by Origin', async t => {
  const base = await serve(t, application());
  const response = await fetch(base + '/example', { headers: { Origin: origin } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.match(response.headers.get('vary'), /Origin/);
});

test('allows Authorization and JSON headers on the approved preflight', async t => {
  const base = await serve(t, application());
  const response = await fetch(base + '/example', {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' }
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.match(response.headers.get('access-control-allow-headers'), /Authorization/i);
});

for (const denied of ['http://localhost:5174', 'https://localhost:5173', 'http://localhost:5173.evil.test', 'null']) {
  test(`does not grant browser access to ${denied}`, async t => {
    const base = await serve(t, application());
    const response = await fetch(base + '/example', { headers: { Origin: denied } });
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  });
}

test('permits tools without an Origin header; authentication is separate', async t => {
  const base = await serve(t, application());
  assert.equal((await fetch(base + '/example')).status, 200);
});

test('fails closed for missing or invalid CORS configuration', () => {
  for (const invalid of ['', '*', 'file:///tmp/frontend', 'http://localhost:5173/path', 'http://user:password@localhost:5173']) {
    assert.throws(() => createCorsOptions(invalid));
  }
});
