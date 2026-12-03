const express = require('express');
const router = express.Router();
const { orgs } = require('../models/models');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');

// The public organization name remains available on the login screen.
router.get('/', asyncHandler(async (req, res) => {
  const organization = await orgs.findOne({ _id: process.env.ORG_ID });
  if (!organization) throw new HttpError(404, 'Organization not found');
  res.json(organization.name);
}));

module.exports = router;
