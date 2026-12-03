// Express 4 does not forward rejected async handlers to error middleware.
module.exports = function asyncHandler(handler) {
  return function handleRequest(req, res, next) {
    return Promise.resolve().then(() => handler(req, res, next)).catch(next);
  };
};
