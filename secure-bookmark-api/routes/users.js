const express = require('express');
const bcrypt = require('bcrypt');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const passport = require('../config/passport');
const { sendToken, authMiddleware } = require('../utils/auth');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });
const dummyHash = bcrypt.hashSync('not-a-real-password', 12);

function credentials(body = {}) {
  if (!body || typeof body !== "object") return null;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || Buffer.byteLength(password) > 72 || !password.length) return null;
  return { email, password };
}

router.post('/register', limiter, async (req, res) => {
  const input = credentials(req.body);
  if (!input || input.password.length < 12) {
    return res.status(400).json({ error: 'Valid email and password of at least 12 characters (maximum 72 bytes) required.' });
  }
  const password = await bcrypt.hash(input.password, 12);
  const user = await User.create({ email: input.email, password });
  return sendToken(res, user, 201);
});

router.post('/login', limiter, async (req, res) => {
  const input = credentials(req.body);
  if (!input) return res.status(400).json({ error: 'Valid credentials required.' });
  const user = await User.findOne({ email: input.email }).select('+password');
  const matches = await bcrypt.compare(input.password, user?.password || dummyHash);
  if (!user?.password || !matches) return res.status(401).json({ error: 'Invalid credentials.' });
  return sendToken(res, user);
});

router.get('/auth/github', limiter, passport.authenticate('github', { session: false }));
router.get('/auth/github/callback', limiter, (req, res, next) => {
  passport.authenticate('github', { session: false }, (error, user) => {
    if (error) return next(error);
    if (!user) return res.status(401).json({ error: 'GitHub login failed or email already registered.' });
    req.session.destroy(error => {
      if (error) return next(error);
      res.clearCookie('oauth.sid');
      return sendToken(res, user);
    });
  })(req, res, next);
});

router.get('/me', authMiddleware, (req, res) => {
  res.json({ id: req.user.id, email: req.user.email });
});

module.exports = router;
