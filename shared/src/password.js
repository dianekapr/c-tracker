import argon2 from 'argon2';

export const MIN_PASSWORD_LENGTH = 7;
export const PASSWORD_RULE = `Password needs at least ${MIN_PASSWORD_LENGTH} characters, with an uppercase letter, a lowercase letter and a number`;

// Applies when a password is set, never at sign-in, so older passwords keep working.
export const isStrongPassword = (password) =>
  password.length >= MIN_PASSWORD_LENGTH && [/[A-Z]/, /[a-z]/, /\d/].every((kind) => kind.test(password));

// argon2id with the library defaults; the salt is stored inside the hash.
export const hashPassword = (password) => argon2.hash(password, { type: argon2.argon2id });
export const verifyPassword = (hash, password) => argon2.verify(hash, password);
