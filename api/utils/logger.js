const winston = require('winston');
const Transport = require('winston-transport');

const SERVICE_NAME = process.env.APP_NAME || 'HustleHub+ API';
const ENVIRONMENT = process.env.NODE_ENV || 'development';

const SENSITIVE_KEY = /pass(word)?|token|authorization|secret|cookie|jwt|apikey|api_key/i;
const REDACTED = '[REDACTED]';

function redactValue(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) return value.map((item) => redactValue(item, seen));

  const proto = Object.getPrototypeOf(value);
  const isPlain = proto === Object.prototype || proto === null;

  if (!isPlain && !(value instanceof Error)) {
    if (typeof value.toJSON !== 'function') return String(value);
    const json = value.toJSON();
    return json === value ? String(value) : redactValue(json, seen);
  }

  const source = value instanceof Error
    ? { name: value.name, message: value.message, stack: value.stack, ...value }
    : value;

  const out = {};
  for (const [key, inner] of Object.entries(source)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactValue(inner, seen);
  }
  return out;
}

const redact = winston.format((info) => {
  const seen = new WeakSet();
  for (const key of Object.keys(info)) {
    info[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactValue(info[key], seen);
  }
  return info;
});

const SEVERITY = {
  error: { number: 17, text: 'ERROR' },
  warn: { number: 13, text: 'WARN' },
  info: { number: 9, text: 'INFO' },
  http: { number: 9, text: 'INFO' },
  verbose: { number: 5, text: 'DEBUG' },
  debug: { number: 5, text: 'DEBUG' },
  silly: { number: 1, text: 'TRACE' },
};

const RESERVED_FIELDS = new Set(['level', 'message', 'timestamp', 'service', 'environment']);

function toAnyValue(value) {
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { boolValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: JSON.stringify(value) };
}

class GrafanaOtlpTransport extends Transport {
  constructor({ url, instanceId, apiKey, ...opts }) {
    super(opts);
    this.url = url;
    this.authHeader = `Basic ${Buffer.from(`${instanceId}:${apiKey}`).toString('base64')}`;
    this.failureReported = false;
  }

  buildPayload(info) {
    const severity = SEVERITY[info.level] || SEVERITY.info;
    const time = Date.parse(info.timestamp);
    const timeUnixNano = `${Number.isNaN(time) ? Date.now() : time}000000`;

    const attributes = Object.entries(info)
      .filter(([key, value]) => !RESERVED_FIELDS.has(key) && value !== undefined)
      .map(([key, value]) => ({ key, value: toAnyValue(value) }));

    return {
      resourceLogs: [{
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: SERVICE_NAME } },
            { key: 'deployment.environment', value: { stringValue: ENVIRONMENT } },
          ],
        },
        scopeLogs: [{
          scope: { name: 'hustlehub-api-logger' },
          logRecords: [{
            timeUnixNano,
            severityNumber: severity.number,
            severityText: severity.text,
            body: { stringValue: String(info.message) },
            attributes,
          }],
        }],
      }],
    };
  }

  log(info, callback) {
    setImmediate(() => this.emit('logged', info));

    fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: this.authHeader },
      body: JSON.stringify(this.buildPayload(info)),
      signal: AbortSignal.timeout(5000),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Grafana responded with HTTP ${res.status}`);
        this.failureReported = false;
      })
      .catch((err) => {
        if (!this.failureReported) {
          this.failureReported = true;
          console.error(`[logger] Failed to send logs to Grafana: ${err.message}`);
        }
      });

    callback();
  }
}

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: { service: SERVICE_NAME, environment: ENVIRONMENT },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    redact(),
    winston.format.json()
  ),
  transports: [new winston.transports.Console()],
});

const { GRAFANA_OTLP_LOGS_URL, GRAFANA_INSTANCE_ID, GRAFANA_API_KEY } = process.env;

if (GRAFANA_OTLP_LOGS_URL && GRAFANA_INSTANCE_ID && GRAFANA_API_KEY) {
  logger.add(new GrafanaOtlpTransport({
    url: GRAFANA_OTLP_LOGS_URL,
    instanceId: GRAFANA_INSTANCE_ID,
    apiKey: GRAFANA_API_KEY,
  }));
} else {
  logger.warn('Grafana logging is not configured; logs go to the console only.', {
    event: 'logger.console_only',
  });
}

module.exports = logger;
module.exports.redactValue = redactValue;
