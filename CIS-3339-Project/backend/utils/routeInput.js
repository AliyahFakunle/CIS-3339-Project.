const { HttpError } = require('../middleware/errorHandler');

function objectId(value, label = 'ID', status = 400) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(status, 'Invalid ' + label);
  }
  return value;
}

function searchText(value, label = 'Search value') {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > 250) {
    throw new HttpError(400, label + ' must be text of at most 250 characters');
  }
  return value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}

function pickFields(body, allowed) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const values = {};
  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(body, field)) values[field] = body[field];
  }
  if (!Object.keys(values).length) throw new HttpError(400, 'No editable fields were provided');
  return values;
}

module.exports = { objectId, searchText, pickFields };
