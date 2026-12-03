
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const { events, clients } = require("../models/models");
const router = require("../routes/events");

const orgId = "111111111111111111111111";
const otherOrg = "222222222222222222222222";
const eventId = "333333333333333333333333";
const clientId = "444444444444444444444444";

const originalClientFind = clients.findOne;
const originalEventFind = events.findOne;
const originalEventUpdate = events.findOneAndUpdate;

let attendees = [];
let clientOrg = orgId;
let eventOrg = orgId;
let clientExists = true;
let eventExists = true;

function reset() {
  attendees = [];
  clientOrg = orgId;
  eventOrg = orgId;
  clientExists = true;
  eventExists = true;
}

clients.findOne = async (filter) => {
  if (
    clientExists &&
    filter._id === clientId &&
    filter.orgs === clientOrg
  ) {
    return { _id: clientId };
  }
  return null;
};

events.findOne = async (filter) => {
  if (
    eventExists &&
    filter._id === eventId &&
    filter.org === eventOrg
  ) {
    return { _id: eventId, attendees: [...attendees] };
  }
  return null;
};

events.findOneAndUpdate = async (filter, update) => {
  if (
    !eventExists ||
    filter._id !== eventId ||
    filter.org !== eventOrg
  ) {
    return null;
  }

  if (update.$addToSet) {
    assert.equal(filter.attendees.$ne, clientId);

    if (attendees.includes(clientId)) return null;

    attendees.push(update.$addToSet.attendees);
  }

  if (update.$pull) {
    assert.equal(filter.attendees, clientId);

    if (!attendees.includes(clientId)) return null;

    attendees = attendees.filter(
      (id) => id !== update.$pull.attendees
    );
  }

  return { _id: eventId, attendees: [...attendees] };
};

async function request(path, query = {
  event: eventId,
  client: clientId
}) {
  const layer = router.stack.find(
    (item) =>
      item.route &&
      item.route.path === path &&
      item.route.methods.put
  );

  const handler =
    layer.route.stack[layer.route.stack.length - 1].handle;

  const req = {
    query,
    user: { orgId, role: "editor" }
  };

  const result = { status: 200, body: null };

  const res = {
    status(code) {
      result.status = code;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    }
  };

  await handler(req, res, (error) => {
    if (error) throw error;
  });

  return result;
}

test("Register a valid client", async () => {
  reset();
  const result = await request("/register");

  assert.equal(result.status, 200);
  assert.equal(attendees.length, 1);
  assert.equal(attendees[0], clientId);
});

test("Duplicate registration returns Already registered", async () => {
  reset();

  await request("/register");
  const result = await request("/register");

  assert.equal(result.status, 200);
  assert.equal(result.body.message, "Already registered");
  assert.equal(attendees.length, 1);
});

test("Deregister a registered client", async () => {
  reset();
  attendees = [clientId];

  const result = await request("/deregister");

  assert.equal(result.status, 200);
  assert.equal(attendees.length, 0);
});

test("Deregister an unregistered client", async () => {
  reset();

  const result = await request("/deregister");

  assert.equal(result.status, 200);
  assert.equal(result.body.message, "Not registered");
});

for (const path of ["/register", "/deregister"]) {
  test(`${path}: missing client returns 404`, async () => {
    reset();
    clientExists = false;

    const result = await request(path);
    assert.equal(result.status, 404);
  });

  test(`${path}: missing event returns 404`, async () => {
    reset();
    eventExists = false;

    const result = await request(path);
    assert.equal(result.status, 404);
  });

  test(`${path}: cross-organization client returns 404`, async () => {
    reset();
    clientOrg = otherOrg;

    const result = await request(path);
    assert.equal(result.status, 404);
  });

  test(`${path}: cross-organization event returns 404`, async () => {
    reset();
    eventOrg = otherOrg;

    const result = await request(path);
    assert.equal(result.status, 404);
  });

  test(`${path}: invalid ID returns 404`, async () => {
    reset();

    const result = await request(path, {
      event: "invalid-id",
      client: clientId
    });

    assert.equal(result.status, 404);
  });
}

after(() => {
  clients.findOne = originalClientFind;
  events.findOne = originalEventFind;
  events.findOneAndUpdate = originalEventUpdate;
});
