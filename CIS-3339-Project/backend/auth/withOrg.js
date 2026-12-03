const { Types } = require('mongoose');
const { HttpError } = require('../middleware/errorHandler');

// Normal queries cast IDs through the schema; aggregation needs an ObjectId.
function withOrg(filter, req, field = 'org', cast = false) {
  const orgId = req.user && req.user.orgId;
  if (typeof orgId !== 'string' || !/^[a-f\d]{24}$/i.test(orgId)) {
    throw new HttpError(401, 'Authentication required');
  }
  if (!['org', 'orgs'].includes(field)) {
    throw new TypeError('Unsupported organization field');
  }
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
    throw new TypeError('A query filter is required');
  }
  // The verified claim always wins over a caller-provided organization filter.
  return { ...filter, [field]: cast ? new Types.ObjectId(orgId) : orgId };
}

module.exports = withOrg;
