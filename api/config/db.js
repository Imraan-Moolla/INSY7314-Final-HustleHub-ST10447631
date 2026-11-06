const mongoose = require('mongoose');

const dns = require('dns');
const logger = require('../utils/logger');

// Some Windows/ISP resolvers fail Atlas SRV lookups. Set DNS_SERVERS in .env
// (e.g. 8.8.8.8,1.1.1.1) only on machines that need it; otherwise it's skipped.
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

// Connects once at startup. If the database is unreachable we exit with a
// clear message rather than letting the API run with no storage behind it.
async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    logger.error('MONGO_URI is not set. Add it to api/.env (see .env.example).', { event: 'db.config_missing' });
    process.exit(1);
  }

  try {
    await mongoose.connect(uri);
    logger.info('MongoDB connected', { event: 'db.connected' });
  } catch (err) {
    logger.error('MongoDB connection failed', { event: 'db.connection_failed', error: err.message });
    process.exit(1);
  }
}

module.exports = connectDB;