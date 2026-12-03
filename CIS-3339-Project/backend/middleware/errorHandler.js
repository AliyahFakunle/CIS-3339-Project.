class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.statusCode = status;
  }
}

// Only deliberate application messages are exposed. Database diagnostics,
// validation values, stack traces and request contents stay out of responses.
function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = 500;
  let message = 'Unable to complete the request. Please try again.';
  if (error instanceof HttpError && Number.isInteger(error.status) &&
      error.status >= 400 && error.status < 500) {
    status = error.status;
    message = error.message;
  } else if (error instanceof URIError && error.status === 400) {
    status = 400;
    message = 'Invalid request path';
  } else if (error && error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON body';
  } else if (error && error.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (error && ['ValidationError', 'CastError', 'StrictModeError', 'BSONError'].includes(error.name)) {
    status = 400;
    message = 'Invalid request data. Check the required fields and try again.';
  } else if (error && error.code === 11000) {
    status = 400;
    message = 'A record with those details already exists.';
  }
  return res.status(status).json({ error: message });
}

module.exports = errorHandler;
module.exports.HttpError = HttpError;
