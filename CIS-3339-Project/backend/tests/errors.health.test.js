const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mongoose = require('mongoose');
const errorHandler = require('../middleware/errorHandler');
const { HttpError } = require('../middleware/errorHandler');
const asyncHandler = require('../middleware/asyncHandler');
const serve = require('./http');

process.env.CORS_ORIGIN = 'http://localhost:5173';
const { createApp } = require('../app');
const privateValue = 'PRIVATE_DATABASE_VALUE_NOT_FOR_RESPONSE';

function application(makeError) {
  const app = express();
  app.use(express.json());
  app.post('/error', (req, res, next) => next(makeError()));
  app.use(errorHandler);
  return app;
}

async function errorResponse(t, makeError) {
  const base = await serve(t, application(makeError));
  const response = await fetch(base + '/error', { method: 'POST' });
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['error']);
  assert.equal(typeof body.error, 'string');
  assert.ok(body.error.length > 0);
  assert.ok(!JSON.stringify(body).includes(privateValue));
  assert.ok(!JSON.stringify(body).includes(' at '));
  return { status: response.status, body };
}

for (const [status, message] of [[400, 'Invalid search selection'], [404, 'Client not found']]) {
  test(`returns a safe typed ${status} error through the common JSON contract`, async t => {
    const result = await errorResponse(t, () => new HttpError(status, message));
    assert.equal(result.status, status);
    assert.deepEqual(result.body, { error: message });
  });
}

test('Mongoose validation failures become 400 without exposing invalid values', async t => {
  const result = await errorResponse(t, () => {
    const error = new mongoose.Error.ValidationError();
    error.addError('email', new mongoose.Error.ValidatorError({
      path: 'email', value: privateValue, message: `Invalid email ${privateValue}`
    }));
    return error;
  });
  assert.equal(result.status, 400);
});

test('Mongoose cast failures become 400 without echoing the rejected value', async t => {
  const result = await errorResponse(t, () =>
    new mongoose.Error.CastError('ObjectId', privateValue, '_id'));
  assert.equal(result.status, 400);
});

test('unexpected database failures return a generic 500 error', async t => {
  const result = await errorResponse(t, () => new Error(`MongoDB failure: ${privateValue}`));
  assert.equal(result.status, 500);
});

test('untrusted status properties cannot expose an unexpected error message', async t => {
  const result = await errorResponse(t, () => Object.assign(new Error(privateValue), { statusCode: 400 }));
  assert.equal(result.status, 500);
});

test('malformed JSON returns a safe 400 through the same middleware', async t => {
  const base = await serve(t, application(() => new Error('must not reach route')));
  const response = await fetch(base + '/error', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: `{"value":"${privateValue}"`
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['error']);
  assert.equal(typeof body.error, 'string');
  assert.ok(!JSON.stringify(body).includes(privateValue));
});

test('malformed encoded route parameters return a safe 400 without echoing the path', async t => {
  const app = express();
  app.get('/id/:id', (req, res) => res.json({ id: req.params.id }));
  app.use(errorHandler);
  const base = await serve(t, app);
  const response = await fetch(base + '/id/%E0%A4%A');
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Invalid request path' });
});

test('rejected async routes reach the safe error middleware', async t => {
  const app = express();
  app.get('/async-error', asyncHandler(async () => { throw new Error(privateValue); }));
  app.use(errorHandler);
  const base = await serve(t, app);
  const response = await fetch(base + '/async-error');
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.equal(typeof body.error, 'string');
  assert.ok(!JSON.stringify(body).includes(privateValue));
});

test('an error after headers are sent is delegated to Express', () => {
  const failure = new Error('already sent');
  let forwarded;
  errorHandler(failure, {}, { headersSent: true }, error => { forwarded = error; });
  assert.equal(forwarded, failure);
});

for (const state of [0, 1, 2, 3, 99, undefined]) {
  test(`/health is public and reports connection state ${String(state)}`, async t => {
    const app = createApp({ connection: { readyState: state }, requestLogging: false });
    const base = await serve(t, app);
    const response = await fetch(base + '/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok', db: state === 1 ? 'connected' : 'disconnected'
    });
  });
}

test('unknown routes return JSON 404 instead of Express HTML', async t => {
  const base = await serve(t, createApp({ connection: { readyState: 0 }, requestLogging: false }));
  const response = await fetch(base + '/route-that-does-not-exist');
  assert.equal(response.status, 404);
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['error']);
  assert.equal(typeof body.error, 'string');
});
