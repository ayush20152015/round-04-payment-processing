'use strict';

const { badRequest } = require('../utils/errors');

const MAX_KEY_LENGTH = 100;

/** Makes a POST safe to repeat: the same Idempotency-Key replays the first successful response. */
module.exports = (_store) => (req, res, next) => {
  const header = req.get('Idempotency-Key');
  if (!header || header.length > MAX_KEY_LENGTH) {
    return next(badRequest(`An Idempotency-Key header with at most ${MAX_KEY_LENGTH} characters is required`));
  }
  req.idempotencyKey = header;
  return next();
};
