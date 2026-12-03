const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const withOrg = require('../auth/withOrg');

const orgId = '111111111111111111111111';
const otherOrg = '222222222222222222222222';
const request = () => ({
  user: { orgId, role: 'editor' },
  body: { orgId: otherOrg, org: otherOrg, orgs: [otherOrg] },
  params: { orgId: otherOrg },
  query: { orgId: otherOrg }
});

test('tenant filtering overrides a caller-supplied organization without changing the original filter', () => {
  const original = { _id: '333333333333333333333333', org: otherOrg };
  const result = withOrg(original, request());
  assert.deepEqual(result, { _id: original._id, org: orgId });
  assert.equal(original.org, otherOrg);
});

test('clients use organization membership while normal query IDs stay strings', () => {
  const result = withOrg({ orgs: [otherOrg], firstName: 'Sam' }, request(), 'orgs');
  assert.equal(result.orgs, orgId);
  assert.equal(result.firstName, 'Sam');
  assert.equal(typeof result.orgs, 'string');
});

test('aggregation filters cast the trusted organization to a MongoDB ObjectId', () => {
  const result = withOrg({ 'address.zip': { $ne: '' } }, request(), 'orgs', true);
  assert.ok(result.orgs instanceof mongoose.Types.ObjectId);
  assert.equal(result.orgs.toHexString(), orgId);
  assert.deepEqual(result['address.zip'], { $ne: '' });
});

test('body, URL and environment organization values never replace the signed organization', t => {
  const previous = process.env.ORG_ID;
  process.env.ORG_ID = otherOrg;
  t.after(() => {
    if (previous === undefined) delete process.env.ORG_ID;
    else process.env.ORG_ID = previous;
  });
  assert.equal(withOrg({}, request()).org, orgId);
  assert.throws(() => withOrg({}, { body: { orgId } }), error =>
    error.statusCode === 401 || error.status === 401);
});

for (const [label, value] of [
  ['missing', undefined], ['null', null], ['empty', ''], ['short', 'abc'],
  ['non-hexadecimal', 'g'.repeat(24)], ['number', 123],
  ['query operator', { $ne: null }], ['array', [orgId]],
  ['ObjectId instead of a signed string', new mongoose.Types.ObjectId(orgId)]
]) {
  test(`fails closed for ${label} organization claims`, () => {
    assert.throws(() => withOrg({}, { user: { orgId: value } }), error =>
      error.statusCode === 401 || error.status === 401);
  });
}

test('an OR search cannot remove the outer tenant constraint', () => {
  const alternatives = [{ firstName: 'Sam' }, { lastName: 'Lee' }];
  const result = withOrg({ $or: alternatives, org: { $ne: orgId } }, request());
  assert.equal(result.org, orgId);
  assert.deepEqual(result.$or, alternatives);
});
