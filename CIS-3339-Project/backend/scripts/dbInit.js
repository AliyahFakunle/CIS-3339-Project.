// D1: Database initialization script.
// Replaces the manual collection setup and the one-off create_hash.js utility.
//
// Usage (from the backend folder):
//   npm run db:init
//
// What it does:
//   - checks the configuration in backend/.env before touching the database
//   - creates the organization whose _id matches ORG_ID
//   - creates the viewer and editor accounts with bcrypt hashed passwords
//   - adds sample services, clients, and events, including event registrations
//   - creates the indexes the app depends on
//
// It is safe to run more than once. Anything that already exists is skipped,
// nothing is ever deleted, and it never creates duplicates.

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { orgs, users, clients, services, events } = require('../models/models');

const env = process.env;

// Demo accounts required for grading. Values can be set in .env; these are the defaults.
const SEED_USERS = [
  { role: 'viewer', username: env.SEED_VIEWER_USERNAME || 'user', password: env.SEED_VIEWER_PASSWORD || 'user' },
  { role: 'editor', username: env.SEED_EDITOR_USERNAME || 'admin', password: env.SEED_EDITOR_PASSWORD || 'admin' }
];

const SAMPLE_COUNT = 15; // enough rows to test DataTable sorting and pagination

// Step 1: check the configuration first and stop with a clear message if anything is wrong
function checkConfig() {
  const problems = [];
  if (!env.MONGO_URL) problems.push('MONGO_URL is missing from backend/.env');
  if (!env.ORG_ID) problems.push('ORG_ID is missing from backend/.env');
  else if (!mongoose.Types.ObjectId.isValid(env.ORG_ID) || env.ORG_ID.length !== 24) {
    problems.push('ORG_ID must be a 24 character hex ObjectId, for example ' + new mongoose.Types.ObjectId());
  }
  for (const u of SEED_USERS) {
    if (!u.username || !u.password) problems.push(`The ${u.role} username and password cannot be empty`);
  }
  if (problems.length) {
    console.error('\ndb:init stopped, configuration problems found:');
    problems.forEach((p) => console.error('  - ' + p));
    process.exit(1);
  }
}

const pad = (n) => String(n).padStart(2, '0');

async function ensureOrg(orgId, summary) {
  const existing = await orgs.findById(orgId);
  if (existing) return summary.push(`org "${existing.name}" already exists`);
  await orgs.create({ _id: orgId, name: env.ORG_NAME || 'Community Health Center' });
  summary.push('created org');
}

async function ensureUsers(orgId, summary) {
  for (const u of SEED_USERS) {
    const existing = await users.findOne({ username: u.username, org: orgId });
    if (existing) {
      summary.push(`${u.role} "${u.username}" already exists`);
      continue;
    }
    // passwords are always hashed with bcrypt before they are written
    const hash = await bcrypt.hash(u.password, 10);
    await users.create({
      _id: new mongoose.Types.ObjectId(),
      username: u.username,
      password: hash,
      role: u.role,
      org: orgId
    });
    summary.push(`created ${u.role} "${u.username}"`);
  }
}

async function ensureServices(orgId, summary) {
  let docs = await services.find({ org: orgId });
  if (docs.length) {
    summary.push(`${docs.length} services already exist, skipped`);
    return docs;
  }
  const names = ['Blood Pressure Check', 'Diabetes Screening', 'Flu Shot', 'Nutrition Class', 'Mental Health Referral',
    'Dental Screening', 'Vision Screening', 'Prenatal Support', 'Smoking Cessation', 'Health Insurance Help',
    'Food Pantry Referral', 'COVID Vaccine', 'Exercise Program', 'Hearing Test', 'Medication Review'];
  docs = await services.insertMany(names.slice(0, SAMPLE_COUNT).map((name, i) => ({
    name,
    description: `${name} offered to community members.`,
    status: i % 5 === 4 ? 'Inactive' : 'Active',
    org: orgId
  })));
  summary.push(`created ${docs.length} services`);
  return docs;
}

