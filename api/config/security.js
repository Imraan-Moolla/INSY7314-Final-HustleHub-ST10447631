const helmet = require('helmet');

function helmetOptions(clientOrigin) {
    return {
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'"],
                imgSrc: ["'self'", 'data:'],
                connectSrc: ["'self'", clientOrigin],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"],
                frameAncestors: ["'none'"],
                upgradeInsecureRequests: [],
            },
        },
        strictTransportSecurity: {
            maxAge: 31536000,
            includeSubDomains: true,
        },
        referrerPolicy: { policy: 'no-referrer' },
        crossOriginResourcePolicy: { policy: 'same-site' },
    };
}

function securityHeaders(clientOrigin) {
    return helmet(helmetOptions(clientOrigin));
}

function noStore(req, res, next) {
    res.set('Cache-Control', 'no-store');
    next();
}

module.exports = { helmetOptions, securityHeaders, noStore };
