const mongoose = require('mongoose');

const bookmarkSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  url: { type: String, required: true, maxlength: 2048 },
  description: { type: String, default: '', maxlength: 2000 },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true, index: true }
}, { timestamps: true });

module.exports = mongoose.model('Bookmark', bookmarkSchema);
