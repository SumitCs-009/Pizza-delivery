const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const { wrap } = require('../utils/helpers');

const auth = wrap(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }

  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  req.user = user;
  next();
});

const requireRole = (role) => (req, res, next) =>
  req.user && req.user.role === role ? next() : res.status(403).json({ error: 'Forbidden' });

module.exports = { auth, requireRole };
