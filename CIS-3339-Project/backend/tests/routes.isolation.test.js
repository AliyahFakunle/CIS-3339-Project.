const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const models = require('../models/models');
const serve = require('./http');

process.env.CORS_ORIGIN = 'http://localhost:5173';
const key = randomBytes(32).toString('hex');
process.env.JWT_SECRET = key;
const { createApp } = require('../app');
const orgA = '111111111111111111111111';
const orgB = '222222222222222222222222';
const ids = {
  clientA: 'aaaaaaaaaaaaaaaaaaaaaaaa', clientB: 'bbbbbbbbbbbbbbbbbbbbbbbb',
  eventA: 'cccccccccccccccccccccccc', eventB: 'dddddddddddddddddddddddd',
  serviceA: 'eeeeeeeeeeeeeeeeeeeeeeee', serviceB: 'ffffffffffffffffffffffff'
};
const readPaths = [
  '/clients', `/clients/id/${ids.clientA}`, '/clients/search?searchBy=name&firstName=Local', '/clients/byzip',
  '/events', `/events/id/${ids.eventA}`, '/events/search?searchBy=name&name=Local',
  `/events/client/${ids.clientA}`, `/events/client/${ids.clientA}/not-registered`,
  `/events/attendees/${ids.eventA}`, `/events/service/${ids.serviceA}`, '/events/attendance',
  '/services', `/services/id/${ids.serviceA}`, '/services/search?searchBy=name&name=Local'
];
const mutations = [
  ['POST', '/clients'], ['PUT', `/clients/update/${ids.clientA}`], ['DELETE', `/clients/${ids.clientA}`],
  ['POST', '/events'], ['PUT', `/events/update/${ids.eventA}`], ['DELETE', `/events/${ids.eventA}`],
  ['PUT', `/events/register?event=${ids.eventA}&client=${ids.clientA}`],
  ['PUT', `/events/deregister?event=${ids.eventA}&client=${ids.clientA}`],
  ['POST', '/services'], ['PUT', `/services/update/${ids.serviceA}`], ['DELETE', `/services/${ids.serviceA}`]
];

function auth(role = 'editor', orgId = orgA) {
  return { Authorization: `Bearer ${jwt.sign({ role, orgId }, key, { expiresIn: '5m' })}` };
}

async function base(t) {
  return serve(t, createApp({ connection: { readyState: 1 }, requestLogging: false }));
}

function forbidDatabase(t) {
  const mocks = [];
  for (const name of ['clients', 'events', 'services']) {
    for (const method of [
      'find', 'findOne', 'findById', 'create', 'findOneAndUpdate', 'findByIdAndUpdate',
      'findOneAndDelete', 'findByIdAndDelete', 'aggregate', 'updateOne', 'deleteOne',
      'countDocuments', 'exists'
    ]) {
      mocks.push(t.mock.method(models[name], method, () => {
        throw new Error('An unauthorized request reached a database operation');
      }));
    }
  }
  return mocks;
}

for (const [method, path] of [...readPaths.map(path => ['GET', path]), ...mutations]) {
  test(`${method} ${path} rejects a missing JWT before querying a model`, async t => {
    const mocks = forbidDatabase(t);
    const url = await base(t);
    const response = await fetch(url + path, { method });
    assert.equal(response.status, 401);
    assert.equal(typeof (await response.json()).error, 'string');
    assert.ok(mocks.every(mock => mock.mock.callCount() === 0));
  });
}

for (const [method, path] of mutations) {
  test(`${method} ${path} rejects a viewer before querying a model`, async t => {
    const mocks = forbidDatabase(t);
    const url = await base(t);
    const response = await fetch(url + path, { method, headers: auth('viewer') });
    assert.equal(response.status, 403);
    assert.equal(typeof (await response.json()).error, 'string');
    assert.ok(mocks.every(mock => mock.mock.callCount() === 0));
  });
}

