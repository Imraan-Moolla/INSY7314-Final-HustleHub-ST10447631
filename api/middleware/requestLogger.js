const logger = require('../utils/logger');
const logPath = require('../utils/logPath');

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const { statusCode } = res;

    let level = 'info';
    if (statusCode >= 500) level = 'error';
    else if (statusCode >= 400) level = 'warn';

    logger.log(level, 'HTTP request', {
      event: 'http.request',
      method: req.method,
      path: logPath(req),
      statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      ip: req.ip,
      userId: req.user ? req.user.id : undefined,
    });
  });

  next();
}

module.exports = requestLogger;
