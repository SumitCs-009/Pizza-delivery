const crypto = require('crypto');

// Wrap async route handlers so rejected promises reach the error middleware.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Random token: raw goes to the user by email, only the hash is stored.
function makeToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: sha256(raw) };
}

function httpError(status, message, code) {
  const e = new Error(message);
  e.status = status;
  e.code = code;
  return e;
}

module.exports = { wrap, sha256, makeToken, httpError };
