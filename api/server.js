require('dotenv').config();

const express = require('express');
const cors = require('cors');
const https = require('https');
const fs = require('fs');
const path = require('path');
const errorHandler = require('./middleware/errorHandler');
const connectDB = require('./config/db');
const { generalLimiter } = require('./middleware/rateLimiter');
const sanitizeRequest = require('./middleware/sanitize');
const { securityHeaders, noStore } = require('./config/security');
const requestLogger = require('./middleware/requestLogger');
const logger = require('./utils/logger');

const app = express();

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// remove the default header that reveals we're running Express
app.disable('x-powered-by');

// Helmet sets security-related response headers, including a CSP that
// restricts where scripts/styles/connections are allowed to load from
app.use(securityHeaders(CLIENT_ORIGIN));

app.use('/api', noStore);



// only allow requests from our own frontend's origin
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(requestLogger);

// parse JSON bodies, capped at 10kb to prevent oversized-payload abuse
app.use(express.json({ limit: '10kb' }));

app.use(sanitizeRequest);

app.use('/api', generalLimiter);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'HustleHub+ API is running',
    protocol: 'HTTPS',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', require('./routes/authRoutes'));

app.use('/api/gigs', require('./routes/gigRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/transactions', require('./routes/transactionRoutes'));
app.use('/api/income', require('./routes/incomeRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));


// catch-all for unmatched routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// must be registered after all routes so it can catch errors from any of them
app.use(errorHandler);

// HTTPS is mandatory: there is no HTTP fallback. If the certificate is
// missing we stop with a clear message instead of silently serving plain HTTP
const keyPath = process.env.SSL_KEY_PATH || path.join(__dirname, 'certs', 'localhost-key.pem');
const certPath = process.env.SSL_CERT_PATH || path.join(__dirname, 'certs', 'localhost-cert.pem');

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  logger.error('HTTPS certificate not found. This API only runs over HTTPS. Generate a certificate (see README setup) and restart.', {
    event: 'server.cert_missing',
    keyPath,
    certPath,
  });
  process.exit(1);
}

const httpsOptions = {
  key: fs.readFileSync(keyPath),
  cert: fs.readFileSync(certPath),
};

connectDB().then(() => {
  https.createServer(httpsOptions, app).listen(PORT, () => {
    logger.info(`HustleHub+ API listening on https://localhost:${PORT}`, { event: 'server.started', port: Number(PORT) });
});
}).catch((err) => {
  // Exit non-zero so Docker and any supervisor see the crash.
  logger.error('API failed to start', { event: 'server.start_failed', error: err.message });
  process.exit(1);
});