// These model doubles exercise the real Express/router/JWT boundary without a
// shared database. Real MongoDB casting and persistence need integration tests.
function query(value) {
  return {
    sort() { return this; }, select() { return this; }, lean() { return this; },
    exec() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

function same(actual, expected) {
  if (Array.isArray(actual)) return actual.some(value => same(value, expected));
  if (actual === undefined || actual === null) return actual === expected;
  return String(actual) === String(expected);
}

function matches(document, filter) {
  return Object.entries(filter).every(([field, condition]) => {
    if (field === '$and') return condition.every(item => matches(document, item));
    if (field === '$or') return condition.some(item => matches(document, item));
    const value = field.split('.').reduce((item, key) => item?.[key], document);
    if (condition instanceof RegExp) return condition.test(value ?? '');
    if (condition && typeof condition === 'object' && !(condition instanceof mongoose.Types.ObjectId)) {
      return Object.entries(condition).every(([operator, expected]) => {
        if (operator === '$in') return expected.some(item => same(value, item));
        if (operator === '$nin') return expected.every(item => !same(value, item));
        if (operator === '$ne') return !same(value, expected);
        if (operator === '$exists') return (value !== undefined) === expected;
        if (operator === '$gte') return new Date(value) >= new Date(expected);
        if (operator === '$regex') return new RegExp(expected, condition.$options || '').test(value ?? '');
        if (operator === '$options') return true;
        throw new Error(`Unsupported test-double operator: ${operator}`);
      });
    }
    return same(value, condition);
  });
}

function fixture(t) {
  const state = {
    clients: [
      { _id: ids.clientA, orgs: [orgA], firstName: 'Local', lastName: 'Client', address: { zip: '10001' } },
      { _id: ids.clientB, orgs: [orgB], firstName: 'Foreign private', lastName: 'Client', address: { zip: '20002' } }
    ],
    events: [
      { _id: ids.eventA, org: orgA, name: 'Local event', date: new Date('2099-01-01'), attendees: [ids.clientA], services: [ids.serviceA] },
      { _id: ids.eventB, org: orgB, name: 'Foreign private event', date: new Date('2099-01-01'), attendees: [ids.clientB], services: [ids.serviceB] }
    ],
    services: [
      { _id: ids.serviceA, org: orgA, name: 'Local service', description: 'Local' },
      { _id: ids.serviceB, org: orgB, name: 'Foreign private service', description: 'Private' }
    ]
  };
  const calls = [];
  for (const name of ['clients', 'events', 'services']) {
    const rows = state[name];
    for (const method of ['find', 'findOne', 'countDocuments', 'exists']) {
      t.mock.method(models[name], method, filter => {
        calls.push({ name, method, filter });
        const found = rows.filter(row => matches(row, filter));
        const result = method === 'find' ? found : method === 'countDocuments' ? found.length : found[0] || null;
        return query(result);
      });
    }
    t.mock.method(models[name], 'create', async input => {
      calls.push({ name, method: 'create', input });
      const row = { _id: '999999999999999999999999', ...input };
      rows.push(row);
      return row;
    });
    t.mock.method(models[name], 'findOneAndUpdate', (filter, update, options) => {
      calls.push({ name, method: 'findOneAndUpdate', filter, update, options });
      const row = rows.find(row => matches(row, filter));
      if (!row) return query(null);
      Object.assign(row, update.$set || update);
      return query(row);
    });
    t.mock.method(models[name], 'findOneAndDelete', filter => {
      calls.push({ name, method: 'findOneAndDelete', filter });
      const index = rows.findIndex(row => matches(row, filter));
      return query(index === -1 ? null : rows.splice(index, 1)[0]);
    });
    for (const method of ['findById', 'findByIdAndUpdate', 'findByIdAndDelete']) {
      t.mock.method(models[name], method, () => { throw new Error('A by-ID-only operation omitted tenant scope'); });
    }
  }
  t.mock.method(models.clients, 'aggregate', pipeline => {
    calls.push({ name: 'clients', method: 'aggregate', filter: pipeline[0].$match });
    assert.ok(pipeline[0].$match.orgs instanceof mongoose.Types.ObjectId,
      'Aggregation needs a real ObjectId because Mongoose does not cast pipeline values');
    const rows = state.clients.filter(row => matches(row, pipeline[0].$match));
    const counts = new Map();
    for (const row of rows) counts.set(row.address.zip, (counts.get(row.address.zip) || 0) + 1);
    return query([...counts].map(([_id, count]) => ({ _id, count })));
  });
  return { state, calls };
}

function assertScoped(calls, orgId = orgA) {
  assert.ok(calls.length > 0, 'The request should exercise a model operation');
  for (const call of calls) {
    const field = call.name === 'clients' ? 'orgs' : 'org';
    if (call.method === 'create') assert.ok(same(call.input[field], orgId));
    else assert.equal(String(call.filter[field]), orgId, `${call.name}.${call.method} needs tenant scope`);
  }
}

for (const path of readPaths) {
  test(`authenticated read ${path} scopes every parent and child query`, async t => {
    const { calls } = fixture(t);
    const url = await base(t);
    const response = await fetch(url + path, { headers: auth('viewer') });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(!JSON.stringify(body).includes('Foreign private'));
    assert.ok(!JSON.stringify(body).includes(orgB));
    assertScoped(calls);
  });
}

for (const kind of ['clients', 'events', 'services']) {
  test(`${kind} list follows the JWT organization rather than ORG_ID`, async t => {
    const { calls } = fixture(t);
    const previous = process.env.ORG_ID;
    process.env.ORG_ID = orgA;
    t.after(() => {
      if (previous === undefined) delete process.env.ORG_ID;
      else process.env.ORG_ID = previous;
    });
    const url = await base(t);
    const response = await fetch(url + '/' + kind, { headers: auth('viewer', orgB) });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.length, 1);
    assert.ok(body[0].name?.includes('Foreign private') || body[0].firstName?.includes('Foreign private'));
    assertScoped(calls, orgB);
  });
}

for (const path of [
  `/clients/id/${ids.clientB}`, `/events/id/${ids.eventB}`, `/services/id/${ids.serviceB}`,
  `/events/attendees/${ids.eventB}`, `/events/client/${ids.clientB}`,
  `/events/client/${ids.clientB}/not-registered`, `/events/service/${ids.serviceB}`
]) {
  test(`foreign resource ${path} is indistinguishable from a missing resource`, async t => {
    const { calls } = fixture(t);
    const url = await base(t);
    const response = await fetch(url + path, { headers: auth('viewer') });
    assert.equal(response.status, 404);
    assert.equal(typeof (await response.json()).error, 'string');
    assertScoped(calls);
  });
}

for (const [kind, id] of [['clients', ids.clientB], ['events', ids.eventB], ['services', ids.serviceB]]) {
  for (const method of ['PUT', 'DELETE']) {
    test(`${method} cannot modify a foreign ${kind} record`, async t => {
      const { state, calls } = fixture(t);
      const before = JSON.stringify(state[kind]);
      const url = await base(t);
      const path = method === 'PUT' ? `/${kind}/update/${id}` : `/${kind}/${id}`;
      const response = await fetch(url + path, {
        method, headers: { ...auth(), 'Content-Type': 'application/json' },
        ...(method === 'PUT' ? { body: JSON.stringify({ name: 'Changed', firstName: 'Changed' }) } : {})
      });
      assert.equal(response.status, 404);
      assert.equal(typeof (await response.json()).error, 'string');
      assert.equal(JSON.stringify(state[kind]), before);
      assertScoped(calls);
    });
  }
}

for (const [kind, id, payload] of [
  ['clients', ids.clientA, { firstName: 'Local changed', lastName: 'Client', phoneNumber: { primary: '555-1234' }, address: { city: 'Houston' } }],
  ['services', ids.serviceA, { name: 'Local changed', description: 'Updated' }],
  ['events', ids.eventA, { name: 'Local changed', date: '2099-01-02', services: [ids.serviceA] }]
]) {
  for (const method of ['POST', 'PUT']) {
    test(`${method} ${kind} cannot move data into a body-supplied organization`, async t => {
      const { state, calls } = fixture(t);
      const foreignBefore = JSON.stringify(state[kind].filter(row => same(row.org || row.orgs, orgB)));
      const url = await base(t);
      const path = method === 'POST' ? `/${kind}` : `/${kind}/update/${id}`;
      const response = await fetch(url + path, {
        method, headers: { ...auth(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, org: orgB, orgs: [orgB], orgId: orgB })
      });
      assert.ok(response.ok || response.status === 400, `Expected safe success or rejection, got ${response.status}`);
      assert.equal(JSON.stringify(state[kind].filter(row => same(row.org || row.orgs, orgB))), foreignBefore);
      if (response.ok) {
        assertScoped(calls);
        const changed = state[kind].find(row => row._id === (method === 'POST' ? '999999999999999999999999' : id));
        assert.ok(same(changed.org || changed.orgs, orgA));
        assert.ok(!JSON.stringify(changed).includes(orgB));
      }
    });
  }
}

for (const kind of ['clients', 'events', 'services']) {
  test(`${kind} query failures use a generic 500 JSON response`, async t => {
    fixture(t);
    const privateValue = 'PRIVATE_DATABASE_FAILURE_DETAILS';
    t.mock.method(models[kind], 'find', () => { throw new Error(privateValue); });
    const url = await base(t);
    const response = await fetch(url + '/' + kind, { headers: auth('viewer') });
    assert.equal(response.status, 500);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.ok(!JSON.stringify(body).includes(privateValue));
  });
}
