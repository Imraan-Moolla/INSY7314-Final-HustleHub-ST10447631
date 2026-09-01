/**
 * server.js — HustleHub+ API entry point.
 * INSY7314 POE Part 1 — Secure Foundations.
 */

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const https = require('https');
const fs = require('fs');
const path = require('path');
const errorHandler = require('./middleware/errorHandler');

const app = express();

const PORT = process.env.PORT || 4000;
const USE_HTTPS = process.env.USE_HTTPS === 'true';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

/* --- Security middleware: runs before anything else touches the request --- */

// Hides the Express technology-disclosure header so the server stack is not advertised.
app.disable('x-powered-by');

// Sets protective HTTP response headers, including a Content Security Policy
// that restricts where scripts, styles and connections may come from.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", CLIENT_ORIGIN],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })
);

// Restricts which origins may call this API. The React frontend arrives in Part 2.
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// Parses JSON request bodies. The size limit blunts oversized-payload attacks.
app.use(express.json({ limit: '10kb' }));

/* --- Routes --- */

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'HustleHub+ API is running',
    protocol: USE_HTTPS ? 'HTTPS' : 'HTTP',
    timestamp: new Date().toISOString(),
  });
});

// Auth routes get mounted here by Imraan: Done
app.use('/api/auth', require('./routes/authRoutes'));

/* --- Error handling: must be registered last --- */

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

app.use(errorHandler);

/* --- Server startup: HTTPS when configured, HTTP as a dev fallback --- */

if (USE_HTTPS) {
  const keyPath = process.env.SSL_KEY_PATH || path.join(__dirname, 'certs', 'localhost-key.pem');
  const certPath = process.env.SSL_CERT_PATH || path.join(__dirname, 'certs', 'localhost-cert.pem');

  const httpsOptions = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };

  https.createServer(httpsOptions, app).listen(PORT, () => {
    console.log(`[server] HustleHub+ API listening on https://localhost:${PORT}`);
  });
} else {
  app.listen(PORT, () => {
    console.log(`[server] HustleHub+ API listening on http://localhost:${PORT}`);
  });
}