// Client reads and mutations always use the organization from the verified JWT.
const express = require('express');
const router = express.Router();
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const withOrg = require('../auth/withOrg');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');
const { objectId, searchText, pickFields } = require('../utils/routeInput');
const { clients, events } = require('../models/models');

const clientFields = [
  'firstName', 'middleName', 'lastName', 'email', 'phoneNumber', 'address'
];

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const data = await clients.find(withOrg({}, req, 'orgs'));
  res.json(data);
}));

router.get('/id/:id', asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Client ID');
  const client = await clients.findOne(withOrg({ _id: id }, req, 'orgs'));
  if (!client) throw new HttpError(404, 'Client not found');
  res.json(client);
}));

router.get('/search', asyncHandler(async (req, res) => {
  const filter = withOrg({}, req, 'orgs');
  switch (req.query.searchBy) {
    case 'name': {
      const firstName = searchText(req.query.firstName, 'First name');
      const lastName = searchText(req.query.lastName, 'Last name');
      if (firstName) filter.firstName = { $regex: firstName, $options: 'i' };
      if (lastName) filter.lastName = { $regex: lastName, $options: 'i' };
      break;
    }
    case 'number': {
      const phoneNumber = searchText(req.query.phoneNumber, 'Phone number');
      if (phoneNumber) filter['phoneNumber.primary'] = { $regex: phoneNumber, $options: 'i' };
      break;
    }
    default:
      throw new HttpError(400, 'invalid searchBy');
  }
  const data = await clients.find(filter);
  res.json(data);
}));

router.post('/', requireRole('editor'), asyncHandler(async (req, res) => {
  const input = pickFields(req.body, clientFields);
  const organization = withOrg({}, req, 'orgs').orgs;
  await clients.create({ ...input, orgs: [organization] });
  res.status(200).send('New client created successfully');
}));

router.put('/update/:id', requireRole('editor'), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Client ID');
  const input = pickFields(req.body, clientFields);
  const client = await clients.findOneAndUpdate(
    withOrg({ _id: id }, req, 'orgs'),
    { $set: input },
    { runValidators: true }
  );
  if (!client) throw new HttpError(404, 'Client not found.');
  res.status(201).send('Client updated successfully');
}));

router.delete('/:id', requireRole('editor'), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Client ID');
  const filter = withOrg({ _id: id }, req, 'orgs');
  const client = await clients.findOne(filter);
  if (!client) throw new HttpError(404, 'Client not found');

  const registrations = await events.find(withOrg({ attendees: id }, req));
  if (registrations.length !== 0) {
    throw new HttpError(406, "Client is signed up for events and can't be deleted.");
  }

  const deleted = await clients.findOneAndDelete(withOrg({ _id: id }, req, 'orgs'));
  if (!deleted) throw new HttpError(404, 'Client not found');
  res.status(200).send('Client deleted successfully');
}));

router.get('/byzip', asyncHandler(async (req, res) => {
  // Mongoose does not cast aggregation filters, so cast only this tenant match.
  const data = await clients.aggregate([
    {
      $match: withOrg({ 'address.zip': { $exists: true, $ne: '' } }, req, 'orgs', true)
    },
    {
      $group: { _id: '$address.zip', count: { $sum: 1 } }
    }
  ]);
  res.json(data);
}));

module.exports = router;
