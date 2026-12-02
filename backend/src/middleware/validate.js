export function validate(schema, target = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || target,
        message: issue.message,
      }));
      return res.status(400).json({
        success: false,
        error: details[0]?.message || 'Validation failed',
        details,
      });
    }
    req[target] = parsed.data;
    return next();
  };
}
