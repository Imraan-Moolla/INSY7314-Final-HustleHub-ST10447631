const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    // unique builds a database index, so two accounts can never share an email
    // even if two registrations arrive at the same moment. lowercase stops
    // Aisha@x.com and aisha@x.com counting as different accounts.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select:false means queries never load the hash unless asked explicitly
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['client', 'freelancer', 'admin'], default: 'client' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Controls what toJSON() returns. This keeps the response shape the same as
// Part 1 (id, fullName, email, role, createdAt) and guarantees the hash and
// Mongo internals never leave the server.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);