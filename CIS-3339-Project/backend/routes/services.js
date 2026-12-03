// Service reads and mutations always use the organization from the verified JWT.
const express = require('express');
const router = express.Router();
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const withOrg = require('../auth/withOrg');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');
const { objectId, searchText, pickFields } = require('../utils/routeInput');
const { services, events } = require('../models/models');

const serviceFields = ['name', 'description', 'status'];

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const data = await services.find(withOrg({}, req)).sort({ updatedAt: -1 });
  res.json(data);
}));

router.get('/id/:id', asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Service ID');
  const service = await services.findOne(withOrg({ _id: id }, req));
  if (!service) throw new HttpError(404, 'Service not found');
  res.json(service);
}));

router.get('/search', asyncHandler(async (req, res) => {
  const filter = withOrg({}, req);
  switch (req.query.searchBy) {
    case 'name': {
      const name = searchText(req.query.name, 'Service name');
      if (name) filter.name = { $regex: name, $options: 'i' };
      break;
    }
    case 'description': {
      const description = searchText(req.query.description, 'Service description');
      if (description) filter.description = { $regex: description, $options: 'i' };
      break;
    }
    default:
      throw new HttpError(400, 'invalid searchBy');
  }
  const data = await services.find(filter);
  res.json(data);
}));

router.post('/', requireRole('editor'), asyncHandler(async (req, res) => {
  const input = pickFields(req.body, serviceFields);
  await services.create({ ...input, ...withOrg({}, req) });
  res.status(200).send('New service created successfully');
}));

router.put('/update/:id', requireRole('editor'), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Service ID');
  const input = pickFields(req.body, serviceFields);
  const service = await services.findOneAndUpdate(
    withOrg({ _id: id }, req),
    { $set: input },
    { runValidators: true }
  );
  if (!service) throw new HttpError(404, 'Service not found.');
  res.status(201).send('Service updated successfully');
}));

router.delete('/:id', requireRole('editor'), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, 'Service ID');
  const service = await services.findOne(withOrg({ _id: id }, req));
  if (!service) throw new HttpError(404, 'Service not found');

  const serviceEvents = await events.find(withOrg({ services: id }, req));
  if (serviceEvents.length !== 0) {
    throw new HttpError(400, 'Service can not be deleted since it is being used by events.');
  }

  const deleted = await services.findOneAndDelete(withOrg({ _id: id }, req));
  if (!deleted) throw new HttpError(404, 'Service not found');
  res.status(200).send('Service deleted successfully');
}));

module.exports = router;
