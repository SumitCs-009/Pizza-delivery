const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { sendMail } = require('../utils/mailer');
const { wrap, makeToken, sha256, httpError } = require('../utils/helpers');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, config.jwtSecret, { expiresIn: '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const clean = (e) => String(e || '').toLowerCase().trim();

async function sendVerification(user) {
  const { raw, hash } = makeToken();
  user.verifyTokenHash = hash;
  user.verifyExpires = new Date(Date.now() + 24 * 3600 * 1000);
  await user.save();
  const link = `${config.clientUrl}/verify-email?token=${raw}`;
  await sendMail({
    to: user.email,
    subject: 'Verify your Pizza Palace account',
    text: `Hi ${user.name},\n\nVerify your email: ${link}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${user.name},</p><p><a href="${link}">Click here to verify your email</a>.</p><p>This link expires in 24 hours.</p>`,
  });
}

// Registration ALWAYS creates a normal user; admins can never be created here.
router.post(
  '/register',
  wrap(async (req, res) => {
    const { name, password } = req.body || {};
    const email = clean(req.body && req.body.email);
    if (!name || !String(name).trim()) throw httpError(400, 'Name is required');
    if (!EMAIL_RE.test(email)) throw httpError(400, 'A valid email is required');
    if (!password || String(password).length < 8) throw httpError(400, 'Password must be at least 8 characters');
    if (await User.findOne({ email })) throw httpError(409, 'An account with this email already exists');

    const user = await User.create({
      name: String(name).trim(),
      email,
      passwordHash: await bcrypt.hash(String(password), 10),
      role: 'user',
    });
    await sendVerification(user);
    res.status(201).json({ message: 'Registered. Check your email to verify your account.' });
  })
);

router.post(
  '/verify-email',
  wrap(async (req, res) => {
    const token = String((req.body && req.body.token) || '');
    const user = await User.findOne({ verifyTokenHash: sha256(token), verifyExpires: { $gt: new Date() } });
    if (!user) throw httpError(400, 'Verification link is invalid or has expired');
    user.verified = true;
    user.verifyTokenHash = undefined;
    user.verifyExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified. You can now log in.' });
  })
);

router.post(
  '/resend-verification',
  wrap(async (req, res) => {
    const user = await User.findOne({ email: clean(req.body && req.body.email), role: 'user' });
    if (user && !user.verified) await sendVerification(user);
    res.json({ message: 'If that account needs verification, a new link has been sent.' });
  })
);

async function login(req, res, role) {
  const { password } = req.body || {};
  const user = await User.findOne({ email: clean(req.body && req.body.email), role });
  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    throw httpError(401, 'Invalid email or password');
  }
  if (role === 'user' && !user.verified) {
    throw httpError(403, 'Please verify your email before logging in', 'UNVERIFIED');
  }
  res.json({ token: sign(user), user: pub(user) });
}

// Two separate endpoints: a user account can't log in via admin route and vice versa.
router.post('/login', wrap((req, res) => login(req, res, 'user')));
router.post('/admin/login', wrap((req, res) => login(req, res, 'admin')));

router.post(
  '/forgot-password',
  wrap(async (req, res) => {
    const user = await User.findOne({ email: clean(req.body && req.body.email), role: 'user' });
    if (user) {
      const { raw, hash } = makeToken();
      user.resetTokenHash = hash;
      user.resetExpires = new Date(Date.now() + 3600 * 1000);
      await user.save();
      const link = `${config.clientUrl}/reset-password?token=${raw}`;
      await sendMail({
        to: user.email,
        subject: 'Reset your Pizza Palace password',
        text: `Reset your password: ${link}\n\nThis link expires in 1 hour. If you didn't ask for this, ignore this email.`,
        html: `<p><a href="${link}">Click here to reset your password</a>.</p><p>This link expires in 1 hour. If you didn't ask for this, ignore this email.</p>`,
      });
    }
    // Same response either way so emails can't be enumerated
    res.json({ message: 'If that email is registered, a reset link has been sent.' });
  })
);

router.post(
  '/reset-password',
  wrap(async (req, res) => {
    const { token, password } = req.body || {};
    if (!password || String(password).length < 8) throw httpError(400, 'Password must be at least 8 characters');
    const user = await User.findOne({ resetTokenHash: sha256(String(token || '')), resetExpires: { $gt: new Date() } });
    if (!user) throw httpError(400, 'Reset link is invalid or has expired');
    user.passwordHash = await bcrypt.hash(String(password), 10);
    user.resetTokenHash = undefined;
    user.resetExpires = undefined;
    await user.save();
    res.json({ message: 'Password updated. You can now log in.' });
  })
);

router.get('/me', auth, (req, res) => res.json({ user: pub(req.user) }));

module.exports = router;
