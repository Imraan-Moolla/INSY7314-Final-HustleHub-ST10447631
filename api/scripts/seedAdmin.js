require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const { hashPassword } = require('../utils/hashpassword');

// One-off script that creates the admin account from env variables.
// /register only allows client or freelancer, so this is the only way an
// admin account comes into existence. Credentials never live in the code.
async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const fullName = process.env.ADMIN_FULL_NAME || 'Platform Admin';

  if (!email || !password) {
    console.error('[seed] ADMIN_EMAIL and ADMIN_PASSWORD must be set in api/.env');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('[seed] ADMIN_PASSWORD must be at least 12 characters');
    process.exit(1);
  }

  await connectDB();

  // Safe to run twice: an existing account is reported, never overwritten.
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[seed] ${email} already exists (role: ${existing.role}). Nothing changed.`);
  } else {
    const passwordHash = await hashPassword(password);
    await User.create({ fullName, email, passwordHash, role: 'admin' });
    console.log(`[seed] Admin account created for ${email}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});