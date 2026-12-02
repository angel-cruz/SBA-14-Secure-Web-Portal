const passport = require('passport');
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

passport.use(new GitHubStrategy({
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL,
  scope: ['user:email'],
  state: true
}, async (accessToken, refreshToken, profile, done) => {
  try {
    // A stable provider ID is safer than a mutable email address.
    const existing = await User.findOne({ githubId: profile.id });
    if (existing) return done(null, existing);

    const response = await fetch('https://api.github.com/user/emails', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return done(new Error('GitHub email lookup failed.'));
    const emails = await response.json();
    const primary = emails.find(email => email.primary && email.verified);
    if (!primary) return done(null, false);

    const email = primary.email.trim().toLowerCase();
    // Do not silently link an unverified local account to GitHub.
    if (await User.exists({ email })) return done(null, false);
    const user = await User.create({ email, githubId: profile.id });
    return done(null, user);
  } catch (error) {
    return done(error);
  }
}));

module.exports = passport;
