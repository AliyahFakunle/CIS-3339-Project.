// S1: use after requireAuth on mutations; a viewer must receive 403.
function requireRole(role) {
  if (!['viewer', 'editor'].includes(role)) throw new TypeError('Unsupported role');
  return function checkRole(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (req.user.role !== role) return res.status(403).json({ error: 'Insufficient permissions' });
    return next();
  };
}

module.exports = requireRole;
