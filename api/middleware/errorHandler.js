const errorHandler = (err, req, res, next) => {
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred. Please try again later.',
  });
};

module.exports = errorHandler;