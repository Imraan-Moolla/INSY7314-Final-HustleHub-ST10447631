function logPath(req) {
  return (req.baseUrl + req.path).replace(/(.)\/+$/, '$1');
}

module.exports = logPath;