async function ensureClients(orgId, summary) {
  let docs = await clients.find({ orgs: orgId });
  if (docs.length) {
    summary.push(`${docs.length} clients already exist, skipped`);
    return docs;
  }
  const first = ['Maria', 'James', 'Aisha', 'Luis', 'Grace', 'Kevin', 'Fatima', 'David', 'Nora', 'Samuel', 'Linh', 'Carlos', 'Ruth', 'Omar', 'Elena'];
  const last = ['Garcia', 'Johnson', 'Bello', 'Hernandez', 'Kim', 'Nguyen', 'Ali', 'Brown', 'Patel', 'Okafor', 'Tran', 'Lopez', 'Davis', 'Hassan', 'Rivera'];
  const zips = ['77004', '77021', '77471', '77004', '77036', '77469', '77021', '77004'];
  docs = await clients.insertMany(first.slice(0, SAMPLE_COUNT).map((f, i) => ({
    firstName: f,
    lastName: last[i],
    email: `${f.toLowerCase()}.${last[i].toLowerCase()}@example.com`,
    phoneNumber: { primary: `71355501${pad(i)}` },
    address: {
      line1: `${100 + i * 7} Main St`,
      city: i % 3 === 0 ? 'Rosenberg' : 'Houston',
      county: 'Harris',
      zip: zips[i % zips.length]
    },
    orgs: [orgId]
  })));
  summary.push(`created ${docs.length} clients`);
  return docs;
}

async function ensureEvents(orgId, serviceDocs, clientDocs, summary) {
  const count = await events.countDocuments({ org: orgId });
  if (count) {
    summary.push(`${count} events already exist, skipped`);
  } else {
    // spread events over the past and next two months so the dashboard has recent attendance
    const today = new Date();
    const docs = Array.from({ length: SAMPLE_COUNT }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + (i - 7) * 7);
      return {
        org: orgId,
        name: `Community Health Fair ${i + 1}`,
        date,
        description: 'Free screenings and resources.',
        services: [serviceDocs[i % serviceDocs.length]._id, serviceDocs[(i + 1) % serviceDocs.length]._id],
        address: { line1: `${200 + i} Center Ave`, city: 'Houston', county: 'Harris', zip: '77004' },
        // past events get a few registered clients
        attendees: i < 7 ? clientDocs.slice(0, (i % 4) + 1).map((c) => c._id) : []
      };
    });
    await events.insertMany(docs);
    summary.push(`created ${docs.length} events`);
  }

  // the spec requires at least one event registration; add one only if none exist
  const registered = await events.countDocuments({ org: orgId, 'attendees.0': { $exists: true } });
  if (registered) {
    summary.push(`${registered} events have registrations`);
  } else if (clientDocs.length) {
    const first = await events.findOne({ org: orgId });
    if (first) {
      await events.updateOne({ _id: first._id }, { $addToSet: { attendees: clientDocs[0]._id } });
      summary.push('added one event registration');
    }
  }
}

// indexes the app depends on; createIndex does nothing if the index already exists
async function ensureIndexes(summary) {
  await users.collection.createIndex({ username: 1, org: 1 }, { unique: true, name: 'unique_username_per_org' });
  await clients.collection.createIndex({ orgs: 1 }, { name: 'clients_by_org' });
  await services.collection.createIndex({ org: 1 }, { name: 'services_by_org' });
  await events.collection.createIndex({ org: 1, date: -1 }, { name: 'events_by_org_and_date' });
  summary.push('indexes are in place');
}

async function main() {
  checkConfig();
  const orgId = new mongoose.Types.ObjectId(env.ORG_ID);
  const summary = [];

  console.log('db:init connecting to MongoDB...');
  await mongoose.connect(env.MONGO_URL, { serverSelectionTimeoutMS: 15000 });

  await ensureOrg(orgId, summary);
  await ensureUsers(orgId, summary);
  const serviceDocs = await ensureServices(orgId, summary);
  const clientDocs = await ensureClients(orgId, summary);
  await ensureEvents(orgId, serviceDocs, clientDocs, summary);
  await ensureIndexes(summary);

  console.log('\ndb:init complete for ORG_ID ' + env.ORG_ID + ':');
  summary.forEach((line) => console.log('  - ' + line));
  console.log(`\nDemo logins: viewer ${SEED_USERS[0].username} / editor ${SEED_USERS[1].username}\n`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('\ndb:init failed: ' + err.message);
  if (/whitelist|ENOTFOUND|ECONNREFUSED|Server selection/i.test(err.message)) {
    console.error('Check MONGO_URL and that your IP is allowed in the Atlas Network Access list.');
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
