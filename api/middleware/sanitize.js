const MAX_DEPTH = 10;
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const PASSWORD_KEY = /password/i;

function isUnsafeKey(key) {
    return key.startsWith('$') || key.includes('.') || BLOCKED_KEYS.has(key);
}

// Removes <...> segments in one linear pass, with the same result as
// /<[^>]*>/g. I avoided /<[^<>]*>/ on purpose: stripping the inner tag of
// "<scr<script>ipt>" would stitch the outer pieces back into "<script>".
function cleanString(value) {
    let out = '';
    let i = 0;
    while (i < value.length) {
        const open = value.indexOf('<', i);
        if (open === -1) { out += value.slice(i); break; }
        const close = value.indexOf('>', open + 1);
        if (close === -1) { out += value.slice(i); break; }
        out += value.slice(i, open);
        i = close + 1;
    }
    return out.trim();
}

function sanitise(value, depth = 0, keepStrings = false) {
    if (typeof value === 'string') {
        return keepStrings ? value : cleanString(value);
    }

    if (value === null || typeof value !== 'object') {
        return value;
    }

    if (Array.isArray(value)) {
        const cleaned = [];
        for (const item of value) {
            if (depth < MAX_DEPTH || item === null || typeof item !== 'object') {
                cleaned.push(sanitise(item, depth + 1, keepStrings));
            }
        }
        value.length = 0;
        value.push(...cleaned);
        return value;
    }

    for (const key of Object.keys(value)) {
        const child = value[key];
        const tooDeep = depth >= MAX_DEPTH && child !== null && typeof child === 'object';

        if (isUnsafeKey(key) || tooDeep) {
            delete value[key];
            continue;
        }

        value[key] = sanitise(child, depth + 1, keepStrings || PASSWORD_KEY.test(key));
    }

    return value;
}

function sanitizeRequest(req, res, next) {
    if (req.body) sanitise(req.body);
    if (req.params) sanitise(req.params);

    const query = sanitise(req.query);
    Object.defineProperty(req, 'query', {
        value: query,
        writable: true,
        configurable: true,
        enumerable: true,
    });

    next();
}

module.exports = sanitizeRequest;
module.exports.sanitise = sanitise;
