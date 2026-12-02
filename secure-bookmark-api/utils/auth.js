const jwt = require('jsonwebtoken');
const User = require('../models/User');

const tokenOptions = {
  algorithm: 'HS256',
  issuer: 'bookmark-api',
  audience: 'bookmark-client'
};

function signToken(user) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    ...tokenOptions, subject: String(user._id), expiresIn: '1h'
  });
}

async function authMiddleware(req, res, next) {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) return res.status(401).json({ error: 'Authentication required.' });

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ['HS256'], issuer: tokenOptions.issuer, audience: tokenOptions.audience
    });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }

  const user = await User.findById(payload.sub);
  if (!user) return res.status(401).json({ error: 'Account unavailable.' });
  req.user = user;
  next();
}

function sendToken(res, user, status = 200) {
  res.set('Cache-Control', 'no-store');
  return res.status(status).json({ token: signToken(user), tokenType: 'Bearer', expiresIn: 3600 });
}

module.exports = { signToken, authMiddleware, sendToken };
