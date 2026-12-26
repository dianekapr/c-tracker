// Changes an account's password and signs it out everywhere.
// Usage: npm run user:password
import { createDb } from '@archive/shared/db';
import { setPassword } from '@archive/shared/users';
import { createPrompt } from './prompt.js';

const { ask, close } = createPrompt();
const db = createDb(process.env.DATABASE_URL);
try {
  const email = await ask('Email: ');
  const password = await ask('New password (7+ characters with A-Z, a-z, 0-9; hidden): ', { hidden: true });
  if (password !== (await ask('Repeat password: ', { hidden: true }))) {
    throw new Error('Passwords do not match');
  }
  const result = await setPassword(db, { email, password });
  console.log(`Password changed for ${result.email}; ${result.sessionsEnded} session(s) ended`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  close();
  await db.$disconnect();
}
