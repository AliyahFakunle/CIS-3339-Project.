function createCorsOptions(origin = process.env.CORS_ORIGIN) {
  if (typeof origin !== 'string' || !origin.trim()) {
    throw new Error('Set CORS_ORIGIN to the frontend origin before starting the backend');
  }
  const url = new URL(origin.trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('CORS_ORIGIN must be one HTTP(S) origin without a path');
  }
  const allowedOrigin = url.origin;
  return {
    // Requests without Origin (for example server-side tools) still need auth.
    origin(requestOrigin, callback) {
      callback(null, !requestOrigin || requestOrigin === allowedOrigin);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  };
}

module.exports = createCorsOptions;
