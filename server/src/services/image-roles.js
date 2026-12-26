import { AppError } from '../utils/app-error.js';

export const MAX_IMAGES = 12;

// A photocard is its two sides. Anything else has a main photo and extras.
export function checkRole(slug, role) {
  const allowed = slug === 'photocard' ? ['FRONT', 'BACK'] : ['MAIN', 'ADDITIONAL'];
  if (!allowed.includes(role)) {
    throw new AppError(422, 'VALIDATION_FAILED', `Use one of these roles: ${allowed.join(', ')}`);
  }
}
