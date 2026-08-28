/**
 * server.js — HustleHub+ API entry point.
 * INSY7314 POE Part 1 — Secure Foundations.
 */

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;

/* --- Security middleware: runs before anything else touches the request --- */

// Sets protective HTTP response headers (clickjacking, MIME-sniffing, HSTS, etc.)
app.use(helmet());

// Restricts which origins may call this API. The React frontend arrives in Part 2.
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

// Parses JSON request bodies. The size limit blunts oversized-payload attacks.
app.use(express.json({ limit: '10kb' }));

/* --- Routes --- */

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'HustleHub+ API is running',
    timestamp: new Date().toISOString(),
  });
});

// Auth routes get mounted here by Imraan:
// app.use('/api/auth', require('./routes/authRoutes'));

/* --- Error handling: must be registered last --- */

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred. Please try again later.',
  });
});

app.listen(PORT, () => {
  console.log(`[server] HustleHub+ API listening on http://localhost:${PORT}`);
});