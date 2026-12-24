import argon2 from 'argon2';

export const MIN_PASSWORD_LENGTH = 12;

// argon2id with the library defaults; the salt is stored inside the hash.
export const hashPassword = (password) => argon2.hash(password, { type: argon2.argon2id });
export const verifyPassword = (hash, password) => argon2.verify(hash, password);
