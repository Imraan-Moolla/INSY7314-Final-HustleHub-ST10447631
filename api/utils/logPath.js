function logPath(req) {
  const full = req.baseUrl + req.path;
  // Loop instead of a regex, so thousands of slashes can't cause backtracking.
  let end = full.length;
  while (end > 1 && full[end - 1] === '/') end--;
  return full.slice(0, end);
}

module.exports = logPath;