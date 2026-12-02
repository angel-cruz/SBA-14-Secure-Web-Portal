const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, select: false },
  githubId: { type: String, unique: true, sparse: true }
}, { timestamps: true });

userSchema.pre('validate', function () {
  if (!this.password && !this.githubId) {
    this.invalidate('password', 'An authentication method is required.');
  }
});

module.exports = mongoose.model('User', userSchema);
