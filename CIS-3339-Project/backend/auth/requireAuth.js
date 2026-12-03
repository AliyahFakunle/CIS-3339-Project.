const jwt = require('jsonwebtoken');

// S1: verify identity once; route handlers consume only these signed claims.
function requireAuth(req, res, next) {
  const authorization = req.get('Authorization');
  const match = typeof authorization === 'string' && authorization.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) return res.status(401).json({ error: 'Authentication required' });

  let user;
  try {
    user = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    // Older Sprint 2 tokens lack orgId. Require a new login instead of guessing
    // an organization from a request body, URL, or server fallback.
    if (!user || typeof user !== 'object' ||
        !Number.isFinite(user.exp) ||
        !['viewer', 'editor'].includes(user.role) ||
        typeof user.orgId !== 'string' || !/^[a-f\d]{24}$/i.test(user.orgId)) {
      throw new Error('Invalid authentication claims');
    }
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }

  req.user = user;
  // Keep downstream failures outside the JWT catch; they belong to B2's handler.
  return next();
}

module.exports = requireAuth;
