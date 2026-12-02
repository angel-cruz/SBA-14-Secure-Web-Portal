require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const { rateLimit } = require('express-rate-limit');

async function start() {
  for (const key of ['MONGO_URI', 'JWT_SECRET', 'SESSION_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_CALLBACK_URL']) {
    if (!process.env[key]) throw new Error(`Missing environment variable: ${key}`);
  }
  if (process.env.JWT_SECRET.length < 32 || process.env.SESSION_SECRET.length < 32 || process.env.JWT_SECRET === process.env.SESSION_SECRET) {
    throw new Error('Use two distinct secrets of at least 32 characters.');
  }
  await mongoose.connect(process.env.MONGO_URI);
  await require('./models/User').init();
  await require('./models/Bookmark').init();
  const passport = require('./config/passport');
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use(rateLimit({ windowMs: 60 * 1000, limit: 120 }));
  // Sessions are used only for OAuth state, not API authentication.
  app.use('/api/users/auth/github', session({
    name: 'oauth.sid', secret: process.env.SESSION_SECRET,
    resave: false, saveUninitialized: false,
    store: MongoStore.create({ client: mongoose.connection.getClient(), ttl: 600 }),
    cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 600000 }
  }));
  app.use(passport.initialize());
  app.get('/', (req, res) => res.json({ message: 'Bookmark API' }));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/bookmarks', require('./routes/bookmarks'));
  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === 11000) return res.status(409).json({ error: 'Account already exists.' });
    if (error.name === 'ValidationError' || error.status === 400) return res.status(400).json({ error: 'Invalid input.' });
    if (error.status === 413) return res.status(413).json({ error: 'Request too large.' });
    console.error(error.name);
    res.status(500).json({ error: 'Internal server error.' });
  });
  app.listen(process.env.PORT || 3000, () => console.log('Bookmark API started.'));
}

start().catch(error => { console.error(error.message); process.exit(1); });
