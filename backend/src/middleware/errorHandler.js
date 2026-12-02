export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err?.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})
      .filter((k) => k !== 'businessId')
      .join(', ');
    return res.status(409).json({
      success: false,
      error: `Duplicate record: ${duplicateField || 'value'} already exists within this scope.`,
    });
  }

  if (err?.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message || 'Validation error';
    return res.status(400).json({
      success: false,
      error: firstMsg,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: `Invalid identifier format for ${err.path || 'parameter'}.`,
    });
  }

  if (err?.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds maximum allowed upload size.'
        : err.message;
    return res.status(400).json({
      success: false,
      error: msg,
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[MSEReady Error]', err);
  }

  return res.status(statusCode).json({
    success: false,
    error: err.message || 'An unexpected server error occurred.',
  });
}
