// S1: retain existing imports while teammates wire the named helpers into routes.
const requireAuth = require('./requireAuth');
const requireRole = require('./requireRole');

module.exports = requireAuth;
module.exports.requireAuth = requireAuth;
module.exports.requireRole = requireRole;
