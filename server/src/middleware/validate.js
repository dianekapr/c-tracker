import { AppError } from '../utils/app-error.js';

// Puts parsed, typed input on req.valid.<part>.
export function validate(schema, part = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      throw new AppError(422, 'VALIDATION_FAILED', 'Check the highlighted fields', details);
    }
    req.valid = { ...req.valid, [part]: result.data };
    next();
  };
}
