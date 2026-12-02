const express = require('express');
const mongoose = require('mongoose');
const Bookmark = require('../models/Bookmark');
const { authMiddleware } = require('../utils/auth');

const router = express.Router();
router.use(authMiddleware);

// Allowlist editable fields; ownership always comes from the authenticated user.
function bookmarkInput(body = {}) {
  if (!body || typeof body !== "object") return null;
  const { title, url, description = '' } = body;
  if (typeof title !== 'string' || !title.trim() || title.length > 200 ||
      typeof url !== 'string' || url.length > 2048 ||
      typeof description !== 'string' || description.length > 2000) return null;
  try {
    if (!['http:', 'https:'].includes(new URL(url).protocol)) return null;
  } catch { return null; }
  return { title: title.trim(), url, description };
}

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ error: 'Invalid bookmark ID.' });
  req.ownedBookmark = { _id: id, user: req.user._id };
  next();
});

function respondWithBookmark(res, bookmark) {
  if (!bookmark) return res.status(404).json({ error: 'Bookmark not found.' });
  return res.json(bookmark);
}

router.post('/', async (req, res) => {
  const input = bookmarkInput(req.body);
  if (!input) return res.status(400).json({ error: 'Valid title, HTTP(S) URL and description required.' });
  const bookmark = await Bookmark.create({ ...input, user: req.user._id });
  res.status(201).json(bookmark);
});

router.get('/', async (req, res) => {
  const page = Number(req.query.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) return res.status(400).json({ error: 'Invalid page.' });
  const bookmarks = await Bookmark.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 50).limit(50);
  res.json(bookmarks);
});

router.get('/:id', async (req, res) => {
  return respondWithBookmark(res, await Bookmark.findOne(req.ownedBookmark));
});

router.put('/:id', async (req, res) => {
  const input = bookmarkInput(req.body);
  if (!input) return res.status(400).json({ error: 'Valid title, HTTP(S) URL and description required.' });
  const bookmark = await Bookmark.findOneAndUpdate(req.ownedBookmark, { $set: input }, { new: true, runValidators: true });
  return respondWithBookmark(res, bookmark);
});

router.delete('/:id', async (req, res) => {
  const bookmark = await Bookmark.findOneAndDelete(req.ownedBookmark);
  if (!bookmark) return res.status(404).json({ error: 'Bookmark not found.' });
  res.sendStatus(204);
});

module.exports = router;
